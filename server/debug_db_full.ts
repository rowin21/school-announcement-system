import pool from './src/config/db';
import dotenv from 'dotenv';
dotenv.config({ path: '../.env' });

async function debug() {
  try {
    const [rows]: any = await pool.query('SELECT * FROM bell_schedules WHERE is_active = 1');
    console.log('Total active bells:', rows.length);
    rows.forEach((row: any, i: number) => {
      console.log(`Bell ${i}:`, {
        name: row.name,
        time: row.time || row.ring_time,
        days: row.days || row.days_of_week
      });
    });
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

debug();
