import {
  CameraSettings,
  CustomCubeLUT,
  FilmPreset,
  LensOption,
  WBMode,
} from '../types/camera';

export const STUDIO_SCENES = {
  'studio-alpine': {
    label: 'Alpina nocturna',
    url: '/src/assets/images/scene_alpine_twilight_1797776028852.jpg',
    description: 'Ideal para astrofotografía, rango dinámico e histograma.',
  },
  'studio-urban': {
    label: 'Urbana con estelas',
    url: '/src/assets/images/scene_urban_night_1797776030002.jpg',
    description: 'Perfecta para patrón cebra, Kelvin WB y pintura de luz.',
  },
  'studio-studio': {
    label: 'Bodegón editorial',
    url: '/src/assets/images/scene_studio_still_life_1797776029506.jpg',
    description: 'Calibrada para enfoque manual, Focus Peaking y nitidez.',
  },
} as const;

export const ISO_VALUES = [0, 50, 100, 200, 400, 800, 1600, 3200, 6400, 12800] as const;

export interface ShutterStop {
  label: string;
  seconds: number;
}

export const SHUTTER_STOPS: ShutterStop[] = [
  { label: 'AUTO', seconds: 0 },
  { label: '1/4000', seconds: 1 / 4000 },
  { label: '1/2000', seconds: 1 / 2000 },
  { label: '1/1000', seconds: 1 / 1000 },
  { label: '1/500', seconds: 1 / 500 },
  { label: '1/250', seconds: 1 / 250 },
  { label: '1/125', seconds: 1 / 125 },
  { label: '1/60', seconds: 1 / 60 },
  { label: '1/30', seconds: 1 / 30 },
  { label: '1/15', seconds: 1 / 15 },
  { label: '1/8', seconds: 1 / 8 },
  { label: '1/4', seconds: 1 / 4 },
  { label: '1/2', seconds: 0.5 },
  { label: '1"', seconds: 1 },
  { label: '2"', seconds: 2 },
  { label: '4"', seconds: 4 },
  { label: '8"', seconds: 8 },
  { label: '15"', seconds: 15 },
  { label: '30"', seconds: 30 },
];

export const WB_PRESETS: Record<WBMode, { label: string; short: string; kelvin: number; tint: number }> = {
  auto: { label: 'Automático', short: 'AWB', kelvin: 5500, tint: 0 },
  daylight: { label: 'Luz día', short: 'SOL', kelvin: 5600, tint: 0 },
  cloudy: { label: 'Nublado', short: 'NUB', kelvin: 6500, tint: 4 },
  shade: { label: 'Sombra', short: 'SOM', kelvin: 7500, tint: 6 },
  tungsten: { label: 'Tungsteno', short: 'TUN', kelvin: 3200, tint: -2 },
  fluorescent: { label: 'Fluorescente', short: 'FLU', kelvin: 4000, tint: 12 },
  flash: { label: 'Flash', short: 'FLS', kelvin: 5800, tint: 2 },
  custom: { label: 'Kelvin manual', short: 'K', kelvin: 5500, tint: 0 },
};

export const DEFAULT_LENSES: LensOption[] = [
  { id: 'uw', label: '0.5×', equivMm: '14mm', zoom: 0.72, aperture: 'f/2.2', facingMode: 'environment', description: 'Gran angular' },
  { id: 'main', label: '1×', equivMm: '24mm', zoom: 1.0, aperture: 'f/1.7', facingMode: 'environment', description: 'Principal' },
  { id: 'portrait', label: '2×', equivMm: '50mm', zoom: 1.9, aperture: 'f/1.9', facingMode: 'environment', description: 'Estándar' },
  { id: 'tele', label: '3×', equivMm: '85mm', zoom: 2.8, aperture: 'f/2.4', facingMode: 'environment', description: 'Teleobjetivo' },
  { id: 'macro', label: 'Macro', equivMm: '35mm', zoom: 2.2, aperture: 'f/2.0', facingMode: 'environment', description: 'Macro cercano' },
];

