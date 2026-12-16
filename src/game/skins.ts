export type SkinId = 'classic' | 'street' | 'sport' | 'cyber' | 'legend';

export type SkinAccessory = 'none' | 'shades' | 'cyber' | 'legend';

export interface SkinPalette {
  hoodie: number;
  hoodieRoughness: number;
  hoodieMetalness: number;
  hoodieStripe: number;
  hoodieStripeEmissive?: number;
  hoodieStripeEmissiveIntensity?: number;
  hoodieTrim: number;
  pants: number;
  pantsRoughness: number;
  cap: number;
  capRoughness: number;
  capMetalness: number;
  capAccent: number;
  capAccentMetalness: number;
  capAccentEmissive?: number;
  capAccentEmissiveIntensity?: number;
  headphoneShell: number;
  headphoneEmissive?: number;
  headphoneEmissiveIntensity?: number;
  headphonePad: number;
  chrome: number;
  pack: number;
  packRoughness: number;
  packMetalness: number;
  packPocket: number;
  shoeUpper: number;
  shoeUpperMetalness: number;
  shoeSole: number;
  shoeSoleEmissive?: number;
  shoeSoleEmissiveIntensity?: number;
  shoeAccent: number;
  visorColor?: number;
  visorEmissive?: number;
  visorEmissiveIntensity?: number;
  visorFrame?: number;
  energyColor?: number;
}

export interface SkinSwatch {
  bg: string;
  hoodie: string;
  stripe: string;
  cap: string;
  capAccent: string;
  headphones: string;
  visor?: string;
  crown?: boolean;
  wings?: boolean;
  cyberGlow?: string;
}

export interface SkinDef {
  id: SkinId;
  name: string;
  tier: string;
  price: number;
  tagline: string;
  accessory: SkinAccessory;
  trailColor: number | null;
  tierTextClass: string;
  palette: SkinPalette;
  swatch: SkinSwatch;
}

export const DEFAULT_SKIN_ID: SkinId = 'classic';

