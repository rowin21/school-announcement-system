-- TABLES

CREATE TABLE IF NOT EXISTS floors (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(50) NOT NULL,
  floor_number INT NOT NULL UNIQUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS grades (
  id INT AUTO_INCREMENT PRIMARY KEY,
  grade_number INT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS sections (
  id INT AUTO_INCREMENT PRIMARY KEY,
  grade_id INT NOT NULL,
  floor_id INT NOT NULL,
  section_label VARCHAR(10) NOT NULL,
  multicast_ip VARCHAR(20),
  FOREIGN KEY (grade_id) REFERENCES grades(id),
  FOREIGN KEY (floor_id) REFERENCES floors(id)
);

CREATE TABLE IF NOT EXISTS speakers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  section_id INT,
  floor_id INT,
  ip_address VARCHAR(20) NOT NULL UNIQUE,
  label VARCHAR(100) NOT NULL,
  rtp_port INT NOT NULL DEFAULT 5004,
  location_type ENUM('classroom','corridor','office') NOT NULL DEFAULT 'classroom',
  is_active TINYINT(1) DEFAULT 1,
  FOREIGN KEY (section_id) REFERENCES sections(id),
  FOREIGN KEY (floor_id) REFERENCES floors(id)
);

CREATE TABLE IF NOT EXISTS audio_clips (
  id INT AUTO_INCREMENT PRIMARY KEY,
  filename VARCHAR(200) NOT NULL,
  filepath VARCHAR(500) NOT NULL,
  clip_type ENUM('recorded','emergency','bell') NOT NULL,
  label VARCHAR(200),
  duration_sec INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS announcements (
  id INT AUTO_INCREMENT PRIMARY KEY,
  audio_clip_id INT,
  target_type ENUM('section','grade','floor','school') NOT NULL,
  mode ENUM('live','recorded','scheduled') NOT NULL,
  status ENUM('pending','sending','sent','failed') NOT NULL DEFAULT 'pending',
  scheduled_at TIMESTAMP NULL,
  sent_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (audio_clip_id) REFERENCES audio_clips(id)
);

CREATE TABLE IF NOT EXISTS announcement_targets (
  id INT AUTO_INCREMENT PRIMARY KEY,
  announcement_id INT NOT NULL,
  target_entity ENUM('section','grade','floor','school') NOT NULL,
  entity_id INT,
  FOREIGN KEY (announcement_id) REFERENCES announcements(id)
);

CREATE TABLE IF NOT EXISTS bell_schedules (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  audio_clip_id INT NOT NULL,
  ring_time TIME NOT NULL,
  days_of_week VARCHAR(20) NOT NULL,
  scope ENUM('school','floor','section') NOT NULL DEFAULT 'school',
  scope_id INT,
  is_active TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (audio_clip_id) REFERENCES audio_clips(id)
);

CREATE TABLE IF NOT EXISTS announcement_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  announcement_id INT NOT NULL,
  speaker_id INT NOT NULL,
  delivery_status ENUM('delivered','failed','skipped') NOT NULL,
  delivered_at TIMESTAMP NULL,
  error_msg TEXT,
  FOREIGN KEY (announcement_id) REFERENCES announcements(id),
  FOREIGN KEY (speaker_id) REFERENCES speakers(id)
);
