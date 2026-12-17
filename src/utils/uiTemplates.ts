export type UiTemplateId = 'editorial' | 'noir' | 'swiss' | 'royal';

export interface UiTemplateMeta {
  id: UiTemplateId;
  name: string;
  tagline: string;
  badge: string;
  swatches: [string, string, string];
  heroGradient: string;
  accentBg: string;
  accentText: string;
  dockBg: string;
}

export const UI_TEMPLATE_STORAGE_KEY = 'koshwealth_ui_template';

export const UI_TEMPLATES: UiTemplateMeta[] = [
  {
    id: 'editorial',
    name: 'Obsidian Luxe',
    tagline: 'Signature emerald & obsidian wealth craft',
    badge: 'Signature',
    swatches: ['#0F172A', '#10B981', '#F6F5F0'],
    heroGradient: 'from-[#0F172A] via-[#132A23] to-[#064E3B]',
    accentBg: 'bg-[#10B981]',
    accentText: 'text-[#06231B]',
    dockBg: 'bg-[#0F172A]',
  },
  {
    id: 'noir',
    name: 'CRED Noir',
    tagline: 'Ultra-dark obsidian studio with neon mint glow',
    badge: 'Dark Mode',
    swatches: ['#070A0F', '#34D399', '#FBBF24'],
    heroGradient: 'from-[#090D16] via-[#0F172A] to-[#064E3B]',
    accentBg: 'bg-[#34D399]',
    accentText: 'text-[#06231B]',
    dockBg: 'bg-[#090D16]',
  },
  {
    id: 'swiss',
    name: 'Swiss Paper',
    tagline: 'Razor-sharp editorial monochrome & sage',
    badge: 'Minimal',
    swatches: ['#111827', '#059669', '#FAF8F4'],
    heroGradient: 'from-[#18181B] via-[#27272A] to-[#09090B]',
    accentBg: 'bg-[#059669]',
    accentText: 'text-white',
    dockBg: 'bg-[#18181B]',
  },
  {
    id: 'royal',
    name: 'Royal Sovereign',
    tagline: 'Private banking plum & champagne gold',
    badge: 'Luxury',
    swatches: ['#3B0764', '#F59E0B', '#FFFBF2'],
    heroGradient: 'from-[#2E1065] via-[#4C1D95] to-[#581C87]',
    accentBg: 'bg-[#F59E0B]',
    accentText: 'text-[#1E1033]',
    dockBg: 'bg-[#2E1065]',
  },
];

export function getUiTemplateMeta(id: UiTemplateId): UiTemplateMeta {
  return UI_TEMPLATES.find((t) => t.id === id) ?? UI_TEMPLATES[0];
}
