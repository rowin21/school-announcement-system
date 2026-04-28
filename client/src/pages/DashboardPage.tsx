import { useState, useEffect, useRef, useCallback } from 'react';
import ZoneSelector from '../components/ZoneSelector';
import { API_BASE_URL, WS_BASE_URL } from '../config';
import type { AudioClip, ScheduledAnnouncement } from '../types';
import { 
  Mic, 
  MicOff, 
  Radio, 
  History, 
  Calendar, 
  Square, 
  Send,
  Clock,
  AlertCircle,
  Activity,
  Plus
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";

import { cn } from "@/lib/utils";

const DashboardPage = () => {
  const [activeTab, setActiveTab] = useState<'live' | 'record' | 'schedule'>(() => {
    return (localStorage.getItem('aura_dashboard_tab') as 'live' | 'record' | 'schedule') || 'live';
  });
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
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  const [scheduledAt, setScheduledAt] = useState('');
  const [clips, setClips] = useState<AudioClip[]>([]);
  const [selectedClipId, setSelectedClipId] = useState<number | null>(null);
  const [upcoming, setUpcoming] = useState<ScheduledAnnouncement[]>([]);

  const fetchClips = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/audio/clips`);
      setClips(await res.json());
    } catch (err) {
      console.error('Failed to fetch clips:', err);
    }
  }, []);

  const fetchUpcoming = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/announcements`);
      const data = await res.json();
      setUpcoming(data.filter((a: ScheduledAnnouncement) => a.status === 'pending' && a.mode === 'scheduled'));
    } catch (err) {
      console.error('Failed to fetch upcoming:', err);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('aura_dashboard_tab', activeTab);
    if (activeTab === 'schedule') {
      const init = async () => {
        await Promise.all([fetchClips(), fetchUpcoming()]);
      };
      init();
    }
  }, [activeTab, fetchClips, fetchUpcoming]);

  const startLive = async () => {
    setMsg(null);
    try {
      const annRes = await fetch(`${API_BASE_URL}/announcements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...selection, mode: 'live' })
      });
      await annRes.json();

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
        const header = JSON.stringify(selection);
        ws.send(header);
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.status === 'streaming') {
            setIsBroadcasting(true);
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
        } catch {
          // ignore non-json
        }
      };

      ws.onclose = () => stopLive();
      ws.onerror = () => {
        setMsg({ type: 'error', text: 'WebSocket error. Connection lost.' });
        stopLive();
      };
    } catch (err: unknown) {
      setMsg({ type: 'error', text: err instanceof Error ? err.message : String(err) });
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
    try {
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
    } catch {
      setMsg({ type: 'error', text: 'Microphone access denied.' });
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
  };

  const sendRecorded = async () => {
    const activeFile = uploadFile || (audioBlob ? new File([audioBlob], 'recording.wav', { type: 'audio/wav' }) : null);
    if (!activeFile) return;
    setMsg(null);
    try {
      const formData = new FormData();
      formData.append('audio', activeFile);
      formData.append('label', `Audio ${new Date().toLocaleString()}`);
      
      const uploadRes = await fetch(`${API_BASE_URL}/audio/upload`, {
        method: 'POST',
        body: formData
      });
      const clip = await uploadRes.json();

      await fetch(`${API_BASE_URL}/announcements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...selection, audio_clip_id: clip.id, mode: 'recorded' })
      });

      setMsg({ type: 'success', text: 'Audio dispatched successfully!' });
      setAudioBlob(null);
      setAudioUrl(null);
      setUploadFile(null);
    } catch (err: unknown) {
      setMsg({ type: 'error', text: err instanceof Error ? err.message : String(err) });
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
      setMsg({ type: 'success', text: 'Announcement scheduled successfully!' });
      fetchUpcoming();
    } catch (err: unknown) {
      setMsg({ type: 'error', text: err instanceof Error ? err.message : String(err) });
    }
  };

  return (
    <div className="container mx-auto p-4 md:p-6 lg:p-8 animate-in fade-in duration-500 overflow-x-hidden">
      {/* Dashboard Grid Layout: 40/60 Split */}
      <div className="grid grid-cols-1 lg:grid-cols-10 gap-4 lg:gap-8 items-stretch">
        
        {/* Left Section: Zone Selection (40%) */}
        <aside className="lg:col-span-4 flex flex-col h-full overflow-hidden">
          <div className="space-y-1 mb-4 lg:mb-6 shrink-0">
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
              <Radio className="h-6 w-6 md:h-7 md:w-7 text-primary" />
              Broadcasting
            </h1>
            <p className="text-muted-foreground text-xs md:text-sm font-medium">Configure target zones and relay settings.</p>
          </div>
          
          <div className="flex-1">
            <ZoneSelector onSelectionChange={setSelection} />
          </div>
        </aside>
        
        {/* Right Section: Core Controls (60%) */}
        <main className="lg:col-span-6 flex flex-col h-full overflow-hidden">
          <Tabs 
            defaultValue="live" 
            value={activeTab} 
            onValueChange={(v) => setActiveTab(v as 'live' | 'record' | 'schedule')}
            className="w-full flex-1 flex flex-col"
          >
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b pb-4 lg:pb-6 shrink-0">
              <div className="space-y-1">
                <h2 className="text-xl md:text-2xl font-bold tracking-tight">Control Center</h2>
                <p className="text-xs md:text-sm text-muted-foreground font-medium italic">Execute and schedule communications.</p>
              </div>

              <div className="p-1 bg-slate-100 dark:bg-slate-900 rounded-xl border w-full sm:w-auto">
                <TabsList className="bg-transparent border-none p-0 h-auto w-full flex">
                  <TabsTrigger 
                    value="live" 
                    className="flex-1 sm:flex-none rounded-lg px-3 sm:px-6 py-2 font-bold data-[state=active]:bg-white dark:data-[state=active]:bg-slate-800 data-[state=active]:shadow-sm transition-all text-xs sm:text-sm"
                  >
                    LIVE
                  </TabsTrigger>
                  <TabsTrigger 
                    value="record" 
                    className="flex-1 sm:flex-none rounded-lg px-3 sm:px-6 py-2 font-bold data-[state=active]:bg-white dark:data-[state=active]:bg-slate-800 data-[state=active]:shadow-sm transition-all text-xs sm:text-sm"
                  >
                    VOICE
                  </TabsTrigger>
                  <TabsTrigger 
                    value="schedule" 
                    className="flex-1 sm:flex-none rounded-lg px-3 sm:px-6 py-2 font-bold data-[state=active]:bg-white dark:data-[state=active]:bg-slate-800 data-[state=active]:shadow-sm transition-all text-xs sm:text-sm"
                  >
                    TASK
                  </TabsTrigger>
                </TabsList>
              </div>
            </div>

            <div className="flex-1 mt-6">
              {msg && (
                <Alert variant={msg.type === 'error' ? 'destructive' : 'default'} className={cn(
                  "rounded-xl border-2 animate-in slide-in-from-top-4 duration-500 shadow-lg mb-6",
                  msg.type === 'success' && "bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/20 dark:border-emerald-500/30 dark:text-emerald-400"
                )}>
                  <div className="flex items-center gap-4">
                    <AlertCircle className="h-5 w-5" />
                    <div>
                      <AlertTitle className="font-bold text-sm uppercase tracking-wider">{msg.type === 'error' ? 'Operational Failure' : 'Success Protocol'}</AlertTitle>
                      <AlertDescription className="text-sm font-medium opacity-90">{msg.text}</AlertDescription>
                    </div>
                  </div>
                </Alert>
              )}

              {/* Tab Contents */}
              <TabsContent value="live" className="mt-0 h-full focus-visible:outline-none">
                <Card className="border-2 border-slate-100 shadow-sm overflow-hidden rounded-3xl h-full">
                  <CardContent className="p-6 md:p-12 flex flex-col items-center justify-center text-center space-y-8 min-h-[350px] md:min-h-[450px] h-full">
                    {!isBroadcasting ? (
                      <>
                        <div className="h-24 w-24 rounded-full bg-slate-50 dark:bg-slate-900 flex items-center justify-center shadow-inner">
                          <Radio className="h-10 w-10 text-slate-300" />
                        </div>
                        <div className="space-y-2">
                          <h3 className="text-2xl font-bold tracking-tight">Stream Ready</h3>
                          <p className="text-sm text-muted-foreground font-medium max-w-[320px]">Click the button below to start a live audio broadcast to your selected targets.</p>
                        </div>
                        <Button 
                          size="lg"
                          onClick={startLive}
                          className="h-16 md:h-20 w-full md:w-auto px-8 md:px-12 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-base md:text-lg shadow-2xl transition-all active:scale-95"
                        >
                          <Mic className="h-5 w-5 md:h-6 md:w-6 mr-3" />
                          START LIVE BROADCAST
                        </Button>
                      </>
                    ) : (
                      <>
                        <div className="space-y-6">
                          <div className="flex items-center gap-3 bg-red-500 text-white px-8 py-3 rounded-full font-bold tracking-widest text-xs uppercase animate-pulse shadow-xl shadow-red-200">
                            <div className="h-2 w-2 rounded-full bg-white animate-ping" />
                            Broadcasting Live
                          </div>
                          
                          <div className="flex items-end gap-1.5 h-16">
                            {[...Array(16)].map((_, i) => (
                              <div 
                                key={i} 
                                className="w-2 bg-red-500 rounded-full animate-wave" 
                                style={{ 
                                  animationDelay: `${i * 0.1}s`,
                                  height: `${40 + (i % 4) * 15}%` // Deterministic height
                                }} 
                              />
                            ))}
                          </div>

                          <Button 
                            variant="destructive" 
                            size="lg"
                            onClick={stopLive}
                            className="h-16 md:h-20 w-full md:w-auto px-8 md:px-12 rounded-2xl text-base md:text-lg font-bold shadow-2xl shadow-red-100 transition-all hover:bg-red-600"
                          >
                            <MicOff className="h-5 w-5 md:h-6 md:w-6 mr-3" />
                            END TRANSMISSION
                          </Button>
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="record" className="mt-0 focus-visible:outline-none">
              <Card className="border-2 border-slate-100 shadow-sm rounded-3xl overflow-hidden min-h-[450px]">
                <CardContent className="p-8 md:p-12 flex flex-col items-center space-y-10">
                  <div className="text-center space-y-2">
                    <h3 className="text-2xl font-bold tracking-tight">Voice Studio</h3>
                    <p className="text-sm text-muted-foreground font-medium italic">Capture or upload audio for immediate dispatch.</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full max-w-2xl">
                    {/* Option 1: Record */}
                    <div className={cn(
                      "p-8 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center space-y-4 transition-all",
                      isRecording ? "border-red-500 bg-red-50" : "border-slate-200"
                    )}>
                      <Label className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Voice Capture</Label>
                      {!isRecording ? (
                        <Button 
                          onClick={startRecording}
                          className="h-20 w-20 rounded-full bg-slate-900 shadow-xl flex items-center justify-center hover:bg-slate-800 transition-all"
                        >
                          <Mic className="h-6 w-6 text-white" />
                        </Button>
                      ) : (
                        <Button 
                          variant="destructive" 
                          onClick={stopRecording}
                          className="h-20 w-20 rounded-full animate-pulse flex items-center justify-center shadow-xl"
                        >
                          <Square className="h-6 w-6 fill-white" />
                        </Button>
                      )}
                      <span className="text-xs font-bold">{isRecording ? "Capturing..." : "Start Mic"}</span>
                    </div>

                    {/* Option 2: Upload */}
                    <div className={cn(
                      "p-8 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center space-y-4 transition-all",
                      uploadFile ? "border-indigo-500 bg-indigo-50" : "border-slate-200"
                    )}>
                      <Label className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">File Upload</Label>
                      <label className="cursor-pointer h-20 w-20 rounded-full bg-slate-100 flex items-center justify-center hover:bg-slate-200 transition-all shadow-inner">
                        <Send className="h-6 w-6 text-slate-400" />
                        <input 
                          type="file" 
                          accept=".wav,.mp3" 
                          className="hidden" 
                          onChange={(e) => {
                            if (e.target.files?.[0]) {
                              setUploadFile(e.target.files[0]);
                              setAudioBlob(null);
                              setAudioUrl(null);
                            }
                          }}
                        />
                      </label>
                      <span className="text-xs font-bold truncate max-w-[120px]">{uploadFile ? uploadFile.name : "Select WAV/MP3"}</span>
                    </div>
                  </div>

                  {(audioUrl || uploadFile) && (
                    <div className="w-full max-w-sm p-6 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border-2 border-slate-100 space-y-6 animate-in zoom-in-95">
                      {audioUrl && (
                        <div className="space-y-2">
                          <Label className="font-bold text-[10px] uppercase tracking-widest opacity-50">Preview Recording</Label>
                          <audio src={audioUrl} controls className="w-full h-10 brightness-95" />
                        </div>
                      )}
                      <Button 
                        onClick={sendRecorded}
                        className="w-full h-16 bg-slate-900 hover:bg-emerald-600 text-white font-bold text-lg gap-3 rounded-xl shadow-xl transition-all active:scale-95 group"
                      >
                        <Send className="h-5 w-5 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
                        Dispatch Audio Now
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

              <TabsContent value="schedule" className="mt-0 focus-visible:outline-none">
                <Card className="border-2 border-slate-100 shadow-sm rounded-3xl overflow-hidden min-h-[500px]">
                  <CardHeader className="p-6 md:p-8 pb-4 border-b bg-slate-50 dark:bg-slate-900/50">
                    <CardTitle className="text-xl font-bold">New Task Setup</CardTitle>
                    <CardDescription className="font-medium text-xs uppercase tracking-widest text-primary mt-1">Configure automation trigger</CardDescription>
                  </CardHeader>
                  <CardContent className="p-6 md:p-8 space-y-8">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
                      <div className="space-y-6">
                        <div className="space-y-4">
                          <Label className="font-bold uppercase tracking-widest text-[10px] text-muted-foreground">Broadcast Time</Label>
                          <div className="relative group">
                            <Clock className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                            <Input 
                              type="datetime-local" 
                              value={scheduledAt} 
                              onChange={(e) => setScheduledAt(e.target.value)}
                              className="pl-12 h-14 font-bold rounded-xl border-2 focus:border-primary transition-all bg-white"
                            />
                          </div>
                        </div>
                        
                        <div className="space-y-4">
                          <div className="flex items-center justify-between">
                            <Label className="font-bold uppercase tracking-widest text-[10px] text-muted-foreground">Audio Asset</Label>
                            <div className="flex gap-2">
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                className="h-6 text-[9px] font-black uppercase px-2 hover:bg-slate-100"
                                onClick={() => setActiveTab('record')}
                              >
                                <Plus className="h-3 w-3 mr-1" /> New
                              </Button>
                            </div>
                          </div>
                          <Select value={selectedClipId ? String(selectedClipId) : ""} onValueChange={(v) => setSelectedClipId(Number(v))}>
                            <SelectTrigger className="h-14 font-bold rounded-xl border-2 bg-white px-6">
                              <SelectValue placeholder="Select audio file..." />
                            </SelectTrigger>
                            <SelectContent className="rounded-xl">
                              {clips.map(c => (
                                <SelectItem key={c.id} value={String(c.id)} className="py-3 font-medium">
                                  {c.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div className="bg-slate-50 dark:bg-slate-800/50 p-6 md:p-8 rounded-2xl border border-slate-100 flex flex-col justify-center text-center space-y-4 h-full min-h-[200px]">
                        <div className="h-12 w-12 bg-white dark:bg-slate-900 rounded-full flex items-center justify-center mx-auto shadow-sm">
                          <Activity className="h-6 w-6 text-slate-300" />
                        </div>
                        <div className="space-y-1">
                          <h4 className="font-bold text-base">Scheduling Protocol</h4>
                          <p className="text-[11px] text-muted-foreground font-medium leading-relaxed">
                            Select a target date and time. The system will automatically relay the selected audio to all active destinations in your broadcast scope.
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="pt-4 pb-2">
                      <Button 
                        onClick={scheduleAnnouncement}
                        className="w-full h-16 rounded-xl font-bold text-lg gap-3 bg-slate-900 hover:bg-slate-800 shadow-xl transition-all shadow-primary/10"
                      >
                        <Calendar className="h-6 w-6" />
                        COMMIT TO SCHEDULE
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </div>
          </Tabs>
        </main>
      </div>

      {/* Conditional Task Matrix Section */}
      {activeTab === 'schedule' && (
        <div className="mt-6 md:mt-8 animate-in slide-in-from-bottom-8 duration-700">
          <Card className="border-2 border-slate-100 shadow-sm rounded-3xl overflow-hidden">
            <CardHeader className="p-6 md:p-8 pb-4 border-b bg-slate-50 dark:bg-slate-900/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <CardTitle className="text-xl font-bold">Upcoming Matrix</CardTitle>
                <CardDescription className="text-xs font-medium text-muted-foreground mt-1 tracking-wider uppercase">Pending Automated Broadcasts</CardDescription>
              </div>
              <Badge className="bg-slate-900 text-white rounded-lg px-3 py-1 font-bold">{upcoming.length} Pending</Badge>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <Table className="min-w-[600px] lg:min-w-full">
                <TableHeader className="bg-slate-50/50">
                  <TableRow className="border-none">
                    <TableHead className="font-bold uppercase text-[10px] tracking-widest pl-8 py-4">Time Horizon</TableHead>
                    <TableHead className="font-bold uppercase text-[10px] tracking-widest text-center py-4">Target Vector</TableHead>
                    <TableHead className="font-bold uppercase text-[10px] tracking-widest text-right pr-8 py-4">State</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {upcoming.map(u => (
                    <TableRow key={u.id} className="border-b border-slate-50 last:border-0 group hover:bg-slate-50/80 transition-colors">
                      <TableCell className="pl-8 py-6">
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-900 dark:text-slate-100">{new Date(u.scheduled_at).toLocaleDateString()}</span>
                          <span className="text-[10px] font-bold text-muted-foreground uppercase">{new Date(u.scheduled_at).toLocaleTimeString()}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-center py-6">
                        <Badge variant="outline" className="font-bold text-[10px] uppercase border-slate-200">
                          {u.target_type}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right pr-8 py-6">
                        <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-slate-100 dark:bg-slate-800 rounded-full text-[10px] font-bold text-slate-600">
                          <div className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                          QUEUED
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {upcoming.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center py-24 text-muted-foreground font-bold italic opacity-40">
                        <History className="h-10 w-10 mx-auto mb-4" />
                        No tasks in queue
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};

export default DashboardPage;
