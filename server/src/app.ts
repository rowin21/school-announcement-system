import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
dotenv.config({ path: '../.env' });

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

import zoneRoutes from './routes/zone.routes';
import audioRoutes from './routes/audio.routes';
import announcementRoutes from './routes/announcement.routes';
import bellRoutes from './routes/bell.routes';
import emergencyRoutes from './routes/emergency.routes';
import settingsRoutes from './routes/settings.routes';

app.use('/api/zones', zoneRoutes);
app.use('/api/audio', audioRoutes);
app.use('/api/announcements', announcementRoutes);
app.use('/api/bells', bellRoutes);
app.use('/api/emergency', emergencyRoutes);
app.use('/api/settings', settingsRoutes);

// Global error handler
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err.stack);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

export default app;
