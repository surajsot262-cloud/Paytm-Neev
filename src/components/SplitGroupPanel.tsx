import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Users,
  UserPlus,
  Split,
  Send,
  CheckCircle2,
  Zap,
  BellRing,
  Smartphone,
  Plus,
} from 'lucide-react';
import { buttonMotionProps, fadeUpCardVariants } from '../motion/tokens';
import { SplitStatePayload } from '../types';

interface Props {
  activeUserName: string;
  splitState: SplitStatePayload;
  onAddFriend: (input: { name: string; phone: string; upiHandle?: string }) => Promise<void>;
  onCreateGroup: (input: {
    name: string;
    friendIds: string[];
    autoSplit: boolean;
  }) => Promise<void>;
  onToggleGroupAutoSplit: (groupId: string, autoSplit: boolean) => Promise<void>;
  onDispatchSplit: (input: {
    groupId?: string | null;
    friendIds?: string[];
    merchant: string;
    totalAmount: number;
  }) => Promise<void>;
  onSettleIncoming: (requestId: string) => Promise<void>;
  onGoToUpiCheckout: () => void;
}

export const SplitGroupPanel: React.FC<Props> = ({
  activeUserName,
  splitState,
  onAddFriend,
  onCreateGroup,
  onToggleGroupAutoSplit,
  onDispatchSplit,
  onSettleIncoming,
  onGoToUpiCheckout,
}) => {
  const { friends, groups, sentSplits, incomingRequests } = splitState;

  // Add Friend form
  const [friendName, setFriendName] = useState<string>('');
  const [friendPhone, setFriendPhone] = useState<string>('');
  const [friendUpi, setFriendUpi] = useState<string>('');
  const [matchedAppUser, setMatchedAppUser] = useState<{
    name: string;
    upiHandle: string;
  } | null>(null);
  const [isSavingFriend, setIsSavingFriend] = useState<boolean>(false);

  // Create Group form
  const [groupName, setGroupName] = useState<string>('');
  const [selectedFriendIds, setSelectedFriendIds] = useState<string[]>(() =>
    friends.slice(0, 2).map((f) => f.id)
  );
  const [createAutoSplit, setCreateAutoSplit] = useState<boolean>(true);
  const [isCreatingGroup, setIsCreatingGroup] = useState<boolean>(false);

  // Quick manual split form
  const [quickMerchant, setQuickMerchant] = useState<string>('Dinner Bill');
  const [quickAmount, setQuickAmount] = useState<string>('300');
  const [quickGroupId, setQuickGroupId] = useState<string>(groups[0]?.id || '');
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!quickGroupId && groups[0]?.id) {
      setQuickGroupId(groups[0].id);
    }
  }, [groups, quickGroupId]);

  useEffect(() => {
    if (selectedFriendIds.length === 0 && friends.length > 0) {
      setSelectedFriendIds(friends.slice(0, 2).map((f) => f.id));
    }
  }, [friends, selectedFriendIds.length]);

  // Live lookup when adding friend's phone number
  useEffect(() => {
    const digits = friendPhone.replace(/\D/g, '').slice(-10);
    if (digits.length < 10) {
      setMatchedAppUser(null);
      return;
    }
    let cancelled = false;
    const t = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/db/lookup-mobile?phone=${encodeURIComponent(digits)}`);
        if (!cancelled && res.ok) {
          const data = await res.json();
          if (data.found) {
            setMatchedAppUser({ name: data.name, upiHandle: data.upiHandle });
            if (!friendName.trim()) setFriendName(data.name);
            if (!friendUpi.trim()) setFriendUpi(data.upiHandle);
          } else {
            setMatchedAppUser(null);
          }
        }
      } catch {
        if (!cancelled) setMatchedAppUser(null);
      }
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [friendPhone, friendName, friendUpi]);

  const activeAutoGroup = groups.find((g) => g.autoSplit) || null;
  const pendingIncoming = incomingRequests.filter((r) => r.status === 'Pending');

  const handleAddFriendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!friendName.trim() && !matchedAppUser) return;
    setIsSavingFriend(true);
    await onAddFriend({
      name: friendName.trim() || matchedAppUser?.name || 'Friend',
      phone: friendPhone.trim(),
      upiHandle: friendUpi.trim() || undefined,
    });
    setFriendName('');
    setFriendPhone('');
    setFriendUpi('');
    setMatchedAppUser(null);
    setIsSavingFriend(false);
    setFeedbackBanner('Friend added & synced with KoshWealth Split directory!');
    window.setTimeout(() => setFeedbackBanner(null), 2600);
  };

  const handleCreateGroupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim() || selectedFriendIds.length === 0) return;
    setIsCreatingGroup(true);
    await onCreateGroup({
      name: groupName.trim(),
      friendIds: selectedFriendIds,
      autoSplit: createAutoSplit,
    });
    setGroupName('');
    setIsCreatingGroup(false);
    setFeedbackBanner(
      createAutoSplit
        ? 'Group created with Auto-Split ON! Every new payment will go to your friends’ apps.'
        : 'Split Group created!'
    );
    window.setTimeout(() => setFeedbackBanner(null), 3200);
  };

  const handleQuickSplitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.round(Number(quickAmount));
    if (!amt || amt <= 0) return;
    await onDispatchSplit({
      groupId: quickGroupId || groups[0]?.id || null,
      merchant: quickMerchant.trim() || 'Shared Expense',
      totalAmount: amt,
    });
    setFeedbackBanner(`Split ₹${amt} pushed directly to every member’s KoshWealth app!`);
    window.setTimeout(() => setFeedbackBanner(null), 3200);
  };

  return (
    <div className="space-y-5">
      {/* Feedback Toast */}
      {feedbackBanner && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl bg-emerald-600 text-white px-4 py-3 text-xs font-bold flex items-center gap-2 shadow-md"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedbackBanner}</span>
        </motion.div>
      )}

      {/* Top Auto-Split Status Hero */}
      <motion.div
        variants={fadeUpCardVariants}
        initial="hidden"
        animate="visible"
        className="rounded-[22px] bg-gradient-to-r from-[#0F172A] via-[#003a9b] to-[#0055c4] p-5 text-white shadow-[0_14px_34px_-14px_rgba(0,41,112,0.5)] flex flex-wrap items-center justify-between gap-4"
      >
        <div className="space-y-1 max-w-xl">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-200">
            <Split className="h-3 w-3 text-[#10B981]" />
            Friend Split &amp; Auto-Group Engine
          </div>
          <h3 className="text-lg font-extrabold">
            {activeAutoGroup
              ? `Auto-Split Active: ${activeAutoGroup.name} (${activeAutoGroup.friendIds.length + 1} ways)`
              : 'Add Friends, Create a Group & Auto-Split Payments'}
          </h3>
          <p className="text-xs text-emerald-100/85">
            {activeAutoGroup
              ? `Every UPI payment ${activeUserName} makes is automatically divided (${activeAutoGroup.friendIds.length + 1} ways) and sent directly to each friend’s KoshWealth app inbox.`
              : 'Enable Auto-Split on any group below so every payment you make automatically goes to your friends’ app, or tap "Split this Payment" on any receipt.'}
          </p>
        </div>

        <motion.button
          {...buttonMotionProps}
          type="button"
          onClick={onGoToUpiCheckout}
          className="rounded-xl bg-[#10B981] hover:bg-[#059669] text-[#0F172A] px-4 py-2.5 text-xs font-extrabold flex items-center gap-1.5 shadow-sm cursor-pointer"
        >
          <Zap className="h-3.5 w-3.5" />
          Pay with Auto-Split
        </motion.button>
      </motion.div>

      {/* Incoming Split Requests Received from Friends' Apps */}
      {incomingRequests.length > 0 && (
        <div className="rounded-[22px] bg-white border-2 border-amber-200 p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <BellRing className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-sm font-extrabold text-[#0F172A]">
                  Incoming Split Requests to {activeUserName}&apos;s App
                </h4>
                <p className="text-[11px] text-slate-500">
                  Splits sent automatically from your friends&apos; groups ({pendingIncoming.length}{' '}
                  pending)
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {incomingRequests.map((req) => (
              <div
                key={req.id}
                className="rounded-2xl bg-[#F6F5F0] border border-slate-200/80 p-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[#0F172A] truncate">
                    {req.senderName} split ₹{req.totalAmount} ({req.merchant})
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    Group: {req.groupName} • {req.timestampLabel}
                  </p>
                </div>
                {req.status === 'Pending' ? (
                  <motion.button
                    {...buttonMotionProps}
                    type="button"
                    onClick={() => void onSettleIncoming(req.id)}
                    className="shrink-0 rounded-xl bg-[#0F172A] hover:bg-[#064E3B] text-white px-3 py-1.5 text-[11px] font-extrabold tabular-nums cursor-pointer"
                  >
                    Pay ₹{req.shareAmount}
                  </motion.button>
                ) : (
                  <span className="shrink-0 rounded-full bg-emerald-100 text-emerald-700 px-2.5 py-1 text-[10px] font-extrabold">
                    Paid ₹{req.shareAmount} ✓
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main 2-Column Workspace: Groups & Friends | Create & Dispatch */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Groups List + Add Friend */}
        <div className="lg:col-span-6 space-y-5">
          {/* Saved Groups with Auto-Split Switch */}
          <div className="rounded-[22px] bg-white border border-slate-200/85 p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#10B981]" />
                <h4 className="text-sm font-extrabold text-[#0F172A]">
                  Your Split Groups ({groups.length})
                </h4>
              </div>
              <span className="text-[10px] font-bold text-slate-400">
                Toggle Auto-Split to sync every bill
              </span>
            </div>

            {groups.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                No groups yet. Create your first group on the right.
              </p>
            ) : (
              <div className="space-y-2.5">
                {groups.map((grp) => {
                  const members = friends.filter((f) => grp.friendIds.includes(f.id));
                  return (
                    <div
                      key={grp.id}
                      className={`rounded-2xl p-3 border transition-colors ${
                        grp.autoSplit
                          ? 'bg-emerald-50/70 border-[#10B981]'
                          : 'bg-[#F6F5F0] border-slate-200/80'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-xs font-extrabold text-[#0F172A]">{grp.name}</p>
                            {grp.autoSplit && (
                              <span className="rounded-full bg-[#10B981] text-[#0F172A] px-2 py-0.5 text-[9px] font-extrabold uppercase">
                                Auto-Split ON
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            You + {members.map((m) => m.name).join(', ') || 'No members'} (
                            {members.length + 1} ways)
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => void onToggleGroupAutoSplit(grp.id, !grp.autoSplit)}
                          className={`rounded-xl px-2.5 py-1.5 text-[10px] font-extrabold border cursor-pointer transition-colors ${
                            grp.autoSplit
                              ? 'bg-[#0F172A] text-white border-[#0F172A]'
                              : 'bg-white text-[#0F172A] border-slate-300 hover:border-[#10B981]'
                          }`}
                        >
                          {grp.autoSplit ? 'Turn OFF' : 'Enable Auto-Split'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Add Friend Form & Directory */}
          <div className="rounded-[22px] bg-white border border-slate-200/85 p-4 shadow-sm space-y-3">
            <div className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-[#10B981]" />
              <h4 className="text-sm font-extrabold text-[#0F172A]">
                Add Friend ({friends.length})
              </h4>
            </div>

            <form onSubmit={handleAddFriendSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                placeholder="Friend 10-digit Mobile"
                value={friendPhone}
                onChange={(e) => setFriendPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                className="rounded-xl border border-slate-200 bg-[#F6F5F0] px-3 py-2 text-xs font-mono font-bold text-slate-900 focus:border-[#10B981] focus:bg-white focus:outline-none"
              />
              <input
                type="text"
                placeholder="Friend Name (e.g. Rohan)"
                value={friendName}
                onChange={(e) => setFriendName(e.target.value)}
                className="rounded-xl border border-slate-200 bg-[#F6F5F0] px-3 py-2 text-xs font-semibold text-slate-900 focus:border-[#10B981] focus:bg-white focus:outline-none"
              />
              <input
                type="text"
                placeholder="UPI ID (auto-filled if optional)"
                value={friendUpi}
                onChange={(e) => setFriendUpi(e.target.value)}
                className="sm:col-span-2 rounded-xl border border-slate-200 bg-[#F6F5F0] px-3 py-2 text-xs font-mono text-slate-900 focus:border-[#10B981] focus:bg-white focus:outline-none"
              />

              {matchedAppUser && (
                <div className="sm:col-span-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-[11px] font-bold text-emerald-800 flex items-center gap-1.5">
                  <Smartphone className="h-3.5 w-3.5" />
                  <span>
                    Found on KoshWealth: {matchedAppUser.name} ({matchedAppUser.upiHandle}) — splits
                    go straight to their app!
                  </span>
                </div>
              )}

              <motion.button
                {...buttonMotionProps}
                type="submit"
                disabled={isSavingFriend || (!friendName.trim() && !matchedAppUser)}
                className="sm:col-span-2 rounded-xl bg-[#0F172A] hover:bg-[#064E3B] text-white py-2 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5 text-[#10B981]" />
                {isSavingFriend ? 'Adding Friend...' : 'Add Friend'}
              </motion.button>
            </form>

            {/* Saved Friends Chips */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {friends.map((f) => (
                <div
                  key={f.id}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#F6F5F0] border border-slate-200 px-2.5 py-1 text-[11px]"
                >
                  <span className="font-extrabold text-[#0F172A]">{f.name}</span>
                  <span className="text-slate-400 font-mono text-[10px]">{f.upiHandle}</span>
                  {f.linkedUserId && (
                    <span className="rounded-full bg-emerald-100 text-emerald-700 px-1.5 py-0.5 text-[9px] font-extrabold">
                      App Linked
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Create Group + Quick Dispatch + Dispatched History */}
        <div className="lg:col-span-6 space-y-5">
          {/* Create Split Group */}
          <form
            onSubmit={handleCreateGroupSubmit}
            className="rounded-[22px] bg-white border border-slate-200/85 p-4 shadow-sm space-y-3"
          >
            <h4 className="text-sm font-extrabold text-[#0F172A]">Create Split Group</h4>
            <input
              type="text"
              placeholder="Group Name (e.g. Goa Trip / Office Chai)"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-[#F6F5F0] px-3 py-2 text-xs font-semibold text-slate-900 focus:border-[#10B981] focus:bg-white focus:outline-none"
            />

            <div className="space-y-1.5">
              <p className="text-[11px] font-bold text-slate-500">Select Friends to Include</p>
              <div className="flex flex-wrap gap-1.5">
                {friends.map((f) => {
                  const selected = selectedFriendIds.includes(f.id);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() =>
                        setSelectedFriendIds((prev) =>
                          prev.includes(f.id) ? prev.filter((id) => id !== f.id) : [...prev, f.id]
                        )
                      }
                      className={`rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#0F172A] text-white border-[#0F172A]'
                          : 'bg-[#F6F5F0] text-slate-600 border-slate-200'
                      }`}
                    >
                      {selected ? '✓ ' : '+ '}
                      {f.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex items-center gap-2 rounded-xl bg-emerald-50/70 border border-emerald-200 px-3 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={createAutoSplit}
                onChange={(e) => setCreateAutoSplit(e.target.checked)}
                className="accent-[#0F172A] h-4 w-4"
              />
              <span className="text-[11px] font-bold text-[#0F172A]">
                Auto-split every payment I make with this group &amp; push to friends&apos; app
              </span>
            </label>

            <motion.button
              {...buttonMotionProps}
              type="submit"
              disabled={isCreatingGroup || !groupName.trim() || selectedFriendIds.length === 0}
              className="w-full rounded-xl bg-[#10B981] hover:bg-[#059669] text-[#0F172A] py-2.5 text-xs font-extrabold cursor-pointer disabled:opacity-50"
            >
              {isCreatingGroup ? 'Creating Group...' : 'Create Group'}
            </motion.button>
          </form>

          {/* Instant Manual Split Dispatch */}
          <form
            onSubmit={handleQuickSplitSubmit}
            className="rounded-[22px] bg-white border border-slate-200/85 p-4 shadow-sm space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-extrabold text-[#0F172A]">
                Send Instant Split to Friend App
              </h4>
              <Send className="h-3.5 w-3.5 text-[#10B981]" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select
                value={quickGroupId}
                onChange={(e) => setQuickGroupId(e.target.value)}
                className="col-span-3 sm:col-span-1 rounded-xl border border-slate-200 bg-[#F6F5F0] px-2.5 py-2 text-xs font-bold text-[#0F172A]"
              >
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Merchant / Reason"
                value={quickMerchant}
                onChange={(e) => setQuickMerchant(e.target.value)}
                className="col-span-2 sm:col-span-1 rounded-xl border border-slate-200 bg-[#F6F5F0] px-2.5 py-2 text-xs font-semibold text-slate-900"
              />
              <input
                type="number"
                min={1}
                placeholder="₹ Amount"
                value={quickAmount}
                onChange={(e) => setQuickAmount(e.target.value)}
                className="col-span-1 rounded-xl border border-slate-200 bg-[#F6F5F0] px-2.5 py-2 text-xs font-extrabold text-slate-900 tabular-nums"
              />
            </div>
            <motion.button
              {...buttonMotionProps}
              type="submit"
              disabled={groups.length === 0}
              className="w-full rounded-xl bg-[#0F172A] text-white py-2 text-xs font-extrabold cursor-pointer disabled:opacity-50"
            >
              Split &amp; Push to Friends&apos; KoshWealth App
            </motion.button>
          </form>

          {/* Dispatched Split Log */}
          <div className="rounded-[22px] bg-white border border-slate-200/85 p-4 shadow-sm space-y-2.5">
            <h4 className="text-sm font-extrabold text-[#0F172A]">
              Sent to Friends&apos; Apps ({sentSplits.length})
            </h4>
            {sentSplits.length === 0 ? (
              <p className="text-xs text-slate-400 py-3 text-center">
                No bills split yet. Enable Auto-Split on a group or tap &ldquo;Split this
                Payment&rdquo; after paying!
              </p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {sentSplits.map((bill) => (
                  <div
                    key={bill.id}
                    className="rounded-2xl bg-[#F6F5F0] border border-slate-200/75 p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-extrabold text-[#0F172A]">
                        {bill.merchant} • {bill.groupName}
                      </span>
                      <span className="font-extrabold text-slate-800 tabular-nums">
                        Total ₹{bill.totalAmount} (₹{bill.perPersonAmount}/each)
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {bill.shares.map((s) => (
                        <span
                          key={`${bill.id}-${s.friendId}`}
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            s.status === 'Paid'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {s.name}: ₹{s.amount} ({s.status === 'Paid' ? 'Paid ✓' : 'In Friend App'})
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
