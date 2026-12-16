import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'paytm_neev.db');

let dbInstance: DatabaseSync | null = null;

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  const db = new DatabaseSync(DB_PATH);
  // High-concurrency WAL settings for handling large numbers of users
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      upi_handle TEXT NOT NULL,
      language TEXT NOT NULL DEFAULT 'en',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS portfolios (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      principal REAL NOT NULL,
      gold_value REAL NOT NULL,
      equity_value REAL NOT NULL,
      level INTEGER NOT NULL DEFAULT 1,
      market_regime TEXT NOT NULL DEFAULT 'calm',
      crash_gold_delta REAL NOT NULL DEFAULT 0,
      crash_equity_delta REAL NOT NULL DEFAULT 0,
      monthly_spend_target REAL NOT NULL DEFAULT 18000,
      monthly_save_target REAL NOT NULL DEFAULT 3500,
      monthly_base_spend REAL NOT NULL DEFAULT 9420,
      monthly_saved_amount REAL NOT NULL DEFAULT 1850,
      trading_cash REAL NOT NULL DEFAULT 25000,
      app_opens_today INTEGER NOT NULL DEFAULT 1,
      withdraw_clicks INTEGER NOT NULL DEFAULT 0,
      calm_deposits_count INTEGER NOT NULL DEFAULT 0,
      panic_withdrawals_count INTEGER NOT NULL DEFAULT 0,
      trust_days INTEGER NOT NULL DEFAULT 68,
      last_action_label TEXT NOT NULL DEFAULT 'Session started',
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      merchant TEXT NOT NULL,
      category TEXT NOT NULL,
      bill_amount REAL NOT NULL,
      swept_amount REAL NOT NULL,
      gold_added REAL NOT NULL,
      equity_added REAL NOT NULL,
      gold_pct_used INTEGER NOT NULL,
      equity_pct_used INTEGER NOT NULL,
      tx_type TEXT NOT NULL,
      timestamp_label TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_tx_user_created ON transactions(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS daily_spends (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      amount REAL NOT NULL,
      date_label TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_spend_user_created ON daily_spends(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS stock_holdings (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      symbol TEXT NOT NULL,
      qty REAL NOT NULL,
      avg_price REAL NOT NULL,
      PRIMARY KEY (user_id, symbol)
    );

    CREATE TABLE IF NOT EXISTS stock_orders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      symbol TEXT NOT NULL,
      side TEXT NOT NULL,
      qty REAL NOT NULL,
      price REAL NOT NULL,
      total REAL NOT NULL,
      order_type TEXT NOT NULL,
      timestamp_label TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_orders_user_created ON stock_orders(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS ai_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      trigger_name TEXT NOT NULL,
      summary TEXT NOT NULL,
      anxiety_score INTEGER NOT NULL,
      split_label TEXT NOT NULL,
      source TEXT NOT NULL,
      time_label TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_ailogs_user_created ON ai_logs(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS bank_accounts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      bank_name TEXT NOT NULL,
      account_masked TEXT NOT NULL,
      ifsc TEXT NOT NULL,
      holder_name TEXT NOT NULL,
      is_primary INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_banks_user ON bank_accounts(user_id, is_primary DESC);

    CREATE TABLE IF NOT EXISTS support_tickets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category TEXT NOT NULL,
      subject TEXT NOT NULL,
      description TEXT NOT NULL,
      priority TEXT NOT NULL DEFAULT 'Normal',
      status TEXT NOT NULL DEFAULT 'Open',
      ai_reply TEXT NOT NULL,
      timestamp_label TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_tickets_user ON support_tickets(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS otp_challenges (
      phone_digits TEXT PRIMARY KEY,
      otp TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS split_friends (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      upi_handle TEXT NOT NULL,
      linked_user_id TEXT,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_split_friends_user ON split_friends(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS split_groups (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      auto_split INTEGER NOT NULL DEFAULT 0,
      member_ids_json TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_split_groups_user ON split_groups(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS split_bills (
      id TEXT PRIMARY KEY,
      payer_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      payer_name TEXT NOT NULL,
      group_id TEXT,
      group_name TEXT NOT NULL,
      merchant TEXT NOT NULL,
      total_amount REAL NOT NULL,
      per_person_amount REAL NOT NULL,
      shares_json TEXT NOT NULL,
      timestamp_label TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_split_bills_payer ON split_bills(payer_user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS friend_split_requests (
      id TEXT PRIMARY KEY,
      split_bill_id TEXT NOT NULL REFERENCES split_bills(id) ON DELETE CASCADE,
      recipient_user_id TEXT,
      recipient_phone_digits TEXT NOT NULL,
      recipient_name TEXT NOT NULL,
      recipient_upi TEXT NOT NULL,
      sender_user_id TEXT NOT NULL,
      sender_name TEXT NOT NULL,
      sender_upi TEXT NOT NULL,
      group_name TEXT NOT NULL,
      merchant TEXT NOT NULL,
      total_amount REAL NOT NULL,
      share_amount REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending',
      timestamp_label TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_friend_requests_user ON friend_split_requests(recipient_user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_friend_requests_phone ON friend_split_requests(recipient_phone_digits, created_at DESC);

    CREATE TABLE IF NOT EXISTS leaderboard_members (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      friend_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      joined_via TEXT NOT NULL DEFAULT 'friend',
      created_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, friend_user_id)
    );
    CREATE INDEX IF NOT EXISTS idx_lb_members_user ON leaderboard_members(user_id);

    CREATE TABLE IF NOT EXISTS leaderboard_invites (
      code TEXT PRIMARY KEY,
      inviter_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      inviter_name TEXT NOT NULL,
      target_name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending',
      accepted_by_user_id TEXT,
      accepted_by_name TEXT,
      created_at_label TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_lb_invites_inviter ON leaderboard_invites(inviter_user_id, created_at DESC);
  `);

  const userCols = db.prepare(`PRAGMA table_info(users)`).all() as Array<{ name: string }>;
  if (!userCols.some((c) => c.name === 'password')) {
    db.exec(`ALTER TABLE users ADD COLUMN password TEXT NOT NULL DEFAULT 'neev1234'`);
  }
  if (!userCols.some((c) => c.name === 'role')) {
    db.exec(`ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'customer'`);
  }
  db.prepare(`UPDATE users SET role = 'owner' WHERE id = 'user-suraj'`).run();

  seedInitialUsers(db);
  seedInitialSplits(db);
  ensureAllUsersHavePrimaryBank(db);
  seedInitialLeaderboard(db);
  dbInstance = db;
  return db;
}

export function isOwnerUser(userId?: string | null): boolean {
  if (!userId) return false;
  if (userId === 'user-suraj') return true;
  const db = getDb();
  const row = db
    .prepare(`SELECT role FROM users WHERE id = ?`)
    .get(userId) as { role?: string } | undefined;
  return row?.role === 'owner';
}

function seedInitialLeaderboard(db: DatabaseSync) {
  const cnt = (db.prepare(`SELECT COUNT(*) AS c FROM leaderboard_members`).get() as { c: number }).c;
  if (cnt > 0) return;

  const suraj = db.prepare(`SELECT id FROM users WHERE id = 'user-suraj'`).get();
  const ananya = db.prepare(`SELECT id FROM users WHERE id = 'user-ananya'`).get();
  const rohan = db.prepare(`SELECT id FROM users WHERE id = 'user-rohan'`).get();
  if (!suraj || !ananya || !rohan) return;

  const now = Date.now();
  // Give Ananya and Rohan distinct baseline monthly savings so Leaderboard Week/Month competition looks lively
  db.prepare(`UPDATE portfolios SET monthly_saved_amount = 2480 WHERE user_id = 'user-ananya' AND monthly_saved_amount = 1850`).run();
  db.prepare(`UPDATE portfolios SET monthly_saved_amount = 1420 WHERE user_id = 'user-rohan' AND monthly_saved_amount = 1850`).run();

  const ins = db.prepare(
    `INSERT OR IGNORE INTO leaderboard_members (user_id, friend_user_id, joined_via, created_at)
     VALUES (?, ?, 'friend', ?)`
  );
  ins.run('user-suraj', 'user-ananya', now - 2000);
  ins.run('user-suraj', 'user-rohan', now - 1000);
  ins.run('user-ananya', 'user-suraj', now - 2000);
  ins.run('user-rohan', 'user-suraj', now - 1000);
}

const SAMPLE_BANK_PROFILES = [
  { bank: 'State Bank of India', ifsc: 'SBIN0004120' },
  { bank: 'HDFC Bank', ifsc: 'HDFC0001234' },
  { bank: 'ICICI Bank', ifsc: 'ICIC0000412' },
  { bank: 'Axis Bank', ifsc: 'UTIB0000194' },
  { bank: 'Kotak Mahindra Bank', ifsc: 'KKBK0000421' },
  { bank: 'Canara Bank', ifsc: 'CNRB0001120' },
];

function ensureAllUsersHavePrimaryBank(db: DatabaseSync) {
  const missing = db
    .prepare(
      `SELECT u.id, u.name, u.phone
       FROM users u
       WHERE NOT EXISTS (SELECT 1 FROM bank_accounts b WHERE b.user_id = u.id)`
    )
    .all() as Array<{ id: string; name: string; phone: string }>;

  if (missing.length === 0) return;

  const ins = db.prepare(
    `INSERT INTO bank_accounts (id, user_id, bank_name, account_masked, ifsc, holder_name, is_primary, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?)`
  );
  const now = Date.now();
  db.exec('BEGIN IMMEDIATE');
  try {
    missing.forEach((u, idx) => {
      const digits = u.phone.replace(/\D/g, '');
      const last4 = digits.slice(-4) || String(1000 + (idx % 8999));
      const profile = SAMPLE_BANK_PROFILES[(Number(last4) || idx) % SAMPLE_BANK_PROFILES.length];
      ins.run(
        `bank-auto-${u.id}`,
        u.id,
        profile.bank,
        `•••• ${last4}`,
        profile.ifsc,
        u.name,
        now + idx
      );
    });
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function seedInitialSplits(db: DatabaseSync) {
  const hasAnanya = db
    .prepare(`SELECT id FROM split_friends WHERE id = 'fr-ananya' AND user_id = 'user-suraj'`)
    .get() as { id: string } | undefined;
  const suraj = db.prepare(`SELECT id FROM users WHERE id = 'user-suraj'`).get() as
    | { id: string }
    | undefined;
  if (!suraj || hasAnanya) return;

  const now = Date.now();
  db.prepare(`DELETE FROM split_friends WHERE user_id = 'user-suraj' AND id IN ('fr-priya', 'fr-arjun')`).run();
  db.prepare(
    `INSERT OR IGNORE INTO split_friends (id, user_id, name, phone, upi_handle, linked_user_id, created_at)
     VALUES (?, 'user-suraj', ?, ?, ?, ?, ?)`
  ).run('fr-ananya', 'Ananya Rao', '+91 99001 44556', 'ananya.blr@paytm', 'user-ananya', now - 2000);
  db.prepare(
    `INSERT OR IGNORE INTO split_friends (id, user_id, name, phone, upi_handle, linked_user_id, created_at)
     VALUES (?, 'user-suraj', ?, ?, ?, ?, ?)`
  ).run('fr-rohan', 'Rohan Verma', '+91 98204 77889', 'rohan.pune@paytm', 'user-rohan', now - 1000);
  db.prepare(
    `INSERT OR REPLACE INTO split_groups (id, user_id, name, auto_split, member_ids_json, created_at)
     VALUES (?, 'user-suraj', ?, 0, ?, ?)`
  ).run('grp-flatmates', 'Bengaluru Flatmates', JSON.stringify(['fr-ananya', 'fr-rohan']), now);
}

function seedUserRecords(
  db: DatabaseSync,
  user: {
    id: string;
    name: string;
    phone: string;
    upiHandle: string;
    language: string;
    principal: number;
    goldValue: number;
    equityValue: number;
    trustDays: number;
  }
) {
  const now = Date.now();
  db.prepare(
    `INSERT OR IGNORE INTO users (id, name, phone, upi_handle, language, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(user.id, user.name, user.phone, user.upiHandle, user.language, now);

  db.prepare(
    `INSERT OR IGNORE INTO portfolios (
      user_id, principal, gold_value, equity_value, level, market_regime,
      crash_gold_delta, crash_equity_delta, monthly_spend_target, monthly_save_target,
      monthly_base_spend, monthly_saved_amount, trading_cash, app_opens_today,
      withdraw_clicks, calm_deposits_count, panic_withdrawals_count, trust_days,
      last_action_label, updated_at
    ) VALUES (?, ?, ?, ?, 1, 'calm', 0, 0, 18000, 3500, 9420, 1850, 25000, 1, 0, 0, 0, ?, 'Account initialized', ?)`
  ).run(user.id, user.principal, user.goldValue, user.equityValue, user.trustDays, now);

  const txStmt = db.prepare(
    `INSERT OR IGNORE INTO transactions (
      id, user_id, merchant, category, bill_amount, swept_amount,
      gold_added, equity_added, gold_pct_used, equity_pct_used, tx_type,
      timestamp_label, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 80, 20, 'upi-sweep', ?, ?)`
  );
  txStmt.run(
    `init-1-${user.id}`,
    user.id,
    'Third Wave Coffee',
    'Food & Tea',
    228,
    22,
    18,
    4,
    'Yesterday',
    now - 1000
  );
  txStmt.run(
    `init-2-${user.id}`,
    user.id,
    'Namma Metro Top-up',
    'Commute',
    185,
    15,
    12,
    3,
    '2 days ago',
    now - 2000
  );

  const spendStmt = db.prepare(
    `INSERT OR IGNORE INTO daily_spends (id, user_id, title, category, amount, date_label, created_at)
     VALUES (?, ?, ?, ?, ?, 'Today', ?)`
  );
  spendStmt.run(`sp-1-${user.id}`, user.id, 'Morning Filter Coffee & Idli', 'Food & Tea', 145, now - 100);
  spendStmt.run(`sp-2-${user.id}`, user.id, 'Metro & Auto Commute', 'Commute', 190, now - 200);
  spendStmt.run(`sp-3-${user.id}`, user.id, 'Fresh Vegetables & Milk', 'Groceries', 320, now - 300);

  const holdStmt = db.prepare(
    `INSERT OR IGNORE INTO stock_holdings (user_id, symbol, qty, avg_price) VALUES (?, ?, ?, ?)`
  );
  holdStmt.run(user.id, 'NIFTYBEES', 12, 268.5);
  holdStmt.run(user.id, 'GOLDBEES', 45, 66.2);
  holdStmt.run(user.id, 'HDFCBANK', 3, 1740.0);

  db.prepare(
    `INSERT OR IGNORE INTO stock_orders (
      id, user_id, symbol, side, qty, price, total, order_type, timestamp_label, created_at
    ) VALUES (?, ?, 'NIFTYBEES', 'BUY', 12, 268.5, 3222, 'MARKET', 'Yesterday', ?)`
  ).run(`ord-init-${user.id}`, user.id, now - 1500);

  db.prepare(
    `INSERT OR IGNORE INTO ai_logs (
      id, user_id, trigger_name, summary, anxiety_score, split_label, source, time_label, created_at
    ) VALUES (?, ?, 'Neev AI Initialized', 'Comfort Ratio set to 80% Suraksha Vault (Gold/Liquid) : 20% Vikas Engine (Nifty 50).', 14, '80:20', 'local-engine', ?, ?)`
  ).run(`log-init-${user.id}`, user.id, nowTimeLabel(), now);

  const bankStmt = db.prepare(
    `INSERT OR IGNORE INTO bank_accounts (
      id, user_id, bank_name, account_masked, ifsc, holder_name, is_primary, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  bankStmt.run(
    `bank-sbi-${user.id}`,
    user.id,
    'State Bank of India',
    '•••• 4821',
    'SBIN0004120',
    user.name,
    1,
    now
  );
  bankStmt.run(
    `bank-hdfc-${user.id}`,
    user.id,
    'HDFC Bank',
    '•••• 9104',
    'HDFC0001234',
    user.name,
    0,
    now + 1
  );
}

function seedInitialUsers(db: DatabaseSync) {
  const row = db.prepare('SELECT COUNT(*) AS cnt FROM users').get() as { cnt: number };
  if (row.cnt > 0) return;

  db.exec('BEGIN');
  try {
    seedUserRecords(db, {
      id: 'user-suraj',
      name: 'Suraj Kumar',
      phone: '+91 98450 11223',
      upiHandle: 'neev.suraj@paytm',
      language: 'en',
      principal: 4350,
      goldValue: 3880,
      equityValue: 970,
      trustDays: 68,
    });
    seedUserRecords(db, {
      id: 'user-ananya',
      name: 'Ananya Rao',
      phone: '+91 99001 44556',
      upiHandle: 'ananya.blr@paytm',
      language: 'kn',
      principal: 6100,
      goldValue: 5440,
      equityValue: 1360,
      trustDays: 74,
    });
    seedUserRecords(db, {
      id: 'user-rohan',
      name: 'Rohan Verma',
      phone: '+91 98204 77889',
      upiHandle: 'rohan.pune@paytm',
      language: 'hinglish',
      principal: 3200,
      goldValue: 2800,
      equityValue: 700,
      trustDays: 42,
    });
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function getDbStats() {
  const db = getDb();
  const users = (db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }).c;
  const transactions = (db.prepare('SELECT COUNT(*) AS c FROM transactions').get() as { c: number }).c;
  const spends = (db.prepare('SELECT COUNT(*) AS c FROM daily_spends').get() as { c: number }).c;
  const orders = (db.prepare('SELECT COUNT(*) AS c FROM stock_orders').get() as { c: number }).c;
  const aiLogs = (db.prepare('SELECT COUNT(*) AS c FROM ai_logs').get() as { c: number }).c;
  const totalAum = (
    db.prepare('SELECT COALESCE(SUM(gold_value + equity_value), 0) AS s FROM portfolios').get() as {
      s: number;
    }
  ).s;
  const sizeBytes = fs.existsSync(DB_PATH) ? fs.statSync(DB_PATH).size : 0;

  return {
    users,
    transactions,
    spends,
    orders,
    aiLogs,
    totalAum: Math.round(totalAum),
    dbSizeKb: Math.round((sizeBytes / 1024) * 10) / 10,
    journalMode: 'WAL',
    dbPath: DB_PATH,
  };
}

export function listUsersPaginated(search = '', limit = 25, offset = 0) {
  const db = getDb();
  const q = `%${search.trim()}%`;
  const rows = db
    .prepare(
      `SELECT u.id, u.name, u.phone, u.upi_handle AS upiHandle, u.language,
              p.gold_value + p.equity_value AS totalBalance,
              p.level, p.trust_days AS trustDays, p.calm_deposits_count AS calmDeposits
       FROM users u
       JOIN portfolios p ON p.user_id = u.id
       WHERE u.name LIKE ? OR u.upi_handle LIKE ? OR u.phone LIKE ?
       ORDER BY u.created_at ASC
       LIMIT ? OFFSET ?`
    )
    .all(q, q, q, limit, offset);

  const totalMatched = (
    db
      .prepare(
        `SELECT COUNT(*) AS c FROM users WHERE name LIKE ? OR upi_handle LIKE ? OR phone LIKE ?`
      )
      .get(q, q, q) as { c: number }
  ).c;

  return { rows, totalMatched, stats: getDbStats() };
}

export function createUser(input: {
  name: string;
  phone?: string;
  upiHandle?: string;
  language?: string;
  initialDeposit?: number;
}) {
  const db = getDb();
  const cleanName = input.name.trim() || 'New Neev Saver';
  const slug = cleanName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 14);
  const id = `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const deposit = Math.max(500, Math.round(input.initialDeposit ?? 2000));
  const goldValue = Math.round(deposit * 0.8);
  const equityValue = deposit - goldValue;

  db.exec('BEGIN');
  try {
    seedUserRecords(db, {
      id,
      name: cleanName,
      phone: input.phone?.trim() || `+91 98${Math.floor(10000000 + Math.random() * 89999999)}`,
      upiHandle: input.upiHandle?.trim() || `${slug || 'saver'}@paytm`,
      language: input.language || 'en',
      principal: deposit,
      goldValue,
      equityValue,
      trustDays: 1,
    });
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return { id, stats: getDbStats() };
}

export function bulkSeedUsers(count = 500) {
  const db = getDb();
  const safeCount = Math.min(2000, Math.max(10, count));
  const start = performance.now();
  const baseIdx = (db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }).c + 1;
  const now = Date.now();

  const firstNames = ['Aarav', 'Diya', 'Karthik', 'Sneha', 'Vikram', 'Meera', 'Pranav', 'Kavya'];
  const cities = ['Bengaluru', 'Pune', 'Jaipur', 'Mysuru', 'Indore', 'Kochi', 'Surat', 'Lucknow'];
  const langs = ['en', 'hinglish', 'kn'];

  const insUser = db.prepare(
    `INSERT INTO users (id, name, phone, upi_handle, language, created_at) VALUES (?, ?, ?, ?, ?, ?)`
  );
  const insPort = db.prepare(
    `INSERT INTO portfolios (
      user_id, principal, gold_value, equity_value, level, market_regime,
      crash_gold_delta, crash_equity_delta, monthly_spend_target, monthly_save_target,
      monthly_base_spend, monthly_saved_amount, trading_cash, app_opens_today,
      withdraw_clicks, calm_deposits_count, panic_withdrawals_count, trust_days,
      last_action_label, updated_at
    ) VALUES (?, ?, ?, ?, ?, 'calm', 0, 0, 18000, 3500, 8500, 1600, 20000, 1, 0, ?, 0, ?, 'Bulk provisioned', ?)`
  );
  const insTx = db.prepare(
    `INSERT INTO transactions (
      id, user_id, merchant, category, bill_amount, swept_amount,
      gold_added, equity_added, gold_pct_used, equity_pct_used, tx_type,
      timestamp_label, created_at
    ) VALUES (?, ?, 'Asha Tiffins, Bengaluru', 'Food & Tea', 183, 17, 14, 3, 80, 20, 'upi-sweep', 'Today', ?)`
  );
  const insBank = db.prepare(
    `INSERT INTO bank_accounts (id, user_id, bank_name, account_masked, ifsc, holder_name, is_primary, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?)`
  );

  db.exec('BEGIN IMMEDIATE');
  try {
    for (let i = 0; i < safeCount; i++) {
      const n = baseIdx + i;
      const fn = firstNames[i % firstNames.length];
      const city = cities[i % cities.length];
      const lang = langs[i % langs.length];
      const uid = `bulk-u-${now}-${n}`;
      const principal = 2500 + ((i * 375) % 9500);
      const total = Math.round(principal * 1.09);
      const lvl = i % 3 === 0 ? 2 : 1;
      const gold = Math.round(total * (lvl === 2 ? 0.65 : 0.8));
      const equity = total - gold;
      const trustDays = 15 + (i % 75);
      const calmDeposits = lvl === 2 ? 3 : i % 3;
      const phone = `+91 97${String(10000000 + ((n * 7919) % 89999999))}`;
      const fullName = `${fn} (${city} #${n})`;
      const bankProf = SAMPLE_BANK_PROFILES[i % SAMPLE_BANK_PROFILES.length];

      insUser.run(
        uid,
        fullName,
        phone,
        `${fn.toLowerCase()}.${n}@paytm`,
        lang,
        now + i
      );
      insPort.run(uid, principal, gold, equity, lvl, calmDeposits, trustDays, now + i);
      insTx.run(`bulk-tx-${now}-${n}`, uid, now + i);
      insBank.run(
        `bank-bulk-${now}-${n}`,
        uid,
        bankProf.bank,
        `•••• ${phone.slice(-4)}`,
        bankProf.ifsc,
        fullName,
        now + i
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return {
    inserted: safeCount,
    elapsedMs: Math.round(performance.now() - start),
    stats: getDbStats(),
  };
}

export function getUserState(userId: string) {
  const db = getDb();
  const user = db
    .prepare(
      `SELECT id, name, phone, upi_handle AS upiHandle, language,
              COALESCE(role, 'customer') AS role
       FROM users WHERE id = ?`
    )
    .get(userId) as
    | { id: string; name: string; phone: string; upiHandle: string; language: string; role: 'owner' | 'customer' }
    | undefined;

  if (!user) return null;

  const p = db.prepare(`SELECT * FROM portfolios WHERE user_id = ?`).get(userId) as Record<
    string,
    number | string
  >;

  const transactions = db
    .prepare(
      `SELECT id, merchant, category, bill_amount AS billAmount, swept_amount AS sweptAmount,
              gold_added AS goldAdded, equity_added AS equityAdded,
              gold_pct_used AS goldPctUsed, equity_pct_used AS equityPctUsed,
              tx_type AS type, timestamp_label AS timestamp
       FROM transactions
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 60`
    )
    .all(userId);

  const dailySpends = db
    .prepare(
      `SELECT id, title, category, amount, date_label AS dateLabel
       FROM daily_spends
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 60`
    )
    .all(userId);

  const holdings = db
    .prepare(
      `SELECT symbol, qty, avg_price AS avgPrice FROM stock_holdings WHERE user_id = ?`
    )
    .all(userId);

  const stockOrders = db
    .prepare(
      `SELECT id, symbol, side, qty, price, total, order_type AS orderType, timestamp_label AS timestamp
       FROM stock_orders
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 40`
    )
    .all(userId);

  const aiLogs = db
    .prepare(
      `SELECT id, time_label AS time, trigger_name AS trigger, summary,
              anxiety_score AS anxietyScore, split_label AS splitLabel, source
       FROM ai_logs
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 30`
    )
    .all(userId);

  let bankAccounts = db
    .prepare(
      `SELECT id, bank_name AS bankName, account_masked AS accountNumberMasked,
              ifsc, holder_name AS holderName, is_primary AS isPrimary
       FROM bank_accounts
       WHERE user_id = ?
       ORDER BY is_primary DESC, created_at ASC`
    )
    .all(userId) as Array<{
    id: string;
    bankName: string;
    accountNumberMasked: string;
    ifsc: string;
    holderName: string;
    isPrimary: number | boolean;
  }>;

  if (bankAccounts.length === 0) {
    db.prepare(
      `INSERT OR IGNORE INTO bank_accounts (
        id, user_id, bank_name, account_masked, ifsc, holder_name, is_primary, created_at
      ) VALUES (?, ?, 'State Bank of India', '•••• 4821', 'SBIN0004120', ?, 1, ?)`
    ).run(`bank-sbi-${userId}`, userId, user.name, Date.now());
    bankAccounts = db
      .prepare(
        `SELECT id, bank_name AS bankName, account_masked AS accountNumberMasked,
                ifsc, holder_name AS holderName, is_primary AS isPrimary
         FROM bank_accounts
         WHERE user_id = ?
         ORDER BY is_primary DESC, created_at ASC`
      )
      .all(userId) as typeof bankAccounts;
  }

  const tickets = db
    .prepare(
      `SELECT id, category, subject, description, priority, status,
              ai_reply AS aiReply, timestamp_label AS timestamp
       FROM support_tickets
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 30`
    )
    .all(userId);

  return {
    user,
    portfolio: {
      principal: Number(p.principal),
      goldValue: Number(p.gold_value),
      equityValue: Number(p.equity_value),
      level: Number(p.level) as 1 | 2,
      marketRegime: String(p.market_regime) as 'calm' | 'crash',
      crashDelta: {
        gold: Number(p.crash_gold_delta),
        equity: Number(p.crash_equity_delta),
      },
      monthlySpendTarget: Number(p.monthly_spend_target),
      monthlySaveTarget: Number(p.monthly_save_target),
      monthlyBaseSpend: Number(p.monthly_base_spend),
      monthlySavedAmount: Number(p.monthly_saved_amount),
      tradingCash: Number(p.trading_cash),
    },
    telemetry: {
      appOpensToday: Number(p.app_opens_today),
      withdrawClicks: Number(p.withdraw_clicks),
      calmDepositsCount: Number(p.calm_deposits_count),
      panicWithdrawalsCount: Number(p.panic_withdrawals_count),
      trustDays: Number(p.trust_days),
      lastActionLabel: String(p.last_action_label),
    },
    transactions,
    dailySpends,
    holdings,
    stockOrders,
    aiLogs,
    bankAccounts: bankAccounts.map((b) => ({ ...b, isPrimary: Boolean(b.isPrimary) })),
    tickets,
    stats: getDbStats(),
  };
}

export function saveUserState(payload: {
  userId: string;
  language?: string;
  portfolio?: {
    principal: number;
    goldValue: number;
    equityValue: number;
    level: number;
    marketRegime: string;
    crashDelta: { gold: number; equity: number };
    monthlySpendTarget: number;
    monthlySaveTarget: number;
    monthlySavedAmount: number;
    tradingCash: number;
  };
  telemetry?: {
    appOpensToday: number;
    withdrawClicks: number;
    calmDepositsCount: number;
    panicWithdrawalsCount: number;
    trustDays: number;
    lastActionLabel: string;
  };
}) {
  const db = getDb();
  const now = Date.now();
  db.exec('BEGIN');
  try {
    if (payload.language) {
      db.prepare(`UPDATE users SET language = ? WHERE id = ?`).run(
        payload.language,
        payload.userId
      );
    }
    if (payload.portfolio && payload.telemetry) {
      const p = payload.portfolio;
      const t = payload.telemetry;
      db.prepare(
        `UPDATE portfolios SET
          principal = ?, gold_value = ?, equity_value = ?, level = ?,
          market_regime = ?, crash_gold_delta = ?, crash_equity_delta = ?,
          monthly_spend_target = ?, monthly_save_target = ?, monthly_saved_amount = ?,
          trading_cash = ?, app_opens_today = ?, withdraw_clicks = ?,
          calm_deposits_count = ?, panic_withdrawals_count = ?, trust_days = ?,
          last_action_label = ?, updated_at = ?
         WHERE user_id = ?`
      ).run(
        p.principal,
        p.goldValue,
        p.equityValue,
        p.level,
        p.marketRegime,
        p.crashDelta.gold,
        p.crashDelta.equity,
        p.monthlySpendTarget,
        p.monthlySaveTarget,
        p.monthlySavedAmount,
        p.tradingCash,
        t.appOpensToday,
        t.withdrawClicks,
        t.calmDepositsCount,
        t.panicWithdrawalsCount,
        t.trustDays,
        t.lastActionLabel,
        now,
        payload.userId
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return { ok: true };
}

export function insertTransaction(
  userId: string,
  tx: {
    id: string;
    merchant: string;
    category: string;
    billAmount: number;
    sweptAmount: number;
    goldAdded: number;
    equityAdded: number;
    goldPctUsed: number;
    equityPctUsed: number;
    type: string;
    timestamp: string;
  }
) {
  const db = getDb();
  db.prepare(
    `INSERT OR REPLACE INTO transactions (
      id, user_id, merchant, category, bill_amount, swept_amount,
      gold_added, equity_added, gold_pct_used, equity_pct_used, tx_type,
      timestamp_label, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    tx.id,
    userId,
    tx.merchant,
    tx.category,
    tx.billAmount,
    tx.sweptAmount,
    tx.goldAdded,
    tx.equityAdded,
    tx.goldPctUsed,
    tx.equityPctUsed,
    tx.type,
    tx.timestamp,
    Date.now()
  );
}

export function insertDailySpend(
  userId: string,
  spend: { id: string; title: string; category: string; amount: number; dateLabel: string }
) {
  const db = getDb();
  db.prepare(
    `INSERT OR REPLACE INTO daily_spends (id, user_id, title, category, amount, date_label, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(spend.id, userId, spend.title, spend.category, spend.amount, spend.dateLabel, Date.now());
}

export function deleteDailySpend(userId: string, spendId: string) {
  const db = getDb();
  db.prepare(`DELETE FROM daily_spends WHERE id = ? AND user_id = ?`).run(spendId, userId);
}

export function recordStockTrade(
  userId: string,
  order: {
    id: string;
    symbol: string;
    side: 'BUY' | 'SELL';
    qty: number;
    price: number;
    total: number;
    orderType: string;
    timestamp: string;
  },
  nextHoldings: Array<{ symbol: string; qty: number; avgPrice: number }>,
  nextTradingCash: number
) {
  const db = getDb();
  db.exec('BEGIN');
  try {
    db.prepare(
      `INSERT INTO stock_orders (id, user_id, symbol, side, qty, price, total, order_type, timestamp_label, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      order.id,
      userId,
      order.symbol,
      order.side,
      order.qty,
      order.price,
      order.total,
      order.orderType,
      order.timestamp,
      Date.now()
    );

    db.prepare(`DELETE FROM stock_holdings WHERE user_id = ?`).run(userId);
    const insHold = db.prepare(
      `INSERT INTO stock_holdings (user_id, symbol, qty, avg_price) VALUES (?, ?, ?, ?)`
    );
    for (const h of nextHoldings) {
      insHold.run(userId, h.symbol, h.qty, h.avgPrice);
    }

    db.prepare(`UPDATE portfolios SET trading_cash = ?, updated_at = ? WHERE user_id = ?`).run(
      nextTradingCash,
      Date.now(),
      userId
    );
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function insertAiLog(
  userId: string,
  log: {
    id: string;
    time: string;
    trigger: string;
    summary: string;
    anxietyScore: number;
    splitLabel: string;
    source: string;
  }
) {
  const db = getDb();
  db.prepare(
    `INSERT OR REPLACE INTO ai_logs (
      id, user_id, trigger_name, summary, anxiety_score, split_label, source, time_label, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    log.id,
    userId,
    log.trigger,
    log.summary,
    log.anxietyScore,
    log.splitLabel,
    log.source,
    log.time,
    Date.now()
  );
}

export function resetUserState(userId: string) {
  const db = getDb();
  const user = db
    .prepare(`SELECT name, phone, upi_handle AS upiHandle, language FROM users WHERE id = ?`)
    .get(userId) as
    | { name: string; phone: string; upiHandle: string; language: string }
    | undefined;
  if (!user) return null;

  db.exec('BEGIN');
  try {
    db.prepare(`DELETE FROM transactions WHERE user_id = ?`).run(userId);
    db.prepare(`DELETE FROM daily_spends WHERE user_id = ?`).run(userId);
    db.prepare(`DELETE FROM stock_holdings WHERE user_id = ?`).run(userId);
    db.prepare(`DELETE FROM stock_orders WHERE user_id = ?`).run(userId);
    db.prepare(`DELETE FROM ai_logs WHERE user_id = ?`).run(userId);
    db.prepare(`DELETE FROM bank_accounts WHERE user_id = ?`).run(userId);
    db.prepare(`DELETE FROM support_tickets WHERE user_id = ?`).run(userId);
    db.prepare(`DELETE FROM portfolios WHERE user_id = ?`).run(userId);

    seedUserRecords(db, {
      id: userId,
      name: user.name,
      phone: user.phone,
      upiHandle: user.upiHandle,
      language: user.language,
      principal: 4350,
      goldValue: 3880,
      equityValue: 970,
      trustDays: 68,
    });
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return getUserState(userId);
}

export function addBankAccount(
  userId: string,
  input: {
    bankName: string;
    accountNumber: string;
    ifsc: string;
    holderName: string;
    makePrimary?: boolean;
  }
) {
  const db = getDb();
  const id = `bank-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const digits = input.accountNumber.replace(/\D/g, '');
  const last4 = digits.slice(-4).padStart(4, '0');
  const masked = `•••• ${last4}`;

  db.exec('BEGIN');
  try {
    if (input.makePrimary) {
      db.prepare(`UPDATE bank_accounts SET is_primary = 0 WHERE user_id = ?`).run(userId);
    }
    db.prepare(
      `INSERT INTO bank_accounts (
        id, user_id, bank_name, account_masked, ifsc, holder_name, is_primary, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      userId,
      input.bankName.trim(),
      masked,
      input.ifsc.trim().toUpperCase(),
      input.holderName.trim(),
      input.makePrimary ? 1 : 0,
      Date.now()
    );
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return listBankAccounts(userId);
}

export function listBankAccounts(userId: string) {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, bank_name AS bankName, account_masked AS accountNumberMasked,
              ifsc, holder_name AS holderName, is_primary AS isPrimary
       FROM bank_accounts
       WHERE user_id = ?
       ORDER BY is_primary DESC, created_at ASC`
    )
    .all(userId) as Array<{
    id: string;
    bankName: string;
    accountNumberMasked: string;
    ifsc: string;
    holderName: string;
    isPrimary: number;
  }>;
  return rows.map((b) => ({ ...b, isPrimary: Boolean(b.isPrimary) }));
}

export function setPrimaryBankAccount(userId: string, bankId: string) {
  const db = getDb();
  db.exec('BEGIN');
  try {
    db.prepare(`UPDATE bank_accounts SET is_primary = 0 WHERE user_id = ?`).run(userId);
    db.prepare(`UPDATE bank_accounts SET is_primary = 1 WHERE id = ? AND user_id = ?`).run(
      bankId,
      userId
    );
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return listBankAccounts(userId);
}

export function removeBankAccount(userId: string, bankId: string) {
  const db = getDb();
  db.prepare(`DELETE FROM bank_accounts WHERE id = ? AND user_id = ? AND is_primary = 0`).run(
    bankId,
    userId
  );
  return listBankAccounts(userId);
}

export function listSupportTickets(userId: string) {
  const db = getDb();
  return db
    .prepare(
      `SELECT id, category, subject, description, priority, status,
              ai_reply AS aiReply, timestamp_label AS timestamp
       FROM support_tickets
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 30`
    )
    .all(userId);
}

export function createSupportTicket(
  userId: string,
  input: {
    category: string;
    subject: string;
    description: string;
    priority: 'Normal' | 'Urgent';
    aiReply: string;
  }
) {
  const db = getDb();
  const id = `NEEV-${Math.floor(1000 + Math.random() * 9000)}`;
  db.prepare(
    `INSERT INTO support_tickets (
      id, user_id, category, subject, description, priority, status, ai_reply, timestamp_label, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'Open', ?, ?, ?)`
  ).run(
    id,
    userId,
    input.category.trim(),
    input.subject.trim(),
    input.description.trim(),
    input.priority,
    input.aiReply,
    nowTimeLabel(),
    Date.now()
  );
  return { id, tickets: listSupportTickets(userId) };
}

export function updateSupportTicketStatus(
  userId: string,
  ticketId: string,
  status: 'Open' | 'Resolved'
) {
  const db = getDb();
  db.prepare(`UPDATE support_tickets SET status = ? WHERE id = ? AND user_id = ?`).run(
    status,
    ticketId,
    userId
  );
  return listSupportTickets(userId);
}

export function lookupUserByMobile(phoneInput: string) {
  const db = getDb();
  const digits = phoneInput.replace(/\D/g, '').slice(-10);
  if (digits.length < 10) return null;

  const users = db
    .prepare(
      `SELECT u.id, u.name, u.phone, u.upi_handle AS upiHandle,
              b.bank_name AS bankName, b.account_masked AS accountMasked, b.ifsc
       FROM users u
       LEFT JOIN bank_accounts b ON b.user_id = u.id AND b.is_primary = 1`
    )
    .all() as Array<{
    id: string;
    name: string;
    phone: string;
    upiHandle: string;
    bankName: string | null;
    accountMasked: string | null;
    ifsc: string | null;
  }>;

  const matched = users.find((u) => u.phone.replace(/\D/g, '').slice(-10) === digits);
  if (!matched) return null;

  return {
    found: true,
    userId: matched.id,
    name: matched.name,
    phone: matched.phone,
    upiHandle: matched.upiHandle,
    bankName: matched.bankName || 'State Bank of India',
    accountMasked: matched.accountMasked || '•••• 4821',
    ifsc: matched.ifsc || 'SBIN0004120',
    isRealDbAccount: true,
  };
}

export function searchUsersByMobileOrName(query: string, limit = 8) {
  const db = getDb();
  const clean = query.trim();
  const digits = clean.replace(/\D/g, '');
  const safeLimit = Math.min(25, Math.max(1, limit));

  if (!clean) {
    return db
      .prepare(
        `SELECT u.id, u.name, u.phone, u.upi_handle AS upiHandle,
                COALESCE(b.bank_name, 'State Bank of India') AS bankName,
                COALESCE(b.account_masked, '•••• 4821') AS accountMasked,
                COALESCE(b.ifsc, 'SBIN0004120') AS ifsc
         FROM users u
         LEFT JOIN bank_accounts b ON b.user_id = u.id AND b.is_primary = 1
         ORDER BY CASE WHEN u.id IN ('user-ananya', 'user-rohan', 'user-suraj') THEN 0 ELSE 1 END,
                  u.created_at ASC
         LIMIT ?`
      )
      .all(safeLimit) as Array<{
      id: string;
      name: string;
      phone: string;
      upiHandle: string;
      bankName: string;
      accountMasked: string;
      ifsc: string;
    }>;
  }

  const textPattern = `%${clean}%`;
  const digitPattern = digits ? `%${digits}%` : '__no_digits__';

  return db
    .prepare(
      `SELECT u.id, u.name, u.phone, u.upi_handle AS upiHandle,
              COALESCE(b.bank_name, 'State Bank of India') AS bankName,
              COALESCE(b.account_masked, '•••• 4821') AS accountMasked,
              COALESCE(b.ifsc, 'SBIN0004120') AS ifsc
       FROM users u
       LEFT JOIN bank_accounts b ON b.user_id = u.id AND b.is_primary = 1
       WHERE REPLACE(REPLACE(REPLACE(u.phone, ' ', ''), '+91', ''), '-', '') LIKE ?
          OR u.name LIKE ?
          OR u.upi_handle LIKE ?
          OR COALESCE(b.bank_name, '') LIKE ?
       ORDER BY CASE WHEN u.id IN ('user-ananya', 'user-rohan', 'user-suraj') THEN 0 ELSE 1 END,
                u.created_at ASC
       LIMIT ?`
    )
    .all(digitPattern, textPattern, textPattern, textPattern, safeLimit) as Array<{
    id: string;
    name: string;
    phone: string;
    upiHandle: string;
    bankName: string;
    accountMasked: string;
    ifsc: string;
  }>;
}

export function creditRecipientPayment(input: {
  recipientUserId: string;
  senderUserId?: string;
  senderName: string;
  senderUpi: string;
  amount: number;
}) {
  const db = getDb();
  const recipient = db
    .prepare(`SELECT id, name FROM users WHERE id = ?`)
    .get(input.recipientUserId) as { id: string; name: string } | undefined;
  if (!recipient || input.amount <= 0) {
    return { credited: false };
  }

  const amt = Math.round(input.amount);
  const now = Date.now();
  db.exec('BEGIN');
  try {
    db.prepare(
      `UPDATE portfolios
       SET trading_cash = trading_cash + ?,
           last_action_label = ?,
           updated_at = ?
       WHERE user_id = ?`
    ).run(amt, `Received ₹${amt} from ${input.senderName}`, now, recipient.id);

    db.prepare(
      `INSERT INTO transactions (
        id, user_id, merchant, category, bill_amount, swept_amount,
        gold_added, equity_added, gold_pct_used, equity_pct_used, tx_type,
        timestamp_label, created_at
      ) VALUES (?, ?, ?, 'UPI Received', ?, 0, 0, 0, 80, 20, 'upi-only', 'Just now', ?)`
    ).run(`rx-${now}-${Math.random().toString(36).slice(2, 5)}`, recipient.id, `Received from ${input.senderName}`, amt, now);

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return { credited: true, recipientId: recipient.id, recipientName: recipient.name, amount: amt };
}

function findUserRowByPhoneDigits(db: DatabaseSync, digits: string) {
  const rows = db
    .prepare(
      `SELECT id, name, phone, upi_handle AS upiHandle, password,
              COALESCE(role, 'customer') AS role
       FROM users`
    )
    .all() as Array<{
    id: string;
    name: string;
    phone: string;
    upiHandle: string;
    password: string;
    role: string;
  }>;
  return rows.find((u) => u.phone.replace(/\D/g, '').slice(-10) === digits) || null;
}

export function loginWithPassword(phoneInput: string, passwordInput: string) {
  const db = getDb();
  const digits = phoneInput.replace(/\D/g, '').slice(-10);
  if (digits.length < 10) {
    return { ok: false as const, error: 'Please enter a valid 10-digit mobile number.' };
  }
  const cleanPass = passwordInput.trim();
  if (!cleanPass) {
    return { ok: false as const, error: 'Please enter your password.' };
  }

  const matched = findUserRowByPhoneDigits(db, digits);
  if (!matched) {
    return {
      ok: false as const,
      error:
        'Mobile number not found. Switch to OTP Login to create & verify, or use a registered mobile.',
    };
  }

  const expected = matched.password || 'neev1234';
  if (cleanPass !== expected) {
    return {
      ok: false as const,
      error: 'Incorrect password. Please try again or switch to OTP login.',
    };
  }

  return {
    ok: true as const,
    userId: matched.id,
    name: matched.name,
    phone: matched.phone,
    upiHandle: matched.upiHandle,
    role: (matched.role === 'owner' || matched.id === 'user-suraj' ? 'owner' : 'customer') as
      | 'owner'
      | 'customer',
  };
}

export function requestLoginOtp(phoneInput: string) {
  const db = getDb();
  const digits = phoneInput.replace(/\D/g, '').slice(-10);
  if (digits.length < 10) {
    return { ok: false as const, error: 'Enter a valid 10-digit mobile number first.' };
  }

  const otp = String(Math.floor(1000 + Math.random() * 9000));
  const expiresAt = Date.now() + 5 * 60 * 1000;
  db.prepare(
    `INSERT INTO otp_challenges (phone_digits, otp, expires_at)
     VALUES (?, ?, ?)
     ON CONFLICT(phone_digits) DO UPDATE SET otp = excluded.otp, expires_at = excluded.expires_at`
  ).run(digits, otp, expiresAt);

  const matched = findUserRowByPhoneDigits(db, digits);
  return {
    ok: true as const,
    phoneDigits: digits,
    demoOtp: otp,
    existingUserName: matched?.name || null,
    message: `4-digit OTP sent to +91 ${digits.slice(0, 5)} ${digits.slice(5)}`,
  };
}

export function verifyLoginOtp(phoneInput: string, otpInput: string, fullNameInput?: string) {
  const db = getDb();
  const digits = phoneInput.replace(/\D/g, '').slice(-10);
  if (digits.length < 10) {
    return { ok: false as const, error: 'Enter a valid 10-digit mobile number.' };
  }

  const cleanOtp = otpInput.replace(/\D/g, '').trim();
  if (cleanOtp.length < 4) {
    return { ok: false as const, error: 'Enter the 4-digit OTP sent to your mobile.' };
  }

  const row = db
    .prepare(`SELECT otp, expires_at AS expiresAt FROM otp_challenges WHERE phone_digits = ?`)
    .get(digits) as { otp: string; expiresAt: number } | undefined;

  if (!row) {
    return { ok: false as const, error: 'Please tap "Send OTP" first to receive an OTP.' };
  }
  if (Date.now() > row.expiresAt) {
    return { ok: false as const, error: 'OTP expired. Please request a fresh OTP.' };
  }
  if (cleanOtp !== row.otp) {
    return { ok: false as const, error: 'Wrong OTP. Please check the SMS code and try again.' };
  }

  db.prepare(`DELETE FROM otp_challenges WHERE phone_digits = ?`).run(digits);

  let matched = findUserRowByPhoneDigits(db, digits);
  let isNewUser = false;
  if (!matched) {
    const cleanName = fullNameInput?.trim() || `Paytm Saver ${digits.slice(-4)}`;
    const formattedPhone = `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
    const created = createUser({
      name: cleanName,
      phone: formattedPhone,
      initialDeposit: 2000,
    });
    matched = findUserRowByPhoneDigits(db, digits);
    if (!matched) {
      return {
        ok: true as const,
        userId: created.id,
        name: cleanName,
        phone: formattedPhone,
        upiHandle: `${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '.')}@paytm`,
        role: 'customer' as const,
        isNewUser: true,
      };
    }
    isNewUser = true;
  }

  return {
    ok: true as const,
    userId: matched.id,
    name: matched.name,
    phone: matched.phone,
    upiHandle: matched.upiHandle,
    role: (matched.role === 'owner' || matched.id === 'user-suraj' ? 'owner' : 'customer') as
      | 'owner'
      | 'customer',
    isNewUser,
  };
}

export function listSplitState(userId: string) {
  const db = getDb();
  const userRow = db
    .prepare(`SELECT id, phone FROM users WHERE id = ?`)
    .get(userId) as { id: string; phone: string } | undefined;
  const userDigits = userRow ? userRow.phone.replace(/\D/g, '').slice(-10) : '';

  const friends = db
    .prepare(
      `SELECT id, name, phone, upi_handle AS upiHandle, linked_user_id AS linkedUserId
       FROM split_friends WHERE user_id = ? ORDER BY created_at DESC`
    )
    .all(userId) as Array<{
    id: string;
    name: string;
    phone: string;
    upiHandle: string;
    linkedUserId: string | null;
  }>;

  const groupRows = db
    .prepare(
      `SELECT id, name, auto_split AS autoSplitInt, member_ids_json AS memberIdsJson
       FROM split_groups WHERE user_id = ? ORDER BY created_at DESC`
    )
    .all(userId) as Array<{
    id: string;
    name: string;
    autoSplitInt: number;
    memberIdsJson: string;
  }>;

  const groups = groupRows.map((g) => ({
    id: g.id,
    name: g.name,
    autoSplit: g.autoSplitInt === 1,
    friendIds: (() => {
      try {
        return JSON.parse(g.memberIdsJson) as string[];
      } catch {
        return [];
      }
    })(),
  }));

  const billRows = db
    .prepare(
      `SELECT id, group_id AS groupId, group_name AS groupName, merchant,
              total_amount AS totalAmount, per_person_amount AS perPersonAmount,
              shares_json AS sharesJson, timestamp_label AS timestampLabel
       FROM split_bills WHERE payer_user_id = ? ORDER BY created_at DESC LIMIT 40`
    )
    .all(userId) as Array<{
    id: string;
    groupId: string | null;
    groupName: string;
    merchant: string;
    totalAmount: number;
    perPersonAmount: number;
    sharesJson: string;
    timestampLabel: string;
  }>;

  const reqStatusRows = db
    .prepare(
      `SELECT split_bill_id AS splitBillId, recipient_upi AS recipientUpi, status
       FROM friend_split_requests WHERE sender_user_id = ?`
    )
    .all(userId) as Array<{ splitBillId: string; recipientUpi: string; status: 'Pending' | 'Paid' }>;

  const statusMap = new Map<string, 'Pending' | 'Paid'>();
  for (const r of reqStatusRows) {
    statusMap.set(`${r.splitBillId}::${r.recipientUpi}`, r.status);
  }

  const sentSplits = billRows.map((b) => {
    let shares: Array<{
      friendId: string;
      name: string;
      upiHandle: string;
      amount: number;
      linkedUserId: string | null;
      status: 'Pending' | 'Paid';
    }> = [];
    try {
      const parsed = JSON.parse(b.sharesJson) as typeof shares;
      shares = parsed.map((s) => ({
        ...s,
        status: statusMap.get(`${b.id}::${s.upiHandle}`) || s.status || 'Pending',
      }));
    } catch {
      shares = [];
    }
    return {
      id: b.id,
      groupId: b.groupId,
      groupName: b.groupName,
      merchant: b.merchant,
      totalAmount: b.totalAmount,
      perPersonAmount: b.perPersonAmount,
      shares,
      timestampLabel: b.timestampLabel,
    };
  });

  const incomingRequests = db
    .prepare(
      `SELECT id, sender_user_id AS senderUserId, sender_name AS senderName,
              sender_upi AS senderUpi, group_name AS groupName, merchant,
              total_amount AS totalAmount, share_amount AS shareAmount,
              status, timestamp_label AS timestampLabel
       FROM friend_split_requests
       WHERE recipient_user_id = ? OR (? != '' AND recipient_phone_digits = ?)
       ORDER BY created_at DESC LIMIT 40`
    )
    .all(userId, userDigits, userDigits) as Array<{
    id: string;
    senderUserId: string;
    senderName: string;
    senderUpi: string;
    groupName: string;
    merchant: string;
    totalAmount: number;
    shareAmount: number;
    status: 'Pending' | 'Paid';
    timestampLabel: string;
  }>;

  return { friends, groups, sentSplits, incomingRequests };
}

export function addSplitFriend(
  userId: string,
  input: { name: string; phone: string; upiHandle?: string }
) {
  const db = getDb();
  const digits = input.phone.replace(/\D/g, '').slice(-10);
  const linked = digits.length >= 10 ? findUserRowByPhoneDigits(db, digits) : null;
  const cleanName = input.name.trim() || linked?.name || 'Friend';
  const cleanPhone =
    digits.length === 10
      ? `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`
      : input.phone.trim() || '+91 98000 00000';
  const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '');
  const cleanUpi = input.upiHandle?.trim() || linked?.upiHandle || `${slug || 'friend'}@paytm`;
  const id = `fr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  db.prepare(
    `INSERT INTO split_friends (id, user_id, name, phone, upi_handle, linked_user_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(id, userId, cleanName, cleanPhone, cleanUpi, linked?.id || null, Date.now());

  return { id, ...listSplitState(userId) };
}

export function createSplitGroup(
  userId: string,
  input: { name: string; friendIds: string[]; autoSplit?: boolean }
) {
  const db = getDb();
  const cleanName = input.name.trim() || 'Friends Group';
  const uniqueIds = Array.from(new Set(input.friendIds.filter(Boolean)));
  const id = `grp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const autoSplitInt = input.autoSplit ? 1 : 0;

  db.exec('BEGIN');
  try {
    if (autoSplitInt === 1) {
      db.prepare(`UPDATE split_groups SET auto_split = 0 WHERE user_id = ?`).run(userId);
    }
    db.prepare(
      `INSERT INTO split_groups (id, user_id, name, auto_split, member_ids_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(id, userId, cleanName, autoSplitInt, JSON.stringify(uniqueIds), Date.now());
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return { id, ...listSplitState(userId) };
}

export function toggleGroupAutoSplit(userId: string, groupId: string, autoSplit: boolean) {
  const db = getDb();
  db.exec('BEGIN');
  try {
    db.prepare(`UPDATE split_groups SET auto_split = 0 WHERE user_id = ?`).run(userId);
    if (autoSplit) {
      db.prepare(`UPDATE split_groups SET auto_split = 1 WHERE id = ? AND user_id = ?`).run(
        groupId,
        userId
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return listSplitState(userId);
}

export function dispatchSplitToFriends(input: {
  userId: string;
  groupId?: string | null;
  friendIds?: string[];
  merchant: string;
  totalAmount: number;
}) {
  const db = getDb();
  const payer = db
    .prepare(`SELECT id, name, upi_handle AS upiHandle FROM users WHERE id = ?`)
    .get(input.userId) as { id: string; name: string; upiHandle: string } | undefined;
  const payerName = payer?.name || 'Paytm Neev User';
  const payerUpi = payer?.upiHandle || 'neev.user@paytm';

  let groupName = 'Selected Friends';
  let targetFriendIds = input.friendIds || [];
  let resolvedGroupId: string | null = input.groupId || null;

  if (resolvedGroupId) {
    const grp = db
      .prepare(`SELECT id, name, member_ids_json AS memberIdsJson FROM split_groups WHERE id = ? AND user_id = ?`)
      .get(resolvedGroupId, input.userId) as
      | { id: string; name: string; memberIdsJson: string }
      | undefined;
    if (grp) {
      groupName = grp.name;
      try {
        targetFriendIds = JSON.parse(grp.memberIdsJson) as string[];
      } catch {
        targetFriendIds = [];
      }
    }
  }

  const allFriends = db
    .prepare(
      `SELECT id, name, phone, upi_handle AS upiHandle, linked_user_id AS linkedUserId
       FROM split_friends WHERE user_id = ?`
    )
    .all(input.userId) as Array<{
    id: string;
    name: string;
    phone: string;
    upiHandle: string;
    linkedUserId: string | null;
  }>;

  const chosenFriends = allFriends.filter((f) => targetFriendIds.includes(f.id));
  if (chosenFriends.length === 0) {
    return { ok: false as const, error: 'Select a group or add at least one friend to split.' };
  }

  const totalAmount = Math.max(1, Math.round(input.totalAmount));
  const headCount = chosenFriends.length + 1;
  const perPerson = Math.max(1, Math.round(totalAmount / headCount));
  const billId = `sb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const now = Date.now();
  const timeLabel = new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const shares = chosenFriends.map((f) => {
    const digits = f.phone.replace(/\D/g, '').slice(-10);
    const linked = f.linkedUserId || (digits.length === 10 ? findUserRowByPhoneDigits(db, digits)?.id || null : null);
    return {
      friendId: f.id,
      name: f.name,
      upiHandle: f.upiHandle,
      phoneDigits: digits,
      linkedUserId: linked,
      amount: perPerson,
      status: 'Pending' as const,
    };
  });

  db.exec('BEGIN');
  try {
    db.prepare(
      `INSERT INTO split_bills (
        id, payer_user_id, payer_name, group_id, group_name, merchant,
        total_amount, per_person_amount, shares_json, timestamp_label, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      billId,
      input.userId,
      payerName,
      resolvedGroupId,
      groupName,
      input.merchant,
      totalAmount,
      perPerson,
      JSON.stringify(shares),
      timeLabel,
      now
    );

    const reqStmt = db.prepare(
      `INSERT INTO friend_split_requests (
        id, split_bill_id, recipient_user_id, recipient_phone_digits,
        recipient_name, recipient_upi, sender_user_id, sender_name, sender_upi,
        group_name, merchant, total_amount, share_amount, status, timestamp_label, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?, ?)`
    );

    shares.forEach((s, idx) => {
      reqStmt.run(
        `frq-${now}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        billId,
        s.linkedUserId,
        s.phoneDigits,
        s.name,
        s.upiHandle,
        input.userId,
        payerName,
        payerUpi,
        groupName,
        input.merchant,
        totalAmount,
        s.amount,
        timeLabel,
        now + idx
      );
    });

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return {
    ok: true as const,
    billId,
    perPersonAmount: perPerson,
    dispatchedCount: shares.length,
    ...listSplitState(input.userId),
  };
}

export function settleIncomingSplitRequest(userId: string, requestId: string) {
  const db = getDb();
  const reqRow = db
    .prepare(
      `SELECT id, sender_name AS senderName, share_amount AS shareAmount, merchant, group_name AS groupName
       FROM friend_split_requests WHERE id = ?`
    )
    .get(requestId) as
    | { id: string; senderName: string; shareAmount: number; merchant: string; groupName: string }
    | undefined;

  if (!reqRow) {
    return listSplitState(userId);
  }

  db.exec('BEGIN');
  try {
    db.prepare(`UPDATE friend_split_requests SET status = 'Paid' WHERE id = ?`).run(requestId);
    db.prepare(
      `INSERT INTO transactions (
        id, user_id, merchant, category, bill_amount, swept_amount,
        gold_added, equity_added, gold_pct_used, equity_pct_used, tx_type,
        timestamp_label, created_at
      ) VALUES (?, ?, ?, ?, ?, 0, 0, 0, 80, 20, 'upi-only', 'Just now', ?)`
    ).run(
      `split-settle-${Date.now()}`,
      userId,
      `Split Paid → ${reqRow.senderName} (${reqRow.merchant})`,
      reqRow.groupName,
      reqRow.shareAmount,
      Date.now()
    );
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return listSplitState(userId);
}

export function getLeaderboardState(userId: string, period: 'week' | 'month' = 'month') {
  const db = getDb();
  const memberRows = db
    .prepare(
      `SELECT friend_user_id AS friendUserId, joined_via AS joinedVia
       FROM leaderboard_members WHERE user_id = ?`
    )
    .all(userId) as Array<{ friendUserId: string; joinedVia: 'friend' | 'invite-link' }>;

  // Also include linked friends from split_friends automatically
  const splitLinked = db
    .prepare(
      `SELECT DISTINCT linked_user_id AS friendUserId
       FROM split_friends
       WHERE user_id = ? AND linked_user_id IS NOT NULL`
    )
    .all(userId) as Array<{ friendUserId: string }>;

  const viaMap = new Map<string, 'self' | 'friend' | 'invite-link'>();
  viaMap.set(userId, 'self');
  for (const s of splitLinked) {
    if (s.friendUserId && !viaMap.has(s.friendUserId)) {
      viaMap.set(s.friendUserId, 'friend');
    }
  }
  for (const m of memberRows) {
    viaMap.set(m.friendUserId, m.joinedVia === 'invite-link' ? 'invite-link' : 'friend');
  }

  const allUserIds = Array.from(viaMap.keys());
  const now = Date.now();
  const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
  const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000;

  const userStmt = db.prepare(
    `SELECT u.id, u.name, u.upi_handle AS upiHandle,
            p.gold_value AS goldValue, p.equity_value AS equityValue,
            p.monthly_saved_amount AS monthlySavedAmount, p.trust_days AS trustDays
     FROM users u
     JOIN portfolios p ON p.user_id = u.id
     WHERE u.id = ?`
  );
  const weekTxStmt = db.prepare(
    `SELECT COALESCE(SUM(swept_amount), 0) AS swept
     FROM transactions
     WHERE user_id = ? AND created_at >= ? AND swept_amount > 0`
  );
  const monthTxStmt = db.prepare(
    `SELECT COALESCE(SUM(swept_amount), 0) AS swept
     FROM transactions
     WHERE user_id = ? AND created_at >= ? AND swept_amount > 0`
  );

  const rawEntries: Array<{
    userId: string;
    name: string;
    upiHandle: string;
    weeklySaved: number;
    monthlySaved: number;
    trustDays: number;
    totalVault: number;
    isSelf: boolean;
    joinedVia: 'self' | 'friend' | 'invite-link';
  }> = [];

  for (const uid of allUserIds) {
    const u = userStmt.get(uid) as
      | {
          id: string;
          name: string;
          upiHandle: string;
          goldValue: number;
          equityValue: number;
          monthlySavedAmount: number;
          trustDays: number;
        }
      | undefined;
    if (!u) continue;

    const weekTx = (weekTxStmt.get(uid, sevenDaysAgo) as { swept: number }).swept || 0;
    const monthTx = (monthTxStmt.get(uid, thirtyDaysAgo) as { swept: number }).swept || 0;
    const monthlySaved = Math.max(Math.round(u.monthlySavedAmount), Math.round(monthTx));
    const weeklySaved = Math.max(Math.round(monthlySaved * 0.28), Math.round(weekTx));

    rawEntries.push({
      userId: u.id,
      name: u.name,
      upiHandle: u.upiHandle,
      weeklySaved,
      monthlySaved,
      trustDays: u.trustDays,
      totalVault: Math.round(u.goldValue + u.equityValue),
      isSelf: u.id === userId,
      joinedVia: viaMap.get(uid) || 'friend',
    });
  }

  rawEntries.sort((a, b) =>
    period === 'week' ? b.weeklySaved - a.weeklySaved : b.monthlySaved - a.monthlySaved
  );

  const entries = rawEntries.map((item, idx) => ({
    rank: idx + 1,
    ...item,
  }));

  const invites = db
    .prepare(
      `SELECT code, inviter_user_id AS inviterUserId, inviter_name AS inviterName,
              target_name AS targetName, status, accepted_by_name AS acceptedByName,
              created_at_label AS createdAtLabel
       FROM leaderboard_invites
       WHERE inviter_user_id = ?
       ORDER BY created_at DESC LIMIT 25`
    )
    .all(userId) as Array<{
    code: string;
    inviterUserId: string;
    inviterName: string;
    targetName: string;
    status: 'Pending' | 'Joined';
    acceptedByName: string | null;
    createdAtLabel: string;
  }>;

  return { entries, invites };
}

export function createLeaderboardInvite(userId: string, targetName?: string) {
  const db = getDb();
  const inviter = db
    .prepare(`SELECT id, name FROM users WHERE id = ?`)
    .get(userId) as { id: string; name: string } | undefined;
  const inviterName = inviter?.name || 'Paytm Neev Saver';
  const cleanTarget = targetName?.trim() || 'Anyone with Invite Link';
  const code = `NEEV-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  const timeLabel = new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  db.prepare(
    `INSERT INTO leaderboard_invites (
      code, inviter_user_id, inviter_name, target_name, status,
      accepted_by_user_id, accepted_by_name, created_at_label, created_at
    ) VALUES (?, ?, ?, ?, 'Pending', NULL, NULL, ?, ?)`
  ).run(code, userId, inviterName, cleanTarget, timeLabel, Date.now());

  return {
    code,
    inviterUserId: userId,
    inviterName,
    targetName: cleanTarget,
    ...getLeaderboardState(userId, 'month'),
  };
}

export function getInvitePreview(code: string) {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT code, inviter_user_id AS inviterUserId, inviter_name AS inviterName,
              target_name AS targetName, status, accepted_by_name AS acceptedByName
       FROM leaderboard_invites WHERE code = ?`
    )
    .get(code.trim().toUpperCase()) as
    | {
        code: string;
        inviterUserId: string;
        inviterName: string;
        targetName: string;
        status: string;
        acceptedByName: string | null;
      }
    | undefined;
  if (!row) return null;
  return row;
}

export function acceptLeaderboardInvite(code: string, joiningUserId: string) {
  const db = getDb();
  const cleanCode = code.trim().toUpperCase();
  const invite = db
    .prepare(
      `SELECT code, inviter_user_id AS inviterUserId, inviter_name AS inviterName
       FROM leaderboard_invites WHERE code = ?`
    )
    .get(cleanCode) as
    | { code: string; inviterUserId: string; inviterName: string }
    | undefined;

  if (!invite) {
    return { ok: false as const, error: 'Invite link not found or expired.' };
  }

  const joiner = db
    .prepare(`SELECT id, name FROM users WHERE id = ?`)
    .get(joiningUserId) as { id: string; name: string } | undefined;
  if (!joiner) {
    return { ok: false as const, error: 'Joining user account not found.' };
  }

  if (invite.inviterUserId !== joiningUserId) {
    const now = Date.now();
    db.exec('BEGIN');
    try {
      db.prepare(
        `UPDATE leaderboard_invites
         SET status = 'Joined', accepted_by_user_id = ?, accepted_by_name = ?
         WHERE code = ?`
      ).run(joiner.id, joiner.name, cleanCode);

      const ins = db.prepare(
        `INSERT OR REPLACE INTO leaderboard_members (user_id, friend_user_id, joined_via, created_at)
         VALUES (?, ?, 'invite-link', ?)`
      );
      ins.run(invite.inviterUserId, joiner.id, now);
      ins.run(joiner.id, invite.inviterUserId, now);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  return {
    ok: true as const,
    inviterUserId: invite.inviterUserId,
    inviterName: invite.inviterName,
    joinedUserName: joiner.name,
    ...getLeaderboardState(joiningUserId, 'month'),
  };
}

export function addFriendToLeaderboard(userId: string, friendUserId: string) {
  const db = getDb();
  if (userId !== friendUserId) {
    const now = Date.now();
    db.prepare(
      `INSERT OR IGNORE INTO leaderboard_members (user_id, friend_user_id, joined_via, created_at)
       VALUES (?, ?, 'friend', ?)`
    ).run(userId, friendUserId, now);
    db.prepare(
      `INSERT OR IGNORE INTO leaderboard_members (user_id, friend_user_id, joined_via, created_at)
       VALUES (?, ?, 'friend', ?)`
    ).run(friendUserId, userId, now);
  }
  return getLeaderboardState(userId, 'month');
}
