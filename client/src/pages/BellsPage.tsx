import React, { useState, useEffect } from 'react';
import { API_BASE_URL } from '../config';

const BellsPage = () => {
  const [bells, setBells] = useState<any[]>([]);
  const [clips, setClips] = useState<any[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBell, setEditingBell] = useState<any>(null);
  
  const [formData, setFormData] = useState({
    name: '',
    time: '',
    days: [] as number[],
    scope: 'school',
    scope_id: null as number | null,
    audio_clip_id: null as number | null,
    is_active: true
  });

  const [floors, setFloors] = useState<any[]>([]);
  const [grades, setGrades] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);

  useEffect(() => {
    fetchBells();
    fetchClips();
    fetchZones();
  }, []);

  const fetchBells = async () => {
    const res = await fetch(`${API_BASE_URL}/bells`);
    setBells(await res.json());
  };

  const fetchClips = async () => {
    const res = await fetch(`${API_BASE_URL}/audio/clips`);
    const data = await res.json();
    setClips(data.filter((c: any) => c.clip_type === 'bell'));
  };

  const fetchZones = async () => {
    const [f, g, s] = await Promise.all([
      fetch(`${API_BASE_URL}/zones/floors`).then(r => r.json()),
      fetch(`${API_BASE_URL}/zones/grades`).then(r => r.json()),
      fetch(`${API_BASE_URL}/zones/sections`).then(r => r.json())
    ]);
    setFloors(f);
    setGrades(g);
    setSections(s);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
  };

  const deleteBell = async (id: number) => {
    if (!confirm('Are you sure?')) return;
    await fetch(`${API_BASE_URL}/bells/${id}`, { method: 'DELETE' });
    fetchBells();
  };

  const toggleBell = async (id: number) => {
    await fetch(`${API_BASE_URL}/bells/${id}/toggle`, { method: 'PATCH' });
    fetchBells();
  };

  const openEdit = (bell: any) => {
    setEditingBell(bell);
    setFormData({
      name: bell.name,
      time: bell.time,
      days: bell.days,
      scope: bell.scope,
      scope_id: bell.scope_id,
      audio_clip_id: bell.audio_clip_id,
      is_active: bell.is_active
    });
    setIsModalOpen(true);
  };

  const daysLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h2 className="heading-l">Bell Schedules</h2>
        <button className="btn-primary" onClick={() => setIsModalOpen(true)}>+ Add Bell</button>
      </div>

      <div className="card">
        <table style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '2px solid var(--border)' }}>
              <th style={{ padding: '12px' }}>Name</th>
              <th style={{ padding: '12px' }}>Time</th>
              <th style={{ padding: '12px' }}>Days</th>
              <th style={{ padding: '12px' }}>Scope</th>
              <th style={{ padding: '12px' }}>Status</th>
              <th style={{ padding: '12px' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {bells.map(b => (
              <tr key={b.id} style={{ borderBottom: '1px solid var(--border)' }}>
                <td style={{ padding: '12px' }}>{b.name}</td>
                <td style={{ padding: '12px' }}>{b.time}</td>
                <td style={{ padding: '12px' }}>{b.days.map((d: number) => daysLabels[d]).join(', ')}</td>
                <td style={{ padding: '12px' }}>{b.scope}</td>
                <td style={{ padding: '12px' }}>
                  <button className="btn-outline" onClick={() => toggleBell(b.id)} style={{ padding: '4px 8px', fontSize: '12px' }}>
                    {b.is_active ? '✅ Active' : '❌ Inactive'}
                  </button>
                </td>
                <td style={{ padding: '12px' }}>
                  <button className="btn-outline" onClick={() => openEdit(b)} style={{ marginRight: '8px' }}>Edit</button>
                  <button className="btn-outline" onClick={() => deleteBell(b.id)} style={{ color: 'var(--danger)' }}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {isModalOpen && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100
        }}>
          <div className="card" style={{ width: '500px' }}>
            <h3 className="heading-m">{editingBell ? 'Edit Bell' : 'Add New Bell'}</h3>
            <form onSubmit={handleSubmit}>
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', marginBottom: '4px' }}>Name</label>
                <input type="text" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} required />
              </div>
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', marginBottom: '4px' }}>Time</label>
                <input type="time" value={formData.time} onChange={e => setFormData({ ...formData, time: e.target.value })} required />
              </div>
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', marginBottom: '4px' }}>Days</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                  {daysLabels.map((day, idx) => (
                    <label key={day} style={{ fontSize: '14px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <input 
                        type="checkbox" 
                        checked={formData.days.includes(idx)} 
                        onChange={e => {
                          const newDays = e.target.checked 
                            ? [...formData.days, idx] 
                            : formData.days.filter(d => d !== idx);
                          setFormData({ ...formData, days: newDays });
                        }}
                      />
                      {day}
                    </label>
                  ))}
                </div>
              </div>
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', marginBottom: '4px' }}>Scope</label>
                <select value={formData.scope} onChange={e => setFormData({ ...formData, scope: e.target.value as any, scope_id: null })}>
                  <option value="school">School-wide</option>
                  <option value="floor">Floor</option>
                  <option value="grade">Grade</option>
                  <option value="section">Section</option>
                </select>
              </div>
              {formData.scope !== 'school' && (
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', marginBottom: '4px' }}>Target ID</label>
                  <select value={formData.scope_id || ''} onChange={e => setFormData({ ...formData, scope_id: Number(e.target.value) })} required>
                    <option value="">Select target...</option>
                    {formData.scope === 'floor' && floors.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                    {formData.scope === 'grade' && grades.map(g => <option key={g.id} value={g.id}>Grade {g.grade_number}</option>)}
                    {formData.scope === 'section' && sections.map(s => <option key={s.id} value={s.id}>{s.section_label}</option>)}
                  </select>
                </div>
              )}
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', marginBottom: '4px' }}>Audio Clip</label>
                <select value={formData.audio_clip_id || ''} onChange={e => setFormData({ ...formData, audio_clip_id: e.target.value ? Number(e.target.value) : null })}>
                  <option value="">Default/None</option>
                  {clips.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                </select>
              </div>
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '24px' }}>
                <button type="button" className="btn-outline" onClick={() => setIsModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn-primary">Save Bell</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default BellsPage;
