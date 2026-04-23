# School Announcement System — Requirements

## Project Overview

A school PA (public address) announcement system that allows staff and the principal to broadcast live or pre-recorded audio announcements to IP-based speakers installed across classrooms, corridors, and floors of a school. The system also manages automated class bells and provides an emergency broadcast panel.

**No authentication** — the system is fully open. Anyone on the school network can access and use all features.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Node.js + Express + TypeScript |
| Frontend | React + Vite + TypeScript |
| Database | MySQL 8.0 (Docker) |
| Audio Delivery | RTP via ffmpeg (UDP to LAN speakers) |
| Live Audio Relay | WebSocket (browser mic → server → RTP) |
| Repo Structure | Monolithic — `server/` and `client/` in same root folder |

---

## System Architecture

```
school-announcement-system/
├── client/          React frontend
├── server/          Node.js backend
├── db/init/         SQL schema files
├── storage/audio/   Local audio file storage
│   ├── recordings/  User-recorded clips
│   └── emergency/   Pre-loaded E1.wav, E2.wav
├── docker-compose.yml
└── .env
```

---

## Database Schema

### Tables

**`floors`**
- id, name, floor_number (unique), multicast_ip, created_at
- Each floor has its own multicast group IP for broadcasting to the whole floor.

**`grades`**
- id, grade_number (unique, 1–10), multicast_ip
- Each grade has its own multicast group IP for grade-wide announcements.

**`sections`**
- id, grade_id (FK), floor_id (FK), section_label (e.g. 1A), multicast_ip
- **Unicast Implementation**: For sections, the `multicast_ip` field is used as a **Direct Speaker IP**. Announcements to a section are delivered via Unicast to this specific IP.

**`speakers`**
- id, section_id (FK, nullable), floor_id (FK, nullable), ip_address (unique), label, rtp_port (default 5004), location_type (classroom/corridor/office), is_active
- *(Note: Managed via backend; UI focus is on Zone hierarchy for simplicity).*

**`emergency_alerts`**
- id, label, filename, filepath, created_at
- Stores a dynamic library of emergency alerts.

**`audio_clips`**
- id, filename, filepath, clip_type (recorded/bell), label, duration_sec, created_at
- `clip_type = 'bell'` is used for the Bell Audio Library to separate professional bell sounds from voice recordings.

**`announcements`**
- id, audio_clip_id (FK, nullable for live), target_type (section/grade/floor/school), mode (live/recorded/scheduled), status (pending/sending/sent/failed), scheduled_at, sent_at, created_at

**`announcement_targets`**
- id, announcement_id (FK), target_entity (section/grade/floor/school), entity_id (nullable for school-wide)

**`bell_schedules`**
- id, name, audio_clip_id (FK), ring_time (TIME), days_of_week (e.g. MON,TUE,WED,THU,FRI), scope (school/floor/section), scope_id (nullable), is_active, created_at

**`announcement_logs`**
- id, announcement_id (FK), speaker_id (FK), delivery_status (delivered/failed/skipped), delivered_at, error_msg

> **All data is managed through the UI — no hardcoded seed data.**

---

## Functional Requirements

### 1. Zone Management (Settings)

The school is organized into a hierarchy: **Floors → Grades → Sections → Speakers**

- **Floors** — CRUD. Add, edit, delete floors. Each floor has a name and a number.
- **Grades** — CRUD. Add, delete grades (1–10).
- **Sections** — CRUD. Each section belongs to a grade and a floor (e.g. 1A is Grade 1, on Floor 1). Has an optional multicast IP for group broadcasting.
- **Speakers** — CRUD. Each speaker has a static LAN IP address, RTP port, belongs to a section or floor, has a location type. Can be enabled/disabled with a toggle.

---

### 2. Audio Clip Management

- Upload a `.wav` audio file with a label and clip type (recorded/bell/emergency)
- List all saved clips with label, duration, date
- Preview/play a clip from the browser
- Delete a clip (removes from disk and database)
- Clips are stored in `storage/audio/recordings/` with UUID-based filenames

---

### 3. Announcement Broadcasting

#### 3a. Target Selection
User must be able to select one of the following target scopes:
- **School-wide** — all active speakers
- **Specific Floor(s)** — all speakers on selected floor(s)
- **Specific Grade(s)** — all speakers in sections of selected grade(s)
- **Specific Section(s)** — speakers assigned to selected section(s)
- **Multi-select** — any combination of the above

#### 3b. Announcement Modes

**Live Now**
- User clicks Start Broadcast
- Browser requests microphone permission
- Browser streams raw PCM audio via WebSocket to server
- Server relays audio via RTP to all target speakers in real time
- User clicks Stop to end the stream
- Latency target: under 500ms from mic to speaker

**Record & Send (Immediate)**
- User records audio in the browser using the microphone
- Recorded clip is previewed (playback in browser)
- User clicks Send Now to dispatch immediately
- Server stores the clip, then dispatches via RTP to target speakers
- User can re-record before sending

