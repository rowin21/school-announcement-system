import React, { useState, useEffect } from 'react';
import { API_BASE_URL } from '../config';

const SettingsPage = () => {
  const [floors, setFloors] = useState<any[]>([]);
  const [grades, setGrades] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);

  const fetchMetadata = async () => {
    const [f, g, s] = await Promise.all([
      fetch(`${API_BASE_URL}/zones/floors`).then(r => r.json()),
      fetch(`${API_BASE_URL}/zones/grades`).then(r => r.json()),
      fetch(`${API_BASE_URL}/zones/sections`).then(r => r.json())
    ]);
    setFloors(f);
    setGrades(g);
    setSections(s);
  };

  useEffect(() => {
    fetchMetadata();
  }, []);

  return (
    <div>
      <h2 className="heading-l">Settings</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <AccordionSection title="Floors" refreshMetadata={fetchMetadata}>
          {(refresh) => <ZoneList data={floors} refresh={() => { refresh(); fetchMetadata(); }} type="floor" />}
        </AccordionSection>
        <AccordionSection title="Grades" refreshMetadata={fetchMetadata}>
          {(refresh) => <ZoneList data={grades} refresh={() => { refresh(); fetchMetadata(); }} type="grade" />}
        </AccordionSection>
        <AccordionSection title="Sections" refreshMetadata={fetchMetadata}>
          {(refresh) => <ZoneList data={sections} refresh={() => { refresh(); fetchMetadata(); }} type="section" grades={grades} floors={floors} />}
        </AccordionSection>
        <AccordionSection title="Speakers" refreshMetadata={fetchMetadata}>
          {(refresh) => <SpeakerList refresh={() => { refresh(); fetchMetadata(); }} sections={sections} floors={floors} />}
        </AccordionSection>
      </div>
    </div>
  );
};

