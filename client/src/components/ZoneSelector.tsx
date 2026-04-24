import React, { useState, useEffect } from 'react';
import { API_BASE_URL } from '../config';
import type { Floor, Grade, Section } from '../types';
import { cn } from "@/lib/utils";
import { 
  School, 
  Layers, 
  GraduationCap, 
  LayoutGrid,
  CheckCircle2,
  ChevronRight
} from "lucide-react";

interface ZoneSelectorProps {
  onSelectionChange: (selection: { targetType: string, targetIds: number[] }) => void;
}

const ZoneSelector: React.FC<ZoneSelectorProps> = ({ onSelectionChange }) => {
  const [floors, setFloors] = useState<Floor[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  
  const [activeTab, setActiveTab] = useState<'school' | 'floor' | 'grade' | 'section'>('school');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    onSelectionChange({ targetType: activeTab, targetIds: selectedIds });
  }, [activeTab, selectedIds, onSelectionChange]);

  const fetchData = async () => {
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
      console.error(err);
    }
  };

  const toggleTab = (tab: typeof activeTab) => {
    setActiveTab(tab);
    setSelectedIds([]);
  };

  const toggleId = (id: number) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-[2rem] md:rounded-[2.5rem] border shadow-sm overflow-hidden flex flex-col h-full min-h-[400px] lg:min-h-[500px]">
      <div className="p-4 md:p-6 border-b space-y-1">
        <h3 className="text-lg md:text-xl font-black tracking-tight flex items-center gap-2">
          <Layers className="h-4 w-4 md:h-5 md:w-5 text-indigo-600" />
          Broadcast Scope
        </h3>
        <p className="text-[9px] md:text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Select Target Destinations</p>
      </div>
      
      <div className="flex p-1 bg-slate-100 dark:bg-slate-800/50 m-2 md:m-4 rounded-xl md:rounded-2xl gap-1">
        <TabItem active={activeTab === 'school'} onClick={() => toggleTab('school')} label="Global" icon={<School className="h-3.5 w-3.5" />} />
        <TabItem active={activeTab === 'floor'} onClick={() => toggleTab('floor')} label="Floors" icon={<Layers className="h-3.5 w-3.5" />} />
        <TabItem active={activeTab === 'grade'} onClick={() => toggleTab('grade')} label="Grades" icon={<GraduationCap className="h-3.5 w-3.5" />} />
        <TabItem active={activeTab === 'section'} onClick={() => toggleTab('section')} label="Sections" icon={<LayoutGrid className="h-3.5 w-3.5" />} />
      </div>

      <div className="flex-1 p-4 md:p-6 overflow-y-auto space-y-4 custom-scrollbar">
        {activeTab === 'school' && (
          <div 
            onClick={() => setSelectedIds([])}
            className="group relative h-32 md:h-40 flex flex-col items-center justify-center border-2 border-indigo-600/20 bg-indigo-50/30 dark:bg-indigo-950/20 rounded-2xl md:rounded-3xl cursor-pointer hover:border-indigo-600 transition-all duration-300"
          >
            <div className="absolute inset-0 bg-indigo-600/5 opacity-0 group-hover:opacity-100 transition-opacity rounded-3xl" />
            <School className="h-10 w-10 text-indigo-600 mb-3 group-hover:scale-110 transition-transform" />
            <span className="font-black text-sm text-indigo-900 dark:text-indigo-100 tracking-tight">Full Campus Active</span>
            <div className="mt-2 px-3 py-1 bg-indigo-600 text-white text-[9px] font-black rounded-full uppercase">Maximum Reach</div>
          </div>
        )}

        {activeTab === 'floor' && (
          <div className="grid grid-cols-1 gap-3">
            {floors.map(f => (
              <SelectableCard 
                key={f.id} 
                selected={selectedIds.includes(f.id)} 
                onClick={() => toggleId(f.id)}
                icon={<Layers className="h-4 w-4" />}
                title={f.name}
                subtitle="All speakers on level"
              />
            ))}
          </div>
        )}

        {activeTab === 'grade' && (
          <div className="grid grid-cols-2 gap-3">
            {grades.map(g => (
              <SelectableCard 
                key={g.id} 
                selected={selectedIds.includes(g.id)} 
                onClick={() => toggleId(g.id)}
                icon={<GraduationCap className="h-4 w-4" />}
                title={`G-${g.grade_number}`}
                subtitle="Academic"
              />
            ))}
          </div>
        )}

        {activeTab === 'section' && (
          <div className="space-y-6">
            {floors.map(f => (
              <div key={f.id} className="space-y-3">
                <div className="flex items-center gap-2">
                  <div className="h-px flex-1 bg-slate-100 dark:bg-slate-800" />
                  <span className="text-[9px] font-black text-muted-foreground uppercase tracking-[0.2em]">
                    {f.name}
                  </span>
                  <div className="h-px flex-1 bg-slate-100 dark:bg-slate-800" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {sections.filter(s => s.floor_id === f.id).map(s => (
                    <button 
                      key={s.id}
                      onClick={() => toggleId(s.id)}
                      className={cn(
                        "p-3 rounded-xl border text-[11px] font-black uppercase tracking-tighter transition-all duration-300",
                        selectedIds.includes(s.id) 
                          ? "bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-200 dark:shadow-none" 
                          : "bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 hover:border-indigo-600/50"
                      )}
                    >
                      {s.section_label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="p-4 md:p-6 bg-slate-50 dark:bg-slate-900/50 border-t flex items-center justify-between">
        <div className="flex flex-col">
          <span className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">Selected Vector</span>
          <span className="text-sm font-black text-indigo-600">
            {activeTab === 'school' ? 'GLOBAL RELAY' : `${selectedIds.length} TARGET UNITS`}
          </span>
        </div>
        <div className="h-8 w-8 rounded-full bg-indigo-600 flex items-center justify-center text-white shadow-lg">
          <ChevronRight className="h-4 w-4" />
        </div>
      </div>
    </div>
  );
};

const TabItem = ({ active, onClick, label, icon }: { active: boolean, onClick: () => void, label: string, icon: React.ReactNode }) => (
  <button 
    onClick={onClick}
    className={cn(
      "flex-1 py-2 px-1 flex items-center justify-center gap-1.5 rounded-xl text-[10px] font-black transition-all duration-300 uppercase tracking-tighter",
      active 
        ? "bg-white dark:bg-slate-700 text-indigo-600 shadow-sm" 
        : "text-muted-foreground hover:text-indigo-600"
    )}
  >
    {icon}
    {label}
  </button>
);

const SelectableCard = ({ selected, onClick, icon, title, subtitle }: { selected: boolean, onClick: () => void, icon: React.ReactNode, title: string, subtitle: string }) => (
  <div 
    onClick={onClick}
    className={cn(
      "p-4 rounded-2xl border-2 transition-all duration-300 cursor-pointer flex items-center gap-3 relative overflow-hidden group",
      selected 
        ? "bg-indigo-50 border-indigo-600 dark:bg-indigo-950/20" 
        : "bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 hover:border-indigo-600/50"
    )}
  >
    <div className={cn(
      "h-10 w-10 rounded-xl flex items-center justify-center transition-all",
      selected ? "bg-indigo-600 text-white" : "bg-slate-100 dark:bg-slate-700 text-slate-400 group-hover:text-indigo-600"
    )}>
      {icon}
    </div>
    <div className="flex-1">
      <div className={cn("text-sm font-black tracking-tight", selected ? "text-indigo-900 dark:text-indigo-100" : "text-slate-700 dark:text-slate-200")}>
        {title}
      </div>
      <div className="text-[10px] font-bold text-muted-foreground leading-none">{subtitle}</div>
    </div>
    {selected && (
      <CheckCircle2 className="h-4 w-4 text-indigo-600 absolute top-2 right-2 animate-in zoom-in duration-300" />
    )}
  </div>
);

export default ZoneSelector;
