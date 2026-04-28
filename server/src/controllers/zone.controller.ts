import { Request, Response } from 'express';
import pool from '../config/db';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

// FLOORS
export const getFloors = async (_req: Request, res: Response) => {
  try {
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM floors ORDER BY floor_number ASC');
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const getFloor = async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM floors WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Not found' });
    res.json(rows[0]);
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
};

export const createFloor = async (req: Request, res: Response) => {
  const { name, floor_number, multicast_ip } = req.body;
  try {
    const [result] = await pool.query<ResultSetHeader>(
      'INSERT INTO floors (name, floor_number, multicast_ip) VALUES (?, ?, ?)',
      [name, floor_number, multicast_ip]
    );
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM floors WHERE id = ?', [result.insertId]);
    res.status(201).json(rows[0]);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const updateFloor = async (req: Request, res: Response) => {
  const { id } = req.params;
  const { name, floor_number, multicast_ip } = req.body;
  try {
    await pool.query(
      'UPDATE floors SET name = ?, floor_number = ?, multicast_ip = ? WHERE id = ?',
      [name, floor_number, multicast_ip, id]
    );
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM floors WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Not found' });
    res.json(rows[0]);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const deleteFloor = async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    await pool.query('DELETE FROM floors WHERE id = ?', [id]);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

// GRADES
export const getGrades = async (_req: Request, res: Response) => {
  try {
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM grades ORDER BY grade_number ASC');
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const getGrade = async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM grades WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Not found' });
    res.json(rows[0]);
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
};

export const createGrade = async (req: Request, res: Response) => {
  const { grade_number, multicast_ip } = req.body;
  try {
    const [result] = await pool.query<ResultSetHeader>(
      'INSERT INTO grades (grade_number, multicast_ip) VALUES (?, ?)',
      [grade_number, multicast_ip]
    );
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM grades WHERE id = ?', [result.insertId]);
    res.status(201).json(rows[0]);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const updateGrade = async (req: Request, res: Response) => {
  const { id } = req.params;
  const { grade_number, multicast_ip } = req.body;
  try {
    await pool.query('UPDATE grades SET grade_number = ?, multicast_ip = ? WHERE id = ?', [grade_number, multicast_ip, id]);
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM grades WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Not found' });
    res.json(rows[0]);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};


export const deleteGrade = async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    // Check if sections reference it
    const [sections] = await pool.query<RowDataPacket[]>('SELECT id FROM sections WHERE grade_id = ?', [id]);
    if (sections.length > 0) return res.status(400).json({ error: 'Cannot delete grade with existing sections' });

    await pool.query('DELETE FROM grades WHERE id = ?', [id]);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

// SECTIONS
export const getSections = async (_req: Request, res: Response) => {
  try {
    const [rows] = await pool.query<RowDataPacket[]>(`
      SELECT s.*, g.grade_number, f.name as floor_name, f.floor_number 
      FROM sections s
      JOIN grades g ON s.grade_id = g.id
      JOIN floors f ON s.floor_id = f.id
    `);
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const getSectionsByFloor = async (req: Request, res: Response) => {
  const { floorId } = req.params;
  try {
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM sections WHERE floor_id = ?', [floorId]);
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const getSectionsByGrade = async (req: Request, res: Response) => {
  const { gradeId } = req.params;
  try {
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM sections WHERE grade_id = ?', [gradeId]);
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const getSection = async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM sections WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Not found' });
    res.json(rows[0]);
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
};

export const createSection = async (req: Request, res: Response) => {
  const { grade_id, floor_id, section_label, multicast_ip } = req.body;
  try {
    const [result] = await pool.query<ResultSetHeader>(
      'INSERT INTO sections (grade_id, floor_id, section_label, multicast_ip) VALUES (?, ?, ?, ?)',
      [grade_id, floor_id, section_label, multicast_ip]
    );
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM sections WHERE id = ?', [result.insertId]);
    res.status(201).json(rows[0]);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const updateSection = async (req: Request, res: Response) => {
  const { id } = req.params;
  const { grade_id, floor_id, section_label, multicast_ip } = req.body;
  try {
    await pool.query(
      'UPDATE sections SET grade_id = ?, floor_id = ?, section_label = ?, multicast_ip = ? WHERE id = ?',
      [grade_id, floor_id, section_label, multicast_ip, id]
    );
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM sections WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Not found' });
    res.json(rows[0]);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const deleteSection = async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const [speakers] = await pool.query<RowDataPacket[]>('SELECT id FROM speakers WHERE section_id = ?', [id]);
    if (speakers.length > 0) return res.status(400).json({ error: 'Cannot delete section with existing speakers' });

    await pool.query('DELETE FROM sections WHERE id = ?', [id]);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

// SPEAKERS
export const getSpeakers = async (_req: Request, res: Response) => {
  try {
    const [rows] = await pool.query<RowDataPacket[]>(`
      SELECT sp.*, s.section_label 
      FROM speakers sp
      LEFT JOIN sections s ON sp.section_id = s.id
    `);
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const getSpeakersBySection = async (req: Request, res: Response) => {
  const { sectionId } = req.params;
  try {
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM speakers WHERE section_id = ?', [sectionId]);
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const getSpeakersByFloor = async (req: Request, res: Response) => {
  const { floorId } = req.params;
  try {
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM speakers WHERE floor_id = ?', [floorId]);
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const createSpeaker = async (req: Request, res: Response) => {
  const { section_id, floor_id, ip_address, label, rtp_port, location_type } = req.body;
  try {
    const [result] = await pool.query<ResultSetHeader>(
      'INSERT INTO speakers (section_id, floor_id, ip_address, label, rtp_port, location_type) VALUES (?, ?, ?, ?, ?, ?)',
      [section_id, floor_id, ip_address, label, rtp_port || 5004, location_type]
    );
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM speakers WHERE id = ?', [result.insertId]);
    res.status(201).json(rows[0]);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const updateSpeaker = async (req: Request, res: Response) => {
  const { id } = req.params;
  const { ip_address, label, rtp_port, location_type, is_active } = req.body;
  try {
    const updates: string[] = [];
    const params: any[] = [];

    if (ip_address !== undefined) { updates.push('ip_address = ?'); params.push(ip_address); }
    if (label !== undefined) { updates.push('label = ?'); params.push(label); }
    if (rtp_port !== undefined) { updates.push('rtp_port = ?'); params.push(rtp_port); }
    if (location_type !== undefined) { updates.push('location_type = ?'); params.push(location_type); }
    if (is_active !== undefined) { updates.push('is_active = ?'); params.push(is_active); }

    if (updates.length === 0) return res.status(400).json({ error: 'No fields to update' });

    params.push(id);
    await pool.query(`UPDATE speakers SET ${updates.join(', ')} WHERE id = ?`, params);
    
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM speakers WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Not found' });
    res.json(rows[0]);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const deleteSpeaker = async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    await pool.query('DELETE FROM speakers WHERE id = ?', [id]);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const toggleSpeaker = async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    await pool.query('UPDATE speakers SET is_active = NOT is_active WHERE id = ?', [id]);
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM speakers WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Not found' });
    res.json(rows[0]);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};
