import React, { useState, useEffect, useRef } from 'react';
import { API_BASE_URL, WS_BASE_URL } from '../config';

const EmergencyPage = () => {
  const [emergencies, setEmergencies] = useState<any[]>([]);
  const [msg, setMsg] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  
  // Recording State
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    fetchEmergencies();
  }, []);

  const fetchEmergencies = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/emergency`);
      const data = await res.json();
      setEmergencies(data);
    } catch (err) {
      console.error(err);
    }
  };

  const triggerEmergency = async (id: number) => {
    setMsg(null);
    try {
      const res = await fetch(`${API_BASE_URL}/emergency/trigger/${id}`, {
        method: 'POST'
      });
      if (res.ok) {
        setMsg({ type: 'success', text: `Emergency triggered school-wide.` });
      } else {
        const data = await res.json();
        setMsg({ type: 'error', text: data.error || 'Failed to trigger.' });
      }
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const startLive = async () => {
    setMsg(null);
    try {
      const res = await fetch(`${API_BASE_URL}/emergency/trigger-live`, {
        method: 'POST'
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

  const startRecording = async () => {
    setAudioBlob(null);
    setAudioUrl(null);
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const recorder = new MediaRecorder(stream);
    mediaRecorderRef.current = recorder;
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => chunks.push(e.data);
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: 'audio/wav' });
      setAudioBlob(blob);
      setAudioUrl(URL.createObjectURL(blob));
      stream.getTracks().forEach(t => t.stop());
    };
    recorder.start();
    setIsRecording(true);
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
  };

  const handleSaveEmergency = async (file?: File) => {
    const activeFile = file || (audioBlob ? new File([audioBlob], 'recording.wav', { type: 'audio/wav' }) : null);
    if (!activeFile || !newLabel) return;

    const formData = new FormData();
    formData.append('audio', activeFile);
    formData.append('label', newLabel);

    try {
      const res = await fetch(`${API_BASE_URL}/emergency`, {
        method: 'POST',
        body: formData
      });
      if (res.ok) {
        setMsg({ type: 'success', text: `Emergency alert added successfully.` });
        setIsAdding(false);
        setNewLabel('');
        setAudioBlob(null);
        setAudioUrl(null);
        fetchEmergencies();
      }
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const deleteEmergency = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this emergency alert?')) return;
    try {
      await fetch(`${API_BASE_URL}/emergency/${id}`, { method: 'DELETE' });
      fetchEmergencies();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  return (
    <div style={{ maxWidth: '800px' }}>
      <h2 className="heading-l">Emergency Controls</h2>
      
      {msg && <div className={msg.type === 'error' ? 'error-msg' : 'success-msg'}>{msg.text}</div>}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', marginBottom: '40px' }}>
        {emergencies.map(e => (
          <button 
            key={e.id}
            className="btn-danger" 
            style={{ height: '80px', fontSize: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '15px' }}
            onClick={() => triggerEmergency(e.id)}
          >
            <span style={{ fontSize: '30px' }}>🚨</span>
            <span>{e.label}</span>
          </button>
        ))}
        
        {emergencies.length === 0 && <p style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>No emergency alerts configured. Add one below.</p>}

        <div style={{ borderTop: '2px dashed var(--border)', margin: '20px 0' }}></div>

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
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <h3 className="heading-m" style={{ margin: 0 }}>Emergency Audio Library</h3>
          <button className="btn-primary" onClick={() => setIsAdding(!isAdding)}>
            {isAdding ? 'Cancel' : '+ Add Alert'}
          </button>
        </div>

        {isAdding && (
          <div style={{ background: 'var(--bg-secondary)', padding: '20px', borderRadius: '12px', marginBottom: '20px', border: '1px solid var(--border)' }}>
            <h4 className="heading-s" style={{ marginTop: 0 }}>New Emergency Alert</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
              <input 
                placeholder="Alert Label (e.g. Fire Alarm, Earthquake)" 
                value={newLabel} 
                onChange={e => setNewLabel(e.target.value)}
                required
              />
              
              <div style={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
                <div style={{ flex: 1 }}>
                  <p style={{ margin: '0 0 8px 0', fontSize: '14px', fontWeight: '600' }}>Option 1: Upload File</p>
                  <input type="file" accept=".wav" onChange={(e) => e.target.files?.[0] && handleSaveEmergency(e.target.files[0])} />
                </div>
                
                <div style={{ flex: 1, borderLeft: '1px solid var(--border)', paddingLeft: '20px' }}>
                  <p style={{ margin: '0 0 8px 0', fontSize: '14px', fontWeight: '600' }}>Option 2: Record Voice</p>
                  {!isRecording ? (
                    <button className="btn-outline" onClick={startRecording} style={{ color: 'var(--danger)', borderColor: 'var(--danger)' }}>🔴 Start Recording</button>
                  ) : (
                    <button className="btn-danger" onClick={stopRecording}>⏹️ Stop Recording</button>
                  )}
                  {audioUrl && (
                    <div style={{ marginTop: '10px' }}>
                      <audio src={audioUrl} controls style={{ width: '100%', height: '35px' }} />
                      <button className="btn-success" onClick={() => handleSaveEmergency()} style={{ marginTop: '10px', width: '100%' }}>Save Recording</button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        <table style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '2px solid var(--border)', color: 'var(--text-secondary)', fontSize: '14px' }}>
              <th style={{ padding: '12px' }}>Label</th>
              <th style={{ padding: '12px' }}>Created At</th>
              <th style={{ padding: '12px' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {emergencies.map(e => (
              <tr key={e.id} style={{ borderBottom: '1px solid var(--border)' }}>
                <td style={{ padding: '12px', fontWeight: '600' }}>{e.label}</td>
                <td style={{ padding: '12px', fontSize: '14px' }}>{new Date(e.created_at).toLocaleString()}</td>
                <td style={{ padding: '12px' }}>
                  <button className="btn-outline" style={{ color: 'var(--danger)', padding: '4px 10px' }} onClick={() => deleteEmergency(e.id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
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
