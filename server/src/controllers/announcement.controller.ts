import { Request, Response } from 'express';
import pool from '../config/db';
import { RowDataPacket, ResultSetHeader } from 'mysql2';
import * as audioService from '../services/audio.service';
import * as rtpService from '../services/rtp.service';

export const getAnnouncements = async (_req: Request, res: Response) => {
  try {
    const [rows] = await pool.query<RowDataPacket[]>(`
      SELECT a.*, ac.label as clip_label 
      FROM announcements a
      LEFT JOIN audio_clips ac ON a.audio_clip_id = ac.id
      ORDER BY a.created_at DESC 
      LIMIT 50
    `);
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const getAnnouncementById = async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const [announcements] = await pool.query<RowDataPacket[]>('SELECT * FROM announcements WHERE id = ?', [id]);
    if (announcements.length === 0) return res.status(404).json({ error: 'Not found' });

    const announcement = announcements[0];

    const [targets] = await pool.query<RowDataPacket[]>('SELECT * FROM announcement_targets WHERE announcement_id = ?', [id]);
    const [logs] = await pool.query<RowDataPacket[]>(`
      SELECT al.*, s.label as speaker_label 
      FROM announcement_logs al
      JOIN speakers s ON al.speaker_id = s.id
      WHERE al.announcement_id = ?
    `, [id]);

    res.json({ ...announcement, targets, logs });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const createAnnouncement = async (req: Request, res: Response) => {
  const { 
    audio_clip_id, 
    target_type, 
    target_ids, 
    targetType, 
    targetIds, 
    mode, 
    scheduled_at 
  } = req.body;
  
  // Map camelCase to snake_case if provided
  const actualTargetType = target_type || targetType;
  const actualTargetIds = target_ids || targetIds;
  const actualAudioClipId = audio_clip_id || req.body.audioClipId;
  const actualScheduledAt = scheduled_at || req.body.scheduledAt;
  
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [result] = await connection.query<ResultSetHeader>(
      'INSERT INTO announcements (audio_clip_id, target_type, mode, status, scheduled_at) VALUES (?, ?, ?, ?, ?)',
      [actualAudioClipId, actualTargetType, mode, 'pending', actualScheduledAt]
    );
    const announcementId = result.insertId;

    if (actualTargetIds && actualTargetIds.length > 0) {
      const values = actualTargetIds.map((tid: number) => [announcementId, actualTargetType, tid]);
      await connection.query('INSERT INTO announcement_targets (announcement_id, target_entity, entity_id) VALUES ?', [values]);
    }

    await connection.commit();
    res.status(201).json({ id: announcementId, status: 'pending' });
  } catch (err: any) {
    await connection.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    connection.release();
  }
};

export const cancelAnnouncement = async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const [result] = await pool.query<ResultSetHeader>(
      "UPDATE announcements SET status = 'failed' WHERE id = ? AND status = 'pending'",
      [id]
    );
    if (result.affectedRows === 0) {
      return res.status(400).json({ error: 'Announcement not found or not in pending status' });
    }
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const getAnnouncementLogs = async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const [rows] = await pool.query<RowDataPacket[]>(`
      SELECT al.*, s.label as speaker_label 
      FROM announcement_logs al
      JOIN speakers s ON al.speaker_id = s.id
      WHERE al.announcement_id = ?
    `, [id]);
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

export const dispatchAnnouncement = async (announcementId: number): Promise<void> => {
  const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM announcements WHERE id = ?', [announcementId]);
  if (rows.length === 0) throw new Error('Announcement not found');
  
  const announcement = rows[0];
  if (announcement.status !== 'pending') throw new Error('Already dispatched or cancelled');

  await audioService.updateAnnouncementStatus(announcementId, 'sending');

  try {
    const filepath = await audioService.getClipPath(announcement.audio_clip_id);
    
    const [targetRows] = await pool.query<RowDataPacket[]>(
      'SELECT entity_id FROM announcement_targets WHERE announcement_id = ?',
      [announcementId]
    );
    const entityIds = targetRows.map(t => t.entity_id);

    const results = await rtpService.dispatchAudio(
      announcementId,
      filepath,
      announcement.target_type,
      entityIds
    );

    const allFailed = results.length > 0 && results.every(r => r.status === 'failed');
    if (allFailed) {
      await audioService.updateAnnouncementStatus(announcementId, 'failed');
    } else {
      await audioService.updateAnnouncementStatus(announcementId, 'sent');
    }
  } catch (err) {
    await audioService.updateAnnouncementStatus(announcementId, 'failed');
    throw err;
  }
};

export const dispatchAnnouncementHandler = async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    await dispatchAnnouncement(Number(id));
    res.json({ success: true });
  } catch (err: any) {
    if (err.message === 'Announcement not found') return res.status(404).json({ error: 'Not found' });
    res.status(500).json({ error: err.message });
  }
};
