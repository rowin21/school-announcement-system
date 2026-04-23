import http from 'http';
import app from './src/app';
import pool from './src/config/db';
import dotenv from 'dotenv';
import { initWebSocket } from './src/websocket/audio.ws';
import { initScheduler } from './src/services/scheduler.service';

dotenv.config({ path: '../.env' });

console.log(`DEBUG: Process starting with PID ${process.pid}`);

const PORT = Number(process.env.SERVER_PORT) || 4000;
let server: http.Server;

async function start() {
  try {
    // Test DB connection
    const conn = await pool.getConnection();
    console.log('✅ MySQL connected successfully');
    conn.release();

    server = http.createServer(app);

    server.on('error', (e: any) => {
      if (e.code === 'EADDRINUSE') {
        console.error(`❌ Port ${PORT} is already in use. Please wait a moment or kill the process.`);
        process.exit(1);
      } else {
        console.error('❌ Server error:', e);
      }
    });

    server.listen(PORT, () => {
      console.log(`🚀 Server running on http://localhost:${PORT}`);
    });

    initWebSocket(server);
    console.log('✅ WebSocket routing initialized (/ws/live-audio, /ws/emergency)');
    console.log('✅ WebSocket live audio relay ready');

    await initScheduler();
    console.log('✅ Bell scheduler initialized');

  } catch (err) {
    console.error('❌ Failed to start server:', err);
    process.exit(1);
  }
}

// Graceful shutdown logic
const shutdown = async () => {
  console.log('🛑 Shutting down server...');
  if (server) {
    // Force close all active connections (WebSockets, etc.)
    if ('closeAllConnections' in server) {
      (server as any).closeAllConnections();
    }
    
    server.close(() => {
      console.log('✅ Server port released');
      process.exit(0);
    });

    // If it takes too long, force exit
    setTimeout(() => {
      console.error('⚠️ Could not close connections in time, forcing exit');
      process.exit(1);
    }, 2000);
  } else {
    process.exit(0);
  }
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
process.once('SIGUSR2', shutdown); // For nodemon

start();
