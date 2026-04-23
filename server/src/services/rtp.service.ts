import { spawn, ChildProcess } from 'child_process';
import pool from '../config/db';
import { RowDataPacket } from 'mysql2';

// ── TYPES ──────────────────────────────────────────────
interface Speaker {
  id: number;
  ip_address: string;
  rtp_port: number;
  label: string;
}

interface DispatchResult {
  speaker_id: number;
  label: string;
  status: 'delivered' | 'failed';
  error?: string;
}

// ── SPEAKER RESOLVER ───────────────────────────────────
export async function resolveTargetSpeakers(
  targetType: 'section' | 'grade' | 'floor' | 'school',
  targetIds: number[]
): Promise<Speaker[]> {
  let query = '';
  let params: any[] = [];

  if (targetType === 'school') {
    query = 'SELECT id, ip_address, rtp_port, label FROM speakers WHERE is_active = 1';
  } else if (targetType === 'floor') {
    query = `
      SELECT id, ip_address, rtp_port, label FROM speakers 
      WHERE is_active = 1 AND (
        floor_id IN (?) OR 
        section_id IN (SELECT id FROM sections WHERE floor_id IN (?))
      )
    `;
    params = [targetIds, targetIds];
  } else if (targetType === 'grade') {
    query = `
      SELECT id, ip_address, rtp_port, label FROM speakers 
      WHERE is_active = 1 AND section_id IN (SELECT id FROM sections WHERE grade_id IN (?))
    `;
    params = [targetIds];
  } else if (targetType === 'section') {
    query = 'SELECT id, ip_address, rtp_port, label FROM speakers WHERE is_active = 1 AND section_id IN (?)';
    params = [targetIds];
  }

  const [rows] = await pool.query<RowDataPacket[]>(query, params);
  return rows as Speaker[];
}

// ── RTP SENDER ────────────────────────────────────────
function sendRTPToSpeaker(
  filepath: string,
  speaker: Speaker
): Promise<void> {
  return new Promise((resolve, reject) => {
    // ffmpeg -re -i <filepath> -acodec pcm_mulaw -ar 8000 -ac 1 -f rtp rtp://<ip>:<port>
    const ffmpeg = spawn('ffmpeg', [
      '-re',
      '-i', filepath,
      '-acodec', 'pcm_mulaw',
      '-ar', '8000',
      '-ac', '1',
      '-f', 'rtp',
      `rtp://${speaker.ip_address}:${speaker.rtp_port}`
    ]);

    ffmpeg.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exited with code ${code}`));
    });

    ffmpeg.on('error', (err) => {
      reject(err);
    });
  });
}

// ── DISPATCH ──────────────────────────────────────────
export async function dispatchAudio(
  announcementId: number,
  filepath: string,
  targetType: 'section' | 'grade' | 'floor' | 'school',
  targetIds: number[]
): Promise<DispatchResult[]> {
  const speakers = await resolveTargetSpeakers(targetType, targetIds);
  
  const results = await Promise.allSettled(
    speakers.map(async (spk) => {
      try {
        await sendRTPToSpeaker(filepath, spk);
        return { speaker_id: spk.id, label: spk.label, status: 'delivered' as const };
      } catch (err: any) {
        return { speaker_id: spk.id, label: spk.label, status: 'failed' as const, error: err.message };
      }
    })
  );

  const dispatchResults: DispatchResult[] = results.map((res, i) => {
    if (res.status === 'fulfilled') return res.value;
    return { 
      speaker_id: speakers[i].id, 
      label: speakers[i].label, 
      status: 'failed' as const, 
      error: 'Unknown error' 
    };
  });

  const logValues = dispatchResults.map(r => [announcementId, r.speaker_id, r.status, new Date(), r.error]);

  // Insert logs if it's a real announcement
  if (announcementId > 0 && logValues.length > 0) {
    await pool.query(
      'INSERT INTO announcement_logs (announcement_id, speaker_id, delivery_status, delivered_at, error_msg) VALUES ?',
      [logValues]
    );
  }

  return dispatchResults;
}

// ── LIVE RELAY ───────────────────────────────────────
export function startLiveRTPStream(
  speakerIp: string,
  speakerPort: number
): ChildProcess {
  // ffmpeg -f s16le -ar 16000 -ac 1 -i pipe:0 -acodec pcm_mulaw -ar 8000 -ac 1 -f rtp rtp://<ip>:<port>
  return spawn('ffmpeg', [
    '-f', 's16le',
    '-ar', '16000',
    '-ac', '1',
    '-i', 'pipe:0',
    '-acodec', 'pcm_mulaw',
    '-ar', '8000',
    '-ac', '1',
    '-f', 'rtp',
    `rtp://${speakerIp}:${speakerPort}`
  ]);
}
