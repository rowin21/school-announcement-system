export interface EmergencyAlert {
  id: number;
  label: string;
  filename: string;
  created_at: string;
}

export interface Zone {
  id: number;
  name?: string;
  floor_id?: number;
  grade_id?: number;
  section_label?: string;
}

export interface Floor {
  id: number;
  name: string;
  floor_number: number;
  multicast_ip?: string;
}

export interface Grade {
  id: number;
  grade_number: number;
  multicast_ip?: string;
}

export interface Section {
  id: number;
  section_label: string;
  grade_id: number;
  floor_id: number;
  multicast_ip?: string;
}

export interface AudioClip {
  id: number;
  label: string;
  filename: string;
  clip_type: 'bell' | 'emergency' | 'announcement';
}

export interface ScheduledAnnouncement {
  id: number;
  title: string;
  scheduled_at: string;
  target_type: string;
  status: 'pending' | 'completed' | 'cancelled';
  mode: 'live' | 'scheduled';
}

export interface Bell {
  id: number;
  name: string;
  time: string;
  days: string; // JSON string or comma separated in DB
  audio_clip_id: number | null;
  scope: 'school' | 'floor' | 'grade' | 'section';
  scope_id: number | null;
  is_active: boolean;
}

export interface SystemSettings {
  school_name: string;
  timezone: string;
  school_multicast_ip?: string;
  [key: string]: unknown; // Allow for dynamic settings
}
