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

    CREATE TABLE IF NOT EXISTS nudges (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      trigger_context TEXT NOT NULL,
      merchant TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL,
      excess_amount REAL NOT NULL,
      suggested_shift_amount REAL NOT NULL,
      target_bucket TEXT NOT NULL,
      headline TEXT NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'shown',
      opted_amount REAL NOT NULL DEFAULT 0,
      created_at_label TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_nudges_user_created ON nudges(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS goal_buckets (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      bucket_id TEXT NOT NULL,
      label TEXT NOT NULL,
      balance REAL NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, bucket_id)
    );

    CREATE TABLE IF NOT EXISTS transfers (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      nudge_id TEXT,
      from_source TEXT NOT NULL,
      target_bucket TEXT NOT NULL,
      amount REAL NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at_label TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_transfers_user_created ON transfers(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS simulations (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      prompt_text TEXT NOT NULL DEFAULT '',
      goal_name TEXT NOT NULL DEFAULT 'Wealth Goal',
      weekly_amount REAL NOT NULL,
      months INTEGER NOT NULL,
      gold_pct INTEGER NOT NULL,
      equity_pct INTEGER NOT NULL,
      expected_return_pct REAL NOT NULL,
      total_saved REAL NOT NULL,
      extra_earned REAL NOT NULL,
      weeks_earlier INTEGER NOT NULL,
      summary TEXT NOT NULL,
      tip TEXT NOT NULL,
      language TEXT NOT NULL DEFAULT 'en',
      created_at_label TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_simulations_user_created ON simulations(user_id, created_at DESC);
  `);

  const userCols = db.prepare(`PRAGMA table_info(users)`).all() as Array<{ name: string }>;
  if (!userCols.some((c) => c.name === 'password')) {
    db.exec(`ALTER TABLE users ADD COLUMN password TEXT NOT NULL DEFAULT 'neev1234'`);
  }
  if (!userCols.some((c) => c.name === 'role')) {
    db.exec(`ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'customer'`);
  }
  db.prepare(`UPDATE users SET role = 'owner' WHERE id = 'user-suraj'`).run();

  const portCols = db.prepare(`PRAGMA table_info(portfolios)`).all() as Array<{ name: string }>;
  if (!portCols.some((c) => c.name === 'nudge_muted')) {
    db.exec(`ALTER TABLE portfolios ADD COLUMN nudge_muted INTEGER NOT NULL DEFAULT 0`);
  }

  const txCols = db.prepare(`PRAGMA table_info(transactions)`).all() as Array<{ name: string }>;
  if (!txCols.some((c) => c.name === 'status')) {
    db.exec(`ALTER TABLE transactions ADD COLUMN status TEXT NOT NULL DEFAULT 'success'`);
  }
  if (!txCols.some((c) => c.name === 'reason_code')) {
    db.exec(`ALTER TABLE transactions ADD COLUMN reason_code TEXT DEFAULT NULL`);
  }
  if (!txCols.some((c) => c.name === 'payment_method')) {
    db.exec(`ALTER TABLE transactions ADD COLUMN payment_method TEXT NOT NULL DEFAULT 'UPI'`);
  }
  if (!txCols.some((c) => c.name === 'utr')) {
    db.exec(`ALTER TABLE transactions ADD COLUMN utr TEXT DEFAULT NULL`);
  }
  if (!txCols.some((c) => c.name === 'debited')) {
    db.exec(`ALTER TABLE transactions ADD COLUMN debited INTEGER NOT NULL DEFAULT 0`);
  }
  if (!txCols.some((c) => c.name === 'age_minutes')) {
    db.exec(`ALTER TABLE transactions ADD COLUMN age_minutes INTEGER NOT NULL DEFAULT 2`);
  }

  seedInitialUsers(db);
  seedInitialSplits(db);
  ensureAllUsersHavePrimaryBank(db);
  seedInitialLeaderboard(db);
  ensureDemoAiRecords(db);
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
  const suraj = db.prepare(`SELECT id FROM users WHERE id = 'user-suraj'`).get();
  const ananya = db.prepare(`SELECT id FROM users WHERE id = 'user-ananya'`).get();
  const rohan = db.prepare(`SELECT id FROM users WHERE id = 'user-rohan'`).get();
  if (!suraj || !ananya || !rohan) return;

  // Ensure 5 seeded demo savers exist so Leaderboard never shows #1 with 0 competitors
  const meeraExists = db.prepare(`SELECT id FROM users WHERE id = 'user-meera'`).get();
  if (!meeraExists) {
    seedUserRecords(db, {
      id: 'user-meera',
      name: 'Meera Nair',
      phone: '+91 98112 33445',
      upiHandle: 'meera.kochi@paytm',
      language: 'en',
      principal: 4620,
      goldValue: 4096,
      equityValue: 1024,
      trustDays: 21,
    });
  }
  const karthikExists = db.prepare(`SELECT id FROM users WHERE id = 'user-karthik'`).get();
  if (!karthikExists) {
    seedUserRecords(db, {
      id: 'user-karthik',
      name: 'Karthik Shetty',
      phone: '+91 98440 22334',
      upiHandle: 'karthikm@okicici',
      language: 'kn',
      principal: 2680,
      goldValue: 2352,
      equityValue: 588,
      trustDays: 7,
    });
  }

  const now = Date.now();
  db.prepare(`UPDATE portfolios SET monthly_saved_amount = 2480 WHERE user_id = 'user-ananya' AND monthly_saved_amount = 1850`).run();
  db.prepare(`UPDATE portfolios SET monthly_saved_amount = 1640 WHERE user_id = 'user-meera' AND monthly_saved_amount = 1850`).run();
  db.prepare(`UPDATE portfolios SET monthly_saved_amount = 1420 WHERE user_id = 'user-rohan' AND monthly_saved_amount = 1850`).run();
  db.prepare(`UPDATE portfolios SET monthly_saved_amount = 1180 WHERE user_id = 'user-karthik' AND monthly_saved_amount = 1850`).run();

  const ins = db.prepare(
    `INSERT OR IGNORE INTO leaderboard_members (user_id, friend_user_id, joined_via, created_at)
     VALUES (?, ?, 'friend', ?)`
  );
  for (const fid of ['user-ananya', 'user-rohan', 'user-meera', 'user-karthik']) {
    ins.run('user-suraj', fid, now - 2000);
    ins.run(fid, 'user-suraj', now - 2000);
  }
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
    ) VALUES (?, ?, ?, ?, 1, 'calm', 0, 0, 18000, 3500, 9420, 1850, 25000, 1, 0, 2, 0, ?, '2 calm UPI deposits recorded', ?)`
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
      trustDays: 14,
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
      trustDays: 28,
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
      trustDays: 14,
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
              tx_type AS type, timestamp_label AS timestamp,
              COALESCE(status, 'success') AS status,
              reason_code AS reasonCode,
              COALESCE(payment_method, 'UPI') AS paymentMethod,
              utr,
              COALESCE(debited, 0) AS debited,
              COALESCE(age_minutes, 2) AS ageMinutes
       FROM transactions
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 60`
    )
    .all(userId)
    .map((row) => {
      const r = row as Record<string, unknown>;
      return {
        ...r,
        debited: Boolean(r.debited),
      };
    });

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

  const buckets = ensureBucketsForUser(db, userId);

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
      nudgeMuted: Boolean(p.nudge_muted),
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
    buckets,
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
    status?: string;
    reasonCode?: string | null;
    paymentMethod?: string;
    utr?: string | null;
    debited?: boolean;
    ageMinutes?: number;
  }
) {
  const db = getDb();
  const utrVal = tx.utr ?? `4352${String(Date.now()).slice(-8)}`;
  db.prepare(
    `INSERT OR REPLACE INTO transactions (
      id, user_id, merchant, category, bill_amount, swept_amount,
      gold_added, equity_added, gold_pct_used, equity_pct_used, tx_type,
      timestamp_label, created_at, status, reason_code, payment_method, utr, debited, age_minutes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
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
    Date.now(),
    tx.status || 'success',
    tx.reasonCode ?? null,
    tx.paymentMethod || 'UPI',
    utrVal,
    tx.debited ? 1 : 0,
    tx.ageMinutes ?? 1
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
    db.prepare(`DELETE FROM nudges WHERE user_id = ?`).run(userId);
    db.prepare(`DELETE FROM transfers WHERE user_id = ?`).run(userId);
    db.prepare(`DELETE FROM goal_buckets WHERE user_id = ?`).run(userId);
    db.prepare(`DELETE FROM simulations WHERE user_id = ?`).run(userId);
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
      trustDays: 14,
    });
    seedDemoAiRecordsForUser(db, userId);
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

// ============================================================================
// AI Features 1, 2, 3 Persistence & Computation Helpers
// ============================================================================

const DEFAULT_BUCKET_META: Array<{ id: 'emergency' | 'gold' | 'nifty'; label: string; initialBalance: number }> = [
  { id: 'emergency', label: 'Emergency Cushion', initialBalance: 1200 },
  { id: 'gold', label: 'Digital Gold Reserve', initialBalance: 2400 },
  { id: 'nifty', label: 'Nifty 50 Micro-Goal', initialBalance: 950 },
];

function ensureBucketsForUser(db: DatabaseSync, userId: string) {
  const now = Date.now();
  const ins = db.prepare(
    `INSERT OR IGNORE INTO goal_buckets (user_id, bucket_id, label, balance, updated_at)
     VALUES (?, ?, ?, ?, ?)`
  );
  for (const b of DEFAULT_BUCKET_META) {
    ins.run(userId, b.id, b.label, b.initialBalance, now);
  }
  return db
    .prepare(
      `SELECT bucket_id AS bucketId, label, balance
       FROM goal_buckets
       WHERE user_id = ?
       ORDER BY CASE bucket_id WHEN 'emergency' THEN 1 WHEN 'gold' THEN 2 ELSE 3 END`
    )
    .all(userId) as Array<{ bucketId: 'emergency' | 'gold' | 'nifty'; label: string; balance: number }>;
}

function seedDemoAiRecordsForUser(db: DatabaseSync, userId: string) {
  ensureBucketsForUser(db, userId);

  const hasStuck = db
    .prepare(
      `SELECT COUNT(*) AS cnt FROM transactions WHERE user_id = ? AND COALESCE(status, 'success') != 'success'`
    )
    .get(userId) as { cnt: number };

  if (hasStuck.cnt === 0) {
    const now = Date.now();
    const insTx = db.prepare(
      `INSERT OR IGNORE INTO transactions (
        id, user_id, merchant, category, bill_amount, swept_amount,
        gold_added, equity_added, gold_pct_used, equity_pct_used, tx_type,
        timestamp_label, created_at, status, reason_code, payment_method, utr, debited, age_minutes
      ) VALUES (?, ?, ?, ?, ?, 0, 0, 0, 80, 20, 'upi-only', ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insTx.run(
      `tx-stuck-1-${userId}`,
      userId,
      'Swiggy Instamart',
      'Food & Tea',
      640,
      '6 mins ago',
      now - 6 * 60 * 1000,
      'pending',
      'debit-but-no-credit',
      'UPI • SBI 4821',
      '435218990412',
      1,
      6
    );
    insTx.run(
      `tx-stuck-2-${userId}`,
      userId,
      'Amazon Shopping',
      'Shopping',
      1299,
      '14 mins ago',
      now - 14 * 60 * 1000,
      'processing_too_long',
      'timeout',
      'UPI • HDFC 9104',
      '435218991105',
      1,
      14
    );
    insTx.run(
      `tx-fail-1-${userId}`,
      userId,
      'BSES Electricity',
      'Bills',
      1850,
      '42 mins ago',
      now - 42 * 60 * 1000,
      'failed',
      'bank_down',
      'UPI • SBI 4821',
      '435218988210',
      0,
      42
    );
    insTx.run(
      `tx-fail-2-${userId}`,
      userId,
      'Myntra Studio',
      'Shopping',
      2450,
      '3 hrs ago',
      now - 180 * 60 * 1000,
      'failed',
      'daily_limit',
      'UPI • SBI 4821',
      '435218977801',
      0,
      180
    );
    insTx.run(
      `tx-fail-3-${userId}`,
      userId,
      'Namma Metro Card',
      'Commute',
      300,
      '4 hrs ago',
      now - 260 * 60 * 1000,
      'failed',
      'wrong_upi_pin',
      'UPI • HDFC 9104',
      '435218965019',
      0,
      260
    );
  }
}

function ensureDemoAiRecords(db: DatabaseSync) {
  const coreIds = ['user-suraj', 'user-ananya', 'user-rohan'];
  for (const uid of coreIds) {
    const exists = db.prepare(`SELECT id FROM users WHERE id = ?`).get(uid) as { id: string } | undefined;
    if (exists) {
      seedDemoAiRecordsForUser(db, uid);
    }
  }
}

function normalizeSpendCategory(raw: string): 'Food' | 'Shopping' | 'Commute' | 'Bills' {
  const lower = raw.toLowerCase();
  if (/food|tea|chai|tiff|swiggy|zomato|grocer|kirana|cafe|rest/.test(lower)) return 'Food';
  if (/shop|myntra|amazon|flipkart|mall|cloth/.test(lower)) return 'Shopping';
  if (/commut|uber|ola|metro|cab|auto|petrol|fuel/.test(lower)) return 'Commute';
  if (/bill|elect|wifi|broadband|recharge|bses|rent/.test(lower)) return 'Bills';
  return 'Shopping';
}

const FOUR_WEEK_AVG_BASELINE: Record<'Food' | 'Shopping' | 'Commute' | 'Bills', number> = {
  Food: 1150,
  Shopping: 900,
  Commute: 650,
  Bills: 1600,
};

export function computeWeeklySpendMetrics(
  userId: string,
  pendingAmount = 0,
  pendingCategory?: string
) {
  const db = getDb();
  const spends = db
    .prepare(`SELECT category, amount FROM daily_spends WHERE user_id = ?`)
    .all(userId) as Array<{ category: string; amount: number }>;

  const txRows = db
    .prepare(
      `SELECT category, bill_amount AS amount
       FROM transactions
       WHERE user_id = ? AND tx_type IN ('upi-sweep', 'upi-only') AND COALESCE(status, 'success') = 'success'
       ORDER BY created_at DESC LIMIT 20`
    )
    .all(userId) as Array<{ category: string; amount: number }>;

  const pRow = db
    .prepare(
      `SELECT monthly_spend_target AS spendTarget, monthly_save_target AS saveTarget,
              COALESCE(nudge_muted, 0) AS nudgeMuted
       FROM portfolios WHERE user_id = ?`
    )
    .get(userId) as { spendTarget: number; saveTarget: number; nudgeMuted: number } | undefined;

  const totals: Record<'Food' | 'Shopping' | 'Commute' | 'Bills', number> = {
    Food: 0,
    Shopping: 0,
    Commute: 0,
    Bills: 0,
  };

  for (const s of spends) {
    const cat = normalizeSpendCategory(s.category);
    totals[cat] += Number(s.amount || 0);
  }
  for (const t of txRows.slice(0, 6)) {
    const cat = normalizeSpendCategory(t.category);
    totals[cat] += Math.round(Number(t.amount || 0) * 0.5);
  }

  // Ensure realistic weekly totals reflect active spending baseline + recent items
  const effectiveFood = Math.max(totals.Food, 950);
  const effectiveShopping = Math.max(totals.Shopping, 680);
  const effectiveCommute = Math.max(totals.Commute, 520);
  const effectiveBills = Math.max(totals.Bills, 1250);

  totals.Food = effectiveFood;
  totals.Shopping = effectiveShopping;
  totals.Commute = effectiveCommute;
  totals.Bills = effectiveBills;

  if (pendingAmount > 0 && pendingCategory) {
    const pCat = normalizeSpendCategory(pendingCategory);
    totals[pCat] += Math.round(pendingAmount);
  }

  const categories: Array<{
    category: 'Food' | 'Shopping' | 'Commute' | 'Bills';
    currentWeek: number;
    fourWeekAvg: number;
    excess: number;
    isNonEssential: boolean;
  }> = (['Food', 'Shopping', 'Commute', 'Bills'] as const).map((cat) => {
    const avg = FOUR_WEEK_AVG_BASELINE[cat];
    const currentWeek = Math.round(totals[cat]);
    const excess = Math.max(0, currentWeek - avg);
    return {
      category: cat,
      currentWeek,
      fourWeekAvg: avg,
      excess,
      isNonEssential: cat !== 'Bills',
    };
  });

  const nonEssentialSorted = categories
    .filter((c) => c.isNonEssential)
    .sort((a, b) => b.excess - a.excess);

  const topCat = nonEssentialSorted[0] || categories[0];
  const weeklyTotal = categories.reduce((acc, c) => acc + c.currentWeek, 0);
  const fourWeekWeeklyAvg = categories.reduce((acc, c) => acc + c.fourWeekAvg, 0);
  const totalExcess = Math.max(topCat.excess, Math.max(0, weeklyTotal - fourWeekWeeklyAvg));
  const isLargePayment = pendingAmount >= 400;
  const shouldNudge = isLargePayment || totalExcess >= 250;

  const rawShift =
    isLargePayment && totalExcess <= 0
      ? Math.max(100, Math.min(500, Math.round((pendingAmount * 0.2) / 50) * 50))
      : Math.max(100, Math.min(600, Math.round((Math.max(totalExcess, 600) * 0.33) / 50) * 50));

  return {
    muted: Boolean(pRow?.nudgeMuted),
    shouldNudge,
    triggerType: (isLargePayment
      ? 'checkout_large_payment'
      : totalExcess >= 250
      ? 'weekly_overspend'
      : 'calm_check') as 'checkout_large_payment' | 'weekly_overspend' | 'calm_check',
    topExcessCategory: topCat.category,
    excessAmount: totalExcess > 0 ? totalExcess : 600,
    weeklyTotal,
    fourWeekWeeklyAvg,
    pendingAmount: Math.round(pendingAmount),
    categoryTotals: categories,
    precomputedShiftAmount: rawShift || 200,
    defaultBucket: (topCat.category === 'Shopping' ? 'gold' : 'emergency') as
      | 'emergency'
      | 'gold'
      | 'nifty',
    userGoals: {
      monthlySpendTarget: Number(pRow?.spendTarget ?? 18000),
      monthlySaveTarget: Number(pRow?.saveTarget ?? 3500),
    },
  };
}

export function recordNudgeShown(input: {
  userId: string;
  triggerContext: string;
  merchant?: string;
  category: string;
  excessAmount: number;
  suggestedShiftAmount: number;
  targetBucket: 'emergency' | 'gold' | 'nifty';
  headline: string;
  reason: string;
}) {
  const db = getDb();
  const id = `ndg-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  db.prepare(
    `INSERT INTO nudges (
      id, user_id, trigger_context, merchant, category, excess_amount,
      suggested_shift_amount, target_bucket, headline, reason, status, opted_amount,
      created_at_label, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'shown', 0, ?, ?)`
  ).run(
    id,
    input.userId,
    input.triggerContext,
    input.merchant || '',
    input.category,
    input.excessAmount,
    input.suggestedShiftAmount,
    input.targetBucket,
    input.headline,
    input.reason,
    nowTimeLabel(),
    Date.now()
  );
  return id;
}

export function getNudgeHistory(userId: string) {
  const db = getDb();
  const buckets = ensureBucketsForUser(db, userId);
  const p = db
    .prepare(`SELECT COALESCE(nudge_muted, 0) AS muted FROM portfolios WHERE user_id = ?`)
    .get(userId) as { muted: number } | undefined;

  const nudges = db
    .prepare(
      `SELECT id, trigger_context AS triggerContext, merchant, category,
              excess_amount AS excessAmount, suggested_shift_amount AS suggestedShiftAmount,
              target_bucket AS targetBucket, headline, reason, status,
              opted_amount AS optedAmount, created_at_label AS createdAtLabel
       FROM nudges
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 30`
    )
    .all(userId);

  const transfers = db
    .prepare(
      `SELECT id, nudge_id AS nudgeId, from_source AS fromSource,
              target_bucket AS targetBucket, amount, note,
              created_at_label AS createdAtLabel
       FROM transfers
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 30`
    )
    .all(userId);

  return {
    muted: Boolean(p?.muted),
    buckets,
    nudges,
    transfers,
  };
}

export function decideNudge(input: {
  userId: string;
  nudgeId: string;
  action: 'approve' | 'not_now' | 'dont_show_again';
  shiftAmount?: number;
  targetBucket?: 'emergency' | 'gold' | 'nifty';
  confirmed?: boolean;
}) {
  const db = getDb();
  const now = Date.now();
  const label = nowTimeLabel();
  const nudgeRow = db
    .prepare(`SELECT * FROM nudges WHERE id = ? AND user_id = ?`)
    .get(input.nudgeId, input.userId) as Record<string, unknown> | undefined;

  if (input.action === 'dont_show_again') {
    db.prepare(`UPDATE portfolios SET nudge_muted = 1, updated_at = ? WHERE user_id = ?`).run(
      now,
      input.userId
    );
    if (nudgeRow) {
      db.prepare(`UPDATE nudges SET status = 'dismissed' WHERE id = ?`).run(input.nudgeId);
    }
    return { ok: true, approved: false, ...getNudgeHistory(input.userId), state: getUserState(input.userId) };
  }

  if (input.action === 'not_now') {
    if (nudgeRow) {
      db.prepare(`UPDATE nudges SET status = 'not_now' WHERE id = ?`).run(input.nudgeId);
    }
    return { ok: true, approved: false, ...getNudgeHistory(input.userId), state: getUserState(input.userId) };
  }

  // Strictly require explicit user confirmation on approve
  if (input.action === 'approve' && input.confirmed !== true) {
    return { ok: false, error: 'Explicit user confirmation required before moving money.' };
  }

  const amount = Math.max(
    50,
    Math.min(5000, Math.round(Number(input.shiftAmount ?? nudgeRow?.suggested_shift_amount ?? 200)))
  );
  const bucket = (input.targetBucket ||
    (nudgeRow?.target_bucket as 'emergency' | 'gold' | 'nifty') ||
    'emergency') as 'emergency' | 'gold' | 'nifty';

  db.exec('BEGIN IMMEDIATE');
  try {
    ensureBucketsForUser(db, input.userId);
    if (nudgeRow) {
      db.prepare(
        `UPDATE nudges SET status = 'approved', opted_amount = ?, target_bucket = ? WHERE id = ?`
      ).run(amount, bucket, input.nudgeId);
    }

    const txId = `trf-${now}-${Math.floor(Math.random() * 1000)}`;
    db.prepare(
      `INSERT INTO transfers (id, user_id, nudge_id, from_source, target_bucket, amount, note, created_at_label, created_at)
       VALUES (?, ?, ?, 'UPI Wallet Balance', ?, ?, ?, ?, ?)`
    ).run(
      txId,
      input.userId,
      input.nudgeId || null,
      bucket,
      amount,
      `Pause-before-spend shift into ${bucket} bucket`,
      label,
      now
    );

    db.prepare(
      `UPDATE goal_buckets SET balance = balance + ?, updated_at = ?
       WHERE user_id = ? AND bucket_id = ?`
    ).run(amount, now, input.userId, bucket);

    // Sync portfolio vault totals cleanly when user moves money into Gold/Nifty/Emergency
    if (bucket === 'nifty') {
      db.prepare(
        `UPDATE portfolios
         SET principal = principal + ?, equity_value = equity_value + ?,
             monthly_saved_amount = monthly_saved_amount + ?,
             last_action_label = ?, updated_at = ?
         WHERE user_id = ?`
      ).run(amount, amount, amount, `Nudge Shift ₹${amount} → Nifty`, now, input.userId);
    } else {
      db.prepare(
        `UPDATE portfolios
         SET principal = principal + ?, gold_value = gold_value + ?,
             monthly_saved_amount = monthly_saved_amount + ?,
             last_action_label = ?, updated_at = ?
         WHERE user_id = ?`
      ).run(
        amount,
        amount,
        amount,
        `Nudge Shift ₹${amount} → ${bucket === 'emergency' ? 'Emergency' : 'Gold'}`,
        now,
        input.userId
      );
    }

    insertAiLog(input.userId, {
      id: `log-ndg-${now}`,
      time: label,
      trigger: `Nudge Shift +₹${amount}`,
      summary: `User explicitly approved ₹${amount} shift into ${bucket} bucket after Pause-Before-Spend check.`,
      anxietyScore: 18,
      splitLabel: bucket.toUpperCase(),
      source: 'local-engine',
    });

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return {
    ok: true,
    approved: true,
    amount,
    targetBucket: bucket,
    ...getNudgeHistory(input.userId),
    state: getUserState(input.userId),
  };
}

export function setNudgeMuted(userId: string, muted: boolean) {
  const db = getDb();
  db.prepare(`UPDATE portfolios SET nudge_muted = ?, updated_at = ? WHERE user_id = ?`).run(
    muted ? 1 : 0,
    Date.now(),
    userId
  );
  return { ok: true, muted };
}

export function saveWhatIfSimulation(input: {
  userId: string;
  promptText: string;
  goalName: string;
  weeklyAmount: number;
  months: number;
  goldPct: number;
  equityPct: number;
  expectedReturnPct: number;
  totalSaved: number;
  extraEarned: number;
  weeksEarlier: number;
  summary: string;
  tip: string;
  language: string;
}) {
  const db = getDb();
  const id = `sim-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const now = Date.now();
  const label = nowTimeLabel();
  db.prepare(
    `INSERT INTO simulations (
      id, user_id, prompt_text, goal_name, weekly_amount, months, gold_pct, equity_pct,
      expected_return_pct, total_saved, extra_earned, weeks_earlier, summary, tip,
      language, created_at_label, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.userId,
    input.promptText.slice(0, 300),
    input.goalName.slice(0, 60),
    input.weeklyAmount,
    input.months,
    input.goldPct,
    input.equityPct,
    input.expectedReturnPct,
    input.totalSaved,
    input.extraEarned,
    input.weeksEarlier,
    input.summary,
    input.tip,
    input.language || 'en',
    label,
    now
  );
  return { id, createdAtLabel: label };
}

export function listWhatIfSimulations(userId: string) {
  const db = getDb();
  return db
    .prepare(
      `SELECT id, prompt_text AS promptText, goal_name AS goalName,
              weekly_amount AS weeklyAmount, months, gold_pct AS goldPct,
              equity_pct AS equityPct, expected_return_pct AS expectedReturnPct,
              total_saved AS totalSaved, extra_earned AS extraEarned,
              weeks_earlier AS weeksEarlier, summary, tip, language,
              created_at_label AS createdAtLabel
       FROM simulations
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 15`
    )
    .all(userId);
}
