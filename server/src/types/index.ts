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
  grade_id: number;
  floor_id: number;
  section_label: string;
  multicast_ip?: string;
}

export interface Speaker {
  id: number;
  section_id?: number;
  floor_id?: number;
  ip_address: string;
  label: string;
  rtp_port: number;
  location_type: 'classroom' | 'corridor' | 'office';
  is_active: boolean;
}

export interface AudioClip {
  id: number;
  filename: string;
  filepath: string;
  clip_type: 'recorded' | 'emergency' | 'bell';
  label?: string;
  duration_sec?: number;
  created_at: Date;
}

export interface Announcement {
  id: number;
  audio_clip_id?: number;
  target_type: 'section' | 'grade' | 'floor' | 'school';
  mode: 'live' | 'recorded' | 'scheduled';
  status: 'pending' | 'sending' | 'sent' | 'failed';
  scheduled_at?: Date;
  sent_at?: Date;
  created_at: Date;
}

export interface BellSchedule {
  id: number;
  name: string;
  audio_clip_id: number;
  ring_time: string;
  days_of_week: string;
  scope: 'school' | 'floor' | 'section';
  scope_id?: number;
  is_active: boolean;
}
