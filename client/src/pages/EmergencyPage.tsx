import React, { useState, useEffect, useRef } from 'react';
import { API_BASE_URL, WS_BASE_URL } from '../config';

const EmergencyPage = () => {
  const [status, setStatus] = useState<{ E1: boolean, E2: boolean }>({ E1: false, E2: false });
  const [msg, setMsg] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    fetchStatus();
  }, []);

  const fetchStatus = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/emergency/status`);
      const data = await res.json();
      setStatus(data);
    } catch (err) {
      console.error(err);
    }
  };

  const triggerSiren = async (type: 'E1' | 'E2') => {
    setMsg(null);
    try {
      const res = await fetch(`${API_BASE_URL}/emergency/trigger`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type })
      });
      const data = await res.json();
      if (data.status === 'no_file') {
        setMsg({ type: 'error', text: `No audio uploaded for ${type} yet.` });
      } else {
        setMsg({ type: 'success', text: `Emergency ${type} triggered school-wide.` });
      }
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const startLive = async () => {
    setMsg(null);
    try {
      const res = await fetch(`${API_BASE_URL}/emergency/trigger`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'live' })
      });
      const { wsUrl } = await res.json();

      const stream = await navigator.mediaDevices.getUserMedia({ audio: { 
        sampleRate: 16000,
        channelCount: 1,
        echoCancellation: true
      }});
      streamRef.current = stream;

      const audioCtx = new AudioContext({ sampleRate: 16000 });
      audioCtxRef.current = audioCtx;
      await audioCtx.audioWorklet.addModule('/worklets/pcm-processor.js');
      
      const source = audioCtx.createMediaStreamSource(stream);
      const pcmNode = new AudioWorkletNode(audioCtx, 'pcm-processor');

      const ws = new WebSocket(`${WS_BASE_URL}${wsUrl}`);
      wsRef.current = ws;

      ws.onopen = () => {
        setIsBroadcasting(true);
        pcmNode.port.onmessage = (event) => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(event.data);
          }
        };
        source.connect(pcmNode);
      };

      ws.onclose = () => stopLive();
      ws.onerror = () => {
        setMsg({ type: 'error', text: 'WebSocket connection failed.' });
        stopLive();
      };

    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const stopLive = () => {
    setIsBroadcasting(false);
    wsRef.current?.close();
    streamRef.current?.getTracks().forEach(t => t.stop());
    audioCtxRef.current?.close();
  };

  const handleUpload = async (slot: 'E1' | 'E2', file: File) => {
    const formData = new FormData();
    formData.append('audio', file);
    try {
      const res = await fetch(`${API_BASE_URL}/emergency/upload?slot=${slot}`, {
        method: 'POST',
        body: formData
      });
      if (res.ok) {
        setMsg({ type: 'success', text: `${slot} audio uploaded successfully.` });
        fetchStatus();
      }
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  return (
    <div style={{ maxWidth: '800px' }}>
      <h2 className="heading-l">Emergency Controls</h2>
      
      {msg && <div className={msg.type === 'error' ? 'error-msg' : 'success-msg'}>{msg.text}</div>}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', marginBottom: '40px' }}>
        <button 
          className="btn-danger" 
          style={{ height: '80px', fontSize: '20px' }}
          onClick={() => triggerSiren('E1')}
        >
          🔴 Play Emergency Alert 1
        </button>
        <button 
          className="btn-danger" 
          style={{ height: '80px', fontSize: '20px' }}
          onClick={() => triggerSiren('E2')}
        >
          🔴 Play Emergency Alert 2
        </button>
        
        {!isBroadcasting ? (
          <button 
            className="btn-primary" 
            style={{ height: '80px', fontSize: '20px', backgroundColor: '#4b5563' }}
            onClick={startLive}
          >
            🎙️ Go Live School-Wide
          </button>
        ) : (
          <div style={{ 
            height: '80px', 
            background: 'var(--danger)', 
            borderRadius: '80px', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'space-between',
            padding: '0 30px',
            color: 'white',
            fontWeight: '700',
            animation: 'pulse 1.5s infinite'
          }}>
            <span>LIVE BROADCASTING...</span>
            <button className="btn-outline" style={{ background: 'white', color: 'var(--danger)' }} onClick={stopLive}>STOP</button>
          </div>
        )}
      </div>

      <div className="card">
        <h3 className="heading-m">Audio Management</h3>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
          <div>
            <p style={{ marginBottom: '8px', fontWeight: '500' }}>Slot E1: {status.E1 ? '✅ Ready' : '❌ Missing'}</p>
            <input type="file" accept=".wav" onChange={(e) => e.target.files?.[0] && handleUpload('E1', e.target.files[0])} />
          </div>
          <div>
            <p style={{ marginBottom: '8px', fontWeight: '500' }}>Slot E2: {status.E2 ? '✅ Ready' : '❌ Missing'}</p>
            <input type="file" accept=".wav" onChange={(e) => e.target.files?.[0] && handleUpload('E2', e.target.files[0])} />
          </div>
        </div>
      </div>

      <style>{`
        @keyframes pulse {
          0% { opacity: 1; }
          50% { opacity: 0.7; }
          100% { opacity: 1; }
        }
      `}</style>
    </div>
  );
};

export default EmergencyPage;
