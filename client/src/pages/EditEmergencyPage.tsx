import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../config';
import { 
  ShieldAlert, 
  Mic, 
  MicOff, 
  Save, 
  ArrowLeft,
  FileAudio,
  Upload,
  AlertTriangle,
  CheckCircle2,
  XCircle
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const EditEmergencyPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  
  const [label, setLabel] = useState('');
  const [currentFilename, setCurrentFilename] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  
  // Recording/Upload State
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const [newFile, setNewFile] = useState<File | null>(null);

  useEffect(() => {
    const init = async () => {
      const fetchEmergency = async () => {
        try {
          const res = await fetch(`${API_BASE_URL}/emergency/${id}`);
          if (!res.ok) throw new Error('Alert not found');
          const data = await res.json();
          setLabel(data.label);
          setCurrentFilename(data.filename);
        } catch (err: unknown) {
          setMsg({ type: 'error', text: err instanceof Error ? err.message : String(err) });
        } finally {
          setIsLoading(false);
        }
      };
      await fetchEmergency();
    };
    init();
  }, [id]);

  const startRecording = async () => {
    // Constraint: Clear file if recording starts
    setNewFile(null);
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

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      // Constraint: Clear recording if file is chosen
      setAudioBlob(null);
      setAudioUrl(null);
      setNewFile(e.target.files[0]);
    }
  };

  const clearNewAudio = () => {
    setNewFile(null);
    setAudioBlob(null);
    setAudioUrl(null);
  };

  const handleUpdate = async () => {
    if (!label) {
      setMsg({ type: 'error', text: 'Label is required.' });
      return;
    }

    const formData = new FormData();
    formData.append('label', label);
    
    if (newFile) {
      formData.append('audio', newFile);
    } else if (audioBlob) {
      formData.append('audio', new File([audioBlob], 'recording.wav', { type: 'audio/wav' }));
    }

    try {
      const res = await fetch(`${API_BASE_URL}/emergency/${id}`, {
        method: 'PUT',
        body: formData
      });
      
      if (res.ok) {
        setMsg({ type: 'success', text: 'Emergency alert updated successfully.' });
        setTimeout(() => navigate('/'), 1500);
      } else {
        const data = await res.json();
        setMsg({ type: 'error', text: data.error || 'Update failed.' });
      }
    } catch (err: unknown) {
      setMsg({ type: 'error', text: err instanceof Error ? err.message : String(err) });
    }
  };

  if (isLoading) return <div className="flex justify-center items-center h-64 font-medium text-muted-foreground animate-pulse">Loading alert details...</div>;

  return (
    <div className="w-full space-y-6 px-2 sm:px-0">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <Button variant="ghost" size="sm" className="gap-2 hover:bg-white/80" onClick={() => navigate('/')}>
          <ArrowLeft className="h-4 w-4" />
          Back to Alerts
        </Button>
        <div className="px-3 py-1 rounded-full border bg-white/50 text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
          ID: {id}
        </div>
      </div>

      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Edit Emergency Alert</h1>
        <p className="text-muted-foreground text-sm">Update the broadcast message or re-record the audio.</p>
      </div>

      {msg && (
        <Alert variant={msg.type === 'error' ? 'destructive' : 'default'} className={`animate-in slide-in-from-right-4 duration-300 ${msg.type === 'success' ? 'bg-green-50 border-green-200 text-green-800' : ''}`}>
          {msg.type === 'error' ? <AlertTriangle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4 text-green-600" />}
          <AlertTitle className="font-bold">{msg.type === 'error' ? 'Attention' : 'Success'}</AlertTitle>
          <AlertDescription>{msg.text}</AlertDescription>
        </Alert>
      )}

      <Card className="border-2 shadow-xl overflow-hidden">
        <CardHeader className="bg-slate-50 dark:bg-slate-900 border-b">
          <CardTitle className="text-lg flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-primary" />
            Alert Details
          </CardTitle>
          <CardDescription>Changes will be applied school-wide once saved.</CardDescription>
        </CardHeader>
        <CardContent className="pt-8 space-y-8">
          <div className="space-y-2">
            <label htmlFor="label" className="text-sm font-bold flex items-center gap-2">
              Alert Label
              <span className="text-destructive font-normal">*</span>
            </label>
            <Input 
              id="label"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Fire Alarm, Earthquake"
              className="h-12 text-lg focus:ring-primary/20 border-slate-200 transition-all"
            />
          </div>

          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-2">
              <label className="text-sm font-bold">Audio Configuration</label>
              <span className="text-[10px] font-bold text-primary bg-primary/10 px-2 py-1 rounded">CHOOSE ONE OPTION</span>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Upload Option */}
              <div className={cn(
                "p-5 rounded-xl border-2 transition-all space-y-4 relative overflow-hidden",
                newFile ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-slate-100 bg-slate-50/50",
                isRecording && "opacity-50 pointer-events-none grayscale"
              )}>
                <div className="flex items-center justify-between">
                  <div className="bg-white p-2 rounded-lg shadow-sm border">
                    <Upload className="h-5 w-5 text-primary" />
                  </div>
                  {newFile && (
                    <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={clearNewAudio}>
                      <XCircle className="h-4 w-4" />
                    </Button>
                  )}
                </div>
                <div>
                  <h4 className="font-bold text-sm">Upload WAV File</h4>
                  <p className="text-xs text-muted-foreground mt-1">Select a pre-recorded broadcast from your computer.</p>
                </div>
                <Input 
                  type="file" 
                  accept=".wav" 
                  onChange={handleFileChange}
                  className="bg-white border-slate-200 cursor-pointer h-10 file:bg-primary file:text-primary-foreground file:border-0 file:rounded-md file:mr-2 file:text-xs file:px-3 file:h-full"
                />
              </div>

              {/* Record Option */}
              <div className={cn(
                "p-5 rounded-xl border-2 transition-all space-y-4 relative overflow-hidden",
                audioBlob ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-slate-100 bg-slate-50/50",
                newFile && "opacity-50 pointer-events-none grayscale"
              )}>
                <div className="flex items-center justify-between">
                  <div className="bg-white p-2 rounded-lg shadow-sm border">
                    <Mic className="h-5 w-5 text-destructive" />
                  </div>
                  {audioBlob && !isRecording && (
                    <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={clearNewAudio}>
                      <XCircle className="h-4 w-4" />
                    </Button>
                  )}
                </div>
                <div>
                  <h4 className="font-bold text-sm">Record Live Voice</h4>
                  <p className="text-xs text-muted-foreground mt-1">Speak directly into your microphone to record a message.</p>
                </div>
                {!isRecording ? (
                  <Button 
                    variant="outline" 
                    className="w-full gap-2 border-slate-200 bg-white hover:bg-destructive/5 hover:text-destructive transition-all"
                    onClick={startRecording}
                  >
                    <Mic className="h-4 w-4 text-destructive" />
                    Start Recording
                  </Button>
                ) : (
                  <Button 
                    variant="destructive" 
                    className="w-full gap-2 animate-pulse shadow-lg shadow-destructive/20"
                    onClick={stopRecording}
                  >
                    <MicOff className="h-4 w-4" />
                    Stop Recording
                  </Button>
                )}
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-4 p-5 bg-slate-100/50 dark:bg-slate-900/50 rounded-xl border border-slate-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-primary/10 rounded-lg">
                    <FileAudio className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">Active Recording</p>
                    <p className="text-sm font-semibold truncate max-w-[200px] sm:max-w-md italic">{currentFilename}</p>
                  </div>
                </div>
                <Badge variant="outline" className="bg-white dark:bg-slate-800 text-[10px]">SAVED ON SERVER</Badge>
              </div>
              
              <div className="space-y-2 pt-2 border-t border-slate-200/50">
                <p className="text-[10px] font-bold text-muted-foreground uppercase">Listen to current message:</p>
                <audio 
                  src={`${API_BASE_URL}/emergency/audio/${currentFilename}`} 
                  controls 
                  className="w-full h-10 drop-shadow-sm" 
                />
              </div>
              
              <p className="text-[10px] text-muted-foreground italic mt-2">
                * This audio will be preserved unless you record a new one or upload a new file above.
              </p>
            </div>

            {audioUrl && (
              <div className="p-4 bg-primary/5 border border-primary/20 rounded-xl space-y-3 animate-in zoom-in-95 duration-300">
                <div className="flex items-center gap-2 text-xs font-bold text-primary">
                  <CheckCircle2 className="h-4 w-4" />
                  NEW RECORDING PREVIEW
                </div>
                <audio src={audioUrl} controls className="w-full h-10" />
              </div>
            )}
          </div>
        </CardContent>
        <CardFooter className="bg-slate-50 dark:bg-slate-900 border-t py-6 px-8 flex flex-col-reverse sm:flex-row justify-end gap-3">
          <Button variant="ghost" className="w-full sm:w-auto" onClick={() => navigate('/')}>Discard Changes</Button>
          <Button className="w-full sm:w-auto gap-2 h-12 px-10 shadow-lg shadow-primary/20 text-base font-bold" onClick={handleUpdate}>
            <Save className="h-5 w-5" />
            Update Alert
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
};

export default EditEmergencyPage;
