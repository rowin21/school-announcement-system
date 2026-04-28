import React, { useState, useEffect, useCallback } from 'react';
import { API_BASE_URL } from '../config';
import type { Floor, Grade, Section, SystemSettings, AudioClip } from '../types';

const SettingsPage = () => {
  const [floors, setFloors] = useState<Floor[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [settings, setSettings] = useState<SystemSettings>({ school_name: '', timezone: '' });

  const fetchMetadata = useCallback(async () => {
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
  }, []);

  const updateSetting = async (key: string, value: string) => {
    await fetch(`${API_BASE_URL}/settings/${key}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value })
    });
    fetchMetadata();
  };

  useEffect(() => {
    const init = async () => {
      await fetchMetadata();
    };
    init();
  }, [fetchMetadata]);

  return (
    <div>
      <h2 className="heading-l">Settings</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <div className="card">
          <h3 className="heading-s" style={{ marginBottom: '16px' }}>General Settings</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '10px', alignItems: 'center' }}>
            <label>School-wide Multicast IP:</label>
            <div style={{ display: 'flex', gap: '10px' }}>
              <input 
                value={settings.school_multicast_ip || ''} 
                onChange={(e) => setSettings({ ...settings, school_multicast_ip: e.target.value })}
                placeholder="e.g. 239.1.1.1"
              />
              <button className="btn-primary" onClick={() => updateSetting('school_multicast_ip', settings.school_multicast_ip)}>Update</button>
            </div>
          </div>
        </div>
        <AccordionSection title="Floors" refreshMetadata={fetchMetadata}>
          {(refresh) => <ZoneList data={floors} refresh={() => { refresh(); fetchMetadata(); }} type="floor" />}
        </AccordionSection>
        <AccordionSection title="Grades" refreshMetadata={fetchMetadata}>
          {(refresh) => <ZoneList data={grades} refresh={() => { refresh(); fetchMetadata(); }} type="grade" />}
        </AccordionSection>
        <AccordionSection title="Sections" refreshMetadata={fetchMetadata}>
          {(refresh) => <ZoneList data={sections} refresh={() => { refresh(); fetchMetadata(); }} type="section" grades={grades} floors={floors} />}
        </AccordionSection>
        <AccordionSection title="Bell Audio Library" refreshMetadata={fetchMetadata}>
          {(refresh) => <BellAudioList refresh={() => { refresh(); fetchMetadata(); }} />}
        </AccordionSection>
      </div>
    </div>
  );
};

interface AccordionSectionProps {
  title: string;
  children: (refresh: () => Promise<void>) => React.ReactNode;
  refreshMetadata: () => Promise<void>;
}

const AccordionSection = ({ title, children, refreshMetadata }: AccordionSectionProps) => {
  const [isOpen, setIsOpen] = useState(false);

  const refresh = async () => {
    await refreshMetadata();
  };

  return (
    <div className="card" style={{ padding: 0 }}>
      <div 
        onClick={() => setIsOpen(!isOpen)} 
        style={{ padding: '20px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: '700' }}
      >
        {title}
        <span>{isOpen ? '▲' : '▼'}</span>
      </div>
      {isOpen && (
        <div style={{ padding: '0 20px 20px 20px', borderTop: '1px solid var(--border)' }}>
          {children(refresh)}
        </div>
      )}
    </div>
  );
};

type ZoneItem = Floor | Grade | Section;

interface ZoneListProps {
  data: ZoneItem[];
  refresh: () => void;
  type: 'floor' | 'grade' | 'section';
  grades?: Grade[];
  floors?: Floor[];
}

const ZoneList = ({ data, refresh, type, grades, floors }: ZoneListProps) => {
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState<Partial<ZoneItem>>({});

  const handleDelete = async (id: number) => {
    if (!window.confirm(`Are you sure you want to delete this ${type}?`)) return;
    await fetch(`${API_BASE_URL}/zones/${type}s/${id}`, { method: 'DELETE' });
    refresh();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const method = editingId ? 'PUT' : 'POST';
    const url = editingId ? `${API_BASE_URL}/zones/${type}s/${editingId}` : `${API_BASE_URL}/zones/${type}s`;
    
    await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData)
    });
    setIsAdding(false);
    setEditingId(null);
    setFormData({});
    refresh();
  };

  const startEdit = (item: Floor | Grade | Section) => {
    setEditingId(item.id);
    setFormData(item);
    setIsAdding(true);
  };

  return (
    <div style={{ paddingTop: '20px' }}>
      <table style={{ width: '100%', textAlign: 'left' }}>
        <thead>
          <tr style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>
            <th style={{ padding: '8px' }}>Name / Info</th>
            <th style={{ padding: '8px' }}>Multicast IP</th>
            <th style={{ padding: '8px' }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {data.map((item) => (
            <tr key={item.id} style={{ borderBottom: '1px solid var(--border)' }}>
              <td style={{ padding: '8px' }}>
                {type === 'floor' && `${(item as Floor).name} (Lvl ${(item as Floor).floor_number})`}
                {type === 'grade' && `Grade ${(item as Grade).grade_number}`}
                {type === 'section' && `${(item as Section).section_label}`}
              </td>
              <td style={{ padding: '8px' }}>
                <code>{(item as Floor | Grade | Section).multicast_ip || '-'}</code>
              </td>
              <td style={{ padding: '8px', display: 'flex', gap: '8px' }}>
                <button className="btn-outline" onClick={() => startEdit(item)} style={{ padding: '4px 8px' }}>Edit</button>
                <button className="btn-outline" onClick={() => handleDelete(item.id)} style={{ color: 'var(--danger)', padding: '4px 8px' }}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      
      {!isAdding ? (
        <button className="btn-primary" onClick={() => { setIsAdding(true); setEditingId(null); setFormData({}); }} style={{ marginTop: '16px' }}>+ Add {type}</button>
      ) : (
        <form onSubmit={handleSave} style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '10px', maxWidth: '400px' }}>
          <h4 style={{ margin: 0 }}>{editingId ? 'Edit' : 'Add New'} {type}</h4>
          {type === 'floor' && (
            <>
              <input placeholder="Floor Name (e.g. Ground Floor)" value={(formData as Floor).name || ''} onChange={e => setFormData({ ...formData, name: e.target.value })} required />
              <input type="number" placeholder="Floor Number" value={(formData as Floor).floor_number || ''} onChange={e => setFormData({ ...formData, floor_number: Number(e.target.value) })} required />
              <input placeholder="Multicast IP (e.g. 239.1.1.10)" value={(formData as Floor).multicast_ip || ''} onChange={e => setFormData({ ...formData, multicast_ip: e.target.value })} />
            </>
          )}
          {type === 'grade' && (
            <>
              <input type="number" placeholder="Grade Number (e.g. 1, 2, 3)" value={(formData as Grade).grade_number || ''} onChange={e => setFormData({ ...formData, grade_number: Number(e.target.value) })} required />
              <input placeholder="Multicast IP (e.g. 239.1.1.20)" value={(formData as Grade).multicast_ip || ''} onChange={e => setFormData({ ...formData, multicast_ip: e.target.value })} />
            </>
          )}
          {type === 'section' && (
             <>
              <input placeholder="Section Label (e.g. A, B, Rose)" value={(formData as Section).section_label || ''} onChange={e => setFormData({ ...formData, section_label: e.target.value })} required />
              <select value={(formData as Section).grade_id || ''} onChange={e => setFormData({ ...formData, grade_id: Number(e.target.value) })} required>
                <option value="">Select Grade...</option>
                {grades && grades.map((g: Grade) => <option key={g.id} value={g.id}>Grade {g.grade_number}</option>)}
              </select>
              <select value={(formData as Section).floor_id || ''} onChange={e => setFormData({ ...formData, floor_id: Number(e.target.value) })} required>
                <option value="">Select Floor...</option>
                {floors && floors.map((f: Floor) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
              <input placeholder="Speaker IP (e.g. 192.168.1.100)" value={(formData as Section).multicast_ip || ''} onChange={e => setFormData({ ...formData, multicast_ip: e.target.value })} />
             </>
          )}
          <div style={{ display: 'flex', gap: '10px' }}>
            <button type="submit" className="btn-primary">{editingId ? 'Update' : 'Save'}</button>
            <button type="button" className="btn-outline" onClick={() => { setIsAdding(false); setEditingId(null); setFormData({}); }}>Cancel</button>
          </div>
        </form>
      )}
    </div>
  );
};


interface BellAudioListProps {
  refresh: () => void;
}

const BellAudioList = ({ refresh }: BellAudioListProps) => {
  const [clips, setClips] = useState<AudioClip[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [label, setLabel] = useState('');
  
  const fetchClips = async () => {
    const res = await fetch(`${API_BASE_URL}/audio/clips`);
    const allClips = await res.json();
    setClips(allClips.filter((c: AudioClip) => c.clip_type === 'bell'));
  };

  useEffect(() => {
    const init = async () => {
      await fetchClips();
    };
    init();
  }, []);

  const handleUpload = async (file: File) => {
    if (!label) {
      alert('Please enter a label for the bell sound first.');
      return;
    }
    const formData = new FormData();
    formData.append('audio', file);
    formData.append('label', label);
    formData.append('clip_type', 'bell');

    await fetch(`${API_BASE_URL}/audio/upload`, {
      method: 'POST',
      body: formData
    });
    setLabel('');
    setIsAdding(false);
    fetchClips();
    refresh();
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this bell sound?')) return;
    await fetch(`${API_BASE_URL}/audio/clips/${id}`, { method: 'DELETE' });
    fetchClips();
    refresh();
  };

  return (
    <div style={{ paddingTop: '20px' }}>
      <table style={{ width: '100%', textAlign: 'left' }}>
        <thead>
          <tr style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>
            <th style={{ padding: '8px' }}>Label</th>
            <th style={{ padding: '8px' }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {clips.map((item) => (
            <tr key={item.id} style={{ borderBottom: '1px solid var(--border)' }}>
              <td style={{ padding: '8px' }}>{item.label}</td>
              <td style={{ padding: '8px' }}>
                <button className="btn-outline" onClick={() => handleDelete(item.id)} style={{ color: 'var(--danger)', padding: '4px 8px' }}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {!isAdding ? (
        <button className="btn-primary" onClick={() => setIsAdding(true)} style={{ marginTop: '16px' }}>+ Upload Bell Sound</button>
      ) : (
        <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '10px', maxWidth: '300px' }}>
          <input placeholder="Bell Label (e.g. Period Start)" value={label} onChange={e => setLabel(e.target.value)} required />
          <input type="file" accept=".wav,.mp3" onChange={e => e.target.files?.[0] && handleUpload(e.target.files[0])} />
          <button type="button" className="btn-outline" onClick={() => setIsAdding(false)}>Cancel</button>
        </div>
      )}
    </div>
  );
};

export default SettingsPage;
