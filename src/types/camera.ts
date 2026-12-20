export type ShootMode =
  | 'photo'
  | 'pro'
  | 'video'
  | 'lightpaint'
  | 'astro'
  | 'timelapse';

export type ImageFormat = 'jpeg' | 'raw' | 'raw+jpeg';
export type MeteringMode = 'matrix' | 'center' | 'spot';
export type GridType = 'none' | 'thirds' | 'golden' | 'fibonacci' | 'diagonal';
export type HistogramMode = 'off' | 'rgb' | 'luma';
export type PeakingColor = '#ef4444' | '#f59e0b' | '#22c55e' | '#06b6d4';
export type ColorProfile = 'normal' | 'log' | 'hdr10' | 'hlg';
export type VideoResolution = '1080p' | '4K' | '8K';
export type VideoFps = 24 | 30 | 60 | 120 | 240;
export type OrientationLock = 'auto' | 'landscape' | 'portrait';
export type WBMode = 'auto' | 'daylight' | 'cloudy' | 'shade' | 'tungsten' | 'fluorescent' | 'flash' | 'custom';
export type PhysicalAction = 'shutter' | 'zoom' | 'ev' | 'focus' | 'none';
export type AccentTheme = 'amber' | 'cyan' | 'crimson';
export type SourceMode = 'camera' | 'studio-alpine' | 'studio-urban' | 'studio-studio' | 'upload';
export type PerformanceProfile = 'auto' | 'ultra' | 'balanced' | 'eco';
export type CameraModuleId =
  | 'pro'
  | 'cinema'
  | 'portrait'
  | 'night'
  | 'lightpaint'
  | 'macro'
  | 'analog';

export interface CameraModuleState {
  portraitAperture: number; // f/1.4 .. f/8.0
  portraitWarmth: number; // 0 .. 100
  cinemaScope: boolean; // 2.39:1 letterbox guide
  analogDateStamp: boolean;
  analogRollLeft: number; // 0 .. 36
  analogFrameRatio: 'full' | '3:2' | '4:3';
  lightBrushColor: string;
  lightBrushSize: number; // 2 .. 18
  nightBoost: number; // 0 .. 100
}

export type ActiveDial =
  | 'module'
  | 'iso'
  | 'shutter'
  | 'focus'
  | 'wb'
  | 'ev'
  | 'meter'
  | 'format'
  | 'lut'
  | 'video'
  | 'audio'
  | null;

export interface LensOption {
  id: string;
  label: string;
  equivMm: string;
  zoom: number;
  aperture: string;
  facingMode: 'environment' | 'user';
  description: string;
  deviceId?: string;
}

export interface CustomCubeLUT {
  name: string;
  size: number;
  data: Float32Array;
}

export interface FilmPreset {
  id: string;
  name: string;
  short: string;
  category: 'color' | 'bw' | 'cine' | 'custom';
  contrast: number;
  saturation: number;
  temperatureShift: number;
  tintShift: number;
  highlightsTone: [number, number, number];
  shadowsTone: [number, number, number];
  fade: number;
  grain: number;
  grayscale?: boolean;
}

export interface CameraSettings {
  // Manual Controls
  iso: number; // 0 = auto
  shutterIndex: number; // 0 = auto
  manualFocus: number; // 0 = auto/infinity -> 1..100 (macro -> infinity)
  manualFocusEnabled: boolean;
  focusPeaking: boolean;
  peakingColor: PeakingColor;
  peakingSensitivity: number; // 1..100
  wbMode: WBMode;
  kelvin: number; // 2000..10000
  tint: number; // -50..50
  ev: number; // -3.0..3.0
  aeAfLock: boolean;
  meteringMode: MeteringMode;

  // Formats & Quality
  format: ImageFormat;
  hdrEnabled: boolean;
  aebEnabled: boolean;
  aebCount: 3 | 5;
  aebStep: 0.7 | 1.0 | 2.0;
  jpegQuality: number; // 50..100
  sharpness: number; // 0..100
  contrast: number; // -50..50
  noiseReduction: number; // 0..100
  burstEnabled: boolean;
  burstFps: 3 | 5 | 10 | 15;
  timelapseIntervalSec: number; // 1..60
  timelapseMaxFrames: number; // 0 = unlimited

  // Composition & Assistance
  histogramMode: HistogramMode;
  zebraEnabled: boolean;
  zebraThreshold: number; // 70..100 IRE
  levelEnabled: boolean;
  gridType: GridType;
  fibonacciRotation: 0 | 90 | 180 | 270;
  activeLutId: string;

  // Video
  videoResolution: VideoResolution;
  videoFps: VideoFps;
  videoBitrateMbps: number; // 10..150
  colorProfile: ColorProfile;
  eisEnabled: boolean;
  oisEnabled: boolean;
  audioGain: number; // 0..3.0 (linear)
  audioMonitorEnabled: boolean;
  selectedMicId: string;
  orientationLock: OrientationLock;

  // Special & Workflow
  lightPaintDecay: number; // 0..100 (0 = infinite trails)
  astroExposureSec: number; // 4..30
  astroStackCount: number; // 3..16
  volumeUpAction: PhysicalAction;
  volumeDownAction: PhysicalAction;
  accentTheme: AccentTheme;
  hudMinimal: boolean;
  soundEnabled: boolean;
  cloudSyncFolder: string;
  cloudAutoSync: boolean;
  timerSec: 0 | 3 | 10;
  performanceProfile: PerformanceProfile;
}

export interface GalleryExif {
  iso: string;
  shutter: string;
  aperture: string;
  focalLength: string;
  kelvin: number;
  ev: string;
  metering: MeteringMode;
  format: string;
  lut: string;
  resolution: string;
  colorProfile?: ColorProfile;
  hdr?: boolean;
  aebBracket?: string;
  mode: ShootMode;
  lensLabel: string;
}

export interface GalleryItem {
  id: string;
  type: 'photo' | 'video';
  createdAt: number;
  filename: string;
  mimeType: string;
  blob: Blob;
  rawBlob?: Blob;
  rawFilename?: string;
  thumbnailUrl: string;
  sizeBytes: number;
  rawSizeBytes?: number;
  durationSec?: number;
  groupId?: string;
  groupLabel?: string;
  exif: GalleryExif;
}

export interface HistogramData {
  r: Uint32Array;
  g: Uint32Array;
  b: Uint32Array;
  luma: Uint32Array;
  maxCount: number;
  clipHighlightsPct: number;
  clipShadowsPct: number;
  avgLuma: number;
  meteredEv: number;
}
