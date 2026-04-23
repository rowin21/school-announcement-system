import { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import * as rtpService from '../services/rtp.service';
import multer from 'multer';

const EMERGENCY_DIR = path.join(process.env.AUDIO_STORAGE_PATH || './storage/audio', 'emergency');

// Ensure directory exists
if (!fs.existsSync(EMERGENCY_DIR)) {
  fs.mkdirSync(EMERGENCY_DIR, { recursive: true });
}

// Multer storage for emergency files
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, EMERGENCY_DIR);
  },
  filename: (req, _file, cb) => {
    const slot = req.query.slot as string || 'E1';
    cb(null, `${slot}.wav`);
  }
});

export const upload = multer({ storage });

export const triggerEmergency = async (req: Request, res: Response) => {
  const { type } = req.body;

  if (type === 'live') {
    return res.json({ status: 'ok', wsUrl: '/ws/emergency' });
  }

  const filePath = path.join(EMERGENCY_DIR, `${type}.wav`);

  if (!fs.existsSync(filePath)) {
    return res.json({ status: 'no_file' });
  }

  try {
    // Play school-wide
    await rtpService.dispatchAudio(-2, filePath, 'school', []);
    res.json({ status: 'ok' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const uploadEmergencyAudio = (req: Request, res: Response) => {
  if (!req.file) return res.status(400).json({ error: 'No audio file uploaded' });
  res.json({ success: true, filename: req.file.filename });
};

export const getEmergencyStatus = (_req: Request, res: Response) => {
  const E1 = fs.existsSync(path.join(EMERGENCY_DIR, 'E1.wav'));
  const E2 = fs.existsSync(path.join(EMERGENCY_DIR, 'E2.wav'));
  res.json({ E1, E2 });
};
