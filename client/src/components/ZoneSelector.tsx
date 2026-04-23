import React, { useState, useEffect } from 'react';
import { API_BASE_URL } from '../config';

interface Zone {
  id: number;
  name?: string;
  section_label?: string;
  grade_number?: number;
  floor_id?: number;
  grade_id?: number;
}

interface ZoneSelectorProps {
  onSelectionChange: (selection: { targetType: string, targetIds: number[] }) => void;
}

const ZoneSelector: React.FC<ZoneSelectorProps> = ({ onSelectionChange }) => {
  const [floors, setFloors] = useState<any[]>([]);
  const [grades, setGrades] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  
  const [selectedType, setSelectedType] = useState<'school' | 'floor' | 'grade' | 'section'>('school');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    onSelectionChange({ targetType: selectedType, targetIds: selectedIds });
  }, [selectedType, selectedIds]);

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

  const toggleId = (type: typeof selectedType, id: number) => {
    if (selectedType !== type) {
      setSelectedType(type);
      setSelectedIds([id]);
    } else {
      setSelectedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
    }
  };

  return (
    <div className="card" style={{ height: '100%' }}>
      <h3 className="heading-m">Zone Selector</h3>
      
      <div style={{ marginBottom: '16px' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: '600' }}>
          <input 
            type="radio" 
            checked={selectedType === 'school'} 
            onChange={() => { setSelectedType('school'); setSelectedIds([]); }} 
          />
          School-wide
        </label>
      </div>

      <div style={{ marginBottom: '24px' }}>
        <p style={{ fontWeight: '600', marginBottom: '8px' }}>By Floor</p>
        <div style={{ paddingLeft: '12px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
          {floors.map(f => (
            <div key={f.id}>
               <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                <input 
                  type="checkbox" 
                  checked={selectedType === 'floor' && selectedIds.includes(f.id)} 
                  onChange={() => toggleId('floor', f.id)} 
                />
                {f.name} (Floor {f.floor_number})
              </label>
              <div style={{ paddingLeft: '24px', fontSize: '14px', color: 'var(--text-secondary)' }}>
                {sections.filter(s => s.floor_id === f.id).map(s => (
                  <label key={s.id} style={{ display: 'flex', alignItems: 'center', gap: '6px', margin: '2px 0' }}>
                    <input 
                      type="checkbox" 
                      checked={selectedType === 'section' && selectedIds.includes(s.id)} 
                      onChange={() => toggleId('section', s.id)} 
                    />
                    {s.section_label}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <p style={{ fontWeight: '600', marginBottom: '8px' }}>By Grade</p>
        <div style={{ paddingLeft: '12px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
          {grades.map(g => (
            <label key={g.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
              <input 
                type="checkbox" 
                checked={selectedType === 'grade' && selectedIds.includes(g.id)} 
                onChange={() => toggleId('grade', g.id)} 
              />
              Grade {g.grade_number}
            </label>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ZoneSelector;
