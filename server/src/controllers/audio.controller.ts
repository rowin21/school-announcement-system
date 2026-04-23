import { Request, Response } from 'express';
import pool from '../config/db';
import { RowDataPacket, ResultSetHeader } from 'mysql2';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';

// Multer storage configuration
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const dest = path.join(process.env.AUDIO_STORAGE_PATH || './storage/audio', 'recordings');
    // Ensure directory exists
    if (!fs.existsSync(dest)) {
      fs.mkdirSync(dest, { recursive: true });
    }
    cb(null, dest);
  },
  filename: (_req, _file, cb) => {
    cb(null, `clip_${uuidv4()}.wav`);
  }
});

export const upload = multer({ storage });

export const getClips = async (_req: Request, res: Response) => {
  try {
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM audio_clips ORDER BY created_at DESC');
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const getClipById = async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM audio_clips WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Not found' });
    res.json(rows[0]);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const uploadClip = async (req: Request, res: Response) => {
  if (!req.file) return res.status(400).json({ error: 'No audio file uploaded' });

  const { clip_type, label } = req.body;
  const { filename, path: filepath } = req.file;

  try {
    const [result] = await pool.query<ResultSetHeader>(
      'INSERT INTO audio_clips (filename, filepath, clip_type, label) VALUES (?, ?, ?, ?)',
      [filename, filepath, clip_type || 'recorded', label]
    );
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM audio_clips WHERE id = ?', [result.insertId]);
    res.status(201).json(rows[0]);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const streamClip = async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM audio_clips WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Not found' });

    const clip = rows[0];
    if (!fs.existsSync(clip.filepath)) {
      return res.status(404).json({ error: 'File not found on disk' });
    }

    res.setHeader('Content-Type', 'audio/wav');
    fs.createReadStream(clip.filepath).pipe(res);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const deleteClip = async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM audio_clips WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Not found' });

    const clip = rows[0];
    
    // Delete from disk
    if (fs.existsSync(clip.filepath)) {
      fs.unlinkSync(clip.filepath);
    }

    // Delete from DB
    await pool.query('DELETE FROM audio_clips WHERE id = ?', [id]);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};