const AccordionSection = ({ title, children, refreshMetadata }: any) => {
  const [isOpen, setIsOpen] = useState(false);
  const [localData, setLocalData] = useState<any[]>([]);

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

const ZoneList = ({ data, refresh, type, grades, floors }: any) => {
  const [isAdding, setIsAdding] = useState(false);
  const [formData, setFormData] = useState<any>({});

  const handleDelete = async (id: number) => {
    await fetch(`${API_BASE_URL}/zones/${type}s/${id}`, { method: 'DELETE' });
    refresh();
  };

  const handleSave = async (e: any) => {
    e.preventDefault();
    await fetch(`${API_BASE_URL}/zones/${type}s`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData)
    });
    setIsAdding(false);
    setFormData({});
    refresh();
  };

  return (
    <div style={{ paddingTop: '20px' }}>
      <table style={{ width: '100%', textAlign: 'left' }}>
        <thead>
          <tr style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>
            <th style={{ padding: '8px' }}>Name / Info</th>
            <th style={{ padding: '8px' }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {data.map((item: any) => (
            <tr key={item.id} style={{ borderBottom: '1px solid var(--border)' }}>
              <td style={{ padding: '8px' }}>
                {type === 'floor' && `${item.name} (Lvl ${item.floor_number})`}
                {type === 'grade' && `Grade ${item.grade_number}`}
                {type === 'section' && `${item.section_label}`}
              </td>
              <td style={{ padding: '8px' }}>
                <button className="btn-outline" onClick={() => handleDelete(item.id)} style={{ color: 'var(--danger)', padding: '4px 8px' }}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      
      {!isAdding ? (
        <button className="btn-primary" onClick={() => setIsAdding(true)} style={{ marginTop: '16px' }}>+ Add {type}</button>
      ) : (
        <form onSubmit={handleSave} style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '10px', maxWidth: '400px' }}>
          {type === 'floor' && (
            <>
              <input placeholder="Floor Name (e.g. Ground Floor)" onChange={e => setFormData({ ...formData, name: e.target.value })} required />
              <input type="number" placeholder="Floor Number" onChange={e => setFormData({ ...formData, floor_number: e.target.value })} required />
            </>
          )}
          {type === 'grade' && (
            <input type="number" placeholder="Grade Number (e.g. 1, 2, 3)" onChange={e => setFormData({ ...formData, grade_number: e.target.value })} required />
          )}
          {type === 'section' && (
             <>
              <input placeholder="Section Label (e.g. A, B, Rose)" onChange={e => setFormData({ ...formData, section_label: e.target.value })} required />
              <select onChange={e => setFormData({ ...formData, grade_id: Number(e.target.value) })} required>
                <option value="">Select Grade...</option>
                {grades.map((g: any) => <option key={g.id} value={g.id}>Grade {g.grade_number}</option>)}
              </select>
              <select onChange={e => setFormData({ ...formData, floor_id: Number(e.target.value) })} required>
                <option value="">Select Floor...</option>
                {floors.map((f: any) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
             </>
          )}
          <div style={{ display: 'flex', gap: '10px' }}>
            <button type="submit" className="btn-primary">Save</button>
            <button type="button" className="btn-outline" onClick={() => setIsAdding(false)}>Cancel</button>
          </div>
        </form>
      )}
    </div>
  );
};

const SpeakerList = ({ refresh, sections, floors }: any) => {
  const [data, setData] = useState<any[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [formData, setFormData] = useState<any>({ rtp_port: 5004, location_type: 'classroom' });

  const fetchSpeakers = async () => {
    const res = await fetch(`${API_BASE_URL}/zones/speakers`);
    setData(await res.json());
  };

  useEffect(() => {
    fetchSpeakers();
  }, []);

  const handleToggle = async (id: number) => {
    await fetch(`${API_BASE_URL}/zones/speakers/${id}/toggle`, { method: 'PATCH' });
    fetchSpeakers();
  };

  const handleDelete = async (id: number) => {
    await fetch(`${API_BASE_URL}/zones/speakers/${id}`, { method: 'DELETE' });
    fetchSpeakers();
  };

  const handleSave = async (e: any) => {
    e.preventDefault();
    await fetch(`${API_BASE_URL}/zones/speakers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData)
    });
    setIsAdding(false);
    setFormData({ rtp_port: 5004, location_type: 'classroom' });
    fetchSpeakers();
    refresh();
  };

  return (
    <div style={{ paddingTop: '20px' }}>
       <table style={{ width: '100%', textAlign: 'left' }}>
        <thead>
          <tr style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>
            <th style={{ padding: '8px' }}>Label</th>
            <th style={{ padding: '8px' }}>IP:Port</th>
            <th style={{ padding: '8px' }}>Status</th>
            <th style={{ padding: '8px' }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {data.map((item: any) => (
            <tr key={item.id} style={{ borderBottom: '1px solid var(--border)' }}>
              <td style={{ padding: '8px' }}>{item.label}</td>
              <td style={{ padding: '8px' }}>{item.ip_address}:{item.rtp_port}</td>
              <td style={{ padding: '8px' }}>
                <button className="btn-outline" onClick={() => handleToggle(item.id)} style={{ padding: '4px 8px' }}>
                  {item.is_active ? '✅' : '❌'}
                </button>
              </td>
              <td style={{ padding: '8px' }}>
                 <button className="btn-outline" onClick={() => handleDelete(item.id)} style={{ color: 'var(--danger)', padding: '4px 8px' }}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {!isAdding ? (
        <button className="btn-primary" onClick={() => setIsAdding(true)} style={{ marginTop: '16px' }}>+ Add Speaker</button>
      ) : (
        <form onSubmit={handleSave} style={{ marginTop: '16px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <input placeholder="Speaker Label (e.g. Room 101)" onChange={e => setFormData({ ...formData, label: e.target.value })} required />
          <input placeholder="IP Address (e.g. 192.168.1.50)" onChange={e => setFormData({ ...formData, ip_address: e.target.value })} required />
          <input type="number" placeholder="Port (Default 5004)" value={formData.rtp_port} onChange={e => setFormData({ ...formData, rtp_port: e.target.value })} />
          <select onChange={e => setFormData({ ...formData, location_type: e.target.value })}>
            <option value="classroom">Classroom</option>
            <option value="corridor">Corridor</option>
            <option value="office">Office</option>
            <option value="hall">Hall</option>
          </select>
          <select onChange={e => setFormData({ ...formData, section_id: e.target.value ? Number(e.target.value) : null })}>
            <option value="">Select Section (Optional)...</option>
            {sections.map((s: any) => <option key={s.id} value={s.id}>{s.section_label}</option>)}
          </select>
          <select onChange={e => setFormData({ ...formData, floor_id: e.target.value ? Number(e.target.value) : null })}>
            <option value="">Select Floor (Optional)...</option>
            {floors.map((f: any) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
          <button type="submit" className="btn-primary">Save Speaker</button>
          <button type="button" className="btn-outline" onClick={() => setIsAdding(false)}>Cancel</button>
        </form>
      )}
    </div>
  );
}

export default SettingsPage;