export const SKINS: readonly SkinDef[] = [
  {
    id: 'classic',
    name: 'Klassik',
    tier: 'Standart',
    price: 0,
    tagline: 'Boshlang‘ich yuguruvchi kiyimi',
    accessory: 'none',
    trailColor: null,
    tierTextClass: 'text-[#566785]',
    palette: {
      hoodie: 0xff4c29,
      hoodieRoughness: 0.84,
      hoodieMetalness: 0.02,
      hoodieStripe: 0xfff4df,
      hoodieTrim: 0xd93518,
      pants: 0x223254,
      pantsRoughness: 0.82,
      cap: 0x1d70c4,
      capRoughness: 0.68,
      capMetalness: 0.05,
      capAccent: 0xffd233,
      capAccentMetalness: 0.1,
      headphoneShell: 0x24c9b8,
      headphonePad: 0x1a2230,
      chrome: 0xe6edf5,
      pack: 0xffc928,
      packRoughness: 0.78,
      packMetalness: 0.04,
      packPocket: 0x17998c,
      shoeUpper: 0xffd026,
      shoeUpperMetalness: 0.06,
      shoeSole: 0xfaf7f0,
      shoeAccent: 0x182642,
    },
    swatch: {
      bg: '#ffe8d6',
      hoodie: '#ff4c29',
      stripe: '#fff4df',
      cap: '#1d70c4',
      capAccent: '#ffd233',
      headphones: '#24c9b8',
    },
  },
  {
    id: 'street',
    name: 'Ko‘cha',
    tier: 'Oddiy',
    price: 500,
    tagline: 'Qulay jinsi-ko‘k kundalik uslub',
    accessory: 'none',
    trailColor: null,
    tierTextClass: 'text-[#2563eb]',
    palette: {
      hoodie: 0x3b6fa8,
      hoodieRoughness: 0.88,
      hoodieMetalness: 0.01,
      hoodieStripe: 0xf4f7fb,
      hoodieTrim: 0x264b75,
      pants: 0x2b303a,
      pantsRoughness: 0.86,
      cap: 0x2ea87e,
      capRoughness: 0.72,
      capMetalness: 0.03,
      capAccent: 0xf4f7fb,
      capAccentMetalness: 0.05,
      headphoneShell: 0xf1f5f9,
      headphonePad: 0x1f2937,
      chrome: 0xdbe3ec,
      pack: 0x334155,
      packRoughness: 0.84,
      packMetalness: 0.02,
      packPocket: 0x2ea87e,
      shoeUpper: 0xf8fafc,
      shoeUpperMetalness: 0.04,
      shoeSole: 0xe2e8f0,
      shoeAccent: 0x2563eb,
    },
    swatch: {
      bg: '#dbeafe',
      hoodie: '#3b6fa8',
      stripe: '#f4f7fb',
      cap: '#2ea87e',
      capAccent: '#f4f7fb',
      headphones: '#cbd5e1',
    },
  },
  {
    id: 'sport',
    name: 'Sportchi',
    tier: 'O‘rtacha',
    price: 1000,
    tagline: 'Tezkor yashil forma va ko‘zoynak',
    accessory: 'shades',
    trailColor: null,
    tierTextClass: 'text-[#059669]',
    palette: {
      hoodie: 0x0f9d6e,
      hoodieRoughness: 0.62,
      hoodieMetalness: 0.06,
      hoodieStripe: 0xc6ff2e,
      hoodieTrim: 0x0b6e4d,
      pants: 0x151e30,
      pantsRoughness: 0.68,
      cap: 0x151e30,
      capRoughness: 0.56,
      capMetalness: 0.08,
      capAccent: 0xc6ff2e,
      capAccentMetalness: 0.14,
      headphoneShell: 0xff5a1f,
      headphonePad: 0x111827,
      chrome: 0xe2e8f0,
      pack: 0x182235,
      packRoughness: 0.6,
      packMetalness: 0.1,
      packPocket: 0xc6ff2e,
      shoeUpper: 0xc6ff2e,
      shoeUpperMetalness: 0.1,
      shoeSole: 0xffffff,
      shoeAccent: 0x0f172a,
      visorColor: 0x102033,
      visorEmissive: 0x0b3b2e,
      visorEmissiveIntensity: 0.35,
      visorFrame: 0xc6ff2e,
    },
    swatch: {
      bg: '#d1fae5',
      hoodie: '#0f9d6e',
      stripe: '#c6ff2e',
      cap: '#151e30',
      capAccent: '#c6ff2e',
      headphones: '#ff5a1f',
      visor: '#0f2922',
    },
  },
  {
    id: 'cyber',
    name: 'Kiber',
    tier: 'Zo‘r',
    price: 2000,
    tagline: 'Neon zirh, vizor va reaktiv blok',
    accessory: 'cyber',
    trailColor: 0x22e8ff,
    tierTextClass: 'text-[#7c3aed]',
    palette: {
      hoodie: 0x1d1b38,
      hoodieRoughness: 0.38,
      hoodieMetalness: 0.38,
      hoodieStripe: 0x22e8ff,
      hoodieStripeEmissive: 0x00d4ff,
      hoodieStripeEmissiveIntensity: 0.95,
      hoodieTrim: 0x110f24,
      pants: 0x141526,
      pantsRoughness: 0.48,
      cap: 0x121324,
      capRoughness: 0.32,
      capMetalness: 0.45,
      capAccent: 0x22e8ff,
      capAccentMetalness: 0.5,
      capAccentEmissive: 0x00c8ff,
      capAccentEmissiveIntensity: 0.85,
      headphoneShell: 0xd946ef,
      headphoneEmissive: 0xc026d3,
      headphoneEmissiveIntensity: 0.65,
      headphonePad: 0x0f1020,
      chrome: 0x94a3b8,
      pack: 0x191b33,
      packRoughness: 0.3,
      packMetalness: 0.65,
      packPocket: 0x22e8ff,
      shoeUpper: 0x1e203d,
      shoeUpperMetalness: 0.45,
      shoeSole: 0x22e8ff,
      shoeSoleEmissive: 0x00d9ff,
      shoeSoleEmissiveIntensity: 0.85,
      shoeAccent: 0xd946ef,
      visorColor: 0x38f2ff,
      visorEmissive: 0x00e5ff,
      visorEmissiveIntensity: 1.45,
      visorFrame: 0x0b0c18,
      energyColor: 0x22e8ff,
    },
    swatch: {
      bg: '#ede9fe',
      hoodie: '#1d1b38',
      stripe: '#22e8ff',
      cap: '#121324',
      capAccent: '#22e8ff',
      headphones: '#d946ef',
      visor: '#22e8ff',
      cyberGlow: '#22e8ff',
    },
  },
  {
    id: 'legend',
    name: 'Afsona',
    tier: 'Eng zo‘ri',
    price: 4000,
    tagline: '24K oltin toj, qanotlar va uchqun',
    accessory: 'legend',
    trailColor: 0xffbf2e,
    tierTextClass: 'text-[#b45309]',
    palette: {
      hoodie: 0xf8f5ec,
      hoodieRoughness: 0.32,
      hoodieMetalness: 0.16,
      hoodieStripe: 0xffc633,
      hoodieStripeEmissive: 0xd97706,
      hoodieStripeEmissiveIntensity: 0.42,
      hoodieTrim: 0x141c2f,
      pants: 0x141c2f,
      pantsRoughness: 0.46,
      cap: 0x141c2f,
      capRoughness: 0.28,
      capMetalness: 0.32,
      capAccent: 0xffc633,
      capAccentMetalness: 0.88,
      capAccentEmissive: 0xb45309,
      capAccentEmissiveIntensity: 0.32,
      headphoneShell: 0xffc633,
      headphoneEmissive: 0xc26d04,
      headphoneEmissiveIntensity: 0.35,
      headphonePad: 0x141c2f,
      chrome: 0xffd65a,
      pack: 0x141c2f,
      packRoughness: 0.24,
      packMetalness: 0.72,
      packPocket: 0xffc633,
      shoeUpper: 0xffc633,
      shoeUpperMetalness: 0.86,
      shoeSole: 0xfff8e1,
      shoeSoleEmissive: 0xf59e0b,
      shoeSoleEmissiveIntensity: 0.32,
      shoeAccent: 0x141c2f,
      visorColor: 0xffb703,
      visorEmissive: 0xf7931a,
      visorEmissiveIntensity: 1.2,
      visorFrame: 0x141c2f,
      energyColor: 0xffc633,
    },
    swatch: {
      bg: '#fef3c7',
      hoodie: '#f8f5ec',
      stripe: '#f7931a',
      cap: '#141c2f',
      capAccent: '#ffc633',
      headphones: '#ffc633',
      visor: '#f7931a',
      crown: true,
      wings: true,
    },
  },
];

const SKIN_ID_SET = new Set<string>(SKINS.map((s) => s.id));

export function isValidSkinId(value: unknown): value is SkinId {
  return typeof value === 'string' && SKIN_ID_SET.has(value);
}

export function getSkinById(id: SkinId): SkinDef {
  return SKINS.find((s) => s.id === id) ?? SKINS[0];
}
