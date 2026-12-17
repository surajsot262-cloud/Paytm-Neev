import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BookmarkCheck,
  Calculator,
  Sparkles,
  TrendingUp,
  Wand2,
} from 'lucide-react';
import type { Language, SimulationHistoryRecord } from '../types';
import { computeWhatIfProjection } from '../utils/aiSimMath';
import { buildStaticSimulateFallback } from '../utils/aiClientFallback';
import { Button } from './ui/Button';

interface Props {
  userId: string;
  language: Language;
  defaultGoldPct?: number;
}

const SAMPLE_PROMPTS: Record<Language, string[]> = {
  en: [
    'If I cut ₹500/week dining out for 6 months for an emergency fund?',
    'Save ₹1000 per week for 12 months for a gold milestone',
  ],
  hinglish: [
    'Agar main agle 6 mahine har hafte ₹500 kam kharch karoon toh kya impact padega?',
    '12 mahine har hafte ₹800 bacha kar gold goal banana hai',
  ],
  kn: [
    'ಮುಂದಿನ 6 ತಿಂಗಳು ಪ್ರತಿ ವಾರ ₹500 ಉಳಿಸಿದರೆ ಎಷ್ಟು ಲಾಭವಾಗುತ್ತದೆ?',
    '12 ತಿಂಗಳು ವಾರಕ್ಕೆ ₹1000 ಉಳಿಸಿದರೆ ಗೋಲ್ಡ್ ಗುರಿ ಎಷ್ಟು ಬೇಗ ಸಿಗುತ್ತದೆ?',
  ],
};

