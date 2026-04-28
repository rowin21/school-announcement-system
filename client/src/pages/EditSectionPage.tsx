import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../config';
import type { Section, Grade, Floor } from '../types';
import { 
  LayoutGrid, 
  ArrowLeft,
  Save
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

const EditSectionPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [floors, setFloors] = useState<Floor[]>([]);
  const [formData, setFormData] = useState({
    section_label: '',
    grade_id: 0,
    floor_id: 0,
    multicast_ip: ''
  });

  const fetchData = useCallback(async () => {
    try {
      const [secRes, gRes, fRes] = await Promise.all([
        fetch(`${API_BASE_URL}/zones/sections/${id}`),
        fetch(`${API_BASE_URL}/zones/grades`),
        fetch(`${API_BASE_URL}/zones/floors`)
      ]);

      if (!secRes.ok) throw new Error('Section not found');
      const section: Section = await secRes.json();
      const gData: Grade[] = await gRes.json();
      const fData: Floor[] = await fRes.json();

      setGrades(gData);
      setFloors(fData);
      setFormData({
        section_label: section.section_label,
        grade_id: section.grade_id,
        floor_id: section.floor_id,
        multicast_ip: section.multicast_ip || ''
      });
      setLoading(false);
    } catch (err: unknown) {
      console.error('Failed to fetch data:', err);
      navigate('/settings');
    }
  }, [id, navigate]);

  useEffect(() => {
    const init = async () => {
      await fetchData();
    };
    init();
  }, [fetchData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await fetch(`${API_BASE_URL}/zones/sections/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      navigate('/settings');
    } catch (err: unknown) {
      console.error('Failed to save section:', err);
    }
  };

  if (loading) return <div className="p-8">Loading...</div>;

  return (
    <div className="max-w-2xl mx-auto p-4 md:p-8 animate-in fade-in duration-500">
      <div className="flex items-center gap-4 mb-8">
        <Button variant="ghost" size="icon" onClick={() => navigate('/settings')} className="rounded-xl">
          <ArrowLeft className="h-6 w-6" />
        </Button>
        <h1 className="text-3xl font-black tracking-tight">Edit Section</h1>
      </div>

      <Card className="border-2 shadow-2xl rounded-3xl overflow-hidden">
        <CardHeader className="bg-slate-50 border-b p-8">
          <CardTitle className="text-xl font-bold flex items-center gap-2">
            <LayoutGrid className="h-5 w-5 text-indigo-600" />
            Organizational Node
          </CardTitle>
          <CardDescription>Update section label and environmental links.</CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="p-8 space-y-6">
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Section Label</Label>
              <Input 
                value={formData.section_label} 
                onChange={e => setFormData({ ...formData, section_label: e.target.value })} 
                className="h-12 rounded-xl border-2 font-bold px-4" 
                required 
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Grade</Label>
                <Select value={String(formData.grade_id)} onValueChange={v => setFormData({ ...formData, grade_id: Number(v) })}>
                  <SelectTrigger className="h-12 rounded-xl border-2 font-bold"><SelectValue placeholder="Select Grade" /></SelectTrigger>
                  <SelectContent className="rounded-xl font-bold">
                    {grades.map(g => <SelectItem key={g.id} value={String(g.id)}>Grade {g.grade_number}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Floor</Label>
                <Select value={String(formData.floor_id)} onValueChange={v => setFormData({ ...formData, floor_id: Number(v) })}>
                  <SelectTrigger className="h-12 rounded-xl border-2 font-bold"><SelectValue placeholder="Select Floor" /></SelectTrigger>
                  <SelectContent className="rounded-xl font-bold">
                    {floors.map(f => <SelectItem key={f.id} value={String(f.id)}>{f.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Multicast IP</Label>
              <Input 
                value={formData.multicast_ip} 
                onChange={e => setFormData({ ...formData, multicast_ip: e.target.value })} 
                className="h-12 rounded-xl border-2 font-bold px-4 font-mono" 
              />
            </div>
          </CardContent>
          <CardFooter className="p-8 bg-slate-50 border-t flex gap-4">
            <Button type="button" variant="outline" className="flex-1 h-14 rounded-2xl font-bold border-2" onClick={() => navigate('/settings')}>Discard</Button>
            <Button type="submit" className="flex-1 h-14 rounded-2xl font-bold bg-indigo-600 hover:bg-indigo-700 shadow-xl">
              <Save className="h-5 w-5 mr-2" />
              Save Changes
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
};

export default EditSectionPage;
