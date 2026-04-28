import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../config';
import type { Bell } from '../types';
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
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

const BellsPage = () => {
  const navigate = useNavigate();
  const [bells, setBells] = useState<Bell[]>([]);

  const fetchBells = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/bells`);
      setBells(await res.json());
    } catch (err) {
      console.error('Failed to fetch bells:', err);
    }
  }, []);



  useEffect(() => {
    const init = async () => {
      await fetchBells();
    };
    init();
  }, [fetchBells]);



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
          onClick={() => navigate('/bells/new')}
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
              {Array.isArray(bells) && bells.map(b => (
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
                            if (!b.days) return false;
                            const parsed = typeof b.days === 'string' ? JSON.parse(b.days) : b.days;
                            return Array.isArray(parsed) && parsed.includes(idx);
                          } catch {
                            return String(b.days || '').split(',').includes(String(idx));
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
                    <div className="flex items-center justify-end gap-2">
                      <Button variant="ghost" size="icon" onClick={() => navigate(`/bells/edit/${b.id}`)} className="h-9 w-9 rounded-xl hover:bg-white hover:shadow-sm">
                        <Edit className="h-4 w-4 text-slate-600" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => deleteBell(b.id)} className="h-9 w-9 rounded-xl hover:bg-red-50 hover:text-red-600">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {(!Array.isArray(bells) || bells.length === 0) && (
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


    </div>
  );
};

export default BellsPage;