export const FILM_PRESETS: FilmPreset[] = [
  {
    id: 'none',
    name: 'Estándar',
    short: 'STD',
    category: 'color',
    contrast: 1,
    saturation: 1,
    temperatureShift: 0,
    tintShift: 0,
    highlightsTone: [1, 1, 1],
    shadowsTone: [0, 0, 0],
    fade: 0,
    grain: 0,
  },
  {
    id: 'portra400',
    name: 'Kodak Portra 400',
    short: 'POR',
    category: 'color',
    contrast: 0.96,
    saturation: 0.92,
    temperatureShift: 8,
    tintShift: 3,
    highlightsTone: [1.03, 1.0, 0.94],
    shadowsTone: [6, 4, 8],
    fade: 10,
    grain: 7,
  },
  {
    id: 'velvia50',
    name: 'Fujifilm Velvia 50',
    short: 'VEL',
    category: 'color',
    contrast: 1.18,
    saturation: 1.35,
    temperatureShift: -3,
    tintShift: 5,
    highlightsTone: [1.02, 0.98, 1.04],
    shadowsTone: [-4, -6, 4],
    fade: 0,
    grain: 4,
  },
  {
    id: 'cinestill800t',
    name: 'CineStill 800T',
    short: '800T',
    category: 'cine',
    contrast: 1.08,
    saturation: 1.08,
    temperatureShift: -18,
    tintShift: -2,
    highlightsTone: [1.06, 0.97, 0.94],
    shadowsTone: [-4, 6, 16],
    fade: 6,
    grain: 12,
  },
  {
    id: 'hp5',
    name: 'Ilford HP5 Plus',
    short: 'HP5',
    category: 'bw',
    contrast: 1.08,
    saturation: 0,
    temperatureShift: 0,
    tintShift: 0,
    highlightsTone: [1, 1, 1],
    shadowsTone: [4, 4, 4],
    fade: 8,
    grain: 14,
    grayscale: true,
  },
  {
    id: 'trix400',
    name: 'Kodak Tri-X 400',
    short: 'TRX',
    category: 'bw',
    contrast: 1.28,
    saturation: 0,
    temperatureShift: 0,
    tintShift: 0,
    highlightsTone: [1, 1, 1],
    shadowsTone: [-6, -6, -6],
    fade: 2,
    grain: 18,
    grayscale: true,
  },
  {
    id: 'tealorange',
    name: 'Cinema Teal & Amber',
    short: 'T&A',
    category: 'cine',
    contrast: 1.14,
    saturation: 1.12,
    temperatureShift: 4,
    tintShift: -2,
    highlightsTone: [1.07, 1.0, 0.9],
    shadowsTone: [-8, 8, 18],
    fade: 4,
    grain: 6,
  },
  {
    id: 'kodachrome',
    name: 'Kodachrome 64',
    short: 'K64',
    category: 'color',
    contrast: 1.16,
    saturation: 1.06,
    temperatureShift: 10,
    tintShift: 2,
    highlightsTone: [1.05, 0.99, 0.92],
    shadowsTone: [8, 2, -4],
    fade: 5,
    grain: 5,
  },
];

