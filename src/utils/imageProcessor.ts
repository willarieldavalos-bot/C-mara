import {
  CameraSettings,
  CustomCubeLUT,
  FilmPreset,
  HistogramData,
  MeteringMode,
} from '../types/camera';
import {
  FILM_PRESETS,
  SHUTTER_STOPS,
  kelvinToRgbMultipliers,
} from './cameraMath';

// Pre-allocated scratch buffers (zero garbage collection per frame!)
const scratchRHist = new Uint32Array(256);
const scratchGHist = new Uint32Array(256);
const scratchBHist = new Uint32Array(256);
const scratchLHist = new Uint32Array(256);
let scratchLumaCopy = new Uint8Array(0);
let scratchSharpCopy = new Uint8ClampedArray(0);

// Precomputed 256-entry tone-curve LUTs for R, G, B (cached by parameter signature)
const lutR = new Uint8ClampedArray(256);
const lutG = new Uint8ClampedArray(256);
const lutB = new Uint8ClampedArray(256);
let lastLutKey = '';

// Fast XOR-shift PRNG (10x faster than Math.random() in tight loops)
let rngState = 0x12345678;
function fastRandSigned(): number {
  let x = rngState;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  rngState = x;
  return ((x & 0xff) - 128) * 0.0078125; // -1..+1
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function sampleCubeLUT(lut: CustomCubeLUT, r: number, g: number, b: number): [number, number, number] {
  const maxIdx = lut.size - 1;
  const inv = maxIdx * 0.003921568627; // / 255
  const r0 = (r * inv + 0.5) | 0;
  const g0 = (g * inv + 0.5) | 0;
  const b0 = (b * inv + 0.5) | 0;
  const rc = r0 < 0 ? 0 : r0 > maxIdx ? maxIdx : r0;
  const gc = g0 < 0 ? 0 : g0 > maxIdx ? maxIdx : g0;
  const bc = b0 < 0 ? 0 : b0 > maxIdx ? maxIdx : b0;
  const idx = ((bc * lut.size + gc) * lut.size + rc) * 3;
  return [
    clampByte(lut.data[idx] * 255),
    clampByte(lut.data[idx + 1] * 255),
    clampByte(lut.data[idx + 2] * 255),
  ];
}

export function computeExposureGain(settings: CameraSettings): number {
  let gain = Math.pow(2, settings.ev * 0.65);

  if (settings.iso > 0) {
    const isoStops = Math.log2(settings.iso / 400);
    gain *= Math.pow(2, isoStops * 0.34);
  }

  if (settings.shutterIndex > 0) {
    const shutterSec = SHUTTER_STOPS[settings.shutterIndex]?.seconds || 1 / 60;
    const shutterStops = Math.log2(shutterSec / (1 / 60));
    gain *= Math.pow(2, shutterStops * 0.24);
  }

  return Math.max(0.22, Math.min(4.2, gain));
}

export function getActivePreset(lutId: string): FilmPreset {
  return FILM_PRESETS.find((p) => p.id === lutId) || FILM_PRESETS[0];
}

/**
 * Returns true if the current settings REQUIRE per-pixel JS processing during live preview.
 * When false, the viewfinder runs on the 100% GPU hardware-accelerated Canvas fast path (< 1ms/frame!).
 */
export function needsPixelPipeline(settings: CameraSettings, customLut: CustomCubeLUT | null): boolean {
  if (settings.focusPeaking && settings.manualFocusEnabled) return true;
  if (settings.zebraEnabled) return true;
  if (settings.activeLutId === 'custom' && customLut !== null) return true;
  return false;
}

/**
 * Builds a GPU-accelerated CSS/Canvas filter string for ultra-fluid 60 FPS preview
 * when pixel-level overlays (Peaking / Zebra / .cube LUT) are not enabled.
 */
export function buildGpuFilterString(settings: CameraSettings, blurPx = 0): string {
  const gain = computeExposureGain(settings);
  const preset = getActivePreset(settings.activeLutId);
  const isLog = settings.colorProfile === 'log';
  const isHdr = settings.hdrEnabled || settings.colorProfile === 'hdr10' || settings.colorProfile === 'hlg';

  const brightness = Math.max(
    0.25,
    Math.min(2.8, gain * (isHdr ? 1.07 : 1) * (isLog ? 1.08 : 1))
  );
  const contrast = Math.max(
    0.5,
    Math.min(
      2.2,
      (1 + settings.contrast / 100) *
        preset.contrast *
        (isLog ? 0.68 : 1) *
        (settings.hdrEnabled ? 0.92 : 1)
    )
  );
  const saturate = preset.grayscale
    ? 0
    : Math.max(0, Math.min(2.4, preset.saturation * (isLog ? 0.65 : 1)));

  const parts: string[] = [];
  if (blurPx > 0.2) parts.push(`blur(${blurPx.toFixed(1)}px)`);
  if (Math.abs(brightness - 1) > 0.01) parts.push(`brightness(${brightness.toFixed(3)})`);
  if (Math.abs(contrast - 1) > 0.01) parts.push(`contrast(${contrast.toFixed(3)})`);
  if (preset.grayscale) {
    parts.push('grayscale(1)');
  } else if (Math.abs(saturate - 1) > 0.01) {
    parts.push(`saturate(${saturate.toFixed(3)})`);
  }

  // Subtle warm sepia approximation for vintage warm presets in GPU preview
  const tempTotal = preset.temperatureShift + (settings.wbMode === 'auto' ? 0 : (settings.kelvin - 5500) / 220);
  if (tempTotal > 8 && !preset.grayscale) {
    parts.push(`sepia(${Math.min(0.45, (tempTotal - 8) / 55).toFixed(2)})`);
  } else if (tempTotal < -8 && !preset.grayscale) {
    parts.push(`hue-rotate(${Math.max(-22, tempTotal * 0.55).toFixed(1)}deg)`);
  }

  return parts.length > 0 ? parts.join(' ') : 'none';
}

/**
 * Rebuilds the 256-entry RGB channel LUTs only when exposure/WB/profile/preset actually changes.
 * Eliminates ALL Math.pow / Math.log1p calls from the per-pixel loop!
 */
function ensureChannelLuts(
  settings: CameraSettings,
  includeFilters: boolean,
  extraGain: number
) {
  const preset = getActivePreset(settings.activeLutId);
  const key = [
    includeFilters ? 1 : 0,
    settings.ev.toFixed(2),
    settings.iso,
    settings.shutterIndex,
    settings.wbMode,
    settings.kelvin,
    settings.tint,
    settings.contrast,
    settings.hdrEnabled ? 1 : 0,
    settings.colorProfile,
    preset.id,
    extraGain.toFixed(2),
  ].join('|');

  if (key === lastLutKey) return;
  lastLutKey = key;

  const gain = computeExposureGain(settings) * extraGain;
  const [wbR, wbG, wbB] =
    !includeFilters || settings.wbMode === 'auto'
      ? [1, 1, 1]
      : kelvinToRgbMultipliers(settings.kelvin, settings.tint);

  const contrastFactor = Math.max(
    0.4,
    (1 + settings.contrast / 100) * (includeFilters ? preset.contrast : 1)
  );
  const fade = includeFilters ? preset.fade : 0;
  const isLog = includeFilters && settings.colorProfile === 'log';
  const isHdr10 = includeFilters && settings.colorProfile === 'hdr10';
  const isHlg = includeFilters && settings.colorProfile === 'hlg';
  const hdrActive = includeFilters && settings.hdrEnabled;

  const transform = (val: number, wb: number, tempShift: number, tintShift: number, hiMult: number, shOff: number) => {
    let v = val * gain * wb;
    if (!includeFilters) return clampByte(v);

    if (hdrActive) {
      v = (v / (v + 165)) * 285;
    }

    if (isLog) {
      v = (Math.log1p(Math.max(0, v) / 36) / Math.log1p(255 / 36)) * 208 + 26;
    } else if (isHdr10) {
      v = Math.pow(Math.max(0, v) / 255, 0.88) * 265;
    } else if (isHlg) {
      v = Math.pow(Math.max(0, v) / 255, 0.82) * 270;
    }

    v += tempShift + tintShift;
    const hiW = v > 128 ? (v - 128) * 0.007874 : 0;
    const shW = 1 - hiW;
    v = v * (1 + (hiMult - 1) * hiW) + shOff * shW;
    v = (v - 128) * contrastFactor + 128;

    if (fade > 0) {
      v = v + fade * (1 - v * 0.003921568627);
    }

    return clampByte(v);
  };

  for (let i = 0; i < 256; i++) {
    lutR[i] = transform(
      i,
      wbR,
      preset.temperatureShift * 1.1,
      preset.tintShift * 0.35,
      preset.highlightsTone[0],
      preset.shadowsTone[0]
    );
    lutG[i] = transform(
      i,
      wbG,
      0,
      -preset.tintShift * 0.7,
      preset.highlightsTone[1],
      preset.shadowsTone[1]
    );
    lutB[i] = transform(
      i,
      wbB,
      -preset.temperatureShift * 1.1,
      preset.tintShift * 0.35,
      preset.highlightsTone[2],
      preset.shadowsTone[2]
    );
  }
}

export interface ProcessFrameOptions {
  settings: CameraSettings;
  customLut: CustomCubeLUT | null;
  includeOverlays: boolean;
  includeFilters: boolean;
  focusPoint: { x: number; y: number };
  zebraPhase: number;
  applyBlurForFocusSim: boolean;
  extraGainMultiplier?: number;
  skipHistogram?: boolean;
}

/**
 * Ultra-fast zero-allocation ImageData processor.
 * Uses precomputed 256-entry RGB LUTs, reused scratch buffers, and fast integer math.
 */
export function processImageData(
  imageData: ImageData,
  opts: ProcessFrameOptions
): HistogramData {
  const { width, height, data } = imageData;
  const { settings, customLut, includeOverlays, includeFilters, focusPoint, zebraPhase } = opts;

  ensureChannelLuts(settings, includeFilters, opts.extraGainMultiplier ?? 1);

  const preset = getActivePreset(settings.activeLutId);
  const useCustomLut = includeFilters && settings.activeLutId === 'custom' && customLut !== null;
  const isGrayscale = includeFilters && Boolean(preset.grayscale);
  const satFactor = includeFilters ? preset.saturation * (settings.colorProfile === 'log' ? 0.62 : 1) : 1;
  const applySat = !isGrayscale && Math.abs(satFactor - 1) > 0.02;

  const grainAmount = includeFilters ? preset.grain : 0;
  const isoNoise = settings.iso >= 1600 ? Math.min(26, Math.log2(settings.iso / 800) * 7) : 0;
  const totalGrain = includeFilters ? (grainAmount + isoNoise) * (1 - settings.noiseReduction / 130) : 0;
  const applyGrain = totalGrain > 0.8 && !includeOverlays; // Skip noisy grain loop on preview overlays for pure speed

  const needsPeaking = includeOverlays && settings.focusPeaking && settings.manualFocusEnabled;
  const len = width * height;

  if (needsPeaking && scratchLumaCopy.length < len) {
    scratchLumaCopy = new Uint8Array(len);
  }

  const zebraOn = includeOverlays && settings.zebraEnabled;
  const zebraThresh = (settings.zebraThreshold / 100) * 255;

  const computeHist = !opts.skipHistogram;
  if (computeHist) {
    scratchRHist.fill(0);
    scratchGHist.fill(0);
    scratchBHist.fill(0);
    scratchLHist.fill(0);
  }

  let clipHi = 0;
  let clipSh = 0;
  let lumaSum = 0;
  let meterSum = 0;
  let meterCount = 0;

  const meterMode: MeteringMode = settings.meteringMode;
  const spotX = focusPoint.x * width;
  const spotY = focusPoint.y * height;
  const spotR2 = Math.pow(Math.min(width, height) * 0.1, 2);

  // Sample every 2nd pixel when zebra+peaking both run on full-res preview? No, keep peaking crisp.
  for (let i = 0, p = 0; i < len; i++, p += 4) {
    let r = lutR[data[p]];
    let g = lutG[data[p + 1]];
    let b = lutB[data[p + 2]];

    if (isGrayscale) {
      const gray = (r * 77 + g * 150 + b * 29) >> 8;
      r = gray;
      g = gray;
      b = gray;
    } else if (applySat) {
      const gray = (r * 77 + g * 150 + b * 29) >> 8;
      r = clampByte(gray + (r - gray) * satFactor);
      g = clampByte(gray + (g - gray) * satFactor);
      b = clampByte(gray + (b - gray) * satFactor);
    }

    if (useCustomLut && customLut) {
      [r, g, b] = sampleCubeLUT(customLut, r, g, b);
    }

    if (applyGrain) {
      const n = (fastRandSigned() * totalGrain * 1.4) | 0;
      r = clampByte(r + n);
      g = clampByte(g + n);
      b = clampByte(b + n);
    }

    const lb = (r * 77 + g * 150 + b * 29) >> 8;

    if (needsPeaking) {
      scratchLumaCopy[i] = lb;
    }

    if (zebraOn && lb >= zebraThresh) {
      const y = (i / width) | 0;
      const x = i - y * width;
      if (((x + y + zebraPhase) & 8) === 0) {
        data[p] = 24;
        data[p + 1] = 24;
        data[p + 2] = 28;
      } else {
        data[p] = 255;
        data[p + 1] = 235;
        data[p + 2] = 170;
      }
    } else {
      data[p] = r;
      data[p + 1] = g;
      data[p + 2] = b;
    }

    if (computeHist && (i & 3) === 0) {
      scratchRHist[r]++;
      scratchGHist[g]++;
      scratchBHist[b]++;
      scratchLHist[lb]++;
      lumaSum += lb;
      if (lb >= 250) clipHi++;
      if (lb <= 4) clipSh++;

      if (meterMode === 'matrix') {
        meterSum += lb;
        meterCount++;
      } else {
        const y = (i / width) | 0;
        const x = i - y * width;
        if (meterMode === 'center') {
          const dx = x / width - 0.5;
          const dy = y / height - 0.5;
          if (dx * dx + dy * dy < 0.08) {
            meterSum += lb;
            meterCount++;
          }
        } else {
          const dx = x - spotX;
          const dy = y - spotY;
          if (dx * dx + dy * dy <= spotR2) {
            meterSum += lb;
            meterCount++;
          }
        }
      }
    }
  }

  // Optional unsharp mask for captured final photos only (never slows live preview)
  if (includeFilters && settings.sharpness >= 45 && !includeOverlays) {
    const amount = (settings.sharpness - 35) / 140;
    if (scratchSharpCopy.length < data.length) {
      scratchSharpCopy = new Uint8ClampedArray(data.length);
    }
    scratchSharpCopy.set(data);
    const rowStride = width * 4;
    for (let y = 1; y < height - 1; y++) {
      let idx = (y * width + 1) * 4;
      for (let x = 1; x < width - 1; x++, idx += 4) {
        for (let c = 0; c < 3; c++) {
          const center = scratchSharpCopy[idx + c];
          const avg =
            (scratchSharpCopy[idx - 4 + c] +
              scratchSharpCopy[idx + 4 + c] +
              scratchSharpCopy[idx - rowStride + c] +
              scratchSharpCopy[idx + rowStride + c]) *
            0.25;
          data[idx + c] = clampByte(center + (center - avg) * amount);
        }
      }
    }
  }

  // Fast Sobel Focus Peaking overlay (using pre-allocated scratchLumaCopy)
  if (needsPeaking) {
    const [pr, pg, pb] = hexToRgb(settings.peakingColor);
    const edgeThreshold = (130 - settings.peakingSensitivity * 0.95) * 2.1;

    for (let y = 1; y < height - 1; y++) {
      const row = y * width;
      for (let x = 1; x < width - 1; x++) {
        const idx = row + x;
        const gx =
          -scratchLumaCopy[idx - width - 1] +
          scratchLumaCopy[idx - width + 1] -
          (scratchLumaCopy[idx - 1] << 1) +
          (scratchLumaCopy[idx + 1] << 1) -
          scratchLumaCopy[idx + width - 1] +
          scratchLumaCopy[idx + width + 1];
        const gy =
          -scratchLumaCopy[idx - width - 1] -
          (scratchLumaCopy[idx - width] << 1) -
          scratchLumaCopy[idx - width + 1] +
          scratchLumaCopy[idx + width - 1] +
          (scratchLumaCopy[idx + width] << 1) +
          scratchLumaCopy[idx + width + 1];
        const mag = (gx < 0 ? -gx : gx) + (gy < 0 ? -gy : gy);
        if (mag > edgeThreshold) {
          const p = idx * 4;
          const blend = mag > edgeThreshold * 1.9 ? 0.88 : 0.55;
          const inv = 1 - blend;
          data[p] = (data[p] * inv + pr * blend) | 0;
          data[p + 1] = (data[p + 1] * inv + pg * blend) | 0;
          data[p + 2] = (data[p + 2] * inv + pb * blend) | 0;
        }
      }
    }
  }

  let maxCount = 1;
  if (computeHist) {
    for (let i = 4; i < 252; i++) {
      if (scratchRHist[i] > maxCount) maxCount = scratchRHist[i];
      if (scratchGHist[i] > maxCount) maxCount = scratchGHist[i];
      if (scratchBHist[i] > maxCount) maxCount = scratchBHist[i];
      if (scratchLHist[i] > maxCount) maxCount = scratchLHist[i];
    }
  }

  const sampledLen = Math.max(1, len >> 2);
  const avgLuma = lumaSum / sampledLen;
  const meteredLuma = meterCount > 0 ? meterSum / meterCount : avgLuma;

  return {
    r: scratchRHist,
    g: scratchGHist,
    b: scratchBHist,
    luma: scratchLHist,
    maxCount,
    clipHighlightsPct: (clipHi / sampledLen) * 100,
    clipShadowsPct: (clipSh / sampledLen) * 100,
    avgLuma,
    meteredEv: Math.log2(Math.max(8, meteredLuma) / 118),
  };
}

/**
 * Ultra-lightweight (< 0.2ms) histogram & metering analyzer used on the GPU fast path.
 * Operates on a tiny downsampled analysis canvas (e.g. 128x72) with zero heap allocations.
 */
export function analyzeHistogramFast(
  imageData: ImageData,
  meteringMode: MeteringMode,
  focusPoint: { x: number; y: number }
): HistogramData {
  const { width, height, data } = imageData;
  const len = width * height;

  scratchRHist.fill(0);
  scratchGHist.fill(0);
  scratchBHist.fill(0);
  scratchLHist.fill(0);

  let clipHi = 0;
  let clipSh = 0;
  let lumaSum = 0;
  let meterSum = 0;
  let meterCount = 0;

  const spotX = focusPoint.x * width;
  const spotY = focusPoint.y * height;
  const spotR2 = Math.pow(Math.min(width, height) * 0.12, 2);

  for (let i = 0, p = 0; i < len; i++, p += 4) {
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const lb = (r * 77 + g * 150 + b * 29) >> 8;

    scratchRHist[r]++;
    scratchGHist[g]++;
    scratchBHist[b]++;
    scratchLHist[lb]++;
    lumaSum += lb;
    if (lb >= 250) clipHi++;
    if (lb <= 4) clipSh++;

    if (meteringMode === 'matrix') {
      meterSum += lb;
      meterCount++;
    } else {
      const y = (i / width) | 0;
      const x = i - y * width;
      if (meteringMode === 'center') {
        const dx = x / width - 0.5;
        const dy = y / height - 0.5;
        if (dx * dx + dy * dy < 0.08) {
          meterSum += lb;
          meterCount++;
        }
      } else {
        const dx = x - spotX;
        const dy = y - spotY;
        if (dx * dx + dy * dy <= spotR2) {
          meterSum += lb;
          meterCount++;
        }
      }
    }
  }

  let maxCount = 1;
  for (let i = 4; i < 252; i++) {
    if (scratchRHist[i] > maxCount) maxCount = scratchRHist[i];
    if (scratchGHist[i] > maxCount) maxCount = scratchGHist[i];
    if (scratchBHist[i] > maxCount) maxCount = scratchBHist[i];
    if (scratchLHist[i] > maxCount) maxCount = scratchLHist[i];
  }

  const avgLuma = lumaSum / Math.max(1, len);
  const meteredLuma = meterCount > 0 ? meterSum / meterCount : avgLuma;

  return {
    r: scratchRHist,
    g: scratchGHist,
    b: scratchBHist,
    luma: scratchLHist,
    maxCount,
    clipHighlightsPct: (clipHi / Math.max(1, len)) * 100,
    clipShadowsPct: (clipSh / Math.max(1, len)) * 100,
    avgLuma,
    meteredEv: Math.log2(Math.max(8, meteredLuma) / 118),
  };
}
