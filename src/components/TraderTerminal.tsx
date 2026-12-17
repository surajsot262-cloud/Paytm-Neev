import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  CandlestickChart,
  TrendingUp,
  TrendingDown,
  ShieldAlert,
  ArrowRightLeft,
  CheckCircle2,
  Briefcase,
  AlertCircle,
  PlusCircle,
} from 'lucide-react';
import { AnimatedRupee } from '../motion/MotionPrimitives';
import {
  MOTION_EASINGS,
  MOTION_SPRING,
  buttonMotionProps,
  fadeUpCardVariants,
  staggerContainerVariants,
} from '../motion/tokens';
import {
  MarketRegime,
  StockHolding,
  StockOrderRecord,
  StockSymbol,
} from '../types';

export function getLiveStockPrice(stock: StockSymbol, marketRegime: MarketRegime): number {
  if (marketRegime === 'crash' && !stock.symbol.includes('GOLD')) {
    return Number((stock.price * 0.96).toFixed(2));
  }
  if (marketRegime === 'crash' && stock.symbol.includes('GOLD')) {
    return Number((stock.price * 1.006).toFixed(2));
  }
  return stock.price;
}

export function getLiveStockChangePct(stock: StockSymbol, marketRegime: MarketRegime): number {
  if (marketRegime === 'crash' && !stock.symbol.includes('GOLD')) {
    return Number((stock.changePct - 4.0).toFixed(2));
  }
  if (marketRegime === 'crash' && stock.symbol.includes('GOLD')) {
    return Number((stock.changePct + 0.6).toFixed(2));
  }
  return stock.changePct;
}

interface Props {
  watchlist: StockSymbol[];
  holdings: StockHolding[];
  orders: StockOrderRecord[];
  tradingCash: number;
  marketRegime: MarketRegime;
  onPlaceOrder: (params: {
    symbol: string;
    side: 'BUY' | 'SELL';
    qty: number;
    orderType: 'MARKET' | 'LIMIT';
    limitPrice?: number;
  }) => string | null;
  onTopUpMargin: (amount: number) => void;
  onSwitchToInvestor: () => void;
}