export const WhatIfSimulatorPanel: React.FC<Props> = ({
  userId,
  language,
  defaultGoldPct = 70,
}) => {
  const [prompt, setPrompt] = useState(SAMPLE_PROMPTS[language][0]);
  const [goalName, setGoalName] = useState('Emergency Cushion');
  const [weeklyAmount, setWeeklyAmount] = useState(500);
  const [months, setMonths] = useState(6);
  const [goldPct, setGoldPct] = useState(defaultGoldPct);
  const [expectedReturnPct, setExpectedReturnPct] = useState(9.5);

  const [parsing, setParsing] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [summaryText, setSummaryText] = useState('');
  const [tipText, setTipText] = useState('');
  const [aiSource, setAiSource] = useState<'claude-live' | 'safe-fallback'>('safe-fallback');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [history, setHistory] = useState<SimulationHistoryRecord[]>([]);

  const equityPct = 100 - goldPct;

  // Live Step 2 calculation in code on every slider move
  const projection = useMemo(
    () =>
      computeWhatIfProjection({
        weeklyAmount,
        months,
        goldPct,
        equityPct,
        expectedReturnPct,
        goalName,
      }),
    [weeklyAmount, months, goldPct, equityPct, expectedReturnPct, goalName]
  );

  const loadHistory = async () => {
    try {
      const res = await fetch(`/api/ai/simulations?userId=${encodeURIComponent(userId)}`);
      const ct = res.headers.get('content-type') || '';
      if (!res.ok || !ct.includes('application/json')) return;
      const d = await res.json();
      setHistory(Array.isArray(d.simulations) ? d.simulations : []);
    } catch {
      // ignore history errors
    }
  };

  const refreshSummary = async (overrideInputs?: {
    weeklyAmount: number;
    months: number;
    goldPct: number;
    expectedReturnPct: number;
    goalName: string;
  }) => {
    const active = overrideInputs || {
      weeklyAmount,
      months,
      goldPct,
      expectedReturnPct,
      goalName,
    };
    setSummarizing(true);
    setError(null);
    try {
      const res = await fetch('/api/ai/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          mode: 'summarize',
          language,
          save: false,
          inputs: {
            ...active,
            equityPct: 100 - active.goldPct,
          },
        }),
      });
      const ct = res.headers.get('content-type') || '';
      if (res.status === 404 || !ct.includes('application/json')) {
        const fb = buildStaticSimulateFallback({
          inputs: { ...active, equityPct: 100 - active.goldPct },
          language,
        });
        setSummaryText(fb.summary);
        setTipText(fb.tip);
        setAiSource('safe-fallback');
        return;
      }
      if (!res.ok) {
        throw new Error(`Simulator API error (${res.status})`);
      }
      const d = await res.json();
      setSummaryText(d.summary || '');
      setTipText(d.tip || '');
      setAiSource(d.source === 'claude-live' ? 'claude-live' : 'safe-fallback');
    } catch {
      const fb = buildStaticSimulateFallback({
        inputs: { ...active, equityPct: 100 - active.goldPct },
        language,
      });
      setSummaryText(fb.summary);
      setTipText(fb.tip);
      setAiSource('safe-fallback');
    } finally {
      setSummarizing(false);
    }
  };

  useEffect(() => {
    setPrompt(SAMPLE_PROMPTS[language][0]);
    void loadHistory();
    void refreshSummary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, language]);

  const handleParseNaturalLanguage = async (customPrompt?: string) => {
    const textToParse = (customPrompt ?? prompt).trim();
    if (!textToParse) return;
    setParsing(true);
    setError(null);
    setSavedNotice(null);
    try {
      const res = await fetch('/api/ai/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          mode: 'parse',
          prompt: textToParse,
          language,
          goldPct,
          expectedReturnPct,
        }),
      });
      const ct = res.headers.get('content-type') || '';
      if (res.status === 404 || !ct.includes('application/json')) {
        const fb = buildStaticSimulateFallback({
          prompt: textToParse,
          language,
        });
        setWeeklyAmount(fb.inputs.weeklyAmount);
        setMonths(fb.inputs.months);
        if (fb.inputs.goalName) setGoalName(fb.inputs.goalName);
        setSummaryText(fb.summary);
        setTipText(fb.tip);
        setAiSource('safe-fallback');
        return;
      }
      if (!res.ok) {
        throw new Error(`Could not parse prompt (${res.status})`);
      }
      const d = await res.json();
      if (d.inputs) {
        setWeeklyAmount(d.inputs.weeklyAmount);
        setMonths(d.inputs.months);
        if (d.inputs.goalName) setGoalName(d.inputs.goalName);
      }
      setSummaryText(d.summary || '');
      setTipText(d.tip || '');
      setAiSource(d.source === 'claude-live' ? 'claude-live' : 'safe-fallback');
    } catch {
      const fb = buildStaticSimulateFallback({
        prompt: textToParse,
        language,
      });
      setWeeklyAmount(fb.inputs.weeklyAmount);
      setMonths(fb.inputs.months);
      if (fb.inputs.goalName) setGoalName(fb.inputs.goalName);
      setSummaryText(fb.summary);
      setTipText(fb.tip);
      setAiSource('safe-fallback');
    } finally {
      setParsing(false);
    }
  };

  const handleSaveSimulation = async () => {
    setSaving(true);
    setError(null);
    setSavedNotice(null);
    try {
      const res = await fetch('/api/ai/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          mode: 'summarize',
          language,
          save: true,
          prompt,
          inputs: {
            weeklyAmount,
            months,
            goldPct,
            equityPct,
            expectedReturnPct,
            goalName,
          },
        }),
      });
      const ct = res.headers.get('content-type') || '';
      if (res.status === 404 || !ct.includes('application/json')) {
        const fb = buildStaticSimulateFallback({
          prompt,
          inputs: {
            weeklyAmount,
            months,
            goldPct,
            equityPct,
            expectedReturnPct,
            goalName,
          },
          language,
        });
        setHistory((prev) => [
          {
            id: `sim-local-${Date.now()}`,
            promptText: prompt,
            goalName: fb.inputs.goalName || goalName,
            weeklyAmount,
            months,
            goldPct,
            equityPct,
            expectedReturnPct: fb.projection.blendedExpectedAnnualPct,
            totalSaved: fb.projection.totalSaved,
            extraEarned: fb.projection.extraEarned,
            weeksEarlier: fb.projection.weeksEarlier,
            summary: fb.summary,
            tip: fb.tip,
            language,
            createdAtLabel: 'Just now',
          },
          ...prev,
        ]);
        setSummaryText(fb.summary);
        setTipText(fb.tip);
        setSavedNotice('Simulation saved locally for preview.');
        return;
      }
      if (!res.ok) throw new Error('Save failed');
      const d = await res.json();
      if (Array.isArray(d.simulations)) {
        setHistory(d.simulations);
      }
      setSummaryText(d.summary || summaryText);
      setTipText(d.tip || tipText);
      setSavedNotice('Simulation saved to SQLite history.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save simulation.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="rounded-[24px] bg-gradient-to-br from-[#06241C] via-[#0F172A] to-[#064E3B] p-4 sm:p-5 text-white shadow-md space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#10B981]/20 border border-[#10B981]/40 flex items-center justify-center text-[#4FD1A1]">
              <Calculator className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold">
                What-If Goal &amp; Cashflow Simulator
              </h3>
              <p className="text-[11px] text-emerald-100/80">
                Type a goal in English, Hinglish, or Kannada — numbers calculated cleanly in code
              </p>
            </div>
          </div>
          <span className="rounded-full bg-white/10 border border-white/15 px-2.5 py-1 text-[10px] font-bold text-amber-200">
            Estimates, not guaranteed
          </span>
        </div>

        {/* Natural-language prompt box */}
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g. Agar main agle 6 mahine har hafte ₹500 kam kharch karoon..."
            className="flex-1 min-w-0 rounded-xl bg-white/10 border border-white/20 px-3 py-2.5 text-xs text-white placeholder:text-emerald-100/60 focus:border-[#4FD1A1] focus:outline-none"
          />
          <Button
            variant="primary"
            size="md"
            loading={parsing}
            disabled={parsing || !prompt.trim()}
            leftIcon={<Wand2 className="w-4 h-4" />}
            onClick={() => void handleParseNaturalLanguage()}
            className="shrink-0"
          >
            {parsing ? 'Parsing...' : 'AI Fill Sliders'}
          </Button>
        </div>

        <div className="flex flex-wrap gap-2">
          {SAMPLE_PROMPTS[language].map((sample, i) => (
            <Button
              key={i}
              variant="ghost"
              size="sm"
              onClick={() => {
                setPrompt(sample);
                void handleParseNaturalLanguage(sample);
              }}
              className="!bg-white/10 hover:!bg-white/20 !text-emerald-100 !text-[11px] !max-w-full"
            >
              <span className="truncate max-w-[260px] sm:max-w-none">{sample}</span>
            </Button>
          ))}
        </div>
      </div>

      {/* Sliders Grid + Live KPI Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Controls */}
        <div className="lg:col-span-5 rounded-[22px] bg-white border border-stone-200 p-4 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-extrabold text-[#0F172A]">Interactive Controls</h4>
            <span className="text-[11px] font-bold text-[#059669]">{goalName}</span>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-semibold text-slate-600">Weekly Saving / Spend Cut</span>
              <span className="font-extrabold text-[#0F172A] tabular-nums">
                ₹{weeklyAmount.toLocaleString('en-IN')}/wk
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={2000}
              step={50}
              value={weeklyAmount}
              onChange={(e) => setWeeklyAmount(Number(e.target.value))}
              className="w-full accent-[#10B981]"
            />
            <div className="flex justify-between text-[10px] text-slate-400 tabular-nums">
              <span>₹0</span>
              <span>₹1,000</span>
              <span>₹2,000</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-semibold text-slate-600">Duration</span>
              <span className="font-extrabold text-[#0F172A] tabular-nums">
                {months} months ({projection.totalWeeks} wks)
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={24}
              step={1}
              value={months}
              onChange={(e) => setMonths(Number(e.target.value))}
              className="w-full accent-[#10B981]"
            />
            <div className="flex justify-between text-[10px] text-slate-400 tabular-nums">
              <span>1 mo</span>
              <span>12 mo</span>
              <span>24 mo</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-semibold text-slate-600">Gold / Equity Split</span>
              <span className="font-extrabold text-[#0F172A] tabular-nums">
                {goldPct}% Gold : {equityPct}% Equity
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={goldPct}
              onChange={(e) => setGoldPct(Number(e.target.value))}
              className="w-full accent-[#F59E0B]"
            />
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>100% Equity</span>
              <span>50:50</span>
              <span>100% Gold</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-semibold text-slate-600">Expected Return Range (Est.)</span>
              <span className="font-extrabold text-[#059669] tabular-nums">
                {expectedReturnPct.toFixed(1)}% p.a.
              </span>
            </div>
            <input
              type="range"
              min={5}
              max={15}
              step={0.5}
              value={expectedReturnPct}
              onChange={(e) => setExpectedReturnPct(Number(e.target.value))}
              className="w-full accent-[#10B981]"
            />
            <div className="flex justify-between text-[10px] text-slate-400 tabular-nums">
              <span>5% (Safe)</span>
              <span>10%</span>
              <span>15% (Aggressive)</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 mt-4">
            <Button
              variant="secondary"
              size="md"
              loading={summarizing}
              leftIcon={<Sparkles className="w-4 h-4 text-[#10B981]" />}
              onClick={() => void refreshSummary()}
            >
              Explain Path
            </Button>
            <Button
              variant="primary"
              size="md"
              loading={saving}
              leftIcon={<BookmarkCheck className="w-4 h-4" />}
              onClick={() => void handleSaveSimulation()}
            >
              Save Plan
            </Button>
          </div>
          {savedNotice && (
            <p className="text-[11px] font-bold text-[#059669] text-center">{savedNotice}</p>
          )}
        </div>

        {/* Right: KPIs + Charts + AI 2-Line Summary */}
        <div className="lg:col-span-7 space-y-4 min-w-0">
          {/* 3 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl bg-white border border-stone-200 p-3.5 shadow-2xs">
              <p className="text-[10px] font-bold uppercase text-slate-500">Total Saved (Principal)</p>
              <p className="text-xl font-extrabold text-[#0F172A] tabular-nums mt-0.5">
                ₹{projection.totalSaved.toLocaleString('en-IN')}
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">Exact weekly deposit sum</p>
            </div>
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 shadow-2xs">
              <p className="text-[10px] font-bold uppercase text-emerald-800">
                Extra Earned (Est.)
              </p>
              <p className="text-xl font-extrabold text-[#059669] tabular-nums mt-0.5">
                +₹{projection.extraEarned.toLocaleString('en-IN')}
              </p>
              <p className="text-[10px] text-emerald-700 mt-0.5">
                Estimates, not guaranteed ({projection.blendedExpectedAnnualPct}% p.a.)
              </p>
            </div>
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 shadow-2xs">
              <p className="text-[10px] font-bold uppercase text-amber-900">Goal Speed-Up</p>
              <p className="text-xl font-extrabold text-amber-800 tabular-nums mt-0.5">
                {projection.weeksEarlier} wks earlier
              </p>
              <p className="text-[10px] text-amber-700 mt-0.5">vs ₹175/wk baseline path</p>
            </div>
          </div>

          {/* Line Chart: 3 Scenarios vs Current Path */}
          <div className="rounded-[22px] bg-white border border-stone-200 p-4 shadow-sm space-y-2 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-extrabold text-[#0F172A] flex items-center gap-1.5">
                <TrendingUp className="h-4 w-4 text-[#10B981]" />
                Growth Scenarios (Estimates, not guaranteed)
              </h4>
              <span className="text-[11px] font-bold text-slate-500 tabular-nums">
                Est. Total: ₹{projection.expectedTotal.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="h-56 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={projection.weeklySeries} margin={{ top: 8, right: 10, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7E5E4" />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 10, fill: '#64748B' }} />
                  <Tooltip
                    formatter={(value: unknown) =>
                      `₹${Number(value || 0).toLocaleString('en-IN')}`
                    }
                    contentStyle={{ fontSize: '11px', borderRadius: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Line
                    type="monotone"
                    dataKey="currentPath"
                    name="Current Path"
                    stroke="#94A3B8"
                    strokeDasharray="4 4"
                    strokeWidth={2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="conservative"
                    name="Conservative (Est.)"
                    stroke="#F59E0B"
                    strokeWidth={2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="expected"
                    name="Expected (Est.)"
                    stroke="#10B981"
                    strokeWidth={2.5}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="optimistic"
                    name="Optimistic (Est.)"
                    stroke="#064E3B"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <p className="text-[10px] text-center text-slate-600">
              Illustrative simulation, not investment advice
            </p>
          </div>

          {/* Stacked Bar: Spend Cut vs Saved vs Growth */}
          <div className="rounded-[22px] bg-white border border-stone-200 p-4 shadow-sm space-y-2 min-w-0">
            <h4 className="text-xs font-extrabold text-[#0F172A]">
              Spend Cut vs Saved vs Estimated Growth
            </h4>
            <div className="h-48 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={projection.breakdownBars} margin={{ top: 8, right: 10, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7E5E4" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 10, fill: '#64748B' }} />
                  <Tooltip
                    formatter={(value: unknown) =>
                      `₹${Number(value || 0).toLocaleString('en-IN')}`
                    }
                    contentStyle={{ fontSize: '11px', borderRadius: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="spendCut" name="Spend Cut" stackId="a" fill="#0F172A" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="saved" name="Saved" stackId="a" fill="#10B981" />
                  <Bar dataKey="growth" name="Est. Growth" stackId="a" fill="#F59E0B" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="text-[10px] text-center text-slate-600">
              Illustrative simulation, not investment advice
            </p>
          </div>

          {/* AI 2-Line Summary & Practical Tip */}
          {summarizing ? (
            <div className="rounded-2xl bg-white border border-stone-200 p-4 space-y-2 animate-pulse">
              <div className="h-4 w-1/3 rounded bg-stone-200" />
              <div className="h-10 w-full rounded bg-stone-100" />
              <div className="h-4 w-2/3 rounded bg-emerald-100" />
            </div>
          ) : error ? (
            <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3 text-xs font-bold text-rose-800">
              {error}
            </div>
          ) : (
            <div className="rounded-2xl bg-[#F6F5F0] border border-emerald-200 p-4 space-y-2">
              <div className="flex items-center justify-between text-[10px] font-bold text-[#064E3B]">
                <span className="flex items-center gap-1">
                  <Sparkles className="h-3.5 w-3.5 text-[#10B981]" />
                  AI Summary (based strictly on calculated numbers)
                </span>
                <span>{aiSource === 'claude-live' ? 'Claude AI' : 'Calm Engine'}</span>
              </div>
              <p className="text-xs text-[#0F172A] leading-relaxed font-semibold">{summaryText}</p>
              {tipText && (
                <p className="text-[11px] text-[#064E3B] bg-emerald-100/70 rounded-xl px-3 py-2 font-medium">
                  {tipText}
                </p>
              )}
              <p className="text-[10px] text-slate-500">
                Estimates, not guaranteed. Educational guidance, not financial advice.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Saved Simulations History */}
      {history.length > 0 && (
        <div className="rounded-[22px] bg-white border border-stone-200 p-4 shadow-sm space-y-2.5">
          <h4 className="text-xs font-extrabold text-[#0F172A]">
            Saved What-If Scenarios ({history.length})
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {history.slice(0, 4).map((sim) => (
              <div
                key={sim.id}
                className="rounded-xl bg-[#F6F5F0] border border-stone-200 p-3 text-xs space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-[#0F172A] truncate">{sim.goalName}</span>
                  <span className="text-[10px] font-bold text-[#059669] tabular-nums shrink-0">
                    ₹{sim.weeklyAmount}/wk × {sim.months}m
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 line-clamp-2">{sim.summary}</p>
                <p className="text-[10px] text-slate-400 tabular-nums">
                  Saved ₹{Math.round(sim.totalSaved).toLocaleString('en-IN')} • +₹
                  {Math.round(sim.extraEarned).toLocaleString('en-IN')} est. growth •{' '}
                  {sim.createdAtLabel}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
