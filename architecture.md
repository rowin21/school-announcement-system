# System Architecture — School Announcement System

This document outlines the technical architecture, data flows, and component relationships of the School Announcement System.

## 1. High-Level Overview

The system is a centralized PA (Public Address) solution designed to deliver low-latency audio from a web browser to IP-based speakers over a local area network (LAN). It combines real-time communication (WebSockets), audio processing (FFmpeg), and automated scheduling (Cron).

```mermaid
graph TD
    subgraph "User Interface (Browser)"
        UI[React Frontend]
        WS_Client[WebSocket Client]
        Mic[MediaRecorder API]
    end

    subgraph "Application Server (Node.js)"
        API[Express REST API]
        WSS[WebSocket Server]
        RTP[RTP Dispatch Service]
        Sched[Bell Scheduler]
        FFmpeg[FFmpeg Processes]
    end

    subgraph "Data & Storage"
        DB[(MySQL Database)]
        FS[Local File System]
    end

    subgraph "Network Speakers"
        S1[Classroom A - Unicast]
        S2[Floor 1 Group - Multicast]
        S3[School Group - Multicast]
    end

    UI --> API
    Mic --> WS_Client
    WS_Client <--> WSS
    WSS --> RTP
    API --> RTP
    Sched --> RTP
    RTP --> FFmpeg
    FFmpeg -->|UDP / RTP| S1
    FFmpeg -->|UDP / RTP| S2
    FFmpeg -->|UDP / RTP| S3
    API <--> DB
    RTP <--> FS
```

---

## 2. Component Breakdown

### 2.1 Frontend (React + Vite)
- **Zone Selector**: A hierarchical state manager that resolves user selections (School, Floors, Grades, Sections) into a list of target IDs.
- **Audio Service**: Uses the `MediaRecorder` API to capture audio in 16-bit PCM format (16000Hz) for live and recorded announcements.
- **WebSocket Gateway**: Handles the real-time binary stream for live announcements and emergency broadcasts.

### 2.2 Backend (Node.js + TypeScript)
- **RTP Service (`rtp.service.ts`)**: The core engine. It resolves database entities into network targets and spawns FFmpeg instances to deliver audio.
- **WebSocket Server (`audio.ws.ts`)**: Manages high-frequency audio packet relay. It pipes incoming binary data from the browser directly into the `stdin` of running FFmpeg processes.
- **Scheduler Service (`scheduler.service.ts`)**: Loads active bell schedules into `node-cron` workers. It supports "hot-reloading," allowing changes to be applied without a server restart.
- **Emergency Controller**: A high-priority service that bypasses standard queues to trigger immediate school-wide broadcasts.

### 2.3 External Dependencies
- **FFmpeg**: Used for transcoding raw PCM/WAV/MP3 audio into **PCM_MULAW** (8000Hz, Mono) and packaging it into **RTP** packets over UDP.
- **MySQL**: Persistent storage for zones, schedules, audio metadata, and delivery logs.

---

## 3. Audio Delivery Logic

The system utilizes a **Hybrid Routing Model** to balance network efficiency with individual control.

| Target Type | Protocol | Logic |
|---|---|---|
| **School** | Multicast | Streams to a single global IP (e.g., `239.1.1.1`). Every speaker joins this group. |
| **Floor** | Multicast | Streams to a dedicated Floor IP. All speakers on that floor join the group. |
| **Grade** | Multicast | Streams to a Grade-specific IP. Sections in that grade listen to this group. |
| **Section** | Unicast | Streams directly to the unique IP of the classroom's speaker. |

### FFmpeg Command Logic:
- **Recorded/File**: `ffmpeg -re -i <file> -acodec pcm_mulaw -ar 8000 -ac 1 -f rtp rtp://<target_ip>:5004`
- **Live (Stream)**: `ffmpeg -f s16le -ar 16000 -ac 1 -i pipe:0 -acodec pcm_mulaw -ar 8000 -ac 1 -f rtp rtp://<target_ip>:5004`

---

## 4. Key Data Flows

### 4.1 Live Announcement Flow
1. User selects targets and clicks "Start".
2. Frontend opens WebSocket to `/ws/live-audio` and sends a JSON header with `targetType` and `targetIds`.
3. Backend resolves targets and spawns N FFmpeg processes (one per target IP).
4. Browser sends raw binary audio chunks.
5. Backend pipes chunks to all FFmpeg processes simultaneously.
6. FFmpeg streams RTP to speakers over UDP.

### 4.2 Bell Schedule Flow
1. `scheduler.service` initializes on startup.
2. It fetches all active rows from `bell_schedules`.
3. For each row, it schedules a `node-cron` task.
4. When triggered, the task calls `rtpService.dispatchAudio()` with the saved scope and audio clip.
5. The result (success/fail) is logged to `announcement_logs`.

---

## 5. Security & Constraints
- **Zero-Auth**: No login required. Designed for internal, isolated school LANs.
- **Local-Only**: All audio files and database records are stored on the server's local disk.
- **Graceful Shutdown**: The server implements a custom shutdown handler to force-close WebSockets and kill FFmpeg processes, ensuring network ports are released immediately.