**Record & Schedule**
- Same recording flow as above
- User sets a future date and time for the announcement
- Server saves the announcement with status `pending`
- A cron job checks pending announcements and dispatches at the scheduled time
- User can cancel a scheduled announcement before it fires

#### 3c. Dispatch Flow
1. Create announcement row (status: `pending`)
2. Insert announcement_targets rows
3. Resolve target speakers from DB based on target_type and entity IDs
4. Call ffmpeg to send audio via RTP to each resolved speaker
5. Log per-speaker result in `announcement_logs` (delivered/failed)
6. Update announcement status to `sent` or `failed`

#### 3d. RTP Routing (Hybrid Implementation)

| Target Type | Method | Details |
|---|---|---|
| School-wide | Multicast | Uses the global `school_multicast_ip` from Settings. |
| Floor | Multicast | Uses the `multicast_ip` defined in the Floors settings. |
| Grade | Multicast | Uses the `multicast_ip` defined in the Grades settings. |
| Section | Unicast | Uses the `multicast_ip` (Speaker IP) defined in the Section settings. |

**ffmpeg command for recorded/scheduled audio:**
```
ffmpeg -re -i <filepath> -acodec pcm_mulaw -ar 8000 -ac 1 -f rtp rtp://<ip>:<port>
```

**ffmpeg command for live mic relay (stdin pipe):**
```
ffmpeg -f s16le -ar 16000 -ac 1 -i pipe:0 -acodec pcm_mulaw -ar 8000 -ac 1 -f rtp rtp://<ip>:<port>
```

---

### 4. Bell Scheduler

- Create bell schedules with: name, audio clip, ring time (HH:MM), days of week, scope (school/floor/section)
- List all bell schedules with active/paused status
- Edit a bell schedule — cron job hot-reloads immediately without server restart
- Delete a bell schedule — cron job is cancelled immediately
- Toggle a bell on/off without deleting it
- On server start, all active bells are loaded from DB and registered as cron jobs
- Bell fires by sending the assigned audio clip via RTP to the bell's scope

---

### 5. Emergency System (Dynamic Alert Library)

The Emergency panel is the **home/landing page** of the application.

#### Dynamic Alerts
- Instead of hardcoded E1/E2 files, the system uses an **Emergency Library**.
- Users can upload multiple emergency sounds and give them labels (e.g. "Fire Alarm", "Lockdown").
- Buttons trigger immediate school-wide multicast broadcast.

#### Emergency Recording & Direct Upload
- **Record in Browser**: Staff can record an emergency message directly on the home page and save it to the library.
- **Direct Upload**: Quick upload for pre-made emergency MP3/WAV files.

#### Emergency Live
- One large red button for instant school-wide live microphone relay.
- Shows a pulsing "LIVE" badge while active.
- WebSocket disconnect automatically cleans up RTP streams.

---

## Non-Functional Requirements

### UI / UX
- Simple enough for non-technical school staff (principal, admin, peon) to use without training
- Large buttons, clear plain-English labels, no technical jargon
- Works on desktop browser (Chrome recommended)
- No mobile-specific design required but should not break on tablets
- Emergency buttons must be visually dominant — large, red, unmissable

### Audio
- All audio is stored locally within the project — no cloud storage
- Supported input format: `.wav`
- RTP output: pcm_mulaw codec, 8000Hz, mono (standard for IP PA systems)
- Live relay latency target: under 500ms
- ffmpeg must be installed on the server machine and available in PATH

### Network
- All speakers are physical IP devices on the school's LAN
- Speakers have static IP addresses configured in the database
- RTP sends real UDP packets to speaker IPs — not simulated
- Default RTP port: 5004 (configurable per speaker in DB)

### Data
- All zone data (floors, grades, sections, speakers) managed via the UI
- No hardcoded data — system works for any school layout
- Audio clips stored as `.wav` files in `storage/audio/recordings/`
- Emergency clips stored in `storage/audio/emergency/` as `E1.wav` and `E2.wav`

### Reliability
- Bell cron jobs survive individual bell CRUD operations (hot-reload, no server restart needed)
- Failed RTP deliveries are logged per speaker — one speaker failing does not stop others
- WebSocket disconnect cleans up all spawned ffmpeg processes
- Docker volume persists MySQL data across container restarts

---

## API Reference

### Zone Endpoints (`/api/zones`)

| Method | Endpoint | Description |
|---|---|---|
| GET | /floors | List all floors |
| POST | /floors | Create floor |
| PUT | /floors/:id | Update floor |
| DELETE | /floors/:id | Delete floor |
| GET | /grades | List all grades |
| POST | /grades | Create grade |
| DELETE | /grades/:id | Delete grade |
| GET | /sections | List all sections (with grade + floor info) |
| GET | /sections/by-floor/:id | Sections on a floor |
| GET | /sections/by-grade/:id | Sections for a grade |
| POST | /sections | Create section |
| PUT | /sections/:id | Update section |
| DELETE | /sections/:id | Delete section |
| GET | /speakers | List all speakers |
| GET | /speakers/by-section/:id | Speakers in a section |
| GET | /speakers/by-floor/:id | All speakers on a floor |
| POST | /speakers | Create speaker |
| PUT | /speakers/:id | Update speaker |
| DELETE | /speakers/:id | Delete speaker |
| PATCH | /speakers/:id/toggle | Enable/disable speaker |

