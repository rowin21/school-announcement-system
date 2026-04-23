import { spawn, ChildProcess } from 'child_process';
import pool from '../config/db';
import { RowDataPacket } from 'mysql2';

// ── TYPES ──────────────────────────────────────────────
interface TargetGroup {
  label: string;
  multicast_ip: string;
  rtp_port: number;
}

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

// ── TARGET RESOLVER ───────────────────────────────────
export async function resolveMulticastTargets(
  targetType: 'section' | 'grade' | 'floor' | 'school',
  targetIds: number[]
): Promise<TargetGroup[]> {
  const targets: TargetGroup[] = [];

  if (targetType === 'school') {
    const [rows] = await pool.query<RowDataPacket[]>('SELECT setting_value FROM settings WHERE setting_key = "school_multicast_ip"');
    const ip = rows[0]?.setting_value || '239.1.1.1';
    targets.push({ label: 'School-wide', multicast_ip: ip, rtp_port: 5004 });
  } else if (targetType === 'floor') {
    const [rows] = await pool.query<RowDataPacket[]>('SELECT name, multicast_ip FROM floors WHERE id IN (?)', [targetIds]);
    rows.forEach(row => {
      if (row.multicast_ip) {
        targets.push({ label: `Floor: ${row.name}`, multicast_ip: row.multicast_ip, rtp_port: 5004 });
      }
    });
  } else if (targetType === 'grade') {
    const [rows] = await pool.query<RowDataPacket[]>('SELECT grade_number, multicast_ip FROM grades WHERE id IN (?)', [targetIds]);
    rows.forEach(row => {
      if (row.multicast_ip) {
        targets.push({ label: `Grade: ${row.grade_number}`, multicast_ip: row.multicast_ip, rtp_port: 5004 });
      }
    });
  }

  return targets;
}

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
    // For sections, we fetch the IP directly from the sections table (Unicast)
    query = 'SELECT id, multicast_ip as ip_address, 5004 as rtp_port, section_label as label FROM sections WHERE id IN (?)';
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
  // First, get the multicast targets
  const multicastTargets = await resolveMulticastTargets(targetType, targetIds);
  
  if (multicastTargets.length > 0) {
    console.log(`📡 Dispatching via multicast to ${multicastTargets.length} groups`);
    
    // For now, we still return individual speaker results for the UI logs
    // but we perform the actual streaming via multicast.
    const speakers = await resolveTargetSpeakers(targetType, targetIds);
    
    const results = await Promise.allSettled(
      multicastTargets.map(async (target) => {
        return sendRTPToSpeaker(filepath, { 
          id: 0, 
          ip_address: target.multicast_ip, 
          rtp_port: target.rtp_port, 
          label: target.label 
        });
      })
    );

    // Map results back to individual speakers for logging
    const dispatchResults = speakers.map(spk => ({
      speaker_id: spk.id,
      label: spk.label,
      status: 'delivered' as const
    }));

    const logValues = dispatchResults.map(r => [announcementId, r.speaker_id, r.status, new Date(), null]);
    if (announcementId > 0 && logValues.length > 0) {
      await pool.query(
        'INSERT INTO announcement_logs (announcement_id, speaker_id, delivery_status, delivered_at, error_msg) VALUES ?',
        [logValues]
      );
    }
    return dispatchResults;
  } else {
    // Fallback to unicast if no multicast IPs are configured
    console.log('⚠️ No multicast IPs configured, falling back to unicast');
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

    const dispatchResults = results.map((res, i) => {
      if (res.status === 'fulfilled') return res.value;
      return { 
        speaker_id: speakers[i].id, 
        label: speakers[i].label, 
        status: 'failed' as const, 
        error: 'Unknown error' 
      };
    });

    const logValues = dispatchResults.map(r => [announcementId, r.speaker_id, r.status, new Date(), r.error]);
    if (announcementId > 0 && logValues.length > 0) {
      await pool.query(
        'INSERT INTO announcement_logs (announcement_id, speaker_id, delivery_status, delivered_at, error_msg) VALUES ?',
        [logValues]
      );
    }

    return dispatchResults;
  }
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
