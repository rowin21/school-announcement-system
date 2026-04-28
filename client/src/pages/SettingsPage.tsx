import { useState, useEffect, useCallback } from 'react';
import { Skeleton } from "@/components/ui/skeleton";
import { useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../config';
import type { Floor, Grade, Section, SystemSettings, AudioClip } from '../types';
import { 
  Settings, 
  Layers, 
  GraduationCap, 
  LayoutGrid, 
  Music, 
  Save, 
  Trash2, 
  Edit,
  Plus,
  Server,
  X,
  Search
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";

const SettingsPage = () => {
  const [floors, setFloors] = useState<Floor[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [settings, setSettings] = useState<SystemSettings>({ school_name: '', timezone: '' });
  const [initialSettings, setInitialSettings] = useState<SystemSettings>({ school_name: '', timezone: '' });
  const [isUpdating, setIsUpdating] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<string>(() => {
    return localStorage.getItem('aura_settings_tab') || 'floors';
  });

  const fetchMetadata = useCallback(async () => {
    try {
      const [f, g, s, st] = await Promise.all([
        fetch(`${API_BASE_URL}/zones/floors`).then(r => r.json()),
        fetch(`${API_BASE_URL}/zones/grades`).then(r => r.json()),
        fetch(`${API_BASE_URL}/zones/sections`).then(r => r.json()),
        fetch(`${API_BASE_URL}/settings`).then(r => r.json())
      ]);
      setFloors(f);
      setGrades(g);
      setSections(s);
      setSettings(st);
      setInitialSettings(st);
    } catch (err: unknown) {
      console.error('Failed to fetch settings:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const updateSetting = async (key: string, value: string | undefined) => {
    if (!value) return;
    setIsUpdating(true);
    try {
      await fetch(`${API_BASE_URL}/settings/${key}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value })
      });
      await fetchMetadata();
    } catch (err: unknown) {
      console.error('Failed to update setting:', err);
    } finally {
      setIsUpdating(false);
    }
  };

  useEffect(() => {
    localStorage.setItem('aura_settings_tab', activeTab);
  }, [activeTab]);

  useEffect(() => {
    const init = async () => {
      await fetchMetadata();
    };
    init();
  }, [fetchMetadata]);

  if (isLoading) {
    return (
      <div className="space-y-10 animate-in fade-in duration-500 max-w-6xl mx-auto">
        <div className="space-y-2">
          <Skeleton className="h-10 w-64 rounded-xl" />
          <Skeleton className="h-5 w-96 rounded-lg" />
        </div>

        <div className="flex flex-col gap-8">
          <Card className="border-2 shadow-xl rounded-3xl overflow-hidden p-8 space-y-6">
            <Skeleton className="h-6 w-32 rounded-lg" />
            <div className="flex gap-4 items-end">
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3 w-24 rounded" />
                <Skeleton className="h-12 w-full rounded-xl" />
              </div>
              <Skeleton className="h-12 w-32 rounded-xl" />
            </div>
          </Card>

          <Card className="border-2 shadow-2xl rounded-3xl overflow-hidden">
             <div className="bg-slate-50 border-b p-6 flex gap-8">
               <Skeleton className="h-4 w-20" />
               <Skeleton className="h-4 w-20" />
               <Skeleton className="h-4 w-20" />
               <Skeleton className="h-4 w-20" />
             </div>
             <div className="p-8 space-y-6">
               <div className="flex justify-between">
                 <Skeleton className="h-6 w-24" />
                 <Skeleton className="h-10 w-32 rounded-xl" />
               </div>
               <div className="space-y-4">
                 {[1, 2, 3, 4, 5].map(i => (
                   <Skeleton key={i} className="h-16 w-full rounded-2xl" />
                 ))}
               </div>
             </div>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-10 animate-in fade-in duration-500 max-w-6xl mx-auto">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="space-y-1">
          <h1 className="text-4xl font-black tracking-tight flex items-center gap-3">
            <Settings className="h-10 w-10 text-indigo-600" />
            Control Center
          </h1>
          <p className="text-muted-foreground font-medium">Fine-tune school infrastructure and global parameters.</p>
        </div>
      </div>

      <div className="flex flex-col gap-8">
        <Card className="border-2 shadow-xl rounded-3xl overflow-hidden">
          <CardHeader className="bg-slate-50 dark:bg-slate-900/50 border-b p-6">
            <CardTitle className="text-xl font-bold flex items-center gap-2">
              <Server className="h-5 w-5 text-indigo-600" />
              Global Relays
            </CardTitle>
            <CardDescription>Network-wide communication settings.</CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            <div className="flex flex-col md:flex-row items-end gap-4 max-w-2xl">
              <div className="flex-1 space-y-3">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Campus Multicast IP</Label>
                <Input 
                  value={(settings.school_multicast_ip as string) || ''} 
                  onChange={(e) => setSettings({ ...settings, school_multicast_ip: e.target.value })}
                  className="h-12 rounded-xl border-2 font-mono font-bold focus-visible:ring-indigo-600"
                  placeholder="239.1.1.1"
                />
              </div>
              <Button 
                disabled={isUpdating || settings.school_multicast_ip === initialSettings.school_multicast_ip}
                onClick={() => updateSetting('school_multicast_ip', settings.school_multicast_ip as string)}
                className="h-12 px-8 rounded-xl bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-100 font-bold disabled:opacity-50 disabled:shadow-none"
              >
                <Save className="h-4 w-4 mr-2" />
                Update Settings
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="border-2 shadow-2xl rounded-3xl overflow-hidden">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <CardHeader className="bg-slate-50 dark:bg-slate-900/50 border-b p-0 flex flex-row items-center justify-between pr-6">
              <TabsList className="flex-1 justify-start rounded-none bg-transparent p-0 h-auto border-b-0">
                <TabsTrigger value="floors" className="px-8 py-6 rounded-none data-[state=active]:bg-white dark:data-[state=active]:bg-slate-800 data-[state=active]:border-b-4 data-[state=active]:border-indigo-600 font-black text-xs uppercase tracking-widest">
                  <Layers className="h-4 w-4 mr-2" />
                  Floors
                </TabsTrigger>
                <TabsTrigger value="grades" className="px-8 py-6 rounded-none data-[state=active]:bg-white dark:data-[state=active]:bg-slate-800 data-[state=active]:border-b-4 data-[state=active]:border-indigo-600 font-black text-xs uppercase tracking-widest">
                  <GraduationCap className="h-4 w-4 mr-2" />
                  Grades
                </TabsTrigger>
                <TabsTrigger value="sections" className="px-8 py-6 rounded-none data-[state=active]:bg-white dark:data-[state=active]:bg-slate-800 data-[state=active]:border-b-4 data-[state=active]:border-indigo-600 font-black text-xs uppercase tracking-widest">
                  <LayoutGrid className="h-4 w-4 mr-2" />
                  Sections
                </TabsTrigger>
                <TabsTrigger value="audio" className="px-8 py-6 rounded-none data-[state=active]:bg-white dark:data-[state=active]:bg-slate-800 data-[state=active]:border-b-4 data-[state=active]:border-indigo-600 font-black text-xs uppercase tracking-widest">
                  <Music className="h-4 w-4 mr-2" />
                  Audio
                </TabsTrigger>
              </TabsList>
              {activeTab !== 'audio' && (
                <div className="relative w-72 hidden md:block">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input 
                    placeholder={`Search ${activeTab}...`} 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 h-10 rounded-xl border-2 bg-white"
                  />
                </div>
              )}
            </CardHeader>
            <CardContent className="p-0">
              <TabsContent value="floors" className="m-0 focus-visible:ring-0">
                <ZoneList data={floors.filter(f => f.name.toLowerCase().includes(searchQuery.toLowerCase()))} refresh={fetchMetadata} type="floor" />
              </TabsContent>
              <TabsContent value="grades" className="m-0 focus-visible:ring-0">
                <ZoneList data={grades.filter(g => g.grade_number.toString().includes(searchQuery))} refresh={fetchMetadata} type="grade" />
              </TabsContent>
              <TabsContent value="sections" className="m-0 focus-visible:ring-0">
                <ZoneList data={sections.filter(s => s.section_label.toLowerCase().includes(searchQuery.toLowerCase()))} refresh={fetchMetadata} type="section" grades={grades} floors={floors} />
              </TabsContent>
              <TabsContent value="audio" className="m-0 focus-visible:ring-0">
                <BellAudioList refresh={fetchMetadata} />
              </TabsContent>
            </CardContent>
          </Tabs>
        </Card>
      </div>
    </div>
  );
};

type ZoneItem = Floor | Grade | Section;

interface ZoneListProps {
  data: ZoneItem[];
  refresh: () => Promise<void>;
  type: 'floor' | 'grade' | 'section';
  grades?: Grade[];
  floors?: Floor[];
}

const ZoneList = ({ data, refresh, type }: ZoneListProps) => {
  const navigate = useNavigate();

  const handleDelete = async (id: number) => {
    if (!window.confirm(`Delete this ${type}?`)) return;
    try {
      await fetch(`${API_BASE_URL}/zones/${type}s/${id}`, { method: 'DELETE' });
      await refresh();
    } catch (err) {
      console.error(err);
    }
  };

  const handleEdit = (id: number) => {
    navigate(`/settings/${type}s/edit/${id}`);
  };

  const handleAdd = () => {
    navigate(`/settings/${type}s/new`);
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <Badge variant="outline" className="px-3 py-1 font-black text-[10px] uppercase tracking-widest text-indigo-600 bg-indigo-50 border-indigo-200">
          {data.length} Units Registered
        </Badge>
        <Button 
          variant="outline" 
          size="sm" 
          onClick={handleAdd}
          className="rounded-xl border-2 font-bold gap-2"
        >
          <Plus className="h-4 w-4" />
          Add {type}
        </Button>
      </div>

      <div className="border rounded-2xl overflow-hidden">
        <Table>
          <TableHeader className="bg-slate-50/50">
            <TableRow>
              <TableHead className="font-black text-[10px] uppercase tracking-widest pl-6">Label / Designation</TableHead>
              <TableHead className="font-black text-[10px] uppercase tracking-widest">Network Vector</TableHead>
              <TableHead className="text-right pr-6 font-black text-[10px] uppercase tracking-widest">Control</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((item) => (
              <TableRow key={item.id} className="group hover:bg-slate-50/50">
                <TableCell className="font-bold pl-6">
                  {type === 'floor' && (
                    <div className="flex flex-col">
                      <span>{(item as Floor).name}</span>
                      <span className="text-[10px] text-muted-foreground uppercase tracking-tighter font-medium">Level {(item as Floor).floor_number}</span>
                    </div>
                  )}
                  {type === 'grade' && (
                    <div className="flex items-center gap-2">
                      <GraduationCap className="h-4 w-4 text-indigo-400" />
                      <span>Grade {(item as Grade).grade_number}</span>
                    </div>
                  )}
                  {type === 'section' && (
                    <div className="flex flex-col">
                      <span>{(item as Section).section_label}</span>
                      <span className="text-[10px] text-muted-foreground uppercase tracking-tighter font-medium italic">Standard Section</span>
                    </div>
                  )}
                </TableCell>
                <TableCell>
                  <code className="text-xs font-bold bg-slate-100 px-2 py-1 rounded text-indigo-600">
                    {(item as Floor | Grade | Section).multicast_ip || '-'}
                  </code>
                </TableCell>
                <TableCell className="text-right pr-6">
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" size="icon" onClick={() => handleEdit(item.id)} className="h-8 w-8 rounded-lg hover:text-indigo-600">
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(item.id)} className="h-8 w-8 rounded-lg hover:text-destructive">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>


    </div>
  );
};

const BellAudioList = ({ refresh }: { refresh: () => Promise<void> }) => {
  const [clips, setClips] = useState<AudioClip[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [label, setLabel] = useState('');
  
  const fetchClips = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/audio/clips`);
      const allClips = await res.json();
      setClips(allClips.filter((c: AudioClip) => c.clip_type === 'bell'));
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      await fetchClips();
    };
    init();
  }, [fetchClips]);

  const handleUpload = async (file: File) => {
    if (!label) return;
    const formData = new FormData();
    formData.append('audio', file);
    formData.append('label', label);
    formData.append('clip_type', 'bell');

    try {
      await fetch(`${API_BASE_URL}/audio/upload`, {
        method: 'POST',
        body: formData
      });
      setLabel('');
      setIsAdding(false);
      await fetchClips();
      await refresh();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this bell sound?')) return;
    try {
      await fetch(`${API_BASE_URL}/audio/clips/${id}`, { method: 'DELETE' });
      await fetchClips();
      await refresh();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <Badge variant="outline" className="px-3 py-1 font-black text-[10px] uppercase tracking-widest text-indigo-600 bg-indigo-50 border-indigo-200">
          {clips.length} Assets in Library
        </Badge>
        <Button 
          variant="outline" 
          size="sm" 
          onClick={() => setIsAdding(true)}
          className="rounded-xl border-2 font-bold gap-2"
        >
          <Plus className="h-4 w-4" />
          Upload Sound
        </Button>
      </div>

      <div className="border rounded-2xl overflow-hidden">
        <Table>
          <TableHeader className="bg-slate-50/50">
            <TableRow>
              <TableHead className="font-black text-[10px] uppercase tracking-widest pl-6">Audio Asset Label</TableHead>
              <TableHead className="font-black text-[10px] uppercase tracking-widest">Type</TableHead>
              <TableHead className="text-right pr-6 font-black text-[10px] uppercase tracking-widest">Control</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {clips.map((item) => (
              <TableRow key={item.id} className="group hover:bg-slate-50/50">
                <TableCell className="font-bold pl-6">
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 bg-indigo-100 rounded-lg flex items-center justify-center">
                      <Music className="h-4 w-4 text-indigo-600" />
                    </div>
                    <span>{item.label}</span>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge className="bg-slate-100 text-slate-600 hover:bg-slate-100 border-0 text-[10px] font-bold uppercase tracking-tighter">System Asset</Badge>
                </TableCell>
                <TableCell className="text-right pr-6">
                  <Button variant="ghost" size="icon" onClick={() => handleDelete(item.id)} className="h-8 w-8 rounded-lg hover:text-destructive">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {isAdding && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <Card className="w-full max-w-md border-0 shadow-2xl rounded-[2.5rem] overflow-hidden animate-in zoom-in-95 duration-300">
            <CardHeader className="bg-indigo-600 text-white p-8">
              <div className="flex justify-between items-center">
                <CardTitle className="text-2xl font-black">Upload Asset</CardTitle>
                <Button variant="ghost" size="icon" onClick={() => setIsAdding(false)} className="text-white hover:bg-white/20 rounded-full">
                  <X className="h-5 w-5" />
                </Button>
              </div>
              <CardDescription className="text-indigo-100 font-medium">Add a new WAV file to the automation library.</CardDescription>
            </CardHeader>
            <CardContent className="p-8 space-y-6">
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Asset Label</Label>
                <Input placeholder="e.g. Period Transition" value={label} onChange={e => setLabel(e.target.value)} className="h-12 rounded-xl border-2 font-bold px-4" />
              </div>
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Source File (.WAV)</Label>
                <div className="relative h-32 border-2 border-dashed rounded-3xl flex flex-col items-center justify-center gap-2 hover:bg-slate-50 transition-colors cursor-pointer group">
                  <Plus className="h-6 w-6 text-slate-300 group-hover:text-indigo-600 transition-colors" />
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Select Audio File</span>
                  <input type="file" accept=".wav" className="absolute inset-0 opacity-0 cursor-pointer" onChange={e => e.target.files?.[0] && handleUpload(e.target.files[0])} />
                </div>
              </div>
            </CardContent>
            <div className="p-8 bg-slate-50 border-t">
              <Button variant="outline" className="w-full h-14 rounded-2xl font-bold border-2" onClick={() => setIsAdding(false)}>Cancel</Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};

export default SettingsPage;
