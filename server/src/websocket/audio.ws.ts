import { WebSocketServer, WebSocket } from 'ws';
import { IncomingMessage, Server } from 'http';
import { resolveTargetSpeakers, startLiveRTPStream } from '../services/rtp.service';
import { ChildProcess } from 'child_process';
import url from 'url';

export function initWebSocket(server: Server): void {
  // Create servers without attaching them to the HTTP server yet
  const liveWss = new WebSocketServer({ noServer: true });
  const emergencyWss = new WebSocketServer({ noServer: true });

  // Handle manual upgrade to route paths correctly
  server.on('upgrade', (request, socket, head) => {
    const pathname = url.parse(request.url || '').pathname;

    if (pathname === '/ws/live-audio') {
      liveWss.handleUpgrade(request, socket, head, (ws) => {
        liveWss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/emergency') {
      emergencyWss.handleUpgrade(request, socket, head, (ws) => {
        emergencyWss.emit('connection', ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  // Standard Live Audio Handler
  liveWss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
    console.log(`🎙️  New Live Audio Connection from ${req.socket.remoteAddress}`);

    let ffmpegProcesses: ChildProcess[] = [];
    let headerReceived = false;
    let isProcessingHeader = false;

    ws.on('message', async (data: Buffer | string) => {
      if (!headerReceived) {
        if (isProcessingHeader) return;
        isProcessingHeader = true;
        
        try {
          const dataStr = data.toString();
          console.log('📩 Received header string:', dataStr);
          
          const header = JSON.parse(dataStr);
          const { targetType, targetIds } = header;
          console.log(`🔍 Resolving targets: ${targetType} (IDs: ${targetIds})`);

          const speakers = await resolveTargetSpeakers(targetType, targetIds || []);
          console.log(`🔊 Target resolved: ${speakers.length} speakers found.`);

          ffmpegProcesses = speakers.map(spk => {
            console.log(`🚀 Starting RTP stream to ${spk.ip_address}:${spk.rtp_port}`);
            const proc = startLiveRTPStream(spk.ip_address, spk.rtp_port);
            
            proc.on('error', (err: any) => {
              if (err.code === 'ENOENT') {
                console.error(`❌ CRITICAL: ffmpeg not found! Please install ffmpeg and add it to your PATH.`);
                ws.send(JSON.stringify({ error: 'FFmpeg not installed on server.' }));
              } else {
                console.error(`❌ ffmpeg process error: ${err.message}`);
              }
            });

            return proc;
          });

          headerReceived = true;
          ws.send(JSON.stringify({ status: 'streaming', speakerCount: speakers.length }));
        } catch (err: any) {
          console.error('❌ WebSocket Header Error:', err.message);
          ws.send(JSON.stringify({ error: 'Invalid header', details: err.message }));
          ws.close();
        }
        return;
      }

      if (Buffer.isBuffer(data)) {
        ffmpegProcesses.forEach(proc => {
          if (proc.stdin && !proc.stdin.destroyed) {
            proc.stdin.write(data);
          }
        });
      }
    });

    ws.on('close', (code, reason) => {
      console.log(`🔴 WebSocket closed (Code: ${code}, Reason: ${reason}) — stopping RTP`);
      ffmpegProcesses.forEach(proc => {
        try {
          proc.stdin?.end();
          proc.kill('SIGTERM');
        } catch (_) {}
      });
      ffmpegProcesses = [];
    });

    ws.on('error', (err) => {
      console.error('❌ WebSocket server-side error:', err.message);
    });
  });

  // Emergency Audio Handler
  emergencyWss.on('connection', async (ws: WebSocket, req: IncomingMessage) => {
    console.log(`🚨 EMERGENCY connection from ${req.socket.remoteAddress}`);

    const speakers = await resolveTargetSpeakers('school', []);
    console.log(`🔊 Emergency targeting all ${speakers.length} active speakers`);

    const ffmpegProcesses = speakers.map(spk => {
      console.log(`🚀 Emergency RTP to ${spk.ip_address}:${spk.rtp_port}`);
      return startLiveRTPStream(spk.ip_address, spk.rtp_port);
    });

    ws.on('message', (data: Buffer) => {
      if (Buffer.isBuffer(data)) {
        ffmpegProcesses.forEach(proc => {
          if (proc.stdin && !proc.stdin.destroyed) {
            proc.stdin.write(data);
          }
        });
      }
    });

    ws.on('close', () => {
      console.log('🔴 Emergency WebSocket closed');
      ffmpegProcesses.forEach(proc => {
        try {
          proc.stdin?.end();
          proc.kill('SIGTERM');
        } catch (_) {}
      });
    });

    ws.on('error', (err) => {
      console.error('🚨 Emergency WebSocket error:', err.message);
    });
  });

  console.log('✅ WebSocket routing initialized (/ws/live-audio, /ws/emergency)');
}
