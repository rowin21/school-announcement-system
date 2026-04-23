import pool from '../config/db';
import { RowDataPacket } from 'mysql2';
import path from 'path';

export async function getClipPath(clipId: number): Promise<string> {
  const [rows] = await pool.query<RowDataPacket[]>('SELECT filepath FROM audio_clips WHERE id = ?', [clipId]);
  if (rows.length === 0) throw new Error('Clip not found');
  return path.resolve(rows[0].filepath);
}

export async function updateAnnouncementStatus(announcementId: number, status: string): Promise<void> {
  if (status === 'sent') {
    await pool.query('UPDATE announcements SET status = ?, sent_at = NOW() WHERE id = ?', [status, announcementId]);
  } else {
    await pool.query('UPDATE announcements SET status = ? WHERE id = ?', [status, announcementId]);
  }
}
