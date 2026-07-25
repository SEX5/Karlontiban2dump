import express from 'express';
import path from 'path';
import axios from 'axios';
import { Pool } from 'pg';
import dotenv from 'dotenv';
import { v4 as uuidv4 } from 'uuid';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// CarX API Endpoints
const LOGIN_API = "https://carx-id-prod.carx-online.com/api/auth";
const PROFILES_API = "https://street-prod.carx-online.com/str/v1/client/profiles";
const REGISTER_API = "https://carx-id-prod.carx-online.com/api/auth/register";
const DELETE_API = "https://carx-id-prod.carx-online.com/api/auth/delete";

// Configuration
const HEALTH_CHECK_INTERVAL = 30 * 60 * 1000; // Run every 30 minutes

// Database Connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false
  }
});

async function initDb() {
  try {
    if (!process.env.DATABASE_URL) {
      console.warn('DATABASE_URL is not defined. Database features will be limited.');
      return;
    }
    const client = await pool.connect();
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        username TEXT PRIMARY KEY,
        password TEXT,
        token TEXT,
        profile_data TEXT,
        expiry_date TEXT,
        status TEXT,
        last_backup TEXT
      )
    `);
    
    // Robust migration: check and add columns individually
    const columns = [
      { name: 'created_at', type: 'TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP' },
      { name: 'repair_count', type: 'INTEGER DEFAULT 0' }
    ];

    for (const col of columns) {
      try {
        await client.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS ${col.name} ${col.type}`);
      } catch (e) {
        // Silently skip if column exists or other non-critical error
        console.log(`Note: Column ${col.name} check/add completed.`);
      }
    }
    
    client.release();
    console.log('Database initialized');
  } catch (err) {
    console.error('Failed to initialize database:', err);
  }
}

// CarX Service logic
class CarXService {
  static async login(email: string, password: string) {
    try {
      const resp = await axios.post(`${LOGIN_API}/login`, 
        `username=${encodeURIComponent(email)}&password=${encodeURIComponent(password)}&project=STREET`,
        { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
      );
      if (resp.status === 200) {
        return { success: true, token: resp.data.d.token };
      }
    } catch (error: any) {
      if (error.response?.status === 703) {
        return { success: false, banned: true, token: error.response.data?.d?.token };
      }
    }
    return { success: false, banned: false };
  }

  static async deleteAccount(email: string, password: string, token: string) {
    try {
      const resp = await axios.post(DELETE_API, 
        `username=${encodeURIComponent(email)}&password=${encodeURIComponent(password)}&project=STREET`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/x-www-form-urlencoded',
            'User-Agent': 'CarXStreet/708 CFNetwork/1474 Darwin/23.0.0'
          }
        }
      );
      return resp.status === 200;
    } catch (e) {
      return false;
    }
  }

  static async getLiveProfile(token: string) {
    try {
      const resp = await axios.get(PROFILES_API, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (resp.status === 200) {
        return { success: true, data: resp.data.d.data };
      }
    } catch (e) {}
    return { success: false, data: null };
  }

  static async injectData(token: string, profileData: any) {
    try {
      const resp = await axios.post(PROFILES_API, profileData, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      return resp.status === 200;
    } catch (e) {
      return false;
    }
  }

  static async register(email: string, password: string) {
    try {
      const payload = `deviceId=${uuidv4()}&username=${encodeURIComponent(email)}&password=${encodeURIComponent(password)}&project=STREET`;
      const resp = await axios.post(REGISTER_API, payload, {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
      });
      return resp.status === 200 && !resp.data.e;
    } catch (e) {
      return false;
    }
  }
}

// Repair and Backup logic
async function performRepair(username: string, password: string, lastBackupStr: string | null) {
  console.log(`🔑 Starting repair for: ${username}`);
  let log = await CarXService.login(username, password);

  if ((log.success || log.banned) && log.token) {
    await CarXService.deleteAccount(username, password, log.token);
    await new Promise(r => setTimeout(r, 3000));
  }

  const registered = await CarXService.register(username, password);
  if (!registered) return null;

  log = await CarXService.login(username, password);
  if (!log.success || !log.token) return null;

  if (lastBackupStr) {
    try {
      const backupData = JSON.parse(lastBackupStr);
      await CarXService.injectData(log.token, backupData);
    } catch (e) {}
  }

  return log.token;
}

async function incrementRepair(username: string) {
  try {
    await pool.query("UPDATE users SET repair_count = repair_count + 1 WHERE username = $1", [username]);
  } catch (e) {
    console.error("Failed to increment repair count", e);
  }
}

async function backupAccount(username: string, token: string) {
  const profileRes = await CarXService.getLiveProfile(token);
  if (profileRes.success && profileRes.data) {
    const backupJson = JSON.stringify(profileRes.data);
    await pool.query(
      "UPDATE users SET token = $1, profile_data = $2, status = 'active', last_backup = $3 WHERE username = $4",
      [token, backupJson, new Date().toISOString(), username]
    );
    return true;
  } else {
    await pool.query("UPDATE users SET token = $1, status = 'active' WHERE username = $2", [token, username]);
    return false;
  }
}

let lastWorkerRun: string | null = null;

// Single Background Worker: Handles both Ban-Checking and Auto-Backups
async function checkAllAccounts() {
  console.log('--- Heartbeat: Running Account Maintenance (Ban Check + Backup) ---');
  lastWorkerRun = new Date().toISOString();
  try {
    const res = await pool.query("SELECT * FROM users");
    const users = res.rows;

    for (const u of users) {
      try {
        if (u.expiry_date && new Date() > new Date(u.expiry_date)) {
          await pool.query("DELETE FROM users WHERE username = $1", [u.username]);
          continue;
        }

        const log = await CarXService.login(u.username, u.password);
        if (log.banned) {
          console.log(`🚫 Banned: ${u.username}. Attempting repair...`);
          // Mark as banned in DB first
          await pool.query("UPDATE users SET status = 'banned' WHERE username = $1", [u.username]);
          
          const newToken = await performRepair(u.username, u.password, u.profile_data);
          if (newToken) {
            console.log(`✅ Repaired: ${u.username}`);
            await incrementRepair(u.username);
            await pool.query("UPDATE users SET token = $1, status = 'active' WHERE username = $2", [newToken, u.username]);
          } else {
            console.error(`❌ Repair failed for: ${u.username}`);
          }
        } else if (log.success && log.token) {
          await backupAccount(u.username, log.token);
        } else {
          // Could be invalid credentials or server error
          await pool.query("UPDATE users SET status = 'error' WHERE username = $1", [u.username]);
        }
      } catch (err) {
        console.error(`Error checking user ${u.username}:`, err);
      }
    }
  } catch (err) {
    console.error('Worker failed to query database:', err);
  }
}

// API Routes
app.use(express.json());

app.get('/api/accounts', async (req, res) => {
  try {
    const result = await pool.query("SELECT username, status, expiry_date, last_backup, created_at, repair_count FROM users ORDER BY created_at DESC");
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Database error' });
  }
});

app.get('/api/accounts/:username', async (req, res) => {
  try {
    const result = await pool.query("SELECT username, password, status, expiry_date, last_backup, created_at, repair_count FROM users WHERE username = $1", [req.params.username]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Not found' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Database error' });
  }
});

