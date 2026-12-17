import { DailySpendItem, StockHolding, StockSymbol, UpiMerchantPreset } from '../types';

export const UPI_PRESETS: UpiMerchantPreset[] = [
  {
    id: 'asha-tiffins',
    merchant: 'Asha Tiffins, Bengaluru',
    upiId: 'ashatiffinsblr@okaxis',
    category: 'Food & Tea',
    billAmount: 183,
    roundUpAmount: 17,
    emoji: '☕',
  },
  {
    id: 'kirana',
    merchant: 'Sri Lakshmi Kirana',
    upiId: 'lakshmikiranablr@ybl',
    category: 'Groceries',
    billAmount: 242,
    roundUpAmount: 8,
    emoji: '🛒',
  },
  {
    id: 'uber',
    merchant: 'Uber Auto Rides',
    upiId: 'uberindia@paytm',
    category: 'Commute',
    billAmount: 165,
    roundUpAmount: 35,
    emoji: '🛺',
  },
  {
    id: 'swiggy',
    merchant: 'Swiggy Food Order',
    upiId: 'swiggyupi@icici',
    category: 'Food & Tea',
    billAmount: 310,
    roundUpAmount: 40,
    emoji: '🍲',
  },
];

export const SEVEN_DAY_UPI_SWEEPS: {
  day: string;
  merchant: string;
  category: DailySpendItem['category'];
  billAmount: number;
  roundUpAmount: number;
}[] = [
  { day: 'Mon', merchant: 'Namma Metro Top-up', category: 'Commute', billAmount: 88, roundUpAmount: 12 },
  { day: 'Tue', merchant: 'Asha Tiffins, Bengaluru', category: 'Food & Tea', billAmount: 172, roundUpAmount: 28 },
  { day: 'Wed', merchant: 'Sri Lakshmi Kirana', category: 'Groceries', billAmount: 141, roundUpAmount: 9 },
  { day: 'Thu', merchant: 'Swiggy Dinner Bowl', category: 'Food & Tea', billAmount: 255, roundUpAmount: 45 },
  { day: 'Fri', merchant: 'Third Wave Coffee', category: 'Food & Tea', billAmount: 183, roundUpAmount: 17 },
  { day: 'Sat', merchant: 'Uber Auto Indiranagar', category: 'Commute', billAmount: 165, roundUpAmount: 35 },
  { day: 'Sun', merchant: 'Zepto Fresh Basket', category: 'Groceries', billAmount: 378, roundUpAmount: 22 },
];

export const INITIAL_DAILY_SPENDS: DailySpendItem[] = [
  { id: 'sp-1', title: 'Morning Filter Coffee & Idli', category: 'Food & Tea', amount: 145, dateLabel: 'Today' },
  { id: 'sp-2', title: 'Metro & Auto Commute', category: 'Commute', amount: 190, dateLabel: 'Today' },
  { id: 'sp-3', title: 'Fresh Vegetables & Milk', category: 'Groceries', amount: 320, dateLabel: 'Today' },
];

export const INITIAL_TRADER_WATCHLIST: StockSymbol[] = [
  {
    symbol: 'NIFTYBEES',
    name: 'Nippon India Nifty 50 ETF',
    sector: 'Index ETF',
    price: 274.85,
    changePct: 0.64,
    sparkline: [271.2, 272.0, 271.8, 273.1, 273.9, 274.4, 274.85],
  },
  {
    symbol: 'GOLDBEES',
    name: 'Nippon India Gold ETF',
    sector: 'Commodity ETF',
    price: 68.4,
    changePct: 0.82,
    sparkline: [67.4, 67.6, 67.8, 67.9, 68.1, 68.25, 68.4],
  },
  {
    symbol: 'RELIANCE',
    name: 'Reliance Industries Ltd',
    sector: 'Energy & Digital',
    price: 1294.5,
    changePct: 1.18,
    sparkline: [1274, 1279, 1282, 1280, 1288, 1291, 1294.5],
  },
  {
    symbol: 'TCS',
    name: 'Tata Consultancy Services',
    sector: 'IT Services',
    price: 4162.2,
    changePct: -0.42,
    sparkline: [4188, 4181, 4175, 4178, 4169, 4165, 4162.2],
  },
  {
    symbol: 'HDFCBANK',
    name: 'HDFC Bank Ltd',
    sector: 'Banking',
    price: 1784.6,
    changePct: 0.91,
    sparkline: [1764, 1768, 1771, 1775, 1779, 1782, 1784.6],
  },
  {
    symbol: 'INFY',
    name: 'Infosys Ltd',
    sector: 'IT Services',
    price: 1892.3,
    changePct: 0.35,
    sparkline: [1882, 1884, 1886, 1885, 1889, 1891, 1892.3],
  },
];

export const INITIAL_STOCK_HOLDINGS: StockHolding[] = [
  { symbol: 'NIFTYBEES', qty: 12, avgPrice: 268.5 },
  { symbol: 'GOLDBEES', qty: 45, avgPrice: 66.2 },
  { symbol: 'HDFCBANK', qty: 3, avgPrice: 1740.0 },
];

export const INITIAL_PORTFOLIO = {
  principal: 4350,
  profit: 500,
  monthlyGain: 142,
  goldLiquidValue: 3880, // 80% of 4850
  equityValue: 970, // 20% of 4850
  baseCalmGainToday: 34,
};

export const QUICK_FEAR_PROMPTS: Record<'en' | 'hinglish' | 'kn', string[]> = {
  en: [
    'Is my money safe like an FD?',
    'Why did the market drop today?',
    'Can I withdraw anytime without penalty?',
    'How does AI adjust my Gold & Equity split?',
  ],
  hinglish: [
    'Kya mera paisa Bank FD jaisa safe hai?',
    'Aaj market kyun gira?',
    'Kya main bina penalty kabhi bhi withdraw kar sakta hoon?',
    'AI mera Gold aur Equity split kaise adjust karta hai?',
  ],
  kn: [
    'ಬ್ಯಾಂಕ್ FD ಯಂತೆ ನನ್ನ ಹಣ ಸುರಕ್ಷಿತವೇ?',
    'ಇಂದು ಮಾರುಕಟ್ಟೆ ಏಕೆ ಕುಸಿದಿದೆ?',
    'ದಂಡವಿಲ್ಲದೆ ಯಾವಾಗ ಬೇಕಾದರೂ ಹಣ ಪಡೆಯಬಹುದೇ?',
    'AI ನನ್ನ ಚಿನ್ನ ಮತ್ತು ಇಕ್ವಿಟಿ ಪಾಲನ್ನು ಹೇಗೆ ಬದಲಾಯಿಸುತ್ತದೆ?',
  ],
};
