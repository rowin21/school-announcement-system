import React, { useState, useEffect, useRef } from 'react';
import ZoneSelector from '../components/ZoneSelector';
import { API_BASE_URL, WS_BASE_URL } from '../config';

const DashboardPage = () => {
  const [activeTab, setActiveTab] = useState<'live' | 'record' | 'schedule'>('live');
  const [selection, setSelection] = useState<{ targetType: string, targetIds: number[] }>({ targetType: 'school', targetIds: [] });
  const [msg, setMsg] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  // Live Tab State
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Record Tab State
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  // Schedule Tab State
  const [scheduledAt, setScheduledAt] = useState('');
  const [clips, setClips] = useState<any[]>([]);
  const [selectedClipId, setSelectedClipId] = useState<number | ''>('');
  const [upcoming, setUpcoming] = useState<any[]>([]);

  useEffect(() => {
    if (activeTab === 'schedule') {
      fetchClips();
      fetchUpcoming();
    }
  }, [activeTab]);

  const fetchClips = async () => {
    const res = await fetch(`${API_BASE_URL}/audio/clips`);
    setClips(await res.json());
  };

  const fetchUpcoming = async () => {
    const res = await fetch(`${API_BASE_URL}/announcements`);
    const data = await res.json();
    setUpcoming(data.filter((a: any) => a.status === 'pending' && a.mode === 'scheduled'));
  };

  const startLive = async () => {
    setMsg(null);
    try {
      // Create announcement record
      const annRes = await fetch(`${API_BASE_URL}/announcements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...selection, mode: 'live' })
      });
      const { id: announcementId } = await annRes.json();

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

      const ws = new WebSocket(`${WS_BASE_URL}/ws/live-audio`);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log('✅ WebSocket connected to:', ws.url);
        // Send header
        const header = JSON.stringify(selection);
        console.log('📤 Sending header:', header);
        ws.send(header);
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.status === 'streaming') {
            console.log(`🚀 Server ready! Streaming to ${data.speakerCount} speakers.`);
            setIsBroadcasting(true);
            
            // Now that server is ready, start sending audio
            pcmNode.port.onmessage = (msgEvent) => {
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(msgEvent.data);
              }
            };
            source.connect(pcmNode);
          } else if (data.error) {
            setMsg({ type: 'error', text: `Server error: ${data.error}` });
            stopLive();
          }
        } catch (err) {
          console.warn('Non-JSON message from server:', event.data);
        }
      };

      ws.onclose = (event) => {
        console.log('🔴 WebSocket closed:', event.code, event.reason);
        stopLive();
      };
      ws.onerror = (err) => {
        console.error('❌ WebSocket error object:', err);
        setMsg({ type: 'error', text: 'WebSocket error. Check browser console.' });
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

  const sendRecorded = async () => {
    if (!audioBlob) return;
    setMsg(null);
    try {
      const formData = new FormData();
      formData.append('audio', audioBlob, 'recording.wav');
      formData.append('label', `Recording ${new Date().toLocaleString()}`);
      
      const uploadRes = await fetch(`${API_BASE_URL}/audio/upload`, {
        method: 'POST',
        body: formData
      });
      const clip = await uploadRes.json();

      const annRes = await fetch(`${API_BASE_URL}/announcements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...selection, audio_clip_id: clip.id, mode: 'recorded' })
      });
      const ann = await annRes.json();

      await fetch(`${API_BASE_URL}/announcements/${ann.id}/dispatch`, { method: 'POST' });
      setMsg({ type: 'success', text: 'Recording sent successfully!' });
      setAudioBlob(null);
      setAudioUrl(null);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const scheduleAnnouncement = async () => {
    if (!selectedClipId || !scheduledAt) return;
    setMsg(null);
    try {
      await fetch(`${API_BASE_URL}/announcements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          ...selection, 
          audio_clip_id: selectedClipId, 
          mode: 'scheduled', 
          scheduled_at: scheduledAt 
        })
      });
      setMsg({ type: 'success', text: 'Announcement scheduled!' });
      fetchUpcoming();
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '300px 1fr', gap: '30px' }}>
      <ZoneSelector onSelectionChange={setSelection} />
      
      <div>
        <div style={{ display: 'flex', gap: '8px', marginBottom: '24px', background: 'var(--bg-secondary)', padding: '6px', borderRadius: '12px' }}>
          <TabButton active={activeTab === 'live'} onClick={() => setActiveTab('live')} label="Live Broadcast" icon="🎙️" />
          <TabButton active={activeTab === 'record'} onClick={() => setActiveTab('record')} label="Record & Play" icon="⏺️" />
          <TabButton active={activeTab === 'schedule'} onClick={() => setActiveTab('schedule')} label="Scheduler" icon="📅" />
        </div>

        {msg && <div className={msg.type === 'error' ? 'error-msg' : 'success-msg'}>{msg.text}</div>}

        <div className="card" style={{ minHeight: '400px' }}>
          {activeTab === 'live' && (
            <div style={{ textAlign: 'center', paddingTop: '40px' }}>
              {!isBroadcasting ? (
                <button className="btn-primary" style={{ height: '120px', width: '120px', borderRadius: '60px' }} onClick={startLive}>
                  START
                </button>
              ) : (
                <div>
                  <div style={{ color: 'var(--danger)', fontWeight: 'bold', marginBottom: '20px' }}>🎙️ BROADCASTING LIVE</div>
                  <button className="btn-danger" onClick={stopLive}>STOP BROADCAST</button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'record' && (
            <div style={{ textAlign: 'center', paddingTop: '40px' }}>
              {!isRecording ? (
                <button className="btn-primary" onClick={startRecording}>🔴 Start Recording</button>
              ) : (
                <button className="btn-danger" onClick={stopRecording}>⏹️ Stop Recording</button>
              )}
              
              {audioUrl && (
                <div style={{ marginTop: '30px' }}>
                  <audio src={audioUrl} controls style={{ marginBottom: '20px' }} />
                  <br />
                  <button className="btn-success" onClick={sendRecorded} style={{ background: 'var(--success)', color: 'white' }}>
                    🚀 Send Recording Now
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'schedule' && (
            <div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '400px' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '4px' }}>Date & Time</label>
                  <input type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
                </div>
                <div>
                  <label style={{ display: 'block', marginBottom: '4px' }}>Audio Clip</label>
                  <select value={selectedClipId} onChange={(e) => setSelectedClipId(Number(e.target.value))}>
                    <option value="">Select a clip...</option>
                    {clips.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                  </select>
                </div>
                <button className="btn-primary" onClick={scheduleAnnouncement}>Schedule Announcement</button>
              </div>

              <div style={{ marginTop: '40px' }}>
                <h4 className="heading-m">Upcoming Scheduled Announcements</h4>
                <table style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid var(--border)' }}>
                      <th style={{ padding: '12px' }}>Time</th>
                      <th style={{ padding: '12px' }}>Target</th>
                    </tr>
                  </thead>
                  <tbody>
                    {upcoming.map(u => (
                      <tr key={u.id} style={{ borderBottom: '1px solid var(--border)' }}>
                        <td style={{ padding: '12px' }}>{new Date(u.scheduled_at).toLocaleString()}</td>
                        <td style={{ padding: '12px' }}>{u.target_type}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const TabButton = ({ active, onClick, label, icon }: any) => (
  <button 
    onClick={onClick}
    style={{
      flex: 1,
      background: active ? 'white' : 'transparent',
      border: 'none',
      borderRadius: '8px',
      padding: '12px 20px',
      fontWeight: '700',
      color: active ? 'var(--primary)' : 'var(--text-secondary)',
      boxShadow: active ? '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)' : 'none',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '10px',
      transition: 'all 0.2s ease',
      cursor: 'pointer'
    }}
  >
    <span style={{ fontSize: '18px' }}>{icon}</span>
    {label}
  </button>
);

export default DashboardPage;
