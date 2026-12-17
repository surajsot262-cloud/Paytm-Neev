import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Database,
  Search,
  UserPlus,
  Users,
  Zap,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  HardDrive,
} from 'lucide-react';
import { AnimatedRupee } from '../motion/MotionPrimitives';
import { buttonMotionProps, fadeUpCardVariants } from '../motion/tokens';

export interface DbUserRow {
  id: string;
  name: string;
  phone: string;
  upiHandle: string;
  language: string;
  totalBalance: number;
  level: number;
  trustDays: number;
  calmDeposits: number;
}

export interface DbStats {
  users: number;
  transactions: number;
  spends: number;
  orders: number;
  aiLogs: number;
  totalAum: number;
  dbSizeKb: number;
  journalMode: string;
  dbPath?: string;
}

interface Props {
  activeUserId: string;
  onSelectUser: (userId: string) => Promise<void>;
  onStatsUpdated?: (stats: DbStats) => void;
}

export const DatabaseUsersPanel: React.FC<Props> = ({
  activeUserId,
  onSelectUser,
  onStatsUpdated,
}) => {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const pageSize = 8;

  const [rows, setRows] = useState<DbUserRow[]>([]);
  const [totalMatched, setTotalMatched] = useState(0);
  const [stats, setStats] = useState<DbStats | null>(null);
  const [loading, setLoading] = useState(false);

  // Create user form
  const [newName, setNewName] = useState('');
  const [newDeposit, setNewDeposit] = useState('3000');
  const [newLang, setNewLang] = useState<'en' | 'hinglish' | 'kn'>('en');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const fetchUsers = useCallback(
    async (searchVal: string, pageIdx: number) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetch(
          `/api/db/users?requesterId=${encodeURIComponent(activeUserId)}&search=${encodeURIComponent(
            searchVal
          )}&limit=${pageSize}&offset=${pageIdx * pageSize}`,
          {
            headers: { 'x-neev-user-id': activeUserId },
          }
        );
        if (!res.ok) {
          setErrorMsg('Database API returned an error. Ensure dev server is running.');
          return;
        }
        const data = await res.json();
        setRows(data.rows || []);
        setTotalMatched(data.totalMatched || 0);
        setStats(data.stats || null);
        if (data.stats && onStatsUpdated) onStatsUpdated(data.stats);
      } catch {
        setErrorMsg('Could not reach /api/db/users. Ensure dev server is running.');
      } finally {
        setLoading(false);
      }
    },
    [activeUserId, onStatsUpdated]
  );

  useEffect(() => {
    void fetchUsers(search, page);
  }, [fetchUsers, search, page]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!newName.trim()) {
      setErrorMsg('Please enter a full name before creating an account.');
      return;
    }
    const createdName = newName.trim();
    const res = await fetch('/api/db/users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-neev-user-id': activeUserId,
      },
      body: JSON.stringify({
        requesterId: activeUserId,
        name: createdName,
        language: newLang,
        initialDeposit: Number(newDeposit) || 2000,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setNewName('');
      setStatusMsg(`Created & switched to new user "${createdName}" in SQLite!`);
      await fetchUsers(search, 0);
      setPage(0);
      await onSelectUser(data.id);
    } else {
      setErrorMsg('Failed to create user in database.');
    }
  };

  const handleSeedBulk = async (count: number) => {
    setSeeding(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/db/seed-bulk', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-neev-user-id': activeUserId,
        },
        body: JSON.stringify({ count, requesterId: activeUserId }),
      });
      if (res.ok) {
        const data = await res.json();
        setStatusMsg(
          `Bulk-inserted ${data.inserted.toLocaleString('en-IN')} users + portfolios + transactions in ${data.elapsedMs}ms (SQLite WAL)!`
        );
        await fetchUsers(search, page);
      }
    } finally {
      setSeeding(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalMatched / pageSize));

  return (
    <motion.div
      variants={fadeUpCardVariants}
      initial="hidden"
      animate="visible"
      className="space-y-4"
    >
      {/* Top SQLite Database Metrics Card */}
      <div className="rounded-[24px] bg-gradient-to-r from-[#06231B] via-[#0F172A] to-[#064E3B] p-5 text-white shadow-lg space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-[#10B981]/20 border border-[#10B981]/40 flex items-center justify-center text-[#10B981]">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-extrabold">
                  SQLite Multi-User Database (WAL Mode)
                </h3>
                <span className="rounded-full bg-emerald-400/20 border border-emerald-300/35 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                  ACID • Indexed
                </span>
              </div>
              <p className="text-[11px] text-emerald-100/80">
                Persists all users, portfolios, UPI sweeps, spends &amp; orders to{' '}
                <span className="font-mono text-emerald-200">data/paytm_neev.db</span>
              </p>
            </div>
          </div>

          <motion.button
            {...buttonMotionProps}
            type="button"
            disabled={seeding}
            onClick={() => handleSeedBulk(500)}
            className="rounded-xl bg-[#10B981] hover:bg-[#059669] disabled:opacity-60 px-3.5 py-2 text-xs font-extrabold text-[#06231B] flex items-center gap-1.5 cursor-pointer shadow-md"
          >
            <Zap className="h-3.5 w-3.5" />
            {seeding ? 'Inserting 500 Users...' : 'Seed +500 Users (Scale Test)'}
          </motion.button>
        </div>

        {/* Live DB Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 tabular-nums">
          <div className="rounded-2xl bg-white/10 border border-white/15 p-3">
            <p className="text-[10px] text-emerald-200 uppercase font-bold">Total Users</p>
            <p className="text-xl font-extrabold mt-0.5">
              {(stats?.users ?? 0).toLocaleString('en-IN')}
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 border border-white/15 p-3">
            <p className="text-[10px] text-emerald-200 uppercase font-bold">Total AUM</p>
            <p className="text-xl font-extrabold text-emerald-300 mt-0.5">
              <AnimatedRupee value={stats?.totalAum ?? 0} durationMs={500} />
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 border border-white/15 p-3">
            <p className="text-[10px] text-emerald-200 uppercase font-bold">Transactions</p>
            <p className="text-xl font-extrabold mt-0.5">
              {(stats?.transactions ?? 0).toLocaleString('en-IN')}
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 border border-white/15 p-3">
            <p className="text-[10px] text-emerald-200 uppercase font-bold">Daily Spends</p>
            <p className="text-xl font-extrabold mt-0.5">
              {(stats?.spends ?? 0).toLocaleString('en-IN')}
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 border border-white/15 p-3">
            <p className="text-[10px] text-emerald-200 uppercase font-bold flex items-center gap-1">
              <HardDrive className="h-3 w-3" /> DB Size
            </p>
            <p className="text-xl font-extrabold text-[#10B981] mt-0.5">
              {stats?.dbSizeKb ?? 0} KB
            </p>
          </div>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-bold text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-[#10B981] shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs font-bold text-rose-800">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Create New User Form */}
        <form
          onSubmit={handleCreateUser}
          className="lg:col-span-4 rounded-[24px] bg-white border border-slate-200/90 p-5 shadow-sm space-y-3"
        >
          <h4 className="text-xs font-extrabold text-[#0F172A] flex items-center gap-1.5">
            <UserPlus className="h-4 w-4 text-[#10B981]" />
            Add New User Account
          </h4>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-1">Full Name</label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Priya Nair"
              className="w-full rounded-xl border border-slate-200 bg-[#F6F5F0] px-3 py-2 text-xs text-slate-900 focus:border-[#10B981] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">
                Initial Deposit (₹)
              </label>
              <input
                type="number"
                min={500}
                step={500}
                value={newDeposit}
                onChange={(e) => setNewDeposit(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F6F5F0] px-3 py-2 text-xs font-bold text-slate-900 tabular-nums focus:border-[#10B981] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">Language</label>
              <select
                value={newLang}
                onChange={(e) => setNewLang(e.target.value as 'en' | 'hinglish' | 'kn')}
                className="w-full rounded-xl border border-slate-200 bg-[#F6F5F0] px-2.5 py-2 text-xs font-semibold text-slate-800"
              >
                <option value="en">English</option>
                <option value="hinglish">Hinglish</option>
                <option value="kn">ಕನ್ನಡ</option>
              </select>
            </div>
          </div>

          <motion.button
            {...buttonMotionProps}
            type="submit"
            className="w-full rounded-xl bg-[#0F172A] hover:bg-[#06231B] py-2.5 text-xs font-extrabold text-white cursor-pointer shadow-sm"
          >
            Create &amp; Switch to User
          </motion.button>
        </form>

        {/* Paginated Searchable User Directory */}
        <div className="lg:col-span-8 rounded-[24px] bg-white border border-slate-200/90 p-5 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-extrabold text-[#0F172A] flex items-center gap-1.5">
              <Users className="h-4 w-4 text-[#10B981]" />
              Paginated User Directory ({totalMatched.toLocaleString('en-IN')} matched)
            </h4>

            <div className="relative w-60">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
                placeholder="Search name, @paytm, phone..."
                className="w-full rounded-xl border border-slate-200 bg-[#F6F5F0] pl-8 pr-3 py-1.5 text-xs text-slate-800 focus:border-[#10B981] focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-2">
            {loading ? (
              <p className="text-xs text-slate-400 py-6 text-center">Querying SQLite...</p>
            ) : rows.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No matching users found.</p>
            ) : (
              rows.map((u) => {
                const isActive = u.id === activeUserId;
                return (
                  <div
                    key={u.id}
                    className={`rounded-2xl px-3.5 py-2.5 border flex items-center justify-between gap-3 ${
                      isActive
                        ? 'bg-emerald-50 border-[#10B981]'
                        : 'bg-[#F6F5F0] border-slate-200/70'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-extrabold text-[#0F172A] truncate">{u.name}</p>
                        {isActive && (
                          <span className="rounded-full bg-[#0F172A] px-2 py-0.5 text-[9px] font-bold text-white">
                            Active
                          </span>
                        )}
                        <span className="rounded-md bg-white px-1.5 py-0.5 text-[9px] font-bold text-slate-500 border border-slate-200">
                          L{u.level} • {u.language.toUpperCase()}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500 font-mono truncate">
                        {u.upiHandle} • {u.phone} • {u.trustDays}/90 trust days
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 tabular-nums">
                      <span className="text-xs font-extrabold text-[#10B981]">
                        ₹{Math.round(u.totalBalance).toLocaleString('en-IN')}
                      </span>
                      <motion.button
                        {...buttonMotionProps}
                        type="button"
                        disabled={isActive}
                        onClick={() => onSelectUser(u.id)}
                        className={`rounded-xl px-2.5 py-1.5 text-[10px] font-extrabold cursor-pointer ${
                          isActive
                            ? 'bg-emerald-100 text-emerald-800 cursor-default'
                            : 'bg-[#10B981] hover:bg-[#059669] text-[#06231B]'
                        }`}
                      >
                        {isActive ? 'Loaded' : 'Switch'}
                      </motion.button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Pagination Controls */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
            <span className="text-[11px] text-slate-500 tabular-nums">
              Page {page + 1} of {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="rounded-xl border border-slate-200 bg-[#F6F5F0] disabled:opacity-40 p-1.5 text-[#0F172A] cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={page + 1 >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                className="rounded-xl border border-slate-200 bg-[#F6F5F0] disabled:opacity-40 p-1.5 text-[#0F172A] cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
