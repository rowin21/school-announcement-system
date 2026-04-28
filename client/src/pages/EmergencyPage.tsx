import { useState, useEffect, useRef, useCallback } from 'react';
import { API_BASE_URL, WS_BASE_URL } from '../config';
import { 
  ShieldAlert, 
  Mic, 
  MicOff, 
  Plus, 
  Trash2, 
  Edit,
  AlertTriangle,
  Volume2,
  History,
  FileAudio,
  Radio
} from "lucide-react";
import {  useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogFooter,  
  DialogTitle, 
  DialogTrigger 
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

import type { EmergencyAlert } from '../types';

const EmergencyPage = () => {
  const navigate = useNavigate();
  const [emergencies, setEmergencies] = useState<EmergencyAlert[]>([]);
  const [msg, setMsg] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  
  // Recording State
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const fetchEmergencies = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/emergency`);
      const data = await res.json();
      setEmergencies(data);
    } catch (err) {
      console.error('Failed to fetch emergencies:', err);
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      await fetchEmergencies();
    };
    init();
  }, [fetchEmergencies]);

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
    } catch (err: unknown) {
      setMsg({ type: 'error', text: err instanceof Error ? err.message : String(err) });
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
    setUploadFile(null);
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

  const handleSaveEmergency = async () => {
    const activeFile = uploadFile || (audioBlob ? new File([audioBlob], 'recording.wav', { type: 'audio/wav' }) : null);
    if (!activeFile || !newLabel) {
      setMsg({ type: 'error', text: 'Label and audio are required.' });
      return;
    }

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
        setUploadFile(null);
        fetchEmergencies();
      }
    } catch (err: unknown) {
      setMsg({ type: 'error', text: err instanceof Error ? err.message : String(err) });
    }
  };

  const deleteEmergency = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this emergency alert?')) return;
    try {
      await fetch(`${API_BASE_URL}/emergency/${id}`, { method: 'DELETE' });
      fetchEmergencies();
    } catch (err: unknown) {
      setMsg({ type: 'error', text: err instanceof Error ? err.message : String(err) });
    }
  };

  return (
    <div className="space-y-6 md:space-y-10 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="space-y-1">
          <h1 className="text-3xl md:text-4xl font-black tracking-tight flex items-center gap-3">
            <Radio className="h-8 w-8 text-primary animate-pulse" />
            Emergency Hub
          </h1>
          <p className="text-muted-foreground text-sm md:text-base font-medium">Instant school-wide broadcast management.</p>
        </div>
        <div className="w-full md:w-auto">
          {!isBroadcasting ? (
            <Button 
              size="lg" 
              className="w-full md:w-auto bg-slate-900 hover:bg-slate-800 text-white gap-3 h-14 md:h-16 px-8 rounded-2xl shadow-xl transition-all active:scale-95"
              onClick={startLive}
            >
              <Mic className="h-6 w-6" />
              <span className="text-lg font-bold uppercase tracking-wider">Go Live Now</span>
            </Button>
          ) : (
            <Button 
              size="lg" 
              variant="destructive" 
              className="w-full md:w-auto animate-pulse-red gap-3 h-14 md:h-16 px-8 rounded-2xl shadow-xl shadow-destructive/40 transition-all"
              onClick={stopLive}
            >
              <MicOff className="h-6 w-6" />
              <span className="text-lg font-bold uppercase tracking-wider">STOP BROADCAST</span>
            </Button>
          )}
        </div>
      </div>

      {isBroadcasting && (
        <Alert variant="destructive" className="animate-pulse border-2 shadow-2xl bg-destructive/5">
          <AlertTriangle className="h-5 w-5" />
          <AlertTitle className="font-black text-lg">LIVE BROADCAST ACTIVE</AlertTitle>
          <AlertDescription className="font-semibold italic">
            Your microphone is currently being streamed to all school speakers. Speak clearly and concisely.
          </AlertDescription>
        </Alert>
      )}

      {msg && (
        <Alert variant={msg.type === 'error' ? 'destructive' : 'default'} className={cn(
          "animate-in slide-in-from-right-4 duration-300",
          msg.type === 'success' ? 'bg-green-50 border-green-200 text-green-800' : ''
        )}>
          {msg.type === 'error' ? <AlertTriangle className="h-4 w-4" /> : <ShieldAlert className="h-4 w-4 text-green-600" />}
          <AlertTitle className="font-bold">{msg.type === 'error' ? 'Attention' : 'Success'}</AlertTitle>
          <AlertDescription>{msg.text}</AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-8">
        {emergencies.map((e) => (
          <Card key={e.id} className="overflow-hidden border-2 border-slate-100 hover:border-destructive/30 transition-all duration-300 hover:shadow-2xl hover:-translate-y-1 group bg-white dark:bg-slate-900">
            <CardHeader className="bg-destructive/5 space-y-2 pb-6">
              <div className="flex justify-between items-center">
                <Badge variant="destructive" className="uppercase tracking-widest font-black text-[10px] px-3 py-1 shadow-sm">
                  Priority Alert
                </Badge>
                <div className="bg-white dark:bg-slate-800 p-2 rounded-xl shadow-md group-hover:rotate-12 transition-transform">
                  <ShieldAlert className="h-5 w-5 text-destructive" />
                </div>
              </div>
              <CardTitle className="text-xl md:text-2xl font-bold group-hover:text-destructive transition-colors line-clamp-1">{e.label}</CardTitle>
            </CardHeader>
            <CardContent className="pt-6 px-6">
              <div className="flex items-center gap-2 text-[10px] font-bold text-muted-foreground uppercase mb-6 tracking-tight bg-slate-50 dark:bg-slate-800/50 p-2 rounded-lg">
                <History className="h-3 w-3" />
                Configured {new Date(e.created_at).toLocaleDateString()}
              </div>
              <Button 
                variant="destructive" 
                className="w-full h-14 text-lg font-black gap-3 shadow-lg shadow-destructive/20 active:scale-95 transition-all rounded-xl"
                onClick={() => triggerEmergency(e.id)}
              >
                <Volume2 className="h-6 w-6" />
                TRIGGER NOW
              </Button>
            </CardContent>
          </Card>
        ))}

        {emergencies.length === 0 && (
          <Card className="col-span-full border-dashed border-2 py-16 flex flex-col items-center justify-center text-center bg-slate-50/50">
            <div className="bg-white p-6 rounded-full shadow-lg mb-4 ring-8 ring-slate-100">
              <ShieldAlert className="h-12 w-12 text-slate-300" />
            </div>
            <CardTitle className="text-2xl">Library Empty</CardTitle>
            <CardDescription className="max-w-xs mt-2 font-medium">
              You haven't configured any emergency alerts yet. Use the "Add Alert" button below to start building your library.
            </CardDescription>
          </Card>
        )}
      </div>

      <Card className="border-2 shadow-2xl overflow-hidden rounded-2xl">
        <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b bg-slate-50 dark:bg-slate-900/50 gap-4 p-6">
          <div>
            <CardTitle className="text-2xl font-black tracking-tight">Audio Library</CardTitle>
            <CardDescription className="font-medium">Manage pre-recorded emergency protocols.</CardDescription>
          </div>
          <Dialog open={isAdding} onOpenChange={setIsAdding}>
            <DialogTrigger asChild>
              <Button className="w-full sm:w-auto gap-2 px-8 h-12 font-bold rounded-xl shadow-lg">
                <Plus className="h-5 w-5" />
                Add New Alert
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[550px] rounded-3xl p-0 overflow-hidden border-0 shadow-2xl">
              <div className="bg-primary p-8 text-primary-foreground">
                <DialogTitle className="text-2xl font-black">New Emergency Alert</DialogTitle>
                <DialogDescription className="text-primary-foreground/80 mt-1 font-medium">
                  Add a new broadcast option to the emergency hub.
                </DialogDescription>
              </div>
              <div className="grid gap-6 p-8">
                <div className="grid gap-3">
                  <label htmlFor="label" className="text-sm font-black uppercase tracking-widest text-muted-foreground">Alert Name</label>
                  <Input 
                    id="label" 
                    placeholder="e.g. Code Red, Evacuation Order" 
                    value={newLabel} 
                    onChange={e => setNewLabel(e.target.value)}
                    className="h-12 text-lg focus:ring-primary/20"
                  />
                </div>
                
                <div className="space-y-4">
                   <label className="text-sm font-black uppercase tracking-widest text-muted-foreground">Audio Input</label>
                   <div className="grid grid-cols-1 gap-4">
                      <div className={cn(
                        "p-4 rounded-xl border-2 border-dashed transition-all space-y-3",
                        uploadFile ? "border-primary bg-primary/5" : "border-slate-200",
                        isRecording && "opacity-50 grayscale"
                      )}>
                        <p className="text-[10px] font-black uppercase text-muted-foreground">Option 1: Upload WAV</p>
                        <Input 
                          type="file" 
                          accept=".wav" 
                          onChange={(e) => {
                            if(e.target.files?.[0]) {
                              setUploadFile(e.target.files[0]);
                              setAudioBlob(null);
                            }
                          }}
                          className="cursor-pointer file:bg-primary file:text-white file:border-0 file:rounded-md file:text-[10px] file:font-bold h-10"
                        />
                      </div>

                      <div className={cn(
                        "p-4 rounded-xl border-2 border-dashed transition-all space-y-3",
                        audioBlob ? "border-primary bg-primary/5" : "border-slate-200",
                        uploadFile && "opacity-50 grayscale"
                      )}>
                        <p className="text-[10px] font-black uppercase text-muted-foreground">Option 2: Record Voice</p>
                        {!isRecording ? (
                          <Button 
                            variant="outline" 
                            className="w-full gap-2 border-slate-200 hover:border-destructive hover:text-destructive"
                            onClick={startRecording}
                          >
                            <Mic className="h-4 w-4" />
                            Start Recording
                          </Button>
                        ) : (
                          <Button 
                            variant="destructive" 
                            className="w-full gap-2 animate-pulse"
                            onClick={stopRecording}
                          >
                            <MicOff className="h-4 w-4" />
                            Stop Recording
                          </Button>
                        )}
                      </div>
                   </div>
                </div>

                {(audioUrl || uploadFile) && (
                  <div className="p-4 bg-slate-50 rounded-xl border space-y-3 animate-in zoom-in-95">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">Input Preview</p>
                    {audioUrl && <audio src={audioUrl} controls className="w-full h-10" />}
                    {uploadFile && <p className="text-sm font-semibold truncate flex items-center gap-2"><FileAudio className="h-4 w-4 text-primary" /> {uploadFile.name}</p>}
                  </div>
                )}
              </div>
              <DialogFooter className="bg-slate-50 p-6 border-t flex flex-col sm:flex-row gap-3">
                <Button variant="ghost" onClick={() => setIsAdding(false)} className="flex-1">Cancel</Button>
                <Button onClick={handleSaveEmergency} className="flex-1 h-12 font-bold shadow-lg shadow-primary/20">Create Alert</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-slate-50 dark:bg-slate-900/50">
                <TableRow>
                  <TableHead className="w-[300px] pl-6 font-black uppercase tracking-tighter text-xs">Alert Identity</TableHead>
                  <TableHead className="hidden md:table-cell font-black uppercase tracking-tighter text-xs">Creation Timeline</TableHead>
                  <TableHead className="text-right pr-6 font-black uppercase tracking-tighter text-xs">Management</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {emergencies.map((e) => (
                  <TableRow key={e.id} className="group hover:bg-slate-50 transition-colors">
                    <TableCell className="font-bold pl-6">
                      <div className="flex items-center gap-4">
                        <div className="p-2.5 rounded-xl bg-destructive/10 group-hover:scale-110 transition-transform">
                          <Volume2 className="h-5 w-5 text-destructive" />
                        </div>
                        <span className="text-base tracking-tight">{e.label}</span>
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-muted-foreground font-medium italic">
                      {new Date(e.created_at).toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right pr-6">
                      <div className="flex justify-end gap-1">
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-10 w-10 text-muted-foreground hover:text-primary hover:bg-primary/10 transition-all"
                          onClick={() => navigate(`/emergency/edit/${e.id}`)}
                        >
                          <Edit className="h-5 w-5" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-10 w-10 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all"
                          onClick={() => deleteEmergency(e.id)}
                        >
                          <Trash2 className="h-5 w-5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {emergencies.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center py-16 text-muted-foreground font-bold">
                      <History className="h-10 w-10 mx-auto mb-3 opacity-20" />
                      No protocol history found
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default EmergencyPage;
