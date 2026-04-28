import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../config';
import type { Floor } from '../types';
import { 
  Layers, 
  ArrowLeft,
  Save,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const EditFloorPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [formData, setFormData] = useState({
    name: '',
    floor_number: 0,
    multicast_ip: ''
  });

  const fetchFloor = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/zones/floors/${id}`);
      if (!res.ok) throw new Error('Floor not found');
      const data: Floor = await res.json();
      setFormData({
        name: data.name,
        floor_number: data.floor_number,
        multicast_ip: data.multicast_ip || ''
      });
      setLoading(false);
    } catch (err: unknown) {
      console.error('Failed to fetch floor:', err);
      navigate('/settings');
    }
  }, [id, navigate]);

  useEffect(() => {
    const init = async () => {
      await fetchFloor();
    };
    init();
  }, [fetchFloor]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await fetch(`${API_BASE_URL}/zones/floors/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      navigate('/settings');
    } catch (err: unknown) {
      console.error('Failed to save floor:', err);
    }
  };

  if (loading) return <div className="p-8">Loading...</div>;

  return (
    <div className="max-w-2xl mx-auto p-4 md:p-8 animate-in fade-in duration-500">
      <div className="flex items-center gap-4 mb-8">
        <Button variant="ghost" size="icon" onClick={() => navigate('/settings')} className="rounded-xl">
          <ArrowLeft className="h-6 w-6" />
        </Button>
        <h1 className="text-3xl font-black tracking-tight">Edit Floor</h1>
      </div>

      <Card className="border-2 shadow-2xl rounded-3xl overflow-hidden">
        <CardHeader className="bg-slate-50 border-b p-8">
          <CardTitle className="text-xl font-bold flex items-center gap-2">
            <Layers className="h-5 w-5 text-indigo-600" />
            Infrastructure Node
          </CardTitle>
          <CardDescription>Update floor designation and network vector.</CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="p-8 space-y-6">
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Floor Name</Label>
              <Input 
                value={formData.name} 
                onChange={e => setFormData({ ...formData, name: e.target.value })} 
                className="h-12 rounded-xl border-2 font-bold px-4" 
                required 
              />
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Level Number</Label>
              <Input 
                type="number" 
                value={formData.floor_number} 
                onChange={e => setFormData({ ...formData, floor_number: Number(e.target.value) })} 
                className="h-12 rounded-xl border-2 font-bold px-4" 
                required 
              />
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

export default EditFloorPage;
