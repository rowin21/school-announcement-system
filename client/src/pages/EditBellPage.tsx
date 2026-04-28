import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../config';
import type { Bell, AudioClip, Floor, Grade, Section } from '../types';
import {  
  Clock, 
  ArrowLeft,
  Save,
  X
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

const EditBellPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [clips, setClips] = useState<AudioClip[]>([]);
  const [floors, setFloors] = useState<Floor[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  
  const [formData, setFormData] = useState({
    name: '',
    time: '',
    days: [] as number[],
    scope: 'school' as Bell['scope'],
    scope_id: null as number | null,
    audio_clip_id: null as number | null,
    is_active: true
  });

  const fetchBell = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/bells/${id}`);
      if (!res.ok) throw new Error('Bell not found');
      const bell: Bell = await res.json();
      
      const parsedDays: number[] = (() => {
        try {
          if (!bell.days) return [];
          const parsed = typeof bell.days === 'string' ? JSON.parse(bell.days) : bell.days;
          return Array.isArray(parsed) ? parsed : [];
        } catch {
          return String(bell.days || '').split(',').map(Number).filter(n => !isNaN(n));
        }
      })();

      setFormData({
        name: bell.name,
        time: bell.time,
        days: parsedDays,
        scope: bell.scope,
        scope_id: bell.scope_id,
        audio_clip_id: bell.audio_clip_id,
        is_active: !!bell.is_active
      });
      setLoading(false);
    } catch (err: unknown) {
      console.error('Failed to fetch bell:', err);
      navigate('/bells');
    }
  }, [id, navigate]);

  const fetchClips = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/audio/clips`);
      const data = await res.json();
      setClips(data.filter((c: AudioClip) => c.clip_type === 'bell'));
    } catch (err: unknown) {
      console.error('Failed to fetch clips:', err);
    }
  }, []);

  const fetchZones = useCallback(async () => {
    try {
      const [f, g, s] = await Promise.all([
        fetch(`${API_BASE_URL}/zones/floors`).then(r => r.json()),
        fetch(`${API_BASE_URL}/zones/grades`).then(r => r.json()),
        fetch(`${API_BASE_URL}/zones/sections`).then(r => r.json())
      ]);
      setFloors(f);
      setGrades(g);
      setSections(s);
    } catch (err: unknown) {
      console.error('Failed to fetch zones:', err);
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      await Promise.all([fetchBell(), fetchClips(), fetchZones()]);
    };
    init();
  }, [fetchBell, fetchClips, fetchZones]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await fetch(`${API_BASE_URL}/bells/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      navigate('/bells');
    } catch (err: unknown) {
      console.error('Failed to save bell:', err);
    }
  };

  const daysLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto p-4 md:p-8 animate-in fade-in duration-500">
      <div className="flex items-center gap-4 mb-8">
        <Button 
          variant="ghost" 
          size="icon" 
          onClick={() => navigate('/bells')}
          className="rounded-xl hover:bg-slate-100"
        >
          <ArrowLeft className="h-6 w-6" />
        </Button>
        <div>
          <h1 className="text-3xl font-black tracking-tight flex items-center gap-3">
            Refine Automation
          </h1>
          <p className="text-muted-foreground font-medium text-sm italic">Modify the parameters for {formData.name}</p>
        </div>
      </div>

      <Card className="border-2 border-slate-100 shadow-2xl rounded-3xl overflow-hidden">
        <CardHeader className="bg-slate-50 dark:bg-slate-900/50 p-8 border-b">
          <CardTitle className="text-xl font-bold">Automation Protocol</CardTitle>
          <CardDescription className="font-medium text-xs uppercase tracking-[0.2em] text-primary">ID: {id}</CardDescription>
        </CardHeader>
        
        <form onSubmit={handleSubmit}>
          <CardContent className="p-8 space-y-8">
            <div className="space-y-3">
              <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Protocol Designation</Label>
              <Input 
                value={formData.name} 
                onChange={e => setFormData({ ...formData, name: e.target.value })} 
                className="h-14 rounded-2xl border-2 font-bold px-6 focus-visible:ring-indigo-600 text-lg"
                placeholder="e.g., Morning Assembly"
                required 
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-3">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Trigger Chronometry</Label>
                <div className="relative group">
                  <Clock className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                  <Input 
                    type="time" 
                    value={formData.time} 
                    onChange={e => setFormData({ ...formData, time: e.target.value })} 
                    className="h-14 rounded-2xl border-2 font-bold pl-12 pr-6 focus-visible:ring-indigo-600 text-lg"
                    required 
                  />
                </div>
              </div>
              <div className="space-y-3">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Operational Status</Label>
                <div className="flex items-center justify-between h-14 px-6 rounded-2xl border-2 bg-slate-50/50">
                  <span className={cn(
                    "text-xs font-black tracking-widest",
                    formData.is_active ? "text-emerald-600" : "text-slate-400"
                  )}>
                    {formData.is_active ? 'ENABLED' : 'DISABLED'}
                  </span>
                  <Switch 
                    checked={formData.is_active} 
                    onCheckedChange={v => setFormData({ ...formData, is_active: v })} 
                    className="data-[state=checked]:bg-indigo-600 scale-125"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Recurrence Matrix</Label>
              <div className="flex flex-wrap justify-between items-center gap-2">
                {daysLabels.map((day, idx) => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => {
                      const newDays = formData.days.includes(idx) 
                        ? formData.days.filter(d => d !== idx) 
                        : [...formData.days, idx];
                      setFormData({ ...formData, days: newDays });
                    }}
                    className={cn(
                      "flex-1 min-w-[50px] h-12 rounded-xl text-[10px] font-black transition-all border-2",
                      formData.days.includes(idx)
                        ? "bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-100"
                        : "bg-white border-slate-200 text-slate-400 hover:border-indigo-400"
                    )}
                  >
                    {day.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-3">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Broadcast Scope</Label>
                <Select value={formData.scope} onValueChange={v => setFormData({ ...formData, scope: v as Bell['scope'], scope_id: null })}>
                  <SelectTrigger className="h-14 rounded-2xl border-2 font-bold px-6">
                    <SelectValue placeholder="Select scope" />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl font-bold">
                    <SelectItem value="school">Campus-wide</SelectItem>
                    <SelectItem value="floor">Specific Floor</SelectItem>
                    <SelectItem value="grade">Specific Grade</SelectItem>
                    <SelectItem value="section">Specific Section</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-3">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Target Vector</Label>
                <Select 
                  disabled={formData.scope === 'school'} 
                  value={formData.scope_id ? String(formData.scope_id) : "none"} 
                  onValueChange={v => setFormData({ ...formData, scope_id: v === "none" ? null : Number(v) })}
                >
                  <SelectTrigger className="h-14 rounded-2xl border-2 font-bold px-6">
                    <SelectValue placeholder={formData.scope === 'school' ? "N/A" : "Target..."} />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl font-bold">
                    <SelectItem value="none">Select target...</SelectItem>
                    {formData.scope === 'floor' && floors.map(f => <SelectItem key={f.id} value={String(f.id)}>{f.name}</SelectItem>)}
                    {formData.scope === 'grade' && grades.map(g => <SelectItem key={g.id} value={String(g.id)}>Grade {g.grade_number}</SelectItem>)}
                    {formData.scope === 'section' && sections.map(s => <SelectItem key={s.id} value={String(s.id)}>{s.section_label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-3">
              <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Audio Asset Vector</Label>
              <Select value={formData.audio_clip_id ? String(formData.audio_clip_id) : "default"} onValueChange={v => setFormData({ ...formData, audio_clip_id: v === "default" ? null : Number(v) })}>
                <SelectTrigger className="h-14 rounded-2xl border-2 font-bold px-6">
                  <SelectValue placeholder="System Default" />
                </SelectTrigger>
                <SelectContent className="rounded-2xl font-bold">
                  <SelectItem value="default">System Default</SelectItem>
                  {clips.map(c => <SelectItem key={c.id} value={String(c.id)}>{c.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </CardContent>

          <CardFooter className="p-8 bg-slate-50/50 dark:bg-slate-900/50 flex gap-4 border-t">
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => navigate('/bells')} 
              className="flex-1 h-14 rounded-2xl font-bold border-2 hover:bg-white"
            >
              <X className="h-5 w-5 mr-2" />
              DISCARD CHANGES
            </Button>
            <Button 
              type="submit" 
              className="flex-1 h-14 rounded-2xl font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xl shadow-indigo-100"
            >
              <Save className="h-5 w-5 mr-2" />
              SAVE PROTOCOL
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
};

export default EditBellPage;
