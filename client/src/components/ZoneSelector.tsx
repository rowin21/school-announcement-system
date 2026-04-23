import React, { useState, useEffect } from 'react';
import { API_BASE_URL } from '../config';

interface ZoneSelectorProps {
  onSelectionChange: (selection: { targetType: string, targetIds: number[] }) => void;
}

const ZoneSelector: React.FC<ZoneSelectorProps> = ({ onSelectionChange }) => {
  const [floors, setFloors] = useState<any[]>([]);
  const [grades, setGrades] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  
  const [activeTab, setActiveTab] = useState<'school' | 'floor' | 'grade' | 'section'>('school');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    onSelectionChange({ targetType: activeTab, targetIds: selectedIds });
  }, [activeTab, selectedIds]);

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
    setSelectedIds([]); // Clear selection when switching tabs for simplicity
  };

  const toggleId = (id: number) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  };

  return (
    <div className="card" style={{ height: '100%', display: 'flex', flexDirection: 'column', padding: '0', overflow: 'hidden' }}>
      <div style={{ padding: '20px', borderBottom: '1px solid var(--border)' }}>
        <h3 className="heading-s" style={{ margin: 0 }}>Target Zones</h3>
        <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>Select where to broadcast</p>
      </div>
      
      <div style={{ display: 'flex', background: 'var(--bg-secondary)', padding: '4px' }}>
        <TabItem active={activeTab === 'school'} onClick={() => toggleTab('school')} label="School" />
        <TabItem active={activeTab === 'floor'} onClick={() => toggleTab('floor')} label="Floors" />
        <TabItem active={activeTab === 'grade'} onClick={() => toggleTab('grade')} label="Grades" />
        <TabItem active={activeTab === 'section'} onClick={() => toggleTab('section')} label="Sections" />
      </div>

      <div style={{ flex: 1, padding: '20px', overflowY: 'auto' }}>
        {activeTab === 'school' && (
          <div 
            onClick={() => setSelectedIds([])}
            style={{ 
              height: '100px', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center', 
              border: '2px solid var(--primary)', 
              borderRadius: '12px',
              background: 'rgba(59, 130, 246, 0.05)',
              cursor: 'pointer',
              flexDirection: 'column',
              gap: '8px'
            }}
          >
            <span style={{ fontSize: '24px' }}>🏢</span>
            <span style={{ fontWeight: '700', color: 'var(--primary)' }}>Entire School Selected</span>
          </div>
        )}

        {activeTab === 'floor' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '10px' }}>
            {floors.map(f => (
              <SelectableCard 
                key={f.id} 
                selected={selectedIds.includes(f.id)} 
                onClick={() => toggleId(f.id)}
                icon="🏢"
                title={f.name}
                subtitle={`Level ${f.floor_number}`}
              />
            ))}
          </div>
        )}

        {activeTab === 'grade' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            {grades.map(g => (
              <SelectableCard 
                key={g.id} 
                selected={selectedIds.includes(g.id)} 
                onClick={() => toggleId(g.id)}
                icon="🎓"
                title={`Grade ${g.grade_number}`}
                subtitle=""
              />
            ))}
          </div>
        )}

        {activeTab === 'section' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            {floors.map(f => (
              <div key={f.id}>
                <p style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '8px', letterSpacing: '0.05em' }}>
                  {f.name}
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  {sections.filter(s => s.floor_id === f.id).map(s => (
                    <div 
                      key={s.id}
                      onClick={() => toggleId(s.id)}
                      style={{
                        padding: '10px',
                        borderRadius: '8px',
                        border: '1px solid',
                        borderColor: selectedIds.includes(s.id) ? 'var(--primary)' : 'var(--border)',
                        background: selectedIds.includes(s.id) ? 'rgba(59, 130, 246, 0.05)' : 'white',
                        cursor: 'pointer',
                        fontSize: '14px',
                        fontWeight: '600',
                        textAlign: 'center',
                        transition: 'all 0.2s ease'
                      }}
                    >
                      {s.section_label}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={{ padding: '15px 20px', borderTop: '1px solid var(--border)', background: 'var(--bg-secondary)', fontSize: '12px' }}>
        <span style={{ fontWeight: '600' }}>Selection:</span> {activeTab === 'school' ? 'All Areas' : `${selectedIds.length} ${activeTab}${selectedIds.length !== 1 ? 's' : ''} selected`}
      </div>
    </div>
  );
};

const TabItem = ({ active, onClick, label }: any) => (
  <div 
    onClick={onClick}
    style={{
      flex: 1,
      padding: '8px 0',
      textAlign: 'center',
      fontSize: '13px',
      fontWeight: '600',
      cursor: 'pointer',
      borderRadius: '6px',
      background: active ? 'white' : 'transparent',
      boxShadow: active ? '0 2px 4px rgba(0,0,0,0.05)' : 'none',
      color: active ? 'var(--primary)' : 'var(--text-secondary)',
      transition: 'all 0.2s ease'
    }}
  >
    {label}
  </div>
);

const SelectableCard = ({ selected, onClick, icon, title, subtitle }: any) => (
  <div 
    onClick={onClick}
    style={{
      padding: '12px 16px',
      borderRadius: '12px',
      border: '2px solid',
      borderColor: selected ? 'var(--primary)' : 'var(--border)',
      background: selected ? 'rgba(59, 130, 246, 0.05)' : 'white',
      display: 'flex',
      alignItems: 'center',
      gap: '12px',
      cursor: 'pointer',
      transition: 'all 0.2s ease',
      transform: selected ? 'scale(0.98)' : 'scale(1)'
    }}
  >
    <div style={{ fontSize: '20px', background: selected ? 'var(--primary)' : 'var(--bg-secondary)', width: '40px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '10px', color: selected ? 'white' : 'inherit' }}>
      {icon}
    </div>
    <div style={{ flex: 1 }}>
      <div style={{ fontWeight: '700', fontSize: '15px', color: selected ? 'var(--primary)' : 'inherit' }}>{title}</div>
      {subtitle && <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{subtitle}</div>}
    </div>
    {selected && <div style={{ color: 'var(--primary)' }}>✓</div>}
  </div>
);

export default ZoneSelector;
