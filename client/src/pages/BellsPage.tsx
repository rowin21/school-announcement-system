import React, { useState, useEffect, useCallback } from 'react';
import { API_BASE_URL } from '../config';
import type { Bell, AudioClip, Floor, Grade, Section } from '../types';
import { 
  BellRing, 
  Clock, 
  Calendar, 
  Plus, 
  Trash2, 
  Edit,
  Layers,
  GraduationCap,
  LayoutGrid,
  School
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogHeader, 
  DialogTitle, 
  DialogFooter
} from "@/components/ui/dialog";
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

const BellsPage = () => {
  const [bells, setBells] = useState<Bell[]>([]);
  const [clips, setClips] = useState<AudioClip[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBell, setEditingBell] = useState<Bell | null>(null);
  
  const [formData, setFormData] = useState({
    name: '',
    time: '',
    days: [] as number[],
    scope: 'school' as Bell['scope'],
    scope_id: null as number | null,
    audio_clip_id: null as number | null,
    is_active: true
  });

  const [floors, setFloors] = useState<Floor[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [sections, setSections] = useState<Section[]>([]);

  const fetchBells = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/bells`);
      setBells(await res.json());
    } catch (err) {
      console.error('Failed to fetch bells:', err);
    }
  }, []);

  const fetchClips = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/audio/clips`);
      const data = await res.json();
      setClips(data.filter((c: AudioClip) => c.clip_type === 'bell'));
    } catch (err) {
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
    } catch (err) {
      console.error('Failed to fetch zones:', err);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(() => {
      fetchBells();
      fetchClips();
      fetchZones();
    });
  }, [fetchBells, fetchClips, fetchZones]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const url = editingBell ? `${API_BASE_URL}/bells/${editingBell.id}` : `${API_BASE_URL}/bells`;
      const method = editingBell ? 'PUT' : 'POST';
      
      await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      
      setIsModalOpen(false);
      setEditingBell(null);
      setFormData({ name: '', time: '', days: [], scope: 'school', scope_id: null, audio_clip_id: null, is_active: true });
      fetchBells();
    } catch (err) {
      console.error('Failed to save bell:', err);
    }
  };

  const deleteBell = async (id: number) => {
    if (!confirm('Are you sure you want to delete this schedule?')) return;
    try {
      await fetch(`${API_BASE_URL}/bells/${id}`, { method: 'DELETE' });
      fetchBells();
    } catch (err) {
      console.error('Failed to delete bell:', err);
    }
  };

  const toggleBell = async (id: number) => {
    try {
      await fetch(`${API_BASE_URL}/bells/${id}/toggle`, { method: 'PATCH' });
      fetchBells();
    } catch (err) {
      console.error('Failed to toggle bell:', err);
    }
  };

  const openEdit = (bell: Bell) => {
    setEditingBell(bell);
    const parsedDays: number[] = (() => {
      try {
        const parsed = JSON.parse(bell.days);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return bell.days.split(',').map(Number).filter(n => !isNaN(n));
      }
    })();

    setFormData({
      name: bell.name,
      time: bell.time,
      days: parsedDays,
      scope: bell.scope,
      scope_id: bell.scope_id,
      audio_clip_id: bell.audio_clip_id,
      is_active: bell.is_active
    });
    setIsModalOpen(true);
  };

  const daysLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <div className="container mx-auto p-4 md:p-8 animate-in fade-in duration-500 overflow-x-hidden">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
        <div className="space-y-1">
          <h1 className="text-3xl font-black tracking-tight flex items-center gap-3">
            <div className="h-10 w-10 bg-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-indigo-100">
              <BellRing className="h-5 w-5" />
            </div>
            Bells & Automation
          </h1>
          <p className="text-muted-foreground font-medium italic text-sm">Configure recurring automated signals and academic transitions.</p>
        </div>

        <Button 
          onClick={() => {
            setEditingBell(null);
            setFormData({ name: '', time: '', days: [], scope: 'school', scope_id: null, audio_clip_id: null, is_active: true });
            setIsModalOpen(true);
          }}
          className="h-14 px-8 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-base shadow-xl shadow-indigo-100 transition-all active:scale-95 flex gap-2"
        >
          <Plus className="h-5 w-5" />
          NEW BELL SCHEDULE
        </Button>
      </div>

      {/* Main Content: Bell Matrix */}
      <Card className="border-2 border-slate-100 shadow-sm rounded-3xl overflow-hidden mb-12">
        <CardHeader className="bg-slate-50/50 dark:bg-slate-900/50 p-8 border-b">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <CardTitle className="text-xl font-bold">Schedule Matrix</CardTitle>
              <CardDescription className="text-[10px] font-black uppercase tracking-widest text-primary">Active Automations Registry</CardDescription>
            </div>
            <Badge variant="outline" className="rounded-lg px-3 py-1 font-black bg-white dark:bg-slate-800">
              {bells.length} TOTAL
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <Table className="min-w-[800px] lg:min-w-full">
            <TableHeader className="bg-slate-50/30">
              <TableRow className="border-none">
                <TableHead className="pl-8 py-5 font-black uppercase text-[10px] tracking-widest text-muted-foreground">Automation Name</TableHead>
                <TableHead className="py-5 font-black uppercase text-[10px] tracking-widest text-muted-foreground text-center">Time Vector</TableHead>
                <TableHead className="py-5 font-black uppercase text-[10px] tracking-widest text-muted-foreground text-center">Recurrence</TableHead>
                <TableHead className="py-5 font-black uppercase text-[10px] tracking-widest text-muted-foreground text-center">Target Scope</TableHead>
                <TableHead className="py-5 font-black uppercase text-[10px] tracking-widest text-muted-foreground text-center">State</TableHead>
                <TableHead className="pr-8 py-5 font-black uppercase text-[10px] tracking-widest text-muted-foreground text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {bells.map(b => (
                <TableRow key={b.id} className="group border-b border-slate-50 last:border-0 hover:bg-slate-50/80 transition-colors">
                  <TableCell className="pl-8 py-6">
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        "h-10 w-10 rounded-xl flex items-center justify-center transition-all",
                        b.is_active ? "bg-emerald-50 text-emerald-600 shadow-sm" : "bg-slate-100 text-slate-400"
                      )}>
                        <BellRing className="h-4 w-4" />
                      </div>
                      <div className="flex flex-col">
                        <span className="font-bold text-slate-900 dark:text-slate-100">{b.name}</span>
                        <span className="text-[10px] font-bold text-muted-foreground uppercase">ID: 00{b.id}</span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-center py-6">
                    <div className="inline-flex items-center gap-2 px-3 py-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-sm font-black text-slate-700 dark:text-slate-200">
                      <Clock className="h-3.5 w-3.5 text-indigo-500" />
                      {b.time}
                    </div>
                  </TableCell>
                  <TableCell className="text-center py-6">
                    <div className="flex flex-wrap justify-center gap-1 max-w-[200px] mx-auto">
                      {daysLabels.map((day, idx) => {
                        const isScheduled = (() => {
                          try {
                            const parsed = JSON.parse(b.days);
                            return Array.isArray(parsed) && parsed.includes(idx);
                          } catch {
                            return b.days.split(',').includes(String(idx));
                          }
                        })();

                        return (
                          <span 
                            key={day} 
                            className={cn(
                              "text-[9px] font-black w-7 h-7 rounded-full flex items-center justify-center border transition-all",
                              isScheduled 
                                ? "bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-100" 
                                : "bg-transparent border-slate-200 text-slate-300"
                            )}
                          >
                            {day[0]}
                          </span>
                        );
                      })}
                    </div>
                  </TableCell>
                  <TableCell className="text-center py-6">
                    <Badge variant="secondary" className="rounded-lg px-2 py-0.5 font-bold text-[10px] uppercase gap-1.5 bg-slate-100 border-none">
                      {b.scope === 'school' && <School className="h-3 w-3" />}
                      {b.scope === 'floor' && <Layers className="h-3 w-3" />}
                      {b.scope === 'grade' && <GraduationCap className="h-3 w-3" />}
                      {b.scope === 'section' && <LayoutGrid className="h-3 w-3" />}
                      {b.scope}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-center py-6">
                    <Switch 
                      checked={!!b.is_active} 
                      onCheckedChange={() => toggleBell(b.id)}
                      className="data-[state=checked]:bg-emerald-500 mx-auto"
                    />
                  </TableCell>
                  <TableCell className="pr-8 py-6 text-right">
                    <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(b)} className="h-9 w-9 rounded-xl hover:bg-white hover:shadow-sm">
                        <Edit className="h-4 w-4 text-slate-600" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => deleteBell(b.id)} className="h-9 w-9 rounded-xl hover:bg-red-50 hover:text-red-600">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {bells.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-24 text-muted-foreground font-medium italic">
                    <div className="flex flex-col items-center gap-4 opacity-40">
                      <Calendar className="h-12 w-12" />
                      <span>No automation schedules configured</span>
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Bell Config Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-[500px] rounded-3xl p-0 overflow-hidden border-none shadow-2xl">
          <DialogHeader className="p-8 pb-4 bg-slate-50 dark:bg-slate-900/50">
            <DialogTitle className="text-2xl font-black tracking-tight">{editingBell ? 'Refine Automation' : 'New Automation Protocol'}</DialogTitle>
            <DialogDescription className="font-medium text-xs uppercase tracking-[0.2em] text-primary">Configure trigger and target parameters</DialogDescription>
          </DialogHeader>
          
          <form onSubmit={handleSubmit} className="p-8 space-y-6">
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Schedule Name</Label>
              <Input 
                value={formData.name} 
                onChange={e => setFormData({ ...formData, name: e.target.value })} 
                className="h-12 rounded-xl border-2 font-bold px-4 focus-visible:ring-indigo-600"
                placeholder="e.g., Morning Assembly"
                required 
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Trigger Time</Label>
                <div className="relative group">
                  <Clock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input 
                    type="time" 
                    value={formData.time} 
                    onChange={e => setFormData({ ...formData, time: e.target.value })} 
                    className="h-12 rounded-xl border-2 font-bold pl-10 pr-4 focus-visible:ring-indigo-600"
                    required 
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Active Status</Label>
                <div className="flex items-center justify-between h-12 px-4 rounded-xl border-2 bg-slate-50/50">
                  <span className="text-xs font-bold text-slate-600">{formData.is_active ? 'ENABLED' : 'DISABLED'}</span>
                  <Switch 
                    checked={formData.is_active} 
                    onCheckedChange={v => setFormData({ ...formData, is_active: v })} 
                    className="data-[state=checked]:bg-indigo-600"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Recurrence Pattern</Label>
              <div className="flex flex-wrap justify-between items-center gap-1.5">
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
                      "flex-1 min-w-[40px] h-10 rounded-lg text-[10px] font-black transition-all border",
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

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Broadcast Scope</Label>
                <Select value={formData.scope} onValueChange={v => setFormData({ ...formData, scope: v as Bell['scope'], scope_id: null })}>
                  <SelectTrigger className="h-12 rounded-xl border-2 font-bold px-4">
                    <SelectValue placeholder="Select scope" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl font-bold">
                    <SelectItem value="school">Campus-wide</SelectItem>
                    <SelectItem value="floor">Specific Floor</SelectItem>
                    <SelectItem value="grade">Specific Grade</SelectItem>
                    <SelectItem value="section">Specific Section</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Target Vector</Label>
                <Select 
                  disabled={formData.scope === 'school'} 
                  value={formData.scope_id ? String(formData.scope_id) : "none"} 
                  onValueChange={v => setFormData({ ...formData, scope_id: v === "none" ? null : Number(v) })}
                >
                  <SelectTrigger className="h-12 rounded-xl border-2 font-bold px-4">
                    <SelectValue placeholder={formData.scope === 'school' ? "N/A" : "Target..."} />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl font-bold">
                    <SelectItem value="none">Select target...</SelectItem>
                    {formData.scope === 'floor' && floors.map(f => <SelectItem key={f.id} value={String(f.id)}>{f.name}</SelectItem>)}
                    {formData.scope === 'grade' && grades.map(g => <SelectItem key={g.id} value={String(g.id)}>Grade {g.grade_number}</SelectItem>)}
                    {formData.scope === 'section' && sections.map(s => <SelectItem key={s.id} value={String(s.id)}>{s.section_label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Audio Asset</Label>
              <Select value={formData.audio_clip_id ? String(formData.audio_clip_id) : "default"} onValueChange={v => setFormData({ ...formData, audio_clip_id: v === "default" ? null : Number(v) })}>
                <SelectTrigger className="h-12 rounded-xl border-2 font-bold px-4">
                  <SelectValue placeholder="System Default" />
                </SelectTrigger>
                <SelectContent className="rounded-xl font-bold">
                  <SelectItem value="default">System Default</SelectItem>
                  {clips.map(c => <SelectItem key={c.id} value={String(c.id)}>{c.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <DialogFooter className="pt-4 flex flex-row gap-3">
              <Button type="button" variant="ghost" onClick={() => setIsModalOpen(false)} className="flex-1 h-14 rounded-xl font-bold text-slate-500 hover:bg-slate-100">
                DISCARD
              </Button>
              <Button type="submit" className="flex-1 h-14 rounded-xl font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xl shadow-indigo-100">
                SAVE PROTOCOL
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default BellsPage;
