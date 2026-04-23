import React, { useState, useEffect } from 'react';

const SettingsPage = () => {
  return (
    <div>
      <h2 className="heading-l">Settings</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <AccordionSection title="Floors" endpoint="/api/zones/floors">
          {(data, refresh) => <ZoneList data={data} refresh={refresh} type="floor" />}
        </AccordionSection>
        <AccordionSection title="Grades" endpoint="/api/zones/grades">
          {(data, refresh) => <ZoneList data={data} refresh={refresh} type="grade" />}
        </AccordionSection>
        <AccordionSection title="Sections" endpoint="/api/zones/sections">
          {(data, refresh) => <ZoneList data={data} refresh={refresh} type="section" />}
        </AccordionSection>
        <AccordionSection title="Speakers" endpoint="/api/zones/speakers">
          {(data, refresh) => <SpeakerList data={data} refresh={refresh} />}
        </AccordionSection>
      </div>
    </div>
  );
};

const AccordionSection = ({ title, endpoint, children }: { title: string, endpoint: string, children: (data: any[], refresh: () => void) => React.ReactNode }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [data, setData] = useState<any[]>([]);

  const refresh = async () => {
    const res = await fetch(`http://localhost:4000${endpoint}`);
    setData(await res.json());
  };

  useEffect(() => {
    if (isOpen) refresh();
  }, [isOpen]);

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
          {children(data, refresh)}
        </div>
      )}
    </div>
  );
};

const ZoneList = ({ data, refresh, type }: any) => {
  const [isAdding, setIsAdding] = useState(false);
  const [formData, setFormData] = useState<any>({});

  const handleDelete = async (id: number) => {
    await fetch(`http://localhost:4000/api/zones/${type}s/${id}`, { method: 'DELETE' });
    refresh();
  };

  const handleSave = async (e: any) => {
    e.preventDefault();
    await fetch(`http://localhost:4000/api/zones/${type}s`, {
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
        <form onSubmit={handleSave} style={{ marginTop: '16px', display: 'flex', gap: '10px' }}>
          {type === 'floor' && (
            <>
              <input placeholder="Name" onChange={e => setFormData({ ...formData, name: e.target.value })} required />
              <input type="number" placeholder="Number" onChange={e => setFormData({ ...formData, floor_number: e.target.value })} required />
            </>
          )}
          {type === 'grade' && (
            <input type="number" placeholder="Grade Number" onChange={e => setFormData({ ...formData, grade_number: e.target.value })} required />
          )}
          {type === 'section' && (
             <>
              <input placeholder="Label" onChange={e => setFormData({ ...formData, section_label: e.target.value })} required />
              <input type="number" placeholder="Grade ID" onChange={e => setFormData({ ...formData, grade_id: e.target.value })} required />
              <input type="number" placeholder="Floor ID" onChange={e => setFormData({ ...formData, floor_id: e.target.value })} required />
             </>
          )}
          <button type="submit" className="btn-primary">Save</button>
          <button type="button" className="btn-outline" onClick={() => setIsAdding(false)}>Cancel</button>
        </form>
      )}
    </div>
  );
};

const SpeakerList = ({ data, refresh }: any) => {
  const [isAdding, setIsAdding] = useState(false);
  const [formData, setFormData] = useState<any>({ rtp_port: 5004, location_type: 'classroom' });

  const handleToggle = async (id: number) => {
    await fetch(`http://localhost:4000/api/zones/speakers/${id}/toggle`, { method: 'PATCH' });
    refresh();
  };

  const handleDelete = async (id: number) => {
    await fetch(`http://localhost:4000/api/zones/speakers/${id}`, { method: 'DELETE' });
    refresh();
  };

  const handleSave = async (e: any) => {
    e.preventDefault();
    await fetch(`http://localhost:4000/api/zones/speakers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData)
    });
    setIsAdding(false);
    setFormData({ rtp_port: 5004, location_type: 'classroom' });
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
          <input placeholder="Label" onChange={e => setFormData({ ...formData, label: e.target.value })} required />
          <input placeholder="IP Address" onChange={e => setFormData({ ...formData, ip_address: e.target.value })} required />
          <input type="number" placeholder="Port (5004)" onChange={e => setFormData({ ...formData, rtp_port: e.target.value })} />
          <select onChange={e => setFormData({ ...formData, location_type: e.target.value })}>
            <option value="classroom">Classroom</option>
            <option value="corridor">Corridor</option>
            <option value="office">Office</option>
          </select>
          <input type="number" placeholder="Section ID" onChange={e => setFormData({ ...formData, section_id: e.target.value })} />
          <input type="number" placeholder="Floor ID" onChange={e => setFormData({ ...formData, floor_id: e.target.value })} />
          <button type="submit" className="btn-primary">Save</button>
          <button type="button" className="btn-outline" onClick={() => setIsAdding(false)}>Cancel</button>
        </form>
      )}
    </div>
  );
}

export default SettingsPage;