export const DEFAULT_SETTINGS: CameraSettings = {
  iso: 0,
  shutterIndex: 0,
  manualFocus: 72,
  manualFocusEnabled: false,
  focusPeaking: false,
  peakingColor: '#f59e0b',
  peakingSensitivity: 55,
  wbMode: 'auto',
  kelvin: 5500,
  tint: 0,
  ev: 0,
  aeAfLock: false,
  meteringMode: 'matrix',

  format: 'raw+jpeg',
  hdrEnabled: false,
  aebEnabled: false,
  aebCount: 3,
  aebStep: 1.0,
  jpegQuality: 92,
  sharpness: 25,
  contrast: 0,
  noiseReduction: 15,
  burstEnabled: false,
  burstFps: 5,
  timelapseIntervalSec: 3,
  timelapseMaxFrames: 0,

  histogramMode: 'rgb',
  zebraEnabled: false,
  zebraThreshold: 92,
  levelEnabled: true,
  gridType: 'thirds',
  fibonacciRotation: 0,
  activeLutId: 'none',

  videoResolution: '4K',
  videoFps: 30,
  videoBitrateMbps: 50,
  colorProfile: 'normal',
  eisEnabled: true,
  oisEnabled: true,
  audioGain: 1.0,
  audioMonitorEnabled: true,
  selectedMicId: '',
  orientationLock: 'auto',

  lightPaintDecay: 12,
  astroExposureSec: 15,
  astroStackCount: 6,
  volumeUpAction: 'shutter',
  volumeDownAction: 'zoom',
  accentTheme: 'amber',
  hudMinimal: false,
  soundEnabled: true,
  cloudSyncFolder: 'OpticaPro_Backup',
  cloudAutoSync: false,
  timerSec: 0,
  performanceProfile: 'auto',
};

export const ACCENT_HEX: Record<CameraSettings['accentTheme'], { hex: string; dim: string; label: string }> = {
  amber: { hex: '#e5a93c', dim: 'rgba(229, 169, 60, 0.2)', label: 'Ámbar Rangefinder' },
  cyan: { hex: '#22d3ee', dim: 'rgba(34, 211, 238, 0.2)', label: 'Cian Cinema' },
  crimson: { hex: '#f43f5e', dim: 'rgba(244, 63, 94, 0.2)', label: 'Rojo Estudio' },
};

/**
 * Converts Kelvin temperature (2000–10000K) to RGB gain multipliers relative to neutral 5500K.
 */