export const TraderTerminal: React.FC<Props> = ({
  watchlist,
  holdings,
  orders,
  tradingCash,
  marketRegime,
  onPlaceOrder,
  onTopUpMargin,
  onSwitchToInvestor,
}) => {
  const prefersReduced = useReducedMotion();
  const [selectedSymbol, setSelectedSymbol] = useState<string>(watchlist[0].symbol);
  const [pulseSymbol, setPulseSymbol] = useState<string | null>(null);
  const [side, setSide] = useState<'BUY' | 'SELL'>('BUY');
  const [orderType, setOrderType] = useState<'MARKET' | 'LIMIT'>('MARKET');
  const [qtyInput, setQtyInput] = useState<string>('2');
  const [limitPrice, setLimitPrice] = useState<string>('');
  const [orderStatus, setOrderStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const activeStock =
    watchlist.find((s) => s.symbol === selectedSymbol) ?? watchlist[0];

  const effectivePrice = getLiveStockPrice(activeStock, marketRegime);
  const effectiveChange = getLiveStockChangePct(activeStock, marketRegime);

  // Clear stale limit price when switching stocks
  useEffect(() => {
    setLimitPrice('');
    setOrderStatus(null);
  }, [selectedSymbol]);

  const parsedQty = Math.floor(Number(qtyInput));
  const safeQty = !Number.isNaN(parsedQty) && parsedQty >= 1 ? parsedQty : 0;

  const parsedLimit = Number(limitPrice);
  const hasValidLimit =
    orderType === 'MARKET' || (!Number.isNaN(parsedLimit) && parsedLimit > 0);

  const execPrice =
    orderType === 'LIMIT' && !Number.isNaN(parsedLimit) && parsedLimit > 0
      ? parsedLimit
      : effectivePrice;
  const orderValue = Number((execPrice * safeQty).toFixed(2));

  const ownedHolding = holdings.find((h) => h.symbol === activeStock.symbol);
  const ownedQty = ownedHolding?.qty ?? 0;

  const points = activeStock.sparkline.map((v, i) => {
    if (marketRegime === 'crash' && !activeStock.symbol.includes('GOLD') && i >= 5) {
      return v * 0.96;
    }
    if (marketRegime === 'crash' && activeStock.symbol.includes('GOLD') && i >= 5) {
      return v * 1.006;
    }
    return v;
  });
  const minP = Math.min(...points);
  const maxP = Math.max(...points);
  const rangeP = maxP - minP || 1;
  const pathD = points
    .map((p, idx) => {
      const x = (idx / (points.length - 1)) * 340;
      const y = 92 - ((p - minP) / rangeP) * 76;
      return `${idx === 0 ? 'M' : 'L'} ${x} ${y}`;
    })
    .join(' ');

  const totalHoldingsValue = holdings.reduce((sum, h) => {
    const s = watchlist.find((w) => w.symbol === h.symbol);
    const liveP = s ? getLiveStockPrice(s, marketRegime) : h.avgPrice;
    return sum + liveP * h.qty;
  }, 0);

  const totalInvestedHoldings = holdings.reduce(
    (sum, h) => sum + h.avgPrice * h.qty,
    0
  );
  const unrealizedPnl = totalHoldingsValue - totalInvestedHoldings;

  const maxAffordableQty = Math.max(0, Math.floor(tradingCash / execPrice));

  const handleSubmitOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (safeQty < 1) {
      setOrderStatus({ ok: false, text: 'Enter a valid quantity (at least 1 share).' });
      return;
    }
    if (orderType === 'LIMIT' && !hasValidLimit) {
      setOrderStatus({ ok: false, text: 'Enter a valid positive limit price.' });
      return;
    }

    const err = onPlaceOrder({
      symbol: activeStock.symbol,
      side,
      qty: safeQty,
      orderType,
      limitPrice: orderType === 'LIMIT' ? execPrice : undefined,
    });
    if (err) {
      setOrderStatus({ ok: false, text: err });
    } else {
      setOrderStatus({
        ok: true,
        text: `${side} ${safeQty} ${activeStock.symbol} @ ₹${execPrice.toLocaleString(
          'en-IN'
        )} executed!`,
      });
    }
  };

  return (
    <motion.div
      variants={staggerContainerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-4"
    >
      {/* Trader Mode Header Banner */}
      <motion.div
        variants={fadeUpCardVariants}
        className="rounded-[24px] bg-gradient-to-r from-[#0b1736] via-[#0F172A] to-[#064E3B] p-5 text-white shadow-lg flex flex-wrap items-center justify-between gap-4"
      >
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[#10B981]/20 border border-[#10B981]/40 px-2.5 py-0.5 text-[10px] font-extrabold text-[#10B981] uppercase tracking-wider">
              Trader Workspace • NSE / ETFs
            </span>
            <span className="text-[11px] text-emerald-200/80">
              Separate active trading desk from your Calm Investor Vault
            </span>
          </div>
          <div className="flex flex-wrap items-baseline gap-5 mt-2 tabular-nums">
            <div>
              <p className="text-[10px] text-emerald-200/75 uppercase">Trading Holdings</p>
              <p className="text-2xl font-extrabold">
                <AnimatedRupee value={totalHoldingsValue} />
              </p>
            </div>
            <div>
              <p className="text-[10px] text-emerald-200/75 uppercase">Unrealized P&amp;L</p>
              <p
                className={`text-lg font-extrabold ${
                  unrealizedPnl >= 0 ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                <AnimatedRupee
                  value={Math.abs(unrealizedPnl)}
                  prefix={unrealizedPnl >= 0 ? '+₹' : '-₹'}
                  durationMs={550}
                />
              </p>
            </div>
            <div>
              <p className="text-[10px] text-emerald-200/75 uppercase">Available Margin</p>
              <div className="flex items-center gap-2">
                <p className="text-lg font-extrabold text-[#10B981]">
                  <AnimatedRupee value={tradingCash} />
                </p>
                <button
                  type="button"
                  onClick={() => onTopUpMargin(10000)}
                  className="rounded-lg bg-white/15 hover:bg-white/25 px-2 py-0.5 text-[10px] font-bold text-emerald-100 flex items-center gap-1 cursor-pointer"
                >
                  <PlusCircle className="h-3 w-3" />
                  +₹10k
                </button>
              </div>
            </div>
          </div>
        </div>

        <motion.button
          {...buttonMotionProps}
          type="button"
          onClick={onSwitchToInvestor}
          className="rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 px-4 py-2.5 text-xs font-extrabold text-white flex items-center gap-2 cursor-pointer"
        >
          <ArrowRightLeft className="h-4 w-4 text-[#10B981]" />
          Switch to Calm Investor Mode
        </motion.button>
      </motion.div>

      {/* Main 3-Column Trading Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Watchlist */}
        <motion.div
          variants={fadeUpCardVariants}
          className="lg:col-span-4 rounded-[24px] bg-white border border-slate-200/90 p-4 shadow-sm space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold text-[#0F172A] flex items-center gap-1.5">
              <CandlestickChart className="h-4 w-4 text-[#10B981]" />
              Live NSE Watchlist
            </h3>
            <span className="text-[10px] font-bold text-slate-400">
              {marketRegime === 'crash' ? 'Dip -4% Active' : 'NSE Open'}
            </span>
          </div>

          <div className="space-y-1.5">
            {watchlist.map((stock) => {
              const price = getLiveStockPrice(stock, marketRegime);
              const chg = getLiveStockChangePct(stock, marketRegime);
              const active = stock.symbol === selectedSymbol;
              const pulsing = pulseSymbol === stock.symbol && !prefersReduced;

              return (
                <motion.button
                  key={stock.symbol}
                  type="button"
                  animate={{ scale: active ? 1.02 : 1 }}
                  whileTap={{ scale: 0.98 }}
                  transition={MOTION_SPRING}
                  onClick={() => {
                    setSelectedSymbol(stock.symbol);
                    setPulseSymbol(stock.symbol);
                    window.setTimeout(() => setPulseSymbol(null), 500);
                  }}
                  className={`relative w-full rounded-2xl p-2.5 flex items-center justify-between text-left border transition-colors cursor-pointer ${
                    active
                      ? 'bg-emerald-50 border-[#10B981] shadow-2xs'
                      : 'bg-[#F6F5F0] border-transparent hover:border-slate-200'
                  }`}
                >
                  {pulsing && (
                    <motion.span
                      initial={{ opacity: 0.8, scale: 0.96 }}
                      animate={{ opacity: 0, scale: 1.08 }}
                      transition={{ duration: 0.45, ease: MOTION_EASINGS.entrance }}
                      className="pointer-events-none absolute inset-0 rounded-2xl ring-2 ring-[#10B981]"
                    />
                  )}
                  <div>
                    <p className="text-xs font-extrabold text-[#0F172A]">{stock.symbol}</p>
                    <p className="text-[10px] text-slate-500">{stock.sector}</p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="text-xs font-extrabold text-slate-900">
                      ₹{price.toFixed(2)}
                    </p>
                    <p
                      className={`text-[10px] font-bold flex items-center justify-end gap-0.5 ${
                        chg >= 0 ? 'text-[#10B981]' : 'text-rose-600'
                      }`}
                    >
                      {chg >= 0 ? (
                        <TrendingUp className="h-3 w-3" />
                      ) : (
                        <TrendingDown className="h-3 w-3" />
                      )}
                      {chg >= 0 ? '+' : ''}
                      {chg.toFixed(2)}%
                    </p>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </motion.div>

        {/* Chart + Positions */}
        <motion.div variants={fadeUpCardVariants} className="lg:col-span-5 space-y-4">
          <div className="rounded-[24px] bg-white border border-slate-200/90 p-4 shadow-sm space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-extrabold text-[#0F172A]">{activeStock.symbol}</h3>
                <p className="text-[11px] text-slate-500">{activeStock.name}</p>
              </div>
              <div className="text-right tabular-nums">
                <p className="text-xl font-extrabold text-slate-900">
                  <AnimatedRupee value={effectivePrice} decimals={2} durationMs={400} />
                </p>
                <p
                  className={`text-xs font-extrabold ${
                    effectiveChange >= 0 ? 'text-[#10B981]' : 'text-rose-600'
                  }`}
                >
                  {effectiveChange >= 0 ? '+' : ''}
                  {effectiveChange.toFixed(2)}% today
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-[#F6F5F0] p-3 border border-slate-200/70">
              <svg viewBox="0 0 340 100" className="w-full h-28 overflow-visible">
                <motion.path
                  key={`${activeStock.symbol}-${marketRegime}`}
                  d={pathD}
                  fill="none"
                  stroke={effectiveChange >= 0 ? '#10B981' : '#e11d48'}
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={prefersReduced ? false : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.75, ease: MOTION_EASINGS.entrance }}
                />
              </svg>
            </div>

            {marketRegime === 'crash' && !activeStock.symbol.includes('GOLD') && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 flex items-start gap-2 text-[11px] text-amber-900">
                <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Neev AI Guardrail:</strong> Market volatility is high (-4% dip). Notice
                  how <strong>GOLDBEES</strong> is up +0.6% while equities dropped!
                </span>
              </div>
            )}
          </div>

          <div className="rounded-[24px] bg-white border border-slate-200/90 p-4 shadow-sm space-y-2.5">
            <h3 className="text-xs font-extrabold text-[#0F172A] flex items-center gap-1.5">
              <Briefcase className="h-4 w-4 text-[#10B981]" />
              Active Trader Positions ({holdings.length})
            </h3>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {holdings.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">
                  No open stock positions. Place a BUY order on the right!
                </p>
              ) : (
                holdings.map((h) => {
                  const stock = watchlist.find((w) => w.symbol === h.symbol);
                  const live = stock ? getLiveStockPrice(stock, marketRegime) : h.avgPrice;
                  const pnl = (live - h.avgPrice) * h.qty;
                  return (
                    <button
                      key={h.symbol}
                      type="button"
                      onClick={() => setSelectedSymbol(h.symbol)}
                      className="w-full flex items-center justify-between rounded-xl bg-[#F6F5F0] hover:bg-emerald-50 px-3 py-2 text-xs tabular-nums text-left cursor-pointer transition"
                    >
                      <div>
                        <p className="font-extrabold text-slate-900">
                          {h.symbol}{' '}
                          <span className="text-slate-500 font-semibold">× {h.qty}</span>
                        </p>
                        <p className="text-[10px] text-slate-500">Avg ₹{h.avgPrice.toFixed(2)}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-extrabold text-[#0F172A]">
                          ₹{Math.round(live * h.qty).toLocaleString('en-IN')}
                        </p>
                        <p
                          className={`text-[10px] font-bold ${
                            pnl >= 0 ? 'text-[#10B981]' : 'text-rose-600'
                          }`}
                        >
                          {pnl >= 0 ? '+' : ''}₹{Math.round(pnl)} P&amp;L
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </motion.div>

        {/* Buy / Sell Order Ticket */}
        <motion.div
          variants={fadeUpCardVariants}
          className="lg:col-span-3 rounded-[24px] bg-white border border-slate-200/90 p-4 shadow-sm flex flex-col justify-between space-y-3"
        >
          <form onSubmit={handleSubmitOrder} className="space-y-3">
            <div className="grid grid-cols-2 rounded-xl bg-[#F6F5F0] p-1">
              {(['BUY', 'SELL'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setSide(s);
                    setOrderStatus(null);
                  }}
                  className={`relative rounded-lg py-1.5 text-xs font-extrabold cursor-pointer transition ${
                    side === s ? 'text-white' : 'text-slate-500'
                  }`}
                >
                  {side === s && (
                    <motion.span
                      layoutId="traderSidePill"
                      transition={MOTION_SPRING}
                      className={`absolute inset-0 rounded-lg shadow-xs ${
                        s === 'BUY' ? 'bg-[#10B981]' : 'bg-rose-600'
                      }`}
                    />
                  )}
                  <span className="relative z-10">{s}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-400">Selected</p>
                <p className="text-sm font-extrabold text-[#0F172A]">{activeStock.symbol}</p>
              </div>
              <span className="rounded-lg bg-[#F6F5F0] px-2 py-1 text-[10px] font-bold text-slate-600 tabular-nums">
                Owned: {ownedQty}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">
                  Order Type
                </label>
                <select
                  value={orderType}
                  onChange={(e) => setOrderType(e.target.value as 'MARKET' | 'LIMIT')}
                  className="w-full rounded-xl border border-slate-200 bg-[#F6F5F0] px-2.5 py-1.5 text-xs font-bold text-slate-800"
                >
                  <option value="MARKET">MARKET</option>
                  <option value="LIMIT">LIMIT</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">Qty</label>
                <input
                  type="number"
                  min={1}
                  value={qtyInput}
                  onChange={(e) => setQtyInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F6F5F0] px-2.5 py-1.5 text-xs font-extrabold text-slate-900 tabular-nums"
                />
              </div>
            </div>

            {/* Quick Qty Pills */}
            <div className="flex flex-wrap gap-1.5">
              {[1, 5, 10].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setQtyInput(String(q))}
                  className="rounded-lg bg-[#F6F5F0] hover:bg-emerald-50 border border-slate-200 px-2 py-0.5 text-[10px] font-bold text-[#0F172A] cursor-pointer"
                >
                  {q}x
                </button>
              ))}
              {side === 'BUY' && maxAffordableQty > 0 && (
                <button
                  type="button"
                  onClick={() => setQtyInput(String(maxAffordableQty))}
                  className="rounded-lg bg-emerald-50 hover:bg-cyan-100 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-[#0F172A] cursor-pointer tabular-nums"
                >
                  Max ({maxAffordableQty})
                </button>
              )}
              {side === 'SELL' && ownedQty > 0 && (
                <button
                  type="button"
                  onClick={() => setQtyInput(String(ownedQty))}
                  className="rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 px-2 py-0.5 text-[10px] font-bold text-rose-700 cursor-pointer tabular-nums"
                >
                  Sell All ({ownedQty})
                </button>
              )}
            </div>

            {orderType === 'LIMIT' && (
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">
                  Limit Price (₹)
                </label>
                <input
                  type="number"
                  step="0.05"
                  min={0.05}
                  placeholder={effectivePrice.toFixed(2)}
                  value={limitPrice}
                  onChange={(e) => setLimitPrice(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F6F5F0] px-2.5 py-1.5 text-xs font-bold text-slate-900 tabular-nums"
                />
              </div>
            )}

            <div className="rounded-xl bg-[#F6F5F0] p-2.5 flex items-center justify-between text-xs tabular-nums">
              <span className="text-slate-500 font-semibold">Est. Order Value</span>
              <span className="font-extrabold text-[#0F172A]">
                <AnimatedRupee value={orderValue} decimals={2} durationMs={320} />
              </span>
            </div>

            <motion.button
              {...buttonMotionProps}
              type="submit"
              className={`w-full rounded-xl py-2.5 text-xs font-extrabold text-white shadow-md cursor-pointer ${
                side === 'BUY'
                  ? 'bg-[#10B981] hover:bg-emerald-600'
                  : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              Place {side} Order ({activeStock.symbol})
            </motion.button>
          </form>

          {orderStatus && (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              className={`rounded-xl p-2.5 text-[11px] font-bold flex items-center gap-1.5 ${
                orderStatus.ok
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              {orderStatus.ok ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>{orderStatus.text}</span>
            </motion.div>
          )}

          <div className="border-t border-slate-100 pt-2 space-y-1">
            <p className="text-[10px] font-bold uppercase text-slate-400">
              Recent Orders ({orders.length})
            </p>
            <div className="space-y-1 max-h-24 overflow-y-auto">
              {orders.slice(0, 3).map((ord) => (
                <div
                  key={ord.id}
                  className="flex justify-between text-[10px] text-slate-600 tabular-nums"
                >
                  <span>
                    <strong className={ord.side === 'BUY' ? 'text-[#10B981]' : 'text-rose-600'}>
                      {ord.side}
                    </strong>{' '}
                    {ord.qty} {ord.symbol}
                  </span>
                  <span>₹{Math.round(ord.total).toLocaleString('en-IN')}</span>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
};
