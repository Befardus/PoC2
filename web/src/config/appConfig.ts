import type { BaseProgressionStageId, PriceCategoryId } from '../types/poe2';

export const APP_NAME = 'PoC2';
export const APP_SUBTITLE = 'Path of Crafting 2';
export const PRODUCTION_ORIGIN = 'https://poc2.morganan66.workers.dev';
export const DEFAULT_COMPANION_RELEASES_URL = 'https://github.com/Befardus/PoC2/releases';

export const SUPPORTED_LEAGUES = [
  'Conquerors of Wraeclast',
  'Hardcore Conquerors of Wraeclast',
  'Standard',
  'Hardcore',
] as const;

export interface PriceCategoryMeta {
  id: PriceCategoryId;
  label: string;
  shortLabel: string;
  description: string;
}

export const PRICE_CATEGORIES: PriceCategoryMeta[] = [
  {
    id: 'Currency',
    label: 'Orbs & Core',
    shortLabel: 'Orbs',
    description: "Standard/Greater/Perfect Orbs, Divine, Fracturing, Vaal Infusers, Hinekora's Lock",
  },
  {
    id: 'Ritual',
    label: 'Omens (Ritual & Abyss)',
    shortLabel: 'Omens',
    description:
      'Whittling, Light, Annulment, Erasure, Necromancy, Blackblooded/Liege/Sovereign, Crystallisation, Sanctification',
  },
  {
    id: 'Abyss',
    label: 'Desecrate (Bones & Gazes)',
    shortLabel: 'Desecrate',
    description: "Preserved/Ancient/Altered Bones, Tecrod's/Amanamu's/Ulaman's/Kurgal's Gaze",
  },
  {
    id: 'Forgemarks',
    label: 'Forgemarks & Bloodvials',
    shortLabel: 'Forgemarks',
    description: 'Sovereign/Undying/Eternal, Greater/Base Forgemarks, Bloodvials, Sanguar',
  },
  {
    id: 'Verisium',
    label: 'Alloys (Verisium)',
    shortLabel: 'Alloys',
    description: "Celestial/Runefather's/Transcendent/Sovereign/Swift Alloy, Liquid Verisium",
  },
  {
    id: 'Expedition',
    label: 'Fluxes (Expedition)',
    shortLabel: 'Fluxes',
    description: 'Perfect Flux, Void/Blazing/Chilling/Crackling Flux, Thaumaturgic',
  },
  {
    id: 'Essences',
    label: 'Essences',
    shortLabel: 'Essences',
    description: 'Greater, Perfect & Special Essences (Horror, Hysteria, Breach, Abyss)',
  },
  {
    id: 'Breach',
    label: 'Catalysts (Breach)',
    shortLabel: 'Catalysts',
    description: 'Standard & Refined Catalysts',
  },
  {
    id: 'Delirium',
    label: 'Liquid Emotions (Delirium)',
    shortLabel: 'Emotions',
    description: 'Concentrated/Potent/Liquid/Ancient Emotions',
  },
  {
    id: 'Runes',
    label: 'Runes',
    shortLabel: 'Runes',
    description: 'Greater, Ancient & Legacy Runes',
  },
  {
    id: 'SoulCores',
    label: 'Soul Cores',
    shortLabel: 'Soul Cores',
    description: 'Soul Cores für Equipment-Sockets',
  },
  {
    id: 'Idols',
    label: 'Idols',
    shortLabel: 'Idols',
    description: 'Carved & Endgame Idols',
  },
  {
    id: 'Fragments',
    label: 'Fragments & Boss Keys',
    shortLabel: 'Fragments',
    description: 'Boss-Fragmente, Breachstones, Reliquary Keys',
  },
];

export const CRAFTING_ROI_CATEGORIES_BY_STAGE: Record<BaseProgressionStageId, PriceCategoryId[]> = {
  early_campaign: ['Currency', 'Essences'],
  late_campaign: ['Currency', 'Essences'],
  early_mapping: ['Currency', 'Essences', 'Ritual', 'Abyss', 'Forgemarks'],
  progression_mapping: ['Currency', 'Essences', 'Ritual', 'Abyss', 'Forgemarks'],
  lategame_mapping: [
    'Currency',
    'Ritual',
    'Abyss',
    'Forgemarks',
    'Verisium',
    'Expedition',
    'Essences',
    'Breach',
    'Delirium',
  ],
  endgame_pinnacle: [
    'Currency',
    'Ritual',
    'Abyss',
    'Forgemarks',
    'Verisium',
    'Expedition',
    'Essences',
    'Breach',
    'Delirium',
  ],
};

const GITHUB_RELEASES_URL_RE =
  /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/releases(\/[A-Za-z0-9_./-]*)?$/;

/**
 * Returns a strictly validated HTTPS GitHub Releases URL (defaults to Befardus/PoC2 releases,
 * or validated VITE_COMPANION_RELEASES_URL override if provided).
 */
export function getCompanionReleasesUrl(): string | null {
  const raw = (import.meta.env.VITE_COMPANION_RELEASES_URL as string | undefined)?.trim();
  if (!raw) return DEFAULT_COMPANION_RELEASES_URL;
  return GITHUB_RELEASES_URL_RE.test(raw) ? raw : null;
}
