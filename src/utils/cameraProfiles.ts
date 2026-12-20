import { CameraModuleId, CameraModuleState, CameraSettings, ShootMode } from '../types/camera';

export interface CameraModuleDef {
  id: CameraModuleId;
  name: string;
  short: string;
  tagline: string;
  mode: ShootMode;
  lensId: string;
  defaultSettings: Partial<CameraSettings>;
  defaultModuleState: Partial<CameraModuleState>;
  /** Key feature tags shown cleanly in the camera config bar */
  features: string[];
}

export const DEFAULT_MODULE_STATE: CameraModuleState = {
  portraitAperture: 2.0, // f/1.4 .. f/8.0
  portraitWarmth: 20, // 0 .. 100
  cinemaScope: true, // 2.39:1 letterbox guide
  analogDateStamp: true,
  analogRollLeft: 36,
  analogFrameRatio: '3:2',
  lightBrushColor: '#e5a93c',
  lightBrushSize: 5,
  nightBoost: 35, // 0 .. 100
};

export const CAMERA_MODULES: CameraModuleDef[] = [
  {
    id: 'pro',
    name: 'Pro Manual',
    short: 'PRO',
    tagline: 'Control total de exposición, RAW/DNG y enfoque.',
    mode: 'pro',
    lensId: 'main',
    defaultSettings: {
      iso: 0,
      shutterIndex: 0,
      ev: 0,
      wbMode: 'auto',
      kelvin: 5500,
      manualFocusEnabled: false,
      focusPeaking: false,
      activeLutId: 'none',
      colorProfile: 'normal',
      hdrEnabled: false,
      contrast: 0,
      sharpness: 25,
      noiseReduction: 15,
    },
    defaultModuleState: {},
    features: ['ISO / Obturación', 'RAW + JPEG', 'HDR+ / AEB'],
  },
  {
    id: 'cinema',
    name: 'Cinema',
    short: 'CINE',
    tagline: 'Video 24 fps, perfil Log/HDR10, bitrate manual y vúmetros.',
    mode: 'video',
    lensId: 'main',
    defaultSettings: {
      videoResolution: '4K',
      videoFps: 24,
      videoBitrateMbps: 80,
      colorProfile: 'log',
      eisEnabled: true,
      oisEnabled: true,
      audioMonitorEnabled: true,
      activeLutId: 'tealorange',
      manualFocusEnabled: false,
      focusPeaking: false,
    },
    defaultModuleState: {
      cinemaScope: true,
    },
    features: ['4K / 8K · 24–240 fps', 'Log / HDR10 / HLG', 'Audio dBFS'],
  },
  {
    id: 'portrait',
    name: 'Retrato',
    short: 'RET',
    tagline: 'Apertura virtual f/1.4–f/8.0 con desenfoque óptico al tacto.',
    mode: 'photo',
    lensId: 'portrait',
    defaultSettings: {
      iso: 100,
      shutterIndex: 0,
      ev: 0.3,
      wbMode: 'custom',
      kelvin: 5800,
      tint: 3,
      activeLutId: 'portra400',
      contrast: -6,
      sharpness: 15,
      noiseReduction: 35,
      hdrEnabled: true,
      manualFocusEnabled: false,
      focusPeaking: false,
    },
    defaultModuleState: {
      portraitAperture: 1.8,
      portraitWarmth: 25,
    },
    features: ['Bokeh en vivo', 'Tono piel cálido', 'Toque de enfoque'],
  },
  {
    id: 'night',
    name: 'Nocturna / Astro',
    short: 'NOCT',
    tagline: 'Apilado múltiple, realce estelar y reducción de ruido.',
    mode: 'astro',
    lensId: 'uw',
    defaultSettings: {
      iso: 1600,
      shutterIndex: 14, // 2"
      ev: 0.7,
      wbMode: 'custom',
      kelvin: 4200,
      tint: 0,
      activeLutId: 'none',
      noiseReduction: 75,
      contrast: 10,
      astroStackCount: 6,
      manualFocusEnabled: true,
      manualFocus: 96, // Infinity focus
      focusPeaking: false,
    },
    defaultModuleState: {
      nightBoost: 45,
    },
    features: ['Apilado 3–16×', 'Enfoque ∞', 'Reducción ruido'],
  },
  {
    id: 'lightpaint',
    name: 'Pintura de Luz',
    short: 'LUZ',
    tagline: 'Larga exposición con estelas luminosas en tiempo real.',
    mode: 'lightpaint',
    lensId: 'main',
    defaultSettings: {
      iso: 200,
      shutterIndex: 16, // 8"
      ev: -0.3,
      wbMode: 'custom',
      kelvin: 4800,
      lightPaintDecay: 8,
      activeLutId: 'cinestill800t',
      manualFocusEnabled: false,
      focusPeaking: false,
    },
    defaultModuleState: {
      lightBrushColor: '#e5a93c',
      lightBrushSize: 5,
    },
    features: ['Estelas en vivo', 'Pincel de luz', 'Persistencia'],
  },
  {
    id: 'macro',
    name: 'Macro',
    short: 'MAC',
    tagline: 'Acercamiento extremo con Focus Peaking automático.',
    mode: 'pro',
    lensId: 'macro',
    defaultSettings: {
      iso: 200,
      shutterIndex: 5, // 1/250 to freeze micro shake
      ev: 0,
      wbMode: 'auto',
      manualFocusEnabled: true,
      manualFocus: 72,
      focusPeaking: true,
      peakingColor: '#f59e0b',
      peakingSensitivity: 68,
      sharpness: 65,
      contrast: 8,
      activeLutId: 'none',
    },
    defaultModuleState: {},
    features: ['Lente Macro', 'Focus Peaking ON', 'Alta nitidez'],
  },
  {
    id: 'analog',
    name: 'Analógica',
    short: 'FILM',
    tagline: 'Emulación de carrete 35mm con grano orgánico y sello de fecha.',
    mode: 'photo',
    lensId: 'main',
    defaultSettings: {
      iso: 400,
      shutterIndex: 0,
      ev: 0,
      wbMode: 'daylight',
      kelvin: 5600,
      activeLutId: 'kodachrome',
      contrast: 6,
      sharpness: 20,
      noiseReduction: 0,
      format: 'jpeg',
      hdrEnabled: false,
      manualFocusEnabled: false,
      focusPeaking: false,
    },
    defaultModuleState: {
      analogDateStamp: true,
      analogRollLeft: 36,
      analogFrameRatio: '3:2',
    },
    features: ['Carrete 36 exp', 'Sello de fecha', 'LUTs clásicos'],
  },
];

export function getCameraModule(id: CameraModuleId): CameraModuleDef {
  return CAMERA_MODULES.find((m) => m.id === id) || CAMERA_MODULES[0];
}

export function formatAnalogDate(d = new Date()): string {
  const yy = String(d.getFullYear()).slice(-2);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `'${yy} ${mm} ${dd}`;
}
