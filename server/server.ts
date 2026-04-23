import http from 'http';
import app from './src/app';
import pool from './src/config/db';
import dotenv from 'dotenv';
import { initWebSocket } from './src/websocket/audio.ws';
import { initScheduler } from './src/services/scheduler.service';
dotenv.config({ path: '../.env' });

const PORT = Number(process.env.SERVER_PORT) || 4000;

async function start() {
  try {
    // Test DB connection
    const conn = await pool.getConnection();
    console.log('✅ MySQL connected successfully');
    conn.release();

    const server = http.createServer(app);

    server.listen(PORT, () => {
      console.log(`🚀 Server running on http://localhost:${PORT}`);
      console.log(`   Health check: http://localhost:${PORT}/health`);
    });

    initWebSocket(server);
    console.log('✅ WebSocket live audio relay ready');

    initScheduler();
    console.log('✅ Bell scheduler initialized');
  } catch (err) {
    console.error('❌ Failed to connect to MySQL:', err);
    process.exit(1);
  }
}

start();