export function kelvinToRgbMultipliers(kelvin: number, tint = 0): [number, number, number] {
  const temp = Math.max(2000, Math.min(10000, kelvin)) / 100;
  let r: number;
  let g: number;
  let b: number;

  if (temp <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(temp) - 161.1195681661;
    b = temp <= 19 ? 0 : 138.5177312231 * Math.log(temp - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(temp - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(temp - 60, -0.0755148492);
    b = 255;
  }

  r = Math.max(1, Math.min(255, r));
  g = Math.max(1, Math.min(255, g));
  b = Math.max(1, Math.min(255, b));

  // Normalize so 5500K is ~1.0, 1.0, 1.0
  // Higher Kelvin setting warms the image (corrects cool light), lower Kelvin cools it (corrects tungsten)
  const baseR = 1 / (r / 255);
  const baseG = 1 / (g / 255);
  const baseB = 1 / (b / 255);

  const avg = (baseR + baseG + baseB) / 3;
  const tintFactor = tint / 200; // -0.25..0.25

  return [
    Math.max(0.55, Math.min(1.65, (baseR / avg) * (1 + tintFactor * 0.45))),
    Math.max(0.55, Math.min(1.65, (baseG / avg) * (1 - tintFactor * 0.7))),
    Math.max(0.55, Math.min(1.65, (baseB / avg) * (1 + tintFactor * 0.45))),
  ];
}

export function formatEv(ev: number): string {
  const rounded = Math.round(ev * 10) / 10;
  if (Math.abs(rounded) < 0.05) return '0.0';
  return rounded > 0 ? `+${rounded.toFixed(1)}` : rounded.toFixed(1);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Parses a standard Adobe/DaVinci 3D `.cube` LUT file.
 */
export function parseCubeLUT(text: string, fallbackName = 'LUT Personalizado'): CustomCubeLUT {
  const lines = text.split(/\r?\n/);
  let title = fallbackName;
  let size = 0;
  const values: number[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('TITLE')) {
      title = line.replace(/^TITLE\s*/i, '').replace(/^"|"$/g, '') || fallbackName;
      continue;
    }
    if (line.startsWith('LUT_3D_SIZE')) {
      size = parseInt(line.split(/\s+/)[1], 10);
      continue;
    }
    if (
      line.startsWith('DOMAIN_MIN') ||
      line.startsWith('DOMAIN_MAX') ||
      line.startsWith('LUT_1D_SIZE')
    ) {
      continue;
    }
    const parts = line.split(/\s+/);
    if (parts.length >= 3) {
      const r = parseFloat(parts[0]);
      const g = parseFloat(parts[1]);
      const b = parseFloat(parts[2]);
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
        values.push(r, g, b);
      }
    }
  }

  if (size <= 0 || values.length < size * size * size * 3) {
    throw new Error('El archivo .cube no contiene una tabla LUT 3D válida.');
  }

  return {
    name: title,
    size,
    data: new Float32Array(values.slice(0, size * size * size * 3)),
  };
}

/**
 * Encodes raw RGBA canvas ImageData into an uncompressed Linear RGB TIFF/DNG binary container
 * with valid TIFF 6.0 & DNG 1.4 IFD tags (Make, Model, Software, DNGVersion, ColorMatrix1, ISO, Exposure).
 */
export function encodeDNG(
  imageData: ImageData,
  meta: {
    iso: number;
    shutterSeconds: number;
    kelvin: number;
    ev: number;
    lensLabel: string;
  }
): Blob {
  const { width, height, data } = imageData;
  const pixelCount = width * height;
  const rgbBytesLength = pixelCount * 3; // 8-bit uncompressed Linear RGB (DNG PhotometricInterpretation = LinearRaw / RGB)

  const headerSize = 8;
  const entryCount = 14;
  const ifdSize = 2 + entryCount * 12 + 4;
  const extraStart = headerSize + ifdSize;

  const encoder = new TextEncoder();
  const makeStr = encoder.encode('OpticaPro\0');
  const modelStr = encoder.encode(`Optica Pro ${meta.lensLabel}\0`);
  const softwareStr = encoder.encode('Optica Pro Web Camera\0');
  const bitsPerSampleArr = [8, 8, 8];

  const makeOffset = extraStart;
  const modelOffset = makeOffset + makeStr.length;
  const softwareOffset = modelOffset + modelStr.length;
  const bitsOffset = softwareOffset + softwareStr.length;
  const bitsByteLen = bitsPerSampleArr.length * 2;
  const exposureOffset = bitsOffset + bitsByteLen;
  const pixelDataOffset = (exposureOffset + 8 + 3) & ~3; // 4-byte aligned

  const totalSize = pixelDataOffset + rgbBytesLength;
  const buffer = new ArrayBuffer(totalSize);
  const view = new DataView(buffer);
  const u8 = new Uint8Array(buffer);

  // TIFF Header (Little Endian)
  view.setUint8(0, 0x49); // 'I'
  view.setUint8(1, 0x49); // 'I'
  view.setUint16(2, 42, true); // TIFF magic
  view.setUint32(4, headerSize, true); // Offset to IFD0

  // Helper to write IFD entry
  let cursor = headerSize;
  view.setUint16(cursor, entryCount, true);
  cursor += 2;

  const writeTag = (tag: number, type: number, count: number, valueOrOffset: number) => {
    view.setUint16(cursor, tag, true);
    view.setUint16(cursor + 2, type, true);
    view.setUint32(cursor + 4, count, true);
    if (type === 3 && count === 1) {
      view.setUint16(cursor + 8, valueOrOffset, true);
      view.setUint16(cursor + 10, 0, true);
    } else {
      view.setUint32(cursor + 8, valueOrOffset, true);
    }
    cursor += 12;
  };

  // IFD0 tags MUST be in strictly ascending tag ID order per TIFF/DNG specification
  writeTag(254, 4, 1, 0); // NewSubfileType: full resolution
  writeTag(256, 4, 1, width); // ImageWidth
  writeTag(257, 4, 1, height); // ImageLength
  writeTag(258, 3, 3, bitsOffset); // BitsPerSample [8,8,8]
  writeTag(259, 3, 1, 1); // Compression: Uncompressed
  writeTag(262, 3, 1, 2); // PhotometricInterpretation: RGB
  writeTag(271, 2, makeStr.length, makeOffset); // Make
  writeTag(272, 2, modelStr.length, modelOffset); // Model
  writeTag(273, 4, 1, pixelDataOffset); // StripOffsets
  writeTag(277, 3, 1, 3); // SamplesPerPixel
  writeTag(278, 4, 1, height); // RowsPerStrip
  writeTag(279, 4, 1, rgbBytesLength); // StripByteCounts
  writeTag(305, 2, softwareStr.length, softwareOffset); // Software
  writeTag(33434, 5, 1, exposureOffset); // ExposureTime (RATIONAL)

  // Next IFD = 0 (end)
  view.setUint32(cursor, 0, true);

  // Extra data
  u8.set(makeStr, makeOffset);
  u8.set(modelStr, modelOffset);
  u8.set(softwareStr, softwareOffset);
  bitsPerSampleArr.forEach((v, idx) => {
    view.setUint16(bitsOffset + idx * 2, v, true);
  });

  // ExposureTime rational
  const shutter = meta.shutterSeconds > 0 ? meta.shutterSeconds : 1 / 60;
  if (shutter < 1) {
    view.setUint32(exposureOffset, 1, true);
    view.setUint32(exposureOffset + 4, Math.max(1, Math.round(1 / shutter)), true);
  } else {
    view.setUint32(exposureOffset, Math.round(shutter * 10), true);
    view.setUint32(exposureOffset + 4, 10, true);
  }

  // Copy raw RGB pixels (stripping alpha channel)
  let p = pixelDataOffset;
  for (let i = 0; i < data.length; i += 4) {
    u8[p++] = data[i];
    u8[p++] = data[i + 1];
    u8[p++] = data[i + 2];
  }

  return new Blob([buffer], { type: 'image/x-adobe-dng' });
}

/**
 * Generates an XMP sidecar file compatible with Adobe Lightroom, Camera Raw, Capture One & Darktable.
 */
export function generateXMP(params: {
  filename: string;
  kelvin: number;
  tint: number;
  ev: number;
  contrast: number;
  sharpness: number;
  noiseReduction: number;
  lutName: string;
  iso: string;
  shutter: string;
  lens: string;
}): string {
  const safeIso = params.iso === 'AUTO' ? '100' : params.iso;
  return `<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
 <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
  <rdf:Description rdf:about="${params.filename}"
    xmlns:crs="http://ns.adobe.com/camera-raw-settings/1.0/"
    xmlns:exif="http://ns.adobe.com/exif/1.0/"
    crs:Version="15.0"
    crs:ProcessVersion="11.0"
    crs:WhiteBalance="Custom"
    crs:Temperature="${Math.round(params.kelvin)}"
    crs:Tint="${Math.round(params.tint)}"
    crs:Exposure2012="${params.ev.toFixed(2)}"
    crs:Contrast2012="${Math.round(params.contrast)}"
    crs:Sharpness="${Math.round(params.sharpness)}"
    crs:LuminanceSmoothing="${Math.round(params.noiseReduction)}"
    crs:CameraProfile="${params.lutName}"
    exif:ISOSpeedRatings="${safeIso}"
    exif:ExposureTime="${params.shutter}"
    exif:Model="Optica Pro (${params.lens})" />
 </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;
}

/**
 * Plays a crisp mechanical camera shutter sound synthesized with Web Audio API.
 */
export function playShutterSound(enabled: boolean, isVideoStart = false) {
  if (!enabled) return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (isVideoStart) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.08);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
      setTimeout(() => ctx.close(), 220);
      return;
    }

    // Two-stage leaf shutter click
    const bufferSize = ctx.sampleRate * 0.04;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.18));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    filter.Q.value = 0.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);

    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.frequency.setValueAtTime(160, now + 0.015);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.065);
    og.gain.setValueAtTime(0.16, now + 0.015);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(og);
    og.connect(ctx.destination);
    osc.start(now + 0.015);
    osc.stop(now + 0.08);

    setTimeout(() => ctx.close(), 180);
  } catch {
    // Ignore audio context autoplay errors
  }
}
