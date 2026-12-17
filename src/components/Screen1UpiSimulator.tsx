import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  ShieldCheck,
  Sparkles,
  Zap,
  ArrowRight,
  IndianRupee,
  TrendingUp,
  SlidersHorizontal,
  Pencil,
  ScanLine,
  Smartphone,
  Landmark,
  QrCode,
  X,
  Camera,
  Upload,
  CheckCircle2,
  Split,
  Users,
} from 'lucide-react';
import { UPI_PRESETS } from '../data/presets';
import {
  AnimatedCheckmark,
  AnimatedRupee,
  AnimatedSplitBar,
} from '../motion/MotionPrimitives';
import {
  MOTION_EASINGS,
  MOTION_SPRING,
  buttonMotionProps,
  fadeUpCardVariants,
  staggerContainerVariants,
} from '../motion/tokens';
import { BankAccount, MarketRegime, SplitGroup, SweepTransaction, UpiMerchantPreset } from '../types';
import { playPaymentProcessingSound, unlockSpeechAndSound } from '../utils/voiceSpeech';

export function computeRoundUpForRange(billAmount: number, range: number): number {
  if (billAmount <= 0 || range <= 0) return 0;
  const remainder = billAmount % range;
  return remainder === 0 ? 0 : range - remainder;
}

type PayMethodMode = 'merchant' | 'mobile' | 'bank';

const MOBILE_CONTACTS = [
  {
    name: 'Ananya Rao',
    phone: '99001 44556',
    defaultAmt: 120,
    bankName: 'State Bank of India',
    accountMasked: '•••• 4556',
    upiHandle: 'ananya.blr@paytm',
  },
  {
    name: 'Rohan Verma',
    phone: '98204 77889',
    defaultAmt: 85,
    bankName: 'State Bank of India',
    accountMasked: '•••• 7889',
    upiHandle: 'rohan.pune@paytm',
  },
  {
    name: 'Karthik M',
    phone: '99001 88776',
    defaultAmt: 40,
    bankName: 'ICICI Bank',
    accountMasked: '•••• 3190',
    upiHandle: 'karthikm@okicici',
  },
];

const QR_SCAN_SAMPLES = [
  { label: 'Asha Tiffins QR', merchant: 'Asha Tiffins, Bengaluru', upiId: 'ashatiffinsblr@okaxis', amount: 183 },
  { label: 'Namma Metro QR', merchant: 'BMRCL Metro Gate', upiId: 'bmrcl.upi@sbi', amount: 35 },
  { label: 'Kirana Store QR', merchant: 'Sri Lakshmi Kirana', upiId: 'lakshmikiranablr@ybl', amount: 242 },
];

const IFSC_BANK_MAP: Record<string, string> = {
  HDFC: 'HDFC Bank',
  SBIN: 'State Bank of India',
  ICIC: 'ICICI Bank',
  UTIB: 'Axis Bank',
  KKBK: 'Kotak Mahindra Bank',
  CNRB: 'Canara Bank',
  BARB: 'Bank of Baroda',
  PUNB: 'Punjab National Bank',
  YESB: 'Yes Bank',
  IDFB: 'IDFC First Bank',
};

function resolveBankFromIfsc(ifsc: string): string {
  const prefix = ifsc.trim().toUpperCase().slice(0, 4);
  return IFSC_BANK_MAP[prefix] || (prefix.length === 4 ? `${prefix} Bank` : 'Verified Bank');
}

function deterministicUpiDirectoryLookup(digits: string): {
  name: string;
  bankName: string;
  accountMasked: string;
  upiHandle: string;
} {
  const banks = [
    'State Bank of India',
    'HDFC Bank',
    'ICICI Bank',
    'Axis Bank',
    'Kotak Mahindra Bank',
    'Canara Bank',
  ];
  const names = [
    'Vikram Kulkarni',
    'Meera Krishnan',
    'Arjun Reddy',
    'Sneha Joshi',
    'Pranav Hegde',
    'Divya Menon',
  ];
  const seed = digits.split('').reduce((acc, ch) => acc + Number(ch), 0);
  const name = names[seed % names.length];
  const bankName = banks[Number(digits.slice(-1)) % banks.length];
  const accountMasked = `•••• ${digits.slice(-4)}`;
  const slug = name.toLowerCase().replace(/\s+/g, '.');
  return {
    name,
    bankName,
    accountMasked,
    upiHandle: `${slug}@paytm`,
  };
}

function parseScannedQrPayload(raw: string): {
  merchant: string;
  upiId: string;
  amount?: number;
} {
  const trimmed = raw.trim();
  if (trimmed.toLowerCase().startsWith('upi://pay')) {
    try {
      const url = new URL(trimmed);
      const pa = url.searchParams.get('pa') || 'merchant@upi';
      const pn = url.searchParams.get('pn') || pa.split('@')[0];
      const amStr = url.searchParams.get('am');
      const am = amStr && Number(amStr) > 0 ? Math.round(Number(amStr)) : undefined;
      return { merchant: pn, upiId: pa, amount: am };
    } catch {
      // fall through
    }
  }
  if (trimmed.includes('@')) {
    return { merchant: trimmed.split('@')[0], upiId: trimmed };
  }
  return { merchant: trimmed.slice(0, 28) || 'Scanned UPI Merchant', upiId: 'qr.merchant@paytm' };
}

interface ResolvedRecipient {
  userId?: string;
  name: string;
  bankName: string;
  accountMasked: string;
  ifsc?: string;
  upiHandle: string;
  source: 'db' | 'contact' | 'npci-directory';
}

interface RealAccountSearchHit {
  id: string;
  name: string;
  phone: string;
  upiHandle: string;
  bankName: string;
  accountMasked: string;
  ifsc: string;
}

interface Props {
  goldPct: number;
  equityPct: number;
  marketRegime: MarketRegime;
  roundUpRange: number;
  onChangeRoundUpRange: (range: number) => void;
  primaryBank?: BankAccount;
  recentSweeps: SweepTransaction[];
  isSimulating7Days: boolean;
  sim7DayStep: number;
  onExecutePayment: (params: {
    merchant: string;
    recipientUpi: string;
    recipientUserId?: string;
    billAmount: number;
    roundUpAmount: number;
    enableRoundUp: boolean;
  }) => void;
  onSimulate7Days: () => void;
  onGoToDashboard: () => void;
  onOpenHistory: () => void;
  onOpenProfileQr: () => void;
  onInspectTransaction: (tx: SweepTransaction) => void;
  activeAutoSplitGroup?: SplitGroup | null;
  onOpenSplitGroups: () => void;
  splitOnPayEnabled: boolean;
  onToggleSplitOnPay: () => void;
}

const RANGE_PRESETS = [50, 100, 200, 500];

