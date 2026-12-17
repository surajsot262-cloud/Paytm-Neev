import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShieldCheck,
  Smartphone,
  Lock,
  MessageSquareCode,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Sparkles,
  Landmark,
  KeyRound,
  RefreshCw,
} from 'lucide-react';
import { MOTION_EASINGS, MOTION_SPRING } from '../motion/tokens';

export interface AuthSession {
  userId: string;
  name: string;
  phone: string;
  upiHandle: string;
  role?: 'owner' | 'customer';
  method: 'password' | 'otp';
  loggedInAt: number;
}

interface Props {
  onLoginSuccess: (session: AuthSession) => void;
  pendingInviteCode?: string | null;
}

const DEMO_ACCOUNTS = [
  { label: 'Suraj Kumar (Owner)', phone: '9845011223', tag: 'Owner' },
  { label: 'Ananya Rao (Customer)', phone: '9900144556', tag: 'Customer' },
  { label: 'Rohan Verma (Customer)', phone: '9820477889', tag: 'Customer' },
];

export const LoginPage: React.FC<Props> = ({ onLoginSuccess, pendingInviteCode }) => {
  const [inviteInfo, setInviteInfo] = useState<{
    inviterName: string;
    targetName: string;
  } | null>(null);
  const [authMode, setAuthMode] = useState<'password' | 'otp'>('password');
  const [mobileDigits, setMobileDigits] = useState<string>('9845011223');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);

  const [otpInput, setOtpInput] = useState<string>('');
  const [fullNameInput, setFullNameInput] = useState<string>('');
  const [otpSentInfo, setOtpSentInfo] = useState<{
    demoOtp: string;
    message: string;
    existingUserName: string | null;
  } | null>(null);
  const [resendCooldown, setResendCooldown] = useState<number>(0);

  const [lookupMatch, setLookupMatch] = useState<{
    found: boolean;
    name?: string;
    bankName?: string;
    upiHandle?: string;
  } | null>(null);

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [verifiedSession, setVerifiedSession] = useState<AuthSession | null>(null);

  // Fetch invite preview if opened via shareable leaderboard link
  useEffect(() => {
    if (!pendingInviteCode) {
      setInviteInfo(null);
      return;
    }
    fetch(`/api/db/leaderboard/invite-preview?code=${encodeURIComponent(pendingInviteCode)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.found) {
          setInviteInfo({ inviterName: d.inviterName, targetName: d.targetName });
        }
      })
      .catch(() => {});
  }, [pendingInviteCode]);

  // Live mobile lookup against SQLite DB
  useEffect(() => {
    if (mobileDigits.length !== 10) {
      setLookupMatch(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/db/lookup-mobile?phone=${encodeURIComponent(mobileDigits)}`);
        if (!cancelled && res.ok) {
          const data = await res.json();
          setLookupMatch(data);
        }
      } catch {
        if (!cancelled) setLookupMatch(null);
      }
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [mobileDigits]);

  // Cooldown countdown for Resend OTP
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const completeLogin = (session: AuthSession) => {
    setVerifiedSession(session);
    window.setTimeout(() => {
      onLoginSuccess(session);
    }, 700);
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (mobileDigits.length !== 10) {
      setErrorMsg('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!password.trim()) {
      setErrorMsg('Please enter your password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/db/auth/login-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: mobileDigits, password }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Invalid mobile number or password.');
        setIsSubmitting(false);
        return;
      }
      completeLogin({
        userId: data.userId,
        name: data.name,
        phone: data.phone,
        upiHandle: data.upiHandle,
        role: data.role === 'owner' || data.userId === 'user-suraj' ? 'owner' : 'customer',
        method: 'password',
        loggedInAt: Date.now(),
      });
    } catch {
      setErrorMsg('Unable to reach auth service. Please try again.');
      setIsSubmitting(false);
    }
  };

  const handleSendOtp = async () => {
    setErrorMsg(null);
    if (mobileDigits.length !== 10) {
      setErrorMsg('Enter a valid 10-digit mobile number first.');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/db/auth/request-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: mobileDigits }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Could not generate OTP.');
        setIsSubmitting(false);
        return;
      }
      setOtpSentInfo({
        demoOtp: data.demoOtp,
        message: data.message,
        existingUserName: data.existingUserName,
      });
      setOtpInput('');
      setResendCooldown(20);
      setIsSubmitting(false);
    } catch {
      setErrorMsg('Unable to send OTP right now.');
      setIsSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (mobileDigits.length !== 10) {
      setErrorMsg('Enter a valid 10-digit mobile number.');
      return;
    }
    if (otpInput.trim().length < 4) {
      setErrorMsg('Enter the 4-digit OTP.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/db/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: mobileDigits,
          otp: otpInput,
          name: fullNameInput.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Incorrect OTP. Please try again.');
        setIsSubmitting(false);
        return;
      }
      completeLogin({
        userId: data.userId,
        name: data.name,
        phone: data.phone,
        upiHandle: data.upiHandle,
        role: data.role === 'owner' || data.userId === 'user-suraj' ? 'owner' : 'customer',
        method: 'otp',
        loggedInAt: Date.now(),
      });
    } catch {
      setErrorMsg('Unable to verify OTP right now.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8 text-slate-900">
      <div className="w-full max-w-[960px] grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Brand & Trust Showcase */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: MOTION_EASINGS.entrance }}
          className="lg:col-span-5 rounded-[28px] bg-gradient-to-br from-[#0F172A] via-[#132A23] to-[#064E3B] p-6 md:p-7 text-white shadow-[0_24px_60px_-18px_rgba(6,78,59,0.45)] flex flex-col justify-between gap-6 relative overflow-hidden"
        >
          <div className="absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[#10B981]/25 blur-2xl pointer-events-none" />
          <div className="absolute -left-10 -bottom-10 h-40 w-40 rounded-full bg-amber-400/15 blur-2xl pointer-events-none" />

          <div className="relative z-10 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#10B981] to-[#A7F3D0] text-[#06231B] font-black text-xl shadow-md">
                  K
                </div>
                <div>
                  <h1 className="text-xl font-extrabold tracking-tight leading-none">
                    Kosh<span className="text-[#34D399]">Wealth</span>
                  </h1>
                  <p className="text-[11px] font-semibold text-emerald-200/90 mt-0.5">
                    AI Behavioral Wealth OS
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 border border-white/15 px-2.5 py-1 text-[10px] font-bold text-emerald-100">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                One-Time Login
              </span>
            </div>

            <div className="space-y-2 pt-2">
              <h2 className="text-2xl font-extrabold leading-tight">
                Turn daily UPI spare change into calm wealth.
              </h2>
              <p className="text-xs text-emerald-100/85 leading-relaxed">
                Verify once with your mobile number &amp; password or 4-digit OTP. Your session
                stays active automatically across visits.
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="rounded-2xl bg-white/10 border border-white/15 p-3 flex items-start gap-2.5">
                <Sparkles className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-extrabold">Suraksha Vault + Vikas Engine</p>
                  <p className="text-[11px] text-emerald-100/80">
                    Auto-sweeps round-ups into 80% Gold/Liquid &amp; 20% Nifty 50 with crash cushion.
                  </p>
                </div>
              </div>
              <div className="rounded-2xl bg-white/10 border border-white/15 p-3 flex items-start gap-2.5">
                <Landmark className="h-4 w-4 text-[#34D399] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-extrabold">Instant UPI Rail &amp; Trader Terminal</p>
                  <p className="text-[11px] text-emerald-100/80">
                    Scan QR, send to mobile/bank, track daily spend targets &amp; live stocks.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Demo Account Helper */}
          <div className="relative z-10 rounded-2xl bg-black/25 border border-white/15 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-emerald-200">
              <span>Quick Demo Accounts</span>
              <span className="font-mono text-amber-300">Pass: neev1234</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.phone}
                  type="button"
                  onClick={() => {
                    setMobileDigits(acc.phone);
                    setErrorMsg(null);
                    setOtpSentInfo(null);
                  }}
                  className={`rounded-xl px-2.5 py-1 text-[10px] font-bold border transition-colors cursor-pointer ${
                    mobileDigits === acc.phone
                      ? 'bg-[#10B981] text-[#06231B] border-emerald-200'
                      : 'bg-white/10 text-white border-white/20 hover:bg-white/20'
                  }`}
                >
                  {acc.label} ({acc.phone.slice(-4)})
                </button>
              ))}
            </div>
          </div>
        </motion.div>

        {/* Right Login Form Card */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, delay: 0.06, ease: MOTION_EASINGS.entrance }}
          className="lg:col-span-7 rounded-[28px] bg-white/95 backdrop-blur-xl border border-stone-200/85 shadow-[0_24px_60px_-20px_rgba(15,23,42,0.14)] p-6 md:p-8 flex flex-col justify-between"
        >
          {verifiedSession ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              className="my-auto py-12 text-center space-y-3"
            >
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <CheckCircle2 className="h-9 w-9" />
              </div>
              <h3 className="text-xl font-extrabold text-[#0F172A]">
                Welcome, {verifiedSession.name}!
              </h3>
              <p className="text-xs text-slate-500">
                One-time login verified via{' '}
                <span className="font-bold uppercase text-[#0F172A]">{verifiedSession.method}</span>{' '}
                • Loading your vault...
              </p>
            </motion.div>
          ) : (
            <div className="space-y-5">
              {inviteInfo && (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-950 space-y-0.5">
                  <p className="font-extrabold text-[#0F172A]">
                    🏆 {inviteInfo.inviterName} invited you to the KoshWealth Savings Leaderboard!
                  </p>
                  <p className="text-[11px] text-amber-800">
                    Sign in or verify a new mobile via OTP to automatically join their weekly &amp;
                    monthly savings race.
                  </p>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#059669]">
                    Secure UPI Sign In
                  </span>
                  <h2 className="text-xl font-extrabold text-[#0F172A]">
                    Login to KoshWealth
                  </h2>
                </div>

                {/* Auth Mode Switcher: Password | OTP */}
                <div className="inline-flex rounded-2xl bg-[#F6F5F0] p-1 border border-stone-200/80">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('password');
                      setErrorMsg(null);
                    }}
                    className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
                      authMode === 'password'
                        ? 'bg-[#0F172A] text-white shadow-sm'
                        : 'text-slate-600 hover:text-[#0F172A]'
                    }`}
                  >
                    <Lock className="h-3.5 w-3.5" />
                    Password
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('otp');
                      setErrorMsg(null);
                    }}
                    className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
                      authMode === 'otp'
                        ? 'bg-[#0F172A] text-white shadow-sm'
                        : 'text-slate-600 hover:text-[#0F172A]'
                    }`}
                  >
                    <MessageSquareCode className="h-3.5 w-3.5" />
                    OTP
                  </button>
                </div>
              </div>

              {/* Mobile Number Input + Live SQLite Account Match */}
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-slate-700">
                  Mobile Number
                </label>
                <div className="flex items-center rounded-2xl border border-stone-200 bg-[#F6F5F0] focus-within:border-[#10B981] focus-within:bg-white transition-colors overflow-hidden">
                  <div className="flex items-center gap-1.5 px-3.5 py-3 bg-stone-100/80 border-r border-stone-200 text-xs font-extrabold text-[#0F172A] shrink-0">
                    <Smartphone className="h-3.5 w-3.5 text-[#059669]" />
                    +91
                  </div>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="Enter 10-digit mobile number"
                    value={mobileDigits}
                    onChange={(e) => {
                      const clean = e.target.value.replace(/\D/g, '').slice(0, 10);
                      setMobileDigits(clean);
                      setErrorMsg(null);
                      setOtpSentInfo(null);
                    }}
                    className="w-full bg-transparent px-3.5 py-3 text-sm font-extrabold font-mono text-slate-900 placeholder:font-sans placeholder:font-medium placeholder:text-slate-400 focus:outline-none tabular-nums"
                  />
                  {mobileDigits.length === 10 && (
                    <span className="pr-3.5 text-[10px] font-bold text-emerald-600 shrink-0">
                      10/10
                    </span>
                  )}
                </div>

                {/* Live Matched Bank / Name Status */}
                {mobileDigits.length === 10 && lookupMatch && (
                  <div
                    className={`rounded-xl px-3 py-2 text-[11px] flex items-center justify-between gap-2 border ${
                      lookupMatch.found
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-teal-50 border-teal-200 text-[#0F172A]'
                    }`}
                  >
                    {lookupMatch.found ? (
                      <>
                        <span className="font-bold truncate">
                          Verified Account: {lookupMatch.name} • {lookupMatch.bankName}
                        </span>
                        <span className="font-mono text-[10px] text-emerald-700 shrink-0">
                          {lookupMatch.upiHandle}
                        </span>
                      </>
                    ) : (
                      <span className="font-semibold">
                        New mobile number — use <b>OTP</b> mode to auto-create &amp; verify your
                        KoshWealth account.
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Password Form vs OTP Form */}
              <AnimatePresence mode="wait">
                {authMode === 'password' ? (
                  <motion.form
                    key="password-form"
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 8 }}
                    transition={{ duration: 0.2 }}
                    onSubmit={handlePasswordSubmit}
                    className="space-y-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-extrabold text-slate-700">
                          Password
                        </label>
                        <button
                          type="button"
                          onClick={() => setPassword('neev1234')}
                          className="text-[11px] font-bold text-[#059669] hover:underline cursor-pointer"
                        >
                          Fill demo password (neev1234)
                        </button>
                      </div>
                      <div className="relative flex items-center rounded-2xl border border-stone-200 bg-[#F6F5F0] focus-within:border-[#10B981] focus-within:bg-white transition-colors">
                        <KeyRound className="h-4 w-4 text-slate-400 ml-3.5 shrink-0" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          placeholder="Enter password (demo: neev1234)"
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            setErrorMsg(null);
                          }}
                          className="w-full bg-transparent px-3 py-3 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="px-3.5 text-slate-400 hover:text-[#0F172A] cursor-pointer"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    {errorMsg && (
                      <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 flex items-center gap-2 text-xs font-semibold text-rose-700"
                      >
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>{errorMsg}</span>
                      </motion.div>
                    )}

                    <motion.button
                      whileTap={{ scale: 0.98 }}
                      transition={MOTION_SPRING}
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full rounded-2xl bg-gradient-to-r from-[#0F172A] to-[#064E3B] hover:from-[#1E293B] hover:to-[#047857] text-white font-extrabold text-sm py-3.5 px-5 shadow-[0_12px_24px_-10px_rgba(6,78,59,0.5)] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      <span>{isSubmitting ? 'Checking credentials...' : 'Verify & Login'}</span>
                      <ArrowRight className="h-4 w-4 text-[#34D399]" />
                    </motion.button>
                  </motion.form>
                ) : (
                  <motion.form
                    key="otp-form"
                    initial={{ opacity: 0, x: 8 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -8 }}
                    transition={{ duration: 0.2 }}
                    onSubmit={handleVerifyOtp}
                    className="space-y-4"
                  >
                    {/* Send OTP button + Demo SMS Banner */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-700">
                        4-Digit Mobile OTP
                      </span>
                      <button
                        type="button"
                        onClick={handleSendOtp}
                        disabled={isSubmitting || resendCooldown > 0}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#10B981] hover:bg-[#059669] disabled:bg-slate-200 disabled:text-slate-500 text-white font-extrabold text-xs px-3.5 py-2 transition-colors cursor-pointer"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        {otpSentInfo
                          ? resendCooldown > 0
                            ? `Resend OTP (${resendCooldown}s)`
                            : 'Resend OTP'
                          : 'Send OTP'}
                      </button>
                    </div>

                    {otpSentInfo && (
                      <motion.div
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="rounded-2xl bg-gradient-to-r from-[#0F172A] to-[#064E3B] text-white p-3.5 flex flex-wrap items-center justify-between gap-2 shadow-sm"
                      >
                        <div className="space-y-0.5">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-200">
                            Verified KoshWealth SMS • {otpSentInfo.message}
                          </p>
                          <p className="text-xs font-bold">
                            Your One-Time OTP is{' '}
                            <span className="font-mono text-base font-black text-[#34D399] bg-white/10 px-2 py-0.5 rounded-lg">
                              {otpSentInfo.demoOtp}
                            </span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setOtpInput(otpSentInfo.demoOtp);
                            setErrorMsg(null);
                          }}
                          className="rounded-xl bg-[#10B981] text-[#06231B] px-2.5 py-1.5 text-[11px] font-extrabold cursor-pointer"
                        >
                          Fill OTP
                        </button>
                      </motion.div>
                    )}

                    {/* Optional Full Name for new unregistered numbers */}
                    {mobileDigits.length === 10 && lookupMatch && !lookupMatch.found && (
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-600">
                          Your Full Name (New Account Setup)
                        </label>
                        <input
                          type="text"
                          placeholder="e.g., Rohan Verma"
                          value={fullNameInput}
                          onChange={(e) => setFullNameInput(e.target.value)}
                          className="w-full rounded-2xl border border-stone-200 bg-[#F6F5F0] px-3.5 py-2.5 text-xs font-semibold text-slate-900 focus:border-[#10B981] focus:bg-white focus:outline-none"
                        />
                      </div>
                    )}

                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      placeholder="Enter 4-digit OTP"
                      value={otpInput}
                      onChange={(e) => {
                        setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                        setErrorMsg(null);
                      }}
                      className="w-full rounded-2xl border border-stone-200 bg-[#F6F5F0] px-4 py-3 text-center text-xl font-black font-mono tracking-[0.55em] text-[#0F172A] placeholder:text-xs placeholder:font-sans placeholder:tracking-normal placeholder:font-medium placeholder:text-slate-400 focus:border-[#10B981] focus:bg-white focus:outline-none tabular-nums"
                    />

                    {errorMsg && (
                      <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 flex items-center gap-2 text-xs font-semibold text-rose-700"
                      >
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>{errorMsg}</span>
                      </motion.div>
                    )}

                    <motion.button
                      whileTap={{ scale: 0.98 }}
                      transition={MOTION_SPRING}
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full rounded-2xl bg-gradient-to-r from-[#0F172A] to-[#064E3B] hover:from-[#1E293B] hover:to-[#047857] text-white font-extrabold text-sm py-3.5 px-5 shadow-[0_12px_24px_-10px_rgba(6,78,59,0.5)] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      <span>{isSubmitting ? 'Verifying OTP...' : 'Verify OTP & Enter'}</span>
                      <ArrowRight className="h-4 w-4 text-[#34D399]" />
                    </motion.button>
                  </motion.form>
                )}
              </AnimatePresence>
            </div>
          )}

          <p className="text-[11px] text-slate-400 pt-5 mt-5 border-t border-slate-100 text-center">
            Protected by KoshWealth One-Time Login • SQLite WAL verified credentials &amp; OTP
          </p>
        </motion.div>
      </div>
    </div>
  );
};
