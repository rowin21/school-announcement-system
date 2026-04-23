import cron, { ScheduledTask } from 'node-cron';
import pool from '../config/db';
import { RowDataPacket } from 'mysql2';
import * as rtpService from './rtp.service';
import * as audioService from './audio.service';

interface BellJob {
  id: number;
  name: string;
  time: string;
  days: number[]; // 0-6 (Sunday-Saturday)
  scope: 'school' | 'floor' | 'grade' | 'section';
  scope_id: number | null;
  audio_clip_id: number | null;
}

const scheduledJobs = new Map<number, ScheduledTask>();

export async function initScheduler() {
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT * FROM bell_schedules WHERE is_active = 1'
    );
    
    rows.forEach((row: any) => {
      const bell: BellJob = {
        id: row.id,
        name: row.name,
        time: row.time || row.ring_time,
        days: Array.isArray(row.days) 
          ? row.days 
          : (row.days || row.days_of_week || '').toString().split(',').map(Number),
        scope: row.scope,
        scope_id: row.scope_id,
        audio_clip_id: row.audio_clip_id
      };
      scheduleBell(bell);
    });
    
    console.log(`⏰ Scheduler initialized: ${rows.length} bells scheduled`);
  } catch (err) {
    console.error('❌ Failed to initialize scheduler:', err);
  }
}

function scheduleBell(bell: BellJob) {
  // Clear existing job if any
  removeJob(bell.id);

  const [hours, minutes] = bell.time.split(':');
  // Days mapping: node-cron uses 0-6 (Sunday-Saturday)
  // Ensure bell.days is an array and not empty
  const daysStr = (Array.isArray(bell.days) && bell.days.length > 0) 
    ? bell.days.join(',') 
    : '*'; // Default to every day if empty, or you could skip scheduling
  
  const cronExpression = `${Number(minutes)} ${Number(hours)} * * ${daysStr}`;

  const job = cron.schedule(cronExpression, async () => {
    console.log(`🔔 Ringing bell: ${bell.name}`);
    
    if (!bell.audio_clip_id) {
      console.log(`⚠️ Bell ${bell.name} has no audio clip, skipping playback.`);
      return;
    }

    try {
      const filepath = await audioService.getClipPath(bell.audio_clip_id);
      
      // Resolve target ids - if scope is school, targetIds is empty
      const targetIds = bell.scope_id ? [bell.scope_id] : [];
      
      await rtpService.dispatchAudio(
        -1, // -1 for system/scheduler triggered
        filepath,
        bell.scope as any,
        targetIds
      );
    } catch (err) {
      console.error(`❌ Failed to play bell ${bell.name}:`, err);
    }
  });

  scheduledJobs.set(bell.id, job);
}

export async function reloadJob(bellId: number) {
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT * FROM bell_schedules WHERE id = ? AND is_active = 1',
      [bellId]
    );

    if (rows.length > 0) {
      const row: any = rows[0];
      const bell: BellJob = {
        id: row.id,
        name: row.name,
        time: row.time || row.ring_time,
        days: Array.isArray(row.days) 
          ? row.days 
          : (row.days || row.days_of_week || '').toString().split(',').map(Number),
        scope: row.scope,
        scope_id: row.scope_id,
        audio_clip_id: row.audio_clip_id
      };
      scheduleBell(bell);
    } else {
      removeJob(bellId);
    }
  } catch (err) {
    console.error(`❌ Failed to reload bell ${bellId}:`, err);
  }
}

export function removeJob(bellId: number) {
  const existingJob = scheduledJobs.get(bellId);
  if (existingJob) {
    existingJob.stop();
    scheduledJobs.delete(bellId);
  }
}