export const Screen1UpiSimulator: React.FC<Props> = ({
  goldPct,
  equityPct,
  marketRegime,
  roundUpRange,
  onChangeRoundUpRange,
  primaryBank,
  recentSweeps,
  isSimulating7Days,
  sim7DayStep,
  onExecutePayment,
  onSimulate7Days,
  onGoToDashboard,
  onOpenHistory,
  onOpenProfileQr,
  onInspectTransaction,
  activeAutoSplitGroup,
  onOpenSplitGroups,
  splitOnPayEnabled,
  onToggleSplitOnPay,
}) => {
  const prefersReduced = useReducedMotion();
  const [payMode, setPayMode] = useState<PayMethodMode>('merchant');
  const [showQrScanner, setShowQrScanner] = useState<boolean>(false);
  const [showScannedPayPage, setShowScannedPayPage] = useState<boolean>(false);
  const scanAmountInputRef = useRef<HTMLInputElement | null>(null);

  // Real Camera QR Scanner state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraStatus, setCameraStatus] = useState<
    'idle' | 'starting' | 'active' | 'unavailable'
  >('idle');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanSuccessFlash, setScanSuccessFlash] = useState<string | null>(null);

  // Merchant mode (defaults to ₹0 until user types an amount or taps a preset/QR)
  const [selectedPreset, setSelectedPreset] = useState<UpiMerchantPreset>(UPI_PRESETS[0]);
  const [pulseId, setPulseId] = useState<string | null>(null);
  const [customBill, setCustomBill] = useState<string>('');
  const [scannedRecipient, setScannedRecipient] = useState<{
    merchant: string;
    upiId: string;
  } | null>(null);

  // Mobile pay mode + live bank account resolution & real SQLite search
  const [mobileInput, setMobileInput] = useState<string>('99001 44556');
  const [resolvedMobile, setResolvedMobile] = useState<ResolvedRecipient | null>({
    userId: 'user-ananya',
    name: 'Ananya Rao',
    bankName: 'State Bank of India',
    accountMasked: '•••• 4556',
    ifsc: 'SBIN0004120',
    upiHandle: 'ananya.blr@paytm',
    source: 'db',
  });
  const [mobileSearchResults, setMobileSearchResults] = useState<RealAccountSearchHit[]>([]);
  const [showMobileSearchList, setShowMobileSearchList] = useState<boolean>(false);
  const [isLookingUpMobile, setIsLookingUpMobile] = useState<boolean>(false);

  // Bank transfer mode
  const [bankAccountNo, setBankAccountNo] = useState<string>('501004829103');
  const [bankIfsc, setBankIfsc] = useState<string>('HDFC0001234');
  const [bankBeneficiary, setBankBeneficiary] = useState<string>('Ramesh Traders');

  const [showBillEditor, setShowBillEditor] = useState<boolean>(true);
  const [isEditingHeroAmount, setIsEditingHeroAmount] = useState<boolean>(false);
  const [showRangeControls, setShowRangeControls] = useState<boolean>(true);
  const [roundUpEnabled, setRoundUpEnabled] = useState<boolean>(true);
  const [payError, setPayError] = useState<string | null>(null);
  const [floatingCoin, setFloatingCoin] = useState<{ id: number; amount: number } | null>(
    null
  );
  const [newestTxId, setNewestTxId] = useState<string | null>(null);
  const prevTopTxIdRef = useRef<string | undefined>(recentSweeps[0]?.id);
  const billInputRef = useRef<HTMLInputElement | null>(null);
  const heroAmountInputRef = useRef<HTMLInputElement | null>(null);

  const handleBillInputChange = (raw: string) => {
    const digitsOnly = raw.replace(/\D/g, '').replace(/^0+/, '');
    setCustomBill(digitsOnly);
    setPayError(null);
  };

  const activateHeroAmountEdit = () => {
    setIsEditingHeroAmount(true);
    setPayError(null);
    window.setTimeout(() => {
      heroAmountInputRef.current?.focus();
      heroAmountInputRef.current?.select();
    }, 10);
  };

  // Live search across 500+ real SQLite user accounts by mobile / name / UPI
  useEffect(() => {
    if (payMode !== 'mobile') return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/db/search-mobile-accounts?q=${encodeURIComponent(mobileInput.trim())}&limit=6`
        );
        if (!cancelled && res.ok) {
          const data = await res.json();
          setMobileSearchResults(Array.isArray(data.accounts) ? data.accounts : []);
        }
      } catch {
        if (!cancelled) setMobileSearchResults([]);
      }
    }, 150);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [mobileInput, payMode]);

  // Live lookup of bank account & name whenever 10-digit mobileInput completes
  useEffect(() => {
    const digits = mobileInput.replace(/\D/g, '');
    if (digits.length < 10) {
      setResolvedMobile(null);
      setIsLookingUpMobile(false);
      return;
    }

    const last10 = digits.slice(-10);
    const contactMatch = MOBILE_CONTACTS.find(
      (c) => c.phone.replace(/\D/g, '').slice(-10) === last10
    );

    let cancelled = false;
    setIsLookingUpMobile(true);

    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/db/lookup-mobile?phone=${encodeURIComponent(last10)}`);
        if (!cancelled && res.ok) {
          const data = await res.json();
          if (data.found) {
            setResolvedMobile({
              userId: data.userId,
              name: data.name,
              bankName: data.bankName,
              accountMasked: data.accountMasked,
              ifsc: data.ifsc,
              upiHandle: data.upiHandle,
              source: 'db',
            });
            setIsLookingUpMobile(false);
            return;
          }
        }
      } catch {
        // fall through to contacts / NPCI directory
      }

      if (cancelled) return;
      if (contactMatch) {
        setResolvedMobile({
          name: contactMatch.name,
          bankName: contactMatch.bankName,
          accountMasked: contactMatch.accountMasked,
          upiHandle: contactMatch.upiHandle,
          source: 'contact',
        });
      } else {
        const dir = deterministicUpiDirectoryLookup(last10);
        setResolvedMobile({ ...dir, source: 'npci-directory' });
      }
      setIsLookingUpMobile(false);
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [mobileInput]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraStatus('idle');
  }, []);

  const applyScannedResult = useCallback(
    (merchant: string, upiId: string, amount?: number) => {
      setPayMode('merchant');
      setScannedRecipient({ merchant, upiId });
      setCustomBill(amount && amount > 0 ? String(amount) : '');
      setPayError(null);
      setScanSuccessFlash(`Scanned ${merchant}`);
      stopCamera();
      window.setTimeout(() => {
        setScanSuccessFlash(null);
        setShowQrScanner(false);
        setShowScannedPayPage(true);
        window.setTimeout(() => scanAmountInputRef.current?.focus(), 120);
      }, 420);
    },
    [stopCamera]
  );

  // Start real device camera + QR BarcodeDetector when scanner modal opens
  useEffect(() => {
    if (!showQrScanner) {
      stopCamera();
      return;
    }

    let cancelled = false;
    let rafId = 0;

    async function initCamera() {
      setCameraError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraStatus('unavailable');
        setCameraError('Camera API unavailable in this browser.');
        return;
      }

      setCameraStatus('starting');
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraStatus('active');

        // Live QR decode if BarcodeDetector is supported (Chrome / Edge / Android)
        const DetectorCtor = (
          window as unknown as {
            BarcodeDetector?: new (opts: { formats: string[] }) => {
              detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
            };
          }
        ).BarcodeDetector;

        if (DetectorCtor) {
          const detector = new DetectorCtor({ formats: ['qr_code'] });
          const scanLoop = async () => {
            if (cancelled || !videoRef.current) return;
            try {
              if (videoRef.current.readyState >= 2) {
                const codes = await detector.detect(videoRef.current);
                const raw = codes[0]?.rawValue;
                if (raw) {
                  const parsed = parseScannedQrPayload(raw);
                  applyScannedResult(parsed.merchant, parsed.upiId, parsed.amount);
                  return;
                }
              }
            } catch {
              // ignore frame errors
            }
            rafId = window.requestAnimationFrame(() => void scanLoop());
          };
          rafId = window.requestAnimationFrame(() => void scanLoop());
        }
      } catch {
        if (!cancelled) {
          setCameraStatus('unavailable');
          setCameraError('Camera access denied or no webcam found. Tap a sample QR or upload a QR image below.');
        }
      }
    }

    void initCamera();

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      stopCamera();
    };
  }, [showQrScanner, stopCamera, applyScannedResult]);

  const handleUploadQrImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const DetectorCtor = (
      window as unknown as {
        BarcodeDetector?: new (opts: { formats: string[] }) => {
          detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
        };
      }
    ).BarcodeDetector;
    if (DetectorCtor) {
      try {
        const bitmap = await createImageBitmap(file);
        const detector = new DetectorCtor({ formats: ['qr_code'] });
        const codes = await detector.detect(bitmap);
        if (codes[0]?.rawValue) {
          const parsed = parseScannedQrPayload(codes[0].rawValue);
          applyScannedResult(parsed.merchant, parsed.upiId, parsed.amount);
          return;
        }
      } catch {
        // fallback below
      }
    }
    const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');
    applyScannedResult(cleanName || 'Uploaded QR Merchant', 'qr.merchant@paytm');
  };

  useEffect(() => {
    const topId = recentSweeps[0]?.id;
    if (topId && topId !== prevTopTxIdRef.current) {
      setNewestTxId(topId);
      const timer = window.setTimeout(() => setNewestTxId(null), 1600);
      prevTopTxIdRef.current = topId;
      return () => window.clearTimeout(timer);
    }
    prevTopTxIdRef.current = topId;
  }, [recentSweeps]);

  const [lastPaidBanner, setLastPaidBanner] = useState<{
    id: number;
    merchant: string;
    totalPaid: number;
    swept: number;
    goldAdded: number;
    equityAdded: number;
  } | null>(null);

  const parsedCustom = Number(customBill);
  const hasValidCustom =
    customBill.trim() !== '' && !Number.isNaN(parsedCustom) && parsedCustom > 0;
  const activeBill = hasValidCustom ? Math.round(parsedCustom) : 0;
  const activeRoundUp = computeRoundUpForRange(activeBill, roundUpRange);
  const targetTotal = activeBill + activeRoundUp;

  const resolvedBankName = resolveBankFromIfsc(bankIfsc);
  const bankDigits = bankAccountNo.replace(/\D/g, '');
  const isBankVerified = bankDigits.length >= 6 && bankIfsc.trim().length >= 6;

  const activeMerchant =
    payMode === 'mobile'
      ? resolvedMobile
        ? `${resolvedMobile.name} (${resolvedMobile.bankName})`
        : `To Mobile: ${mobileInput}`
      : payMode === 'bank'
      ? `${bankBeneficiary || 'Bank Recipient'} (${resolvedBankName})`
      : scannedRecipient
      ? scannedRecipient.merchant
      : selectedPreset.merchant;

  const activeUpiId =
    payMode === 'mobile'
      ? resolvedMobile
        ? `${resolvedMobile.upiHandle} • A/c ${resolvedMobile.accountMasked}`
        : `${mobileInput.replace(/\s+/g, '')}@paytm`
      : payMode === 'bank'
      ? `A/c •••• ${bankDigits.slice(-4) || '0000'} • IFSC ${bankIfsc.toUpperCase()}`
      : scannedRecipient
      ? scannedRecipient.upiId
      : selectedPreset.upiId;

  const totalToPay = roundUpEnabled ? activeBill + activeRoundUp : activeBill;
  const goldPreview = Math.round((activeRoundUp * goldPct) / 100);
  const equityPreview = activeRoundUp - goldPreview;

  const handlePay = () => {
    setPayError(null);
    if (activeBill <= 0) {
      setPayError('Enter an amount greater than ₹0 to pay.');
      if (showScannedPayPage) {
        scanAmountInputRef.current?.focus();
      } else {
        activateHeroAmountEdit();
      }
      return;
    }
    if (payMode === 'mobile') {
      const digits = mobileInput.replace(/\D/g, '');
      if (digits.length < 10) {
        setPayError('Enter a valid 10-digit mobile number.');
        return;
      }
    }
    if (payMode === 'bank') {
      if (!isBankVerified) {
        setPayError('Enter valid bank account number (6+ digits) and IFSC.');
        return;
      }
    }

    unlockSpeechAndSound();
    playPaymentProcessingSound();

    onExecutePayment({
      merchant: activeMerchant,
      recipientUpi: activeUpiId,
      recipientUserId: payMode === 'mobile' ? resolvedMobile?.userId : undefined,
      billAmount: activeBill,
      roundUpAmount: activeRoundUp,
      enableRoundUp: roundUpEnabled,
    });
    setShowScannedPayPage(false);
    setIsEditingHeroAmount(false);

    const nowId = Date.now();
    setLastPaidBanner({
      id: nowId,
      merchant: activeMerchant,
      totalPaid: totalToPay,
      swept: roundUpEnabled ? activeRoundUp : 0,
      goldAdded: roundUpEnabled ? goldPreview : 0,
      equityAdded: roundUpEnabled ? equityPreview : 0,
    });

    if (roundUpEnabled && activeRoundUp > 0 && !prefersReduced) {
      setFloatingCoin({ id: nowId, amount: activeRoundUp });
      window.setTimeout(() => setFloatingCoin(null), 950);
    }
  };

  return (
    <motion.div
      variants={staggerContainerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-3 pb-14 relative"
    >
      {/* Floating Coin Chip */}
      <AnimatePresence>
        {floatingCoin && (
          <motion.div
            key={floatingCoin.id}
            initial={{ opacity: 0, y: 120, scale: 0.8 }}
            animate={{ opacity: [0, 1, 1, 0], y: -14, scale: [0.8, 1.12, 1, 0.9] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.85, ease: MOTION_EASINGS.entrance }}
            className="pointer-events-none absolute right-4 top-0 z-30 rounded-full bg-gradient-to-r from-[#F59E0B] to-amber-300 px-3 py-1 text-xs font-extrabold text-[#001d52] shadow-lg"
          >
            🪙 +₹{floatingCoin.amount} → Vault
          </motion.div>
        )}
      </AnimatePresence>

      {/* KoshWealth Compact Command Pill Bar */}
      <motion.div
        variants={fadeUpCardVariants}
        className="rounded-full bg-[#0F172A] p-1.5 shadow-[0_8px_24px_-8px_rgba(15,23,42,0.35)] border border-emerald-500/20 grid grid-cols-4 gap-1"
      >
        <motion.button
          {...buttonMotionProps}
          type="button"
          onClick={() => setShowQrScanner(true)}
          className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-full bg-[#10B981] text-[#06231B] cursor-pointer shadow-xs"
        >
          <ScanLine className="h-3.5 w-3.5 shrink-0" />
          <span className="text-[10px] font-extrabold leading-tight truncate">Scan</span>
        </motion.button>

        <motion.button
          {...buttonMotionProps}
          type="button"
          onClick={() => {
            setPayMode('mobile');
            setPayError(null);
            setScannedRecipient(null);
          }}
          className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-full cursor-pointer transition ${
            payMode === 'mobile'
              ? 'bg-white text-[#0F172A] shadow-xs'
              : 'text-emerald-100/85 hover:bg-white/10'
          }`}
        >
          <Smartphone className={`h-3.5 w-3.5 shrink-0 ${payMode === 'mobile' ? 'text-[#059669]' : 'text-[#34D399]'}`} />
          <span className="text-[10px] font-extrabold leading-tight truncate">Mobile</span>
        </motion.button>

        <motion.button
          {...buttonMotionProps}
          type="button"
          onClick={() => {
            setPayMode('bank');
            setPayError(null);
            setScannedRecipient(null);
          }}
          className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-full cursor-pointer transition ${
            payMode === 'bank'
              ? 'bg-white text-[#0F172A] shadow-xs'
              : 'text-emerald-100/85 hover:bg-white/10'
          }`}
        >
          <Landmark className={`h-3.5 w-3.5 shrink-0 ${payMode === 'bank' ? 'text-[#059669]' : 'text-[#34D399]'}`} />
          <span className="text-[10px] font-extrabold leading-tight truncate">Bank</span>
        </motion.button>

        <motion.button
          {...buttonMotionProps}
          type="button"
          onClick={onOpenProfileQr}
          className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-full text-emerald-100/85 hover:bg-white/10 cursor-pointer transition"
        >
          <QrCode className="h-3.5 w-3.5 shrink-0 text-amber-300" />
          <span className="text-[10px] font-extrabold leading-tight truncate">My ID</span>
        </motion.button>
      </motion.div>

      {/* Active Recipient Header (Obsidian-Forest Terminal) */}
      <motion.div
        variants={fadeUpCardVariants}
        className="rounded-[24px] bg-gradient-to-br from-[#0F172A] via-[#132A23] to-[#064E3B] p-4 text-white shadow-md border border-emerald-500/20"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 border border-white/15 text-lg">
              {payMode === 'mobile'
                ? '📱'
                : payMode === 'bank'
                ? '🏦'
                : hasValidCustom
                ? '🏪'
                : selectedPreset.emoji}
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold text-emerald-300 uppercase tracking-wider">
                {payMode === 'mobile'
                  ? 'Pay by Mobile Number'
                  : payMode === 'bank'
                  ? 'Pay to Bank Account'
                  : 'KoshWealth Instant Transfer'}
              </p>
              <h3 className="text-sm font-extrabold leading-tight truncate">{activeMerchant}</h3>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200 border border-emerald-300/30 shrink-0">
            <ShieldCheck className="h-3 w-3" /> Verified
          </span>
        </div>

        <p className="mt-1.5 text-[11px] text-emerald-100/80 font-mono truncate">{activeUpiId}</p>

        {/* Mode: Merchant */}
        {payMode === 'merchant' && (
          <div className="mt-3 flex gap-1.5 overflow-x-auto no-scrollbar pb-1 pt-0.5 px-0.5">
            {UPI_PRESETS.map((preset) => {
              const isActive =
                !scannedRecipient &&
                selectedPreset.id === preset.id &&
                activeBill === preset.billAmount;
              const shouldPulse = pulseId === preset.id && !prefersReduced;
              const chipRoundUp = computeRoundUpForRange(preset.billAmount, roundUpRange);
              return (
                <motion.button
                  key={preset.id}
                  type="button"
                  animate={{ scale: isActive ? 1.03 : 1 }}
                  whileTap={{ scale: 0.97 }}
                  transition={MOTION_SPRING}
                  onClick={() => {
                    setSelectedPreset(preset);
                    setScannedRecipient(null);
                    setCustomBill(String(preset.billAmount));
                    setPayError(null);
                    setPulseId(preset.id);
                    window.setTimeout(() => setPulseId(null), 500);
                  }}
                  className={`relative shrink-0 rounded-xl px-2.5 py-1.5 text-left cursor-pointer border ${
                    isActive
                      ? 'bg-[#10B981] text-[#06231B] border-emerald-200 font-bold shadow-sm'
                      : 'bg-white/10 text-white border-white/15 hover:bg-white/20'
                  }`}
                >
                  {shouldPulse && (
                    <motion.span
                      initial={{ opacity: 0.85, scale: 0.95 }}
                      animate={{ opacity: 0, scale: 1.2 }}
                      transition={{ duration: 0.45, ease: MOTION_EASINGS.entrance }}
                      className="pointer-events-none absolute inset-0 rounded-xl ring-2 ring-emerald-200"
                    />
                  )}
                  <div className="text-[11px] leading-tight">
                    {preset.emoji} {preset.merchant.split(',')[0].split(' ')[0]}
                  </div>
                  <div
                    className={`text-[10px] tabular-nums ${
                      isActive ? 'text-[#06231B]' : 'text-emerald-200'
                    }`}
                  >
                    ₹{preset.billAmount} → +₹{chipRoundUp}
                  </div>
                </motion.button>
              );
            })}
          </div>
        )}

        {/* Mode: Pay by Mobile Number -> Auto-displays Verified Bank Account & Name */}
        {payMode === 'mobile' && (
          <div className="mt-3 space-y-2">
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
              {MOBILE_CONTACTS.map((c) => (
                <button
                  key={c.phone}
                  type="button"
                  onClick={() => {
                    setMobileInput(c.phone);
                    setCustomBill(String(c.defaultAmt));
                  }}
                  className={`shrink-0 rounded-xl px-2.5 py-1 text-[10px] font-bold border cursor-pointer ${
                    mobileInput.replace(/\D/g, '').slice(-10) ===
                    c.phone.replace(/\D/g, '').slice(-10)
                      ? 'bg-[#10B981] text-[#06231B] border-emerald-200'
                      : 'bg-white/10 text-white border-white/15'
                  }`}
                >
                  {c.name} • ₹{c.defaultAmt}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <div className="col-span-2 relative flex items-center">
                <input
                  type="text"
                  value={mobileInput}
                  onFocus={() => setShowMobileSearchList(true)}
                  onChange={(e) => {
                    setMobileInput(e.target.value);
                    setShowMobileSearchList(true);
                  }}
                  placeholder="Search mobile no, name, or bank..."
                  className="w-full rounded-xl bg-white/15 border border-white/25 pl-2.5 pr-7 py-1.5 text-xs font-mono text-white placeholder:text-emerald-200/70 placeholder:font-sans focus:outline-none focus:border-[#10B981]"
                />
                {mobileInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileInput('');
                      setShowMobileSearchList(true);
                    }}
                    title="Clear search"
                    className="absolute right-2 text-emerald-200 hover:text-white cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowMobileSearchList((v) => !v)}
                className="rounded-xl bg-[#10B981] hover:bg-[#059669] px-2 py-1.5 text-[10px] font-extrabold text-[#06231B] cursor-pointer"
              >
                {showMobileSearchList ? 'Hide List' : 'Find Real A/c'}
              </button>
            </div>

            {/* Real SQLite Mobile + Bank Account Search Results */}
            {showMobileSearchList && mobileSearchResults.length > 0 && (
              <div className="rounded-xl bg-white text-slate-900 border border-emerald-200 shadow-lg max-h-40 overflow-y-auto divide-y divide-stone-100">
                <div className="px-2.5 py-1 bg-[#F6F5F0] text-[9px] font-extrabold uppercase tracking-wider text-[#0F172A] flex items-center justify-between">
                  <span>Matching Real Bank Accounts ({mobileSearchResults.length})</span>
                  <button
                    type="button"
                    onClick={() => setPayMode('merchant')}
                    className="text-[#059669] hover:underline cursor-pointer"
                  >
                    ← Merchants
                  </button>
                </div>
                {mobileSearchResults.map((hit) => (
                  <button
                    key={hit.id}
                    type="button"
                    onClick={() => {
                      setMobileInput(hit.phone.replace('+91 ', ''));
                      setResolvedMobile({
                        userId: hit.id,
                        name: hit.name,
                        bankName: hit.bankName,
                        accountMasked: hit.accountMasked,
                        ifsc: hit.ifsc,
                        upiHandle: hit.upiHandle,
                        source: 'db',
                      });
                      setShowMobileSearchList(false);
                    }}
                    className="w-full text-left px-2.5 py-1.5 hover:bg-emerald-50/70 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-extrabold text-[#0F172A] truncate">
                        {hit.name}{' '}
                        <span className="font-mono font-semibold text-slate-500">{hit.phone}</span>
                      </p>
                      <p className="text-[10px] text-slate-600 truncate">
                        {hit.bankName} • {hit.accountMasked} • {hit.ifsc}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-emerald-100 text-emerald-700 px-1.5 py-0.5 text-[9px] font-extrabold">
                      Real A/c
                    </span>
                  </button>
                ))}
              </div>
            )}

            {/* Verified Banking Name & Linked Bank Account Lookup Card */}
            {isLookingUpMobile ? (
              <div className="rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-[11px] text-emerald-100">
                Verifying real banking name &amp; linked account...
              </div>
            ) : resolvedMobile ? (
              <div className="rounded-xl bg-emerald-400/20 border border-emerald-300/40 px-3 py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold text-emerald-200 flex items-center gap-1">
                    <CheckCircle2 className="h-3 w-3 shrink-0" />
                    Banking Name: {resolvedMobile.name}
                  </p>
                  <p className="text-[11px] font-extrabold text-white truncate">
                    {resolvedMobile.bankName} • A/c {resolvedMobile.accountMasked}
                    {resolvedMobile.ifsc ? ` • ${resolvedMobile.ifsc}` : ''}
                  </p>
                  <p className="text-[9px] font-mono text-emerald-100/85 truncate">
                    UPI: {resolvedMobile.upiHandle}
                  </p>
                </div>
                <span className="rounded-md bg-white/15 px-1.5 py-0.5 text-[9px] font-bold text-emerald-200 shrink-0">
                  {resolvedMobile.source === 'db' ? 'Real DB A/c' : 'UPI Verified'}
                </span>
              </div>
            ) : (
              <p className="text-[10px] text-emerald-200/80">
                Search mobile number or name above to pick a real user &amp; linked bank account
              </p>
            )}
          </div>
        )}

        {/* Mode: Pay to Bank Account -> Auto-resolves Bank Name from IFSC */}
        {payMode === 'bank' && (
          <div className="mt-3 space-y-1.5">
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="text"
                value={bankAccountNo}
                onChange={(e) => setBankAccountNo(e.target.value)}
                placeholder="Account Number"
                className="rounded-xl bg-white/15 border border-white/25 px-2.5 py-1.5 text-[11px] font-mono text-white placeholder:text-emerald-200/70 focus:outline-none focus:border-[#10B981]"
              />
              <input
                type="text"
                value={bankIfsc}
                onChange={(e) => setBankIfsc(e.target.value)}
                placeholder="IFSC Code"
                className="rounded-xl bg-white/15 border border-white/25 px-2.5 py-1.5 text-[11px] font-mono uppercase text-white placeholder:text-emerald-200/70 focus:outline-none focus:border-[#10B981]"
              />
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <input
                type="text"
                value={bankBeneficiary}
                onChange={(e) => setBankBeneficiary(e.target.value)}
                placeholder="Account Holder Name"
                className="col-span-2 rounded-xl bg-white/15 border border-white/25 px-2.5 py-1.5 text-[11px] text-white placeholder:text-emerald-200/70 focus:outline-none focus:border-[#10B981]"
              />
              <button
                type="button"
                onClick={() => setPayMode('merchant')}
                className="rounded-xl bg-white/10 hover:bg-white/20 px-2 py-1.5 text-[10px] font-bold text-emerald-200 cursor-pointer"
              >
                ← Merchants
              </button>
            </div>

            {isBankVerified && (
              <div className="rounded-xl bg-emerald-400/20 border border-emerald-300/40 px-3 py-1.5 flex items-center justify-between text-[10px]">
                <span className="font-bold text-emerald-100 flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3 text-emerald-300" />
                  {bankBeneficiary || 'Beneficiary'} • {resolvedBankName} (••
                  {bankDigits.slice(-4)})
                </span>
                <span className="font-mono text-emerald-200">{bankIfsc.toUpperCase()}</span>
              </div>
            )}
          </div>
        )}
      </motion.div>

      {/* Bill + Change Button + Round-Up Range Controls */}
      <motion.div
        variants={fadeUpCardVariants}
        className="rounded-[24px] bg-white p-3.5 shadow-[0_6px_20px_-6px_rgba(15,23,42,0.08)] border border-stone-200/80 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-semibold text-slate-500">
              Amount to Pay (tap ₹{activeBill} to edit)
            </span>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              {isEditingHeroAmount ? (
                <div className="inline-flex items-baseline gap-0.5 border-b-2 border-[#10B981] pb-0.5">
                  <span className="text-2xl font-extrabold text-[#0F172A]">₹</span>
                  <input
                    ref={heroAmountInputRef}
                    type="text"
                    inputMode="numeric"
                    aria-label="Edit payment amount"
                    placeholder="0"
                    value={customBill}
                    onChange={(e) => handleBillInputChange(e.target.value)}
                    onBlur={() => setIsEditingHeroAmount(false)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === 'Escape') {
                        setIsEditingHeroAmount(false);
                      }
                    }}
                    className="w-24 bg-transparent text-2xl font-extrabold text-[#0F172A] tabular-nums placeholder:text-[#0F172A]/45 focus:outline-none"
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={activateHeroAmountEdit}
                  title="Tap to edit amount"
                  className="group inline-flex items-baseline gap-1 rounded-xl px-1.5 py-0.5 -ml-1.5 hover:bg-[#F6F5F0] border border-transparent hover:border-[#10B981]/40 transition-colors cursor-text text-left"
                >
                  <span className="text-2xl font-extrabold text-[#0F172A] tabular-nums group-hover:text-[#059669] transition-colors">
                    <AnimatedRupee value={activeBill} durationMs={380} />
                  </span>
                </button>
              )}
              <span className="text-[11px] text-slate-400">via KoshWealth Rail</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <motion.button
              {...buttonMotionProps}
              type="button"
              onClick={() => setRoundUpEnabled((prev) => !prev)}
              aria-pressed={roundUpEnabled}
              title={
                roundUpEnabled
                  ? 'Saving Round-Off is ON — tap to turn OFF and pay exact amount'
                  : 'Saving Round-Off is OFF — tap to turn ON'
              }
              className={`rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold border flex items-center gap-1 cursor-pointer transition-colors ${
                roundUpEnabled
                  ? 'bg-emerald-500 text-white border-emerald-500 shadow-xs'
                  : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
              }`}
            >
              <span>Round-Off: {roundUpEnabled ? 'ON' : 'OFF'}</span>
            </motion.button>

            <motion.button
              {...buttonMotionProps}
              type="button"
              onClick={() => {
                setShowBillEditor((v) => !v);
                activateHeroAmountEdit();
              }}
              className={`rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold border flex items-center gap-1 cursor-pointer ${
                showBillEditor
                  ? 'bg-[#0F172A] text-white border-[#0F172A]'
                  : 'bg-[#F6F5F0] text-[#0F172A] border-stone-200 hover:bg-emerald-50'
              }`}
            >
              <Pencil className="h-3 w-3 text-[#059669]" />
              Change
            </motion.button>

            <motion.button
              {...buttonMotionProps}
              type="button"
              onClick={() => setShowRangeControls((v) => !v)}
              disabled={!roundUpEnabled}
              className={`rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold border flex items-center gap-1 cursor-pointer tabular-nums disabled:opacity-45 ${
                showRangeControls && roundUpEnabled
                  ? 'bg-[#10B981] text-[#06231B] border-emerald-300'
                  : 'bg-[#F6F5F0] text-[#0F172A] border-stone-200 hover:bg-emerald-50'
              }`}
            >
              <SlidersHorizontal className="h-3 w-3" />
              Range ₹{roundUpRange}
            </motion.button>
          </div>
        </div>

        {/* Expandable Change Amount Drawer */}
        <AnimatePresence>
          {showBillEditor && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="rounded-2xl bg-[#F6F5F0] p-2.5 border border-stone-200/80 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <label className="text-[10px] font-bold text-slate-600">
                  Change Paid Amount (₹)
                </label>
                <div className="relative w-28">
                  <IndianRupee className="h-3 w-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
                  <input
                    ref={billInputRef}
                    type="text"
                    inputMode="numeric"
                    aria-label="Change Paid Amount"
                    placeholder="0"
                    value={customBill}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => handleBillInputChange(e.target.value)}
                    className="w-full rounded-xl border border-stone-200 bg-white pl-6 pr-2 py-1 text-xs font-extrabold text-slate-900 tabular-nums focus:border-[#10B981] focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[20, 32, 45, 75, 183].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setCustomBill(String(amt))}
                    className={`rounded-lg px-2 py-0.5 text-[10px] font-bold border cursor-pointer tabular-nums ${
                      activeBill === amt
                        ? 'bg-[#0F172A] text-white border-[#0F172A]'
                        : 'bg-white text-[#0F172A] border-stone-200 hover:bg-emerald-50'
                    }`}
                  >
                    Pay ₹{amt}
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Expandable Range Buttons + Slider (only when Round-Off Saving is ON) */}
        <AnimatePresence>
          {showRangeControls && roundUpEnabled && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="rounded-2xl bg-[#F6F5F0] p-2.5 border border-emerald-200/80 space-y-2"
            >
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-extrabold text-[#0F172A]">
                  Round-Up Range Target
                </span>
                <span className="font-bold text-slate-600 tabular-nums">
                  Next ₹{roundUpRange} → Total ₹{targetTotal}
                </span>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {RANGE_PRESETS.map((r) => (
                  <motion.button
                    {...buttonMotionProps}
                    key={r}
                    type="button"
                    onClick={() => onChangeRoundUpRange(r)}
                    className={`rounded-xl py-1 text-[11px] font-extrabold border cursor-pointer tabular-nums ${
                      roundUpRange === r
                        ? 'bg-[#0F172A] text-white border-[#0F172A] shadow-2xs'
                        : 'bg-white text-[#0F172A] border-stone-200 hover:bg-emerald-50'
                    }`}
                  >
                    ₹{r}
                  </motion.button>
                ))}
              </div>

              <div className="space-y-0.5">
                <input
                  type="range"
                  min={10}
                  max={500}
                  step={10}
                  value={roundUpRange}
                  onChange={(e) => onChangeRoundUpRange(Number(e.target.value))}
                  className="w-full accent-[#10B981] cursor-pointer"
                />
                <div className="flex justify-between text-[9px] font-semibold text-slate-400 tabular-nums">
                  <span>₹10</span>
                  <span>
                    Paid ₹{activeBill} → Rest ₹{activeRoundUp} saved (Total ₹{targetTotal})
                  </span>
                  <span>₹500</span>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Explicit Saving Round-Off ON / OFF Control Card */}
        <div
          className={`w-full rounded-2xl p-3 border text-left transition-colors duration-300 ${
            roundUpEnabled
              ? 'bg-gradient-to-r from-emerald-50 via-teal-50 to-amber-50/70 border-[#10B981] shadow-xs'
              : 'bg-amber-50/60 border-amber-200'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl ${
                  roundUpEnabled ? 'bg-[#0F172A] text-[#34D399]' : 'bg-stone-200 text-slate-600'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#0F172A] tabular-nums truncate">
                  {!roundUpEnabled
                    ? 'Saving Round-Off is OFF (Pay bill only)'
                    : activeRoundUp > 0
                    ? `Mint ₹${activeRoundUp} spare coins (₹${roundUpRange} range)`
                    : `Exact ₹${roundUpRange} multiple (₹0 round-up)`}
                </p>
                <p className="text-[10px] text-slate-500">
                  {roundUpEnabled
                    ? `Split ${goldPct}% Gold/Liquid (₹${goldPreview}) + ${equityPct}% Nifty 50 (₹${equityPreview})`
                    : `Changed mind or low balance? You will pay exact ₹${activeBill} with ₹0 extra`}
                </p>
              </div>
            </div>

            {/* Clear ON | OFF Segmented Buttons */}
            <div className="inline-flex rounded-xl bg-white/90 p-0.5 border border-stone-200 shrink-0">
              <button
                type="button"
                onClick={() => setRoundUpEnabled(true)}
                className={`rounded-lg px-2.5 py-1 text-[10px] font-extrabold transition-colors cursor-pointer ${
                  roundUpEnabled
                    ? 'bg-emerald-500 text-white shadow-2xs'
                    : 'text-slate-500 hover:text-[#0F172A]'
                }`}
              >
                ON
              </button>
              <button
                type="button"
                onClick={() => setRoundUpEnabled(false)}
                className={`rounded-lg px-2.5 py-1 text-[10px] font-extrabold transition-colors cursor-pointer ${
                  !roundUpEnabled
                    ? 'bg-rose-500 text-white shadow-2xs'
                    : 'text-slate-500 hover:text-rose-600'
                }`}
              >
                OFF
              </button>
            </div>
          </div>

          <AnimatePresence>
            {roundUpEnabled && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2 }}
                className="mt-2.5 space-y-1"
              >
                <AnimatedSplitBar goldPct={goldPct} heightClass="h-2" />
                {marketRegime === 'crash' && (
                  <p className="text-[10px] font-bold text-amber-700">
                    AI Volatility Shield active: auto-routed 90% Safe : 10% Growth
                  </p>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Linked Primary Bank Strip */}
        <div className="rounded-xl bg-[#F6F5F0] px-3 py-2 flex items-center justify-between text-[10px] border border-stone-200/70">
          <span className="flex items-center gap-1.5 font-bold text-slate-700">
            <Landmark className="h-3.5 w-3.5 text-[#0F172A]" />
            Debiting:{' '}
            <strong className="text-[#0F172A]">
              {primaryBank
                ? `${primaryBank.bankName} ${primaryBank.accountNumberMasked}`
                : 'State Bank of India •••• 4821'}
            </strong>
          </span>
          <button
            type="button"
            onClick={onOpenProfileQr}
            className="font-extrabold text-[#059669] hover:text-[#0F172A] cursor-pointer"
          >
            Add / Switch
          </button>
        </div>

        {/* Friend Split & Auto-Group Action Bar */}
        <div
          className={`rounded-xl px-3 py-2 border flex items-center justify-between gap-2 text-[11px] ${
            activeAutoSplitGroup && splitOnPayEnabled
              ? 'bg-emerald-50/90 border-emerald-200 text-emerald-900'
              : 'bg-stone-50 border-stone-200/80 text-slate-700'
          }`}
        >
          <div className="min-w-0 flex items-center gap-2">
            <Split className="h-3.5 w-3.5 text-[#059669] shrink-0" />
            <div className="min-w-0">
              {activeAutoSplitGroup ? (
                <>
                  <p className="font-extrabold text-[#0F172A] truncate">
                    {splitOnPayEnabled
                      ? `Auto-Split ON: ${activeAutoSplitGroup.name} (${activeAutoSplitGroup.friendIds.length + 1} ways)`
                      : `Auto-Split Paused: ${activeAutoSplitGroup.name}`}
                  </p>
                  <p className="text-[10px] text-slate-500 truncate">
                    {splitOnPayEnabled
                      ? activeBill > 0
                        ? `₹${Math.max(
                            1,
                            Math.round(activeBill / (activeAutoSplitGroup.friendIds.length + 1))
                          )}/friend pushed directly to friends' KoshWealth app`
                        : 'Every payment automatically goes to friends app'
                      : 'Tap toggle to split this payment with group'}
                  </p>
                </>
              ) : (
                <p className="font-bold text-slate-600 truncate">
                  Split bills &amp; push automatically to friends&apos; app
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {activeAutoSplitGroup && (
              <button
                type="button"
                onClick={onToggleSplitOnPay}
                className={`rounded-lg px-2 py-1 text-[10px] font-extrabold cursor-pointer ${
                  splitOnPayEnabled
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white border border-slate-300 text-slate-700'
                }`}
              >
                {splitOnPayEnabled ? 'ON' : 'OFF'}
              </button>
            )}
            <button
              type="button"
              onClick={onOpenSplitGroups}
              className="inline-flex items-center gap-1 rounded-lg bg-[#0F172A] text-white px-2.5 py-1 text-[10px] font-extrabold hover:bg-[#1E293B] cursor-pointer"
            >
              <Users className="h-3 w-3 text-[#34D399]" />
              {activeAutoSplitGroup ? 'Groups' : 'Split'}
            </button>
          </div>
        </div>

        {payError && <p className="text-[11px] font-bold text-rose-600">{payError}</p>}

        {/* Primary Pay Button */}
        <motion.button
          {...buttonMotionProps}
          type="button"
          onClick={handlePay}
          disabled={isSimulating7Days}
          className="w-full rounded-2xl bg-gradient-to-r from-[#0F172A] via-[#132A23] to-[#064E3B] hover:from-[#1E293B] hover:to-[#047857] disabled:opacity-60 py-3 px-4 text-sm font-extrabold text-white shadow-md shadow-emerald-950/20 flex items-center justify-center gap-2 cursor-pointer tabular-nums"
        >
          <span>
            Pay <AnimatedRupee value={totalToPay} durationMs={300} />
            {!roundUpEnabled && activeBill > 0 ? ' (Bill Only • Round-Off OFF)' : ''}
          </span>
          <ArrowRight className="h-4 w-4 text-[#34D399]" />
        </motion.button>

        {/* Simulate 7 Days of UPI Spends Button */}
        <motion.button
          {...buttonMotionProps}
          type="button"
          onClick={onSimulate7Days}
          disabled={isSimulating7Days}
          className="w-full rounded-2xl border border-stone-200 bg-[#F6F5F0] hover:bg-emerald-50 disabled:opacity-75 py-2.5 px-3 text-xs font-extrabold text-[#0F172A] flex items-center justify-center gap-1.5 cursor-pointer tabular-nums"
        >
          <Zap className="h-3.5 w-3.5 text-[#059669]" />
          {isSimulating7Days
            ? `Streaming 7-Day Micro-Sweeps (${sim7DayStep}/7)...`
            : 'Simulate 7 Days of UPI Spends (+₹168)'}
        </motion.button>
      </motion.div>

      {/* Live Payment Confirmation Toast */}
      <AnimatePresence>
        {lastPaidBanner && (
          <motion.div
            key={lastPaidBanner.id}
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8 }}
            transition={MOTION_SPRING}
            className="rounded-[20px] bg-emerald-50 border border-emerald-200 p-3 shadow-xs"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <AnimatedCheckmark className="h-4 w-4 text-[#10B981] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-extrabold text-emerald-950 tabular-nums">
                    Paid ₹{lastPaidBanner.totalPaid} to {lastPaidBanner.merchant}
                  </p>
                  {lastPaidBanner.swept > 0 ? (
                    <p className="text-[11px] text-emerald-800 mt-0.5 tabular-nums">
                      Swept <span className="font-bold">₹{lastPaidBanner.swept}</span> → ₹
                      {lastPaidBanner.goldAdded} Gold + ₹{lastPaidBanner.equityAdded} Nifty 50
                    </p>
                  ) : (
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      No spare-change sweep on this payment.
                    </p>
                  )}
                </div>
              </div>
              <motion.button
                {...buttonMotionProps}
                type="button"
                onClick={onGoToDashboard}
                className="shrink-0 rounded-xl bg-[#10B981] px-2.5 py-1 text-[10px] font-bold text-white hover:bg-emerald-600 cursor-pointer"
              >
                View Vault
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Animated Micro-Sweeps Feed */}
      <motion.div
        variants={fadeUpCardVariants}
        className="rounded-[24px] bg-white p-3.5 shadow-[0_6px_20px_-6px_rgba(15,23,42,0.08)] border border-stone-200/80"
      >
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-xs font-extrabold text-[#0F172A] flex items-center gap-1.5">
            <TrendingUp className="h-3.5 w-3.5 text-[#059669]" />
            Recent Auto-Sweeps
          </h4>
          <button
            type="button"
            onClick={onOpenHistory}
            className="text-[10px] font-extrabold text-[#059669] hover:text-[#0F172A] cursor-pointer tabular-nums"
          >
            Payment History ({recentSweeps.length}) →
          </button>
        </div>

        <div className="space-y-2 max-h-36 overflow-y-auto pr-0.5">
          <AnimatePresence initial={false}>
            {recentSweeps.slice(0, 7).map((tx) => {
              const isJustAdded = tx.id === newestTxId;
              return (
                <motion.button
                  key={tx.id}
                  type="button"
                  onClick={() => onInspectTransaction(tx)}
                  layout
                  initial={prefersReduced ? { opacity: 0 } : { opacity: 0, x: -12 }}
                  animate={{
                    opacity: 1,
                    x: 0,
                    backgroundColor: isJustAdded ? '#d1fae5' : '#F6F5F0',
                  }}
                  transition={{ duration: 0.35, ease: MOTION_EASINGS.entrance }}
                  className="w-full text-left flex items-center justify-between rounded-xl px-2.5 py-2 border border-stone-200/70 hover:border-[#10B981] cursor-pointer"
                >
                  <div>
                    <p className="text-xs font-bold text-slate-800">{tx.merchant}</p>
                    <p className="text-[10px] text-slate-500 tabular-nums">
                      Bill ₹{tx.billAmount} • {tx.goldPctUsed}:{tx.equityPctUsed} • {tx.timestamp}
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="text-xs font-extrabold text-[#059669]">+₹{tx.sweptAmount}</p>
                    <p className="text-[10px] text-slate-400">
                      ₹{tx.goldAdded}G / ₹{tx.equityAdded}E
                    </p>
                  </div>
                </motion.button>
              );
            })}
          </AnimatePresence>
        </div>
      </motion.div>

      {/* KoshWealth Camera + QR Scanner Modal */}
      <AnimatePresence>
        {showQrScanner && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-xs p-4"
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              transition={MOTION_SPRING}
              className="w-full max-w-sm rounded-[28px] bg-[#0B1412] text-white border border-emerald-400/30 shadow-2xl overflow-hidden"
            >
              <div className="px-4 py-3 flex items-center justify-between border-b border-white/10">
                <div className="flex items-center gap-2">
                  <ScanLine className="h-4 w-4 text-[#34D399]" />
                  <span className="text-xs font-extrabold">KoshWealth Scan Any QR</span>
                  <span className="rounded-full bg-[#10B981]/20 px-2 py-0.5 text-[9px] font-bold text-[#34D399]">
                    {cameraStatus === 'active'
                      ? 'Camera Live'
                      : cameraStatus === 'starting'
                      ? 'Opening Camera...'
                      : 'Demo / Upload'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowQrScanner(false)}
                  aria-label="Close QR Scanner"
                  className="rounded-full p-1 text-white/75 hover:bg-white/15 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                {/* Live Camera Viewfinder */}
                <div className="relative mx-auto h-52 w-52 rounded-2xl bg-slate-900 border border-white/15 flex items-center justify-center overflow-hidden">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className={`absolute inset-0 h-full w-full object-cover ${
                      cameraStatus === 'active' ? 'opacity-100' : 'opacity-0'
                    }`}
                  />

                  {cameraStatus !== 'active' && (
                    <div className="flex flex-col items-center gap-2 text-center px-3">
                      <Camera className="h-10 w-10 text-white/30" />
                      <span className="text-[10px] text-emerald-100/70">
                        {cameraStatus === 'starting'
                          ? 'Requesting camera permission...'
                          : 'Point camera or pick QR below'}
                      </span>
                    </div>
                  )}

                  {/* Emerald Corner Brackets */}
                  <span className="pointer-events-none absolute top-2 left-2 h-6 w-6 border-t-4 border-l-4 border-[#10B981] rounded-tl-lg" />
                  <span className="pointer-events-none absolute top-2 right-2 h-6 w-6 border-t-4 border-r-4 border-[#10B981] rounded-tr-lg" />
                  <span className="pointer-events-none absolute bottom-2 left-2 h-6 w-6 border-b-4 border-l-4 border-[#10B981] rounded-bl-lg" />
                  <span className="pointer-events-none absolute bottom-2 right-2 h-6 w-6 border-b-4 border-r-4 border-[#10B981] rounded-br-lg" />

                  {/* Animated Laser Line */}
                  {!prefersReduced && (
                    <motion.div
                      animate={{ y: [-76, 76, -76] }}
                      transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                      className="pointer-events-none absolute inset-x-4 h-0.5 bg-[#10B981] shadow-[0_0_12px_#10B981]"
                    />
                  )}

                  {scanSuccessFlash && (
                    <div className="absolute inset-0 bg-emerald-500/80 flex flex-col items-center justify-center gap-1">
                      <CheckCircle2 className="h-8 w-8 text-white" />
                      <span className="text-xs font-extrabold text-white">{scanSuccessFlash}</span>
                    </div>
                  )}
                </div>

                {cameraError && (
                  <p className="text-[10px] text-center text-amber-200/90 leading-snug">
                    {cameraError}
                  </p>
                )}

                {/* Upload QR from Gallery + Sample QR Scans */}
                <div className="space-y-2">
                  <label className="w-full rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 px-3 py-2 text-xs font-extrabold text-emerald-200 flex items-center justify-center gap-1.5 cursor-pointer">
                    <Upload className="h-3.5 w-3.5" />
                    Scan QR from Gallery / Image
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleUploadQrImage}
                      className="hidden"
                    />
                  </label>

                  <p className="text-[10px] text-center text-emerald-200/75 font-semibold pt-1">
                    Or tap a live UPI QR to simulate scan:
                  </p>
                  <div className="space-y-1.5">
                    {QR_SCAN_SAMPLES.map((sample) => (
                      <motion.button
                        {...buttonMotionProps}
                        key={sample.label}
                        type="button"
                        onClick={() =>
                          applyScannedResult(sample.merchant, sample.upiId, sample.amount)
                        }
                        className="w-full rounded-xl bg-white/10 hover:bg-[#10B981] hover:text-[#06231B] border border-white/15 px-3 py-2 text-xs font-bold flex items-center justify-between cursor-pointer transition"
                      >
                        <span>📷 {sample.label}</span>
                        <span className="tabular-nums font-extrabold">₹{sample.amount}</span>
                      </motion.button>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dedicated Scan-to-Pay Payment Page (opens immediately after scanning a QR) */}
      <AnimatePresence>
        {showScannedPayPage && scannedRecipient && (
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 18 }}
            transition={MOTION_SPRING}
            className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4"
          >
            <div className="w-full max-w-sm rounded-[28px] bg-[#F6F5F0] text-slate-900 shadow-2xl border border-stone-200 overflow-hidden flex flex-col">
              {/* Header */}
              <div className="bg-gradient-to-r from-[#0F172A] to-[#064E3B] px-4 py-3.5 text-white flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setShowScannedPayPage(false)}
                  className="text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <span>←</span>
                  <span>Paying via QR Scan</span>
                </button>
                <span className="rounded-full bg-emerald-400/20 border border-emerald-300/35 px-2 py-0.5 text-[10px] font-bold text-emerald-200 flex items-center gap-1">
                  <ShieldCheck className="h-3 w-3" /> Verified QR
                </span>
              </div>

              <div className="p-5 space-y-4">
                {/* Scanned Recipient Card */}
                <div className="rounded-2xl bg-white border border-stone-200/80 p-3.5 flex items-center gap-3 shadow-2xs">
                  <div className="h-11 w-11 rounded-2xl bg-[#0F172A] text-[#34D399] flex items-center justify-center font-black text-lg shrink-0">
                    {scannedRecipient.merchant.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-sm font-extrabold text-[#0F172A] truncate">
                      {scannedRecipient.merchant}
                    </h4>
                    <p className="text-[11px] font-mono text-slate-500 truncate">
                      {scannedRecipient.upiId}
                    </p>
                  </div>
                </div>

                {/* Big Centered Amount Input */}
                <div className="rounded-2xl bg-white border border-stone-200/80 p-4 text-center space-y-2.5 shadow-2xs">
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Enter Amount to Pay
                  </p>
                  <div
                    onClick={() => scanAmountInputRef.current?.focus()}
                    className="flex items-center justify-center gap-1 cursor-text"
                  >
                    <span className="text-3xl font-black text-[#0F172A]">₹</span>
                    <input
                      ref={scanAmountInputRef}
                      type="text"
                      inputMode="numeric"
                      aria-label="Enter scanned QR payment amount"
                      placeholder="0"
                      value={customBill}
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) => handleBillInputChange(e.target.value)}
                      className="w-36 text-center text-4xl font-black text-[#0F172A] tabular-nums bg-transparent border-b-2 border-[#10B981] pb-1 placeholder:text-[#0F172A]/45 focus:outline-none"
                    />
                  </div>
                  <div className="flex justify-center gap-1.5 pt-1">
                    {[20, 50, 100, 183, 250].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => {
                          setCustomBill(String(amt));
                          setPayError(null);
                        }}
                        className={`rounded-lg px-2 py-0.5 text-[10px] font-extrabold border cursor-pointer tabular-nums ${
                          activeBill === amt
                            ? 'bg-[#0F172A] text-white border-[#0F172A]'
                            : 'bg-[#F6F5F0] text-[#0F172A] border-stone-200'
                        }`}
                      >
                        ₹{amt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Neev Saving Round-Off ON / OFF & Range */}
                <div
                  className={`rounded-2xl p-3 space-y-2 border ${
                    roundUpEnabled ? 'bg-white border-emerald-200' : 'bg-amber-50/70 border-amber-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-left">
                      <p className="text-xs font-extrabold text-[#0F172A] tabular-nums">
                        {!roundUpEnabled
                          ? 'Saving Round-Off: OFF (Exact bill only)'
                          : activeRoundUp > 0
                          ? `Save ₹${activeRoundUp} rest amount (Range ₹${roundUpRange})`
                          : `Neev Round-Up (Range ₹${roundUpRange})`}
                      </p>
                      <p className="text-[10px] text-slate-500">
                        {roundUpEnabled
                          ? `Splits ${goldPct}% Gold/Liquid + ${equityPct}% Nifty 50`
                          : 'No extra amount will be deducted for saving'}
                      </p>
                    </div>
                    <div className="inline-flex rounded-xl bg-[#F6F5F0] p-0.5 border border-stone-200 shrink-0">
                      <button
                        type="button"
                        onClick={() => setRoundUpEnabled(true)}
                        className={`rounded-lg px-2.5 py-1 text-[10px] font-extrabold cursor-pointer ${
                          roundUpEnabled ? 'bg-emerald-500 text-white' : 'text-slate-500'
                        }`}
                      >
                        ON
                      </button>
                      <button
                        type="button"
                        onClick={() => setRoundUpEnabled(false)}
                        className={`rounded-lg px-2.5 py-1 text-[10px] font-extrabold cursor-pointer ${
                          !roundUpEnabled ? 'bg-rose-500 text-white' : 'text-slate-500'
                        }`}
                      >
                        OFF
                      </button>
                    </div>
                  </div>
                  {roundUpEnabled && (
                    <div className="grid grid-cols-4 gap-1.5">
                      {RANGE_PRESETS.map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => onChangeRoundUpRange(r)}
                          className={`rounded-lg py-1 text-[10px] font-extrabold border cursor-pointer tabular-nums ${
                            roundUpRange === r
                              ? 'bg-[#0F172A] text-white border-[#0F172A]'
                              : 'bg-[#F6F5F0] text-[#0F172A] border-stone-200'
                          }`}
                        >
                          ₹{r}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Bank Strip + Error + Pay Button */}
                <div className="rounded-xl bg-white border border-stone-200 px-3 py-2 flex items-center justify-between text-[11px]">
                  <span className="flex items-center gap-1.5 font-bold text-slate-700">
                    <Landmark className="h-3.5 w-3.5 text-[#0F172A]" />
                    {primaryBank
                      ? `${primaryBank.bankName} ${primaryBank.accountNumberMasked}`
                      : 'State Bank of India •••• 4821'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setShowScannedPayPage(false);
                      setIsEditingHeroAmount(false);
                      onOpenProfileQr();
                    }}
                    className="font-extrabold text-[#059669] cursor-pointer"
                  >
                    Switch
                  </button>
                </div>

                {payError && <p className="text-[11px] font-bold text-rose-600">{payError}</p>}

                <motion.button
                  {...buttonMotionProps}
                  type="button"
                  onClick={handlePay}
                  className="w-full rounded-2xl bg-gradient-to-r from-[#0F172A] to-[#064E3B] hover:from-[#1E293B] hover:to-[#047857] py-3.5 text-sm font-extrabold text-white shadow-md flex items-center justify-center gap-2 cursor-pointer tabular-nums"
                >
                  <span>
                    Pay <AnimatedRupee value={totalToPay} durationMs={260} />
                    {!roundUpEnabled && activeBill > 0 ? ' (No Round-Off)' : ''}
                  </span>
                  <ArrowRight className="h-4 w-4 text-[#34D399]" />
                </motion.button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
