import { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import pool from '../config/db';
import { RowDataPacket, ResultSetHeader } from 'mysql2';
import * as rtpService from '../services/rtp.service';
import multer from 'multer';

const EMERGENCY_DIR = path.join(process.env.AUDIO_STORAGE_PATH || './storage/audio', 'emergency');

if (!fs.existsSync(EMERGENCY_DIR)) {
  fs.mkdirSync(EMERGENCY_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, EMERGENCY_DIR);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'emergency-' + uniqueSuffix + path.extname(file.originalname || '.wav'));
  }
});

export const upload = multer({ storage });

export const getEmergencies = async (_req: Request, res: Response) => {
  try {
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM emergency_alerts ORDER BY created_at DESC');
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const createEmergency = async (req: Request, res: Response) => {
  const { label } = req.body;
  if (!req.file) return res.status(400).json({ error: 'No audio file' });
  
  try {
    const [result] = await pool.query<ResultSetHeader>(
      'INSERT INTO emergency_alerts (label, filename) VALUES (?, ?)',
      [label || 'Untitled Emergency', req.file.filename]
    );
    res.status(201).json({ id: result.insertId, label, filename: req.file.filename });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const triggerEmergency = async (req: Request, res: Response) => {
  const { id } = req.params;

  try {
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM emergency_alerts WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Alert not found' });

    const filePath = path.join(EMERGENCY_DIR, rows[0].filename);
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File missing' });

    await rtpService.dispatchAudio(-2, filePath, 'school', []);
    res.json({ status: 'ok' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const deleteEmergency = async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const [rows] = await pool.query<RowDataPacket[]>('SELECT filename FROM emergency_alerts WHERE id = ?', [id]);
    if (rows.length > 0) {
      const filePath = path.join(EMERGENCY_DIR, rows[0].filename);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      await pool.query('DELETE FROM emergency_alerts WHERE id = ?', [id]);
    }
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const getStatus = (_req: Request, res: Response) => {
  // Legacy support if needed, but we prefer getEmergencies
  res.json({ status: 'dynamic' });
};
