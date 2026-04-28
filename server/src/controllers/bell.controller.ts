import { Request, Response } from 'express';
import pool from '../config/db';
import { RowDataPacket, ResultSetHeader } from 'mysql2';
import * as schedulerService from '../services/scheduler.service';

export const getBells = async (_req: Request, res: Response) => {
  try {
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM bell_schedules ORDER BY time ASC');
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const getBellById = async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM bell_schedules WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Bell not found' });
    res.json(rows[0]);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const createBell = async (req: Request, res: Response) => {
  const { name, time, days, scope, scope_id, audio_clip_id, is_active } = req.body;
  try {
    const [result] = await pool.query<ResultSetHeader>(
      'INSERT INTO bell_schedules (name, time, days, scope, scope_id, audio_clip_id, is_active) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [name, time, JSON.stringify(days), scope, scope_id, audio_clip_id, is_active ?? true]
    );
    
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM bell_schedules WHERE id = ?', [result.insertId]);
    const newBell = rows[0];
    
    if (newBell.is_active) {
      await schedulerService.reloadJob(newBell.id);
    }
    
    res.status(201).json(newBell);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const updateBell = async (req: Request, res: Response) => {
  const { id } = req.params;
  const { name, time, days, scope, scope_id, audio_clip_id, is_active } = req.body;
  try {
    await pool.query(
      'UPDATE bell_schedules SET name=?, time=?, days=?, scope=?, scope_id=?, audio_clip_id=?, is_active=? WHERE id=?',
      [name, time, JSON.stringify(days), scope, scope_id, audio_clip_id, is_active, id]
    );
    
    await schedulerService.reloadJob(Number(id));
    
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM bell_schedules WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Not found' });
    res.json(rows[0]);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const deleteBell = async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    schedulerService.removeJob(Number(id));
    await pool.query('DELETE FROM bell_schedules WHERE id = ?', [id]);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const toggleBell = async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    await pool.query('UPDATE bell_schedules SET is_active = NOT is_active WHERE id = ?', [id]);
    await schedulerService.reloadJob(Number(id));
    
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM bell_schedules WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Not found' });
    res.json(rows[0]);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};