app.post('/api/accounts', async (req, res) => {
  const { email, password, days } = req.body;
  if (!email || !password || !days) {
    return res.status(400).json({ error: 'Missing fields' });
  }

  const log = await CarXService.login(email, password);
  if (!log.success) {
    return res.status(400).json({ error: 'Login verification failed' });
  }

  const profileRes = await CarXService.getLiveProfile(log.token!);
  const data = profileRes.success ? profileRes.data : null;
  const expiry = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

  try {
    await pool.query(`
      INSERT INTO users (username, password, token, profile_data, expiry_date, status, last_backup)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (username) DO UPDATE SET
        password = EXCLUDED.password,
        token = EXCLUDED.token,
        profile_data = EXCLUDED.profile_data,
        expiry_date = EXCLUDED.expiry_date,
        status = EXCLUDED.status,
        last_backup = EXCLUDED.last_backup
    `, [email, password, log.token, data ? JSON.stringify(data) : null, expiry, "active", new Date().toISOString()]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Database error' });
  }
});

app.delete('/api/accounts/:username', async (req, res) => {
  try {
    await pool.query("DELETE FROM users WHERE username = $1", [req.params.username]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Database error' });
  }
});

app.post('/api/accounts/:username/wipe', async (req, res) => {
  const { username } = req.params;
  try {
    const userRes = await pool.query("SELECT * FROM users WHERE username = $1", [username]);
    if (userRes.rows.length === 0) return res.status(404).json({ error: 'User not found' });
    
    const user = userRes.rows[0];
    let token = user.token;

    // Refresh token to ensure deletion works
    const log = await CarXService.login(user.username, user.password);
    if (log.token) token = log.token;

    if (token) {
      await CarXService.deleteAccount(user.username, user.password, token);
    }

    await pool.query("DELETE FROM users WHERE username = $1", [username]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to wipe account' });
  }
});

// Keep-alive route
app.get('/api/health', (req, res) => {
  res.json({ status: 'awake', time: new Date().toISOString() });
});

app.post('/api/accounts/:username/repair', async (req, res) => {
  const { username } = req.params;
  try {
    const userRes = await pool.query("SELECT * FROM users WHERE username = $1", [username]);
    if (userRes.rows.length === 0) return res.status(404).json({ error: 'User not found' });
    
    const u = userRes.rows[0];
    console.log(`🔧 Manual Repair Triggered: ${username}`);
    
    const newToken = await performRepair(u.username, u.password, u.profile_data);
    if (newToken) {
      await incrementRepair(username);
      await pool.query("UPDATE users SET token = $1, status = 'active' WHERE username = $2", [newToken, u.username]);
      res.json({ success: true, message: 'Account repaired successfully' });
    } else {
      throw new Error('Repair failed');
    }
  } catch (err) {
    console.error('Manual repair failed:', err);
    res.status(500).json({ error: 'Repair operation failed' });
  }
});

app.get('/api/system/status', (req, res) => {
  res.json({ 
    lastWorkerRun,
    serverTime: new Date().toISOString(),
    status: 'operational'
  });
});

async function startServer() {
  // Global error handlers
  process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  });
  
  process.on('uncaughtException', (err) => {
    console.error('Uncaught Exception:', err);
  });

  await initDb();
  
  // Start background worker
  setInterval(checkAllAccounts, HEALTH_CHECK_INTERVAL);
  // Initial run
  checkAllAccounts();

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