### Audio Endpoints (`/api/audio`)

| Method | Endpoint | Description |
|---|---|---|
| GET | /clips | List all audio clips |
| GET | /clips/:id | Get single clip |
| POST | /upload | Upload .wav file (multipart, field: "audio") |
| GET | /clips/:id/stream | Stream/play a clip |
| DELETE | /clips/:id | Delete clip from disk + DB |

### Announcement Endpoints (`/api/announcements`)

| Method | Endpoint | Description |
|---|---|---|
| GET | / | List recent announcements (last 50) |
| GET | /:id | Get announcement with targets + logs |
| POST | / | Create announcement |
| POST | /:id/dispatch | Dispatch audio via RTP |
| PATCH | /:id/cancel | Cancel pending announcement |
| GET | /:id/logs | Per-speaker delivery logs |

### Bell Endpoints (`/api/bells`)

| Method | Endpoint | Description |
|---|---|---|
| GET | / | List all bell schedules |
| POST | / | Create bell schedule |
| PUT | /:id | Update bell schedule (hot-reloads cron job) |
| DELETE | /:id | Delete bell + cancel cron job |
| PATCH | /:id/toggle | Pause or resume a bell |

### Emergency Endpoints (`/api/emergency`)

| Method | Endpoint | Description |
|---|---|---|
| POST | /trigger | Body: `{ type: 'E1'|'E2'|'live' }` — triggers emergency broadcast |
| POST | /upload | Replace E1.wav or E2.wav on disk |

### WebSocket

```
ws://localhost:4000/ws/live-audio

First message (JSON):   { "targetType": "school"|"floor"|"grade"|"section", "targetIds": [] }
Subsequent messages:    Raw PCM binary frames (s16le, 16000Hz, mono)
Server response:        { "status": "streaming", "speakerCount": N }
```

---

## Frontend Pages

### `/` — Emergency Page (Landing Page)
- Always the first page users see
- Three large red buttons: Emergency 1, Emergency 2, Emergency Live
- Pulsing LIVE badge when emergency live is active
- Small link at bottom to replace E1/E2 audio files

### `/dashboard` — Announcement Dashboard
- Zone selector: collapsible tree (Floor → Grade → Section) with checkboxes
- Quick-select buttons: Entire School, specific floor
- Three mode tabs:
  - **Live Now** — Start/Stop broadcast button
  - **Record & Send** — Record, preview, send now or schedule
  - **Scheduled** — List of pending announcements with cancel option
- Recent announcements list with status badges

### `/bells` — Bell Scheduler
- List of all bell schedules (name, time, days, scope, on/off toggle)
- Add Bell form: name, time picker, days checkboxes, scope selector, audio clip picker
- Edit and Delete per row

### `/settings` — Zone & Speaker Management
- Tabs for Floors, Grades, Sections, Speakers
- Full CRUD UI for each — add, edit, delete
- Speaker list shows IP address, port, location, active status toggle

---

## Environment Variables (`.env`)

```
DB_HOST=localhost
DB_PORT=3306
DB_NAME=school_announcement
DB_USER=appuser
DB_PASSWORD=apppass123
SERVER_PORT=4000
AUDIO_STORAGE_PATH=./storage/audio
RTP_BASE_PORT=5004
MULTICAST_BASE_IP=224.1.1.0
```

---

## Build Parts

| Part | Scope | Status |
|---|---|---|
| Part 1 | Project scaffold, Docker MySQL, all 8 DB tables | ✅ Done |
| Part 2a | REST API + CRUD endpoints (zones, audio, announcements) | ✅ Done |
| Part 2b | RTP audio engine + WebSocket live relay | ✅ Done |
| Part 3 | Bell scheduler (node-cron) + Emergency system | ✅ Done |
| Part 4 | React frontend — all pages and components | ✅ Done |
| Part 5 | Integration, error handling, delivery logs in UI | ✅ Done |

---

## Key Constraints

- No authentication anywhere — all routes and pages are fully open
- No cloud storage — all audio files stay on the local machine
- ffmpeg must be installed on the server machine (`ffmpeg -version` must work)
- Speakers must have static IPs on the LAN — DHCP IPs will break RTP delivery
- `.env` file must never be committed to Git
- `storage/audio/recordings/*.wav` and `storage/audio/emergency/*.wav` are Git-ignored
- Bell cron jobs must hot-reload on CRUD without restarting the entire server
- One speaker failure must not block delivery to other speakers (use `Promise.allSettled`)