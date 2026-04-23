import { WebSocketServer, WebSocket } from 'ws';
import { IncomingMessage } from 'http';
import { Server } from 'http';
import { resolveTargetSpeakers, startLiveRTPStream } from '../services/rtp.service';
import { ChildProcess } from 'child_process';

export function initWebSocket(server: Server): void {
  const wss = new WebSocketServer({ server, path: '/ws/live-audio' });

  wss.on('connection', (ws: WebSocket, _req: IncomingMessage) => {
    console.log('🎙️  WebSocket client connected for live audio');

    let ffmpegProcesses: ChildProcess[] = [];
    let headerReceived = false;

    ws.on('message', async (data: Buffer | string) => {
      // First message must be a JSON header:
      // { targetType: 'section'|'grade'|'floor'|'school', targetIds: number[] }
      // All subsequent messages are raw PCM binary audio frames (s16le, 16000Hz, mono)

      if (!headerReceived) {
        try {
          const header = JSON.parse(data.toString());
          const { targetType, targetIds } = header;

          // Resolve all target speakers from DB
          const speakers = await resolveTargetSpeakers(targetType, targetIds || []);
          console.log(`🔊 Live stream targeting ${speakers.length} speaker(s)`);

          // Start one ffmpeg RTP process per speaker
          ffmpegProcesses = speakers.map(spk =>
            startLiveRTPStream(spk.ip_address, spk.rtp_port)
          );

          headerReceived = true;
          ws.send(JSON.stringify({ status: 'streaming', speakerCount: speakers.length }));
        } catch (err) {
          ws.send(JSON.stringify({ error: 'Invalid header' }));
          ws.close();
        }
        return;
      }

      // Pipe raw PCM binary frames to all ffmpeg processes stdin
      if (Buffer.isBuffer(data)) {
        ffmpegProcesses.forEach(proc => {
          if (proc.stdin && !proc.stdin.destroyed) {
            proc.stdin.write(data);
          }
        });
      }
    });

    ws.on('close', () => {
      console.log('🔴 WebSocket closed — stopping live RTP streams');
      ffmpegProcesses.forEach(proc => {
        try {
          proc.stdin?.end();
          proc.kill('SIGTERM');
        } catch (_) {}
      });
      ffmpegProcesses = [];
    });

    ws.on('error', (err) => {
      console.error('WebSocket error:', err.message);
    });
  });

  console.log('✅ WebSocket server ready at ws://localhost/ws/live-audio');

  const emergencyWss = new WebSocketServer({ server, path: '/ws/emergency' });

  emergencyWss.on('connection', async (ws: WebSocket) => {
    console.log('🚨 EMERGENCY live audio connection established');

    // Resolve all target speakers for school-wide announcement
    const speakers = await resolveTargetSpeakers('school', []);
    console.log(`🔊 Emergency stream targeting all ${speakers.length} active speakers`);

    const ffmpegProcesses = speakers.map(spk =>
      startLiveRTPStream(spk.ip_address, spk.rtp_port)
    );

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
      console.log('🔴 Emergency WebSocket closed — stopping RTP streams');
      ffmpegProcesses.forEach(proc => {
        try {
          proc.stdin?.end();
          proc.kill('SIGTERM');
        } catch (_) {}
      });
    });

    ws.on('error', (err) => {
      console.error('Emergency WebSocket error:', err.message);
    });
  });

  console.log('✅ Emergency WebSocket ready at ws://localhost/ws/emergency');
}
