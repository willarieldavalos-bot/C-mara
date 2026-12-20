import { PerformanceProfile } from '../types/camera';

export interface DeviceCapabilities {
  cores: number;
  memoryGb: number | null;
  tier: Exclude<PerformanceProfile, 'auto'>;
  recommendedScale: number; // processing resolution multiplier (0.35 .. 1.0)
  previewMaxWidth: number;
  analysisWidth: number;
  analysisHeight: number;
  hasMediaDevices: boolean;
  hasMediaRecorder: boolean;
  hasWebAudio: boolean;
  hasIndexedDb: boolean;
  hasTouch: boolean;
  isIOS: boolean;
  supportedVideoMime: string | null;
  label: string;
}

let cachedCaps: DeviceCapabilities | null = null;

/**
 * Safely detects hardware & browser capabilities across older phones, tablets, WebViews,
 * iOS Safari, Android Chrome, and desktops without crashing on missing APIs.
 */
export function detectDeviceCapabilities(): DeviceCapabilities {
  if (cachedCaps) return cachedCaps;

  const nav = typeof navigator !== 'undefined' ? navigator : null;
  const win = typeof window !== 'undefined' ? window : null;

  const cores = Math.max(1, nav?.hardwareConcurrency || 4);
  const memRaw = nav && 'deviceMemory' in nav ? (nav as unknown as { deviceMemory?: number }).deviceMemory : undefined;
  const memoryGb = typeof memRaw === 'number' && memRaw > 0 ? memRaw : null;
  const ua = nav?.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/.test(ua);
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const hasTouch = Boolean(win && ('ontouchstart' in win || (nav?.maxTouchPoints ?? 0) > 0));

  let tier: Exclude<PerformanceProfile, 'auto'> = 'balanced';
  if (cores <= 2 || (memoryGb !== null && memoryGb <= 2)) {
    tier = 'eco';
  } else if (cores >= 8 && (!isMobile || (memoryGb !== null && memoryGb >= 6))) {
    tier = 'ultra';
  } else {
    tier = 'balanced';
  }

  const hasMediaDevices = Boolean(nav?.mediaDevices && typeof nav.mediaDevices.getUserMedia === 'function');
  const hasMediaRecorder = Boolean(win && 'MediaRecorder' in win);
  const hasWebAudio = Boolean(win && ('AudioContext' in win || 'webkitAudioContext' in win));
  const hasIndexedDb = Boolean(win && 'indexedDB' in win);

  // Pick best widely compatible MediaRecorder MIME type
  let supportedVideoMime: string | null = null;
  if (hasMediaRecorder && typeof MediaRecorder.isTypeSupported === 'function') {
    const candidates = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm;codecs=h264,opus',
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      'video/mp4',
      'video/webm',
    ];
    supportedVideoMime = candidates.find((m) => {
      try {
        return MediaRecorder.isTypeSupported(m);
      } catch {
        return false;
      }
    }) || null;
  }

  const tierCfg = getProfileConfig(tier);
  const label =
    tier === 'ultra'
      ? `Ultra (${cores} núcleos)`
      : tier === 'eco'
      ? `Eco (${cores} núcleos)`
      : `Equilibrado (${cores} núcleos)`;

  cachedCaps = {
    cores,
    memoryGb,
    tier,
    recommendedScale: tierCfg.processScale,
    previewMaxWidth: tierCfg.previewWidth,
    analysisWidth: tierCfg.analysisWidth,
    analysisHeight: tierCfg.analysisHeight,
    hasMediaDevices,
    hasMediaRecorder,
    hasWebAudio,
    hasIndexedDb,
    hasTouch,
    isIOS,
    supportedVideoMime,
    label,
  };

  return cachedCaps;
}

export interface ProfileConfig {
  previewWidth: number;
  previewHeight: number;
  processScale: number;
  analysisWidth: number;
  analysisHeight: number;
  targetFps: number;
  histogramIntervalMs: number;
}

export function getProfileConfig(profile: Exclude<PerformanceProfile, 'auto'>): ProfileConfig {
  switch (profile) {
    case 'ultra':
      return {
        previewWidth: 1280,
        previewHeight: 720,
        processScale: 0.65,
        analysisWidth: 160,
        analysisHeight: 90,
        targetFps: 60,
        histogramIntervalMs: 85,
      };
    case 'eco':
      return {
        previewWidth: 640,
        previewHeight: 360,
        processScale: 0.42,
        analysisWidth: 96,
        analysisHeight: 54,
        targetFps: 30,
        histogramIntervalMs: 180,
      };
    case 'balanced':
    default:
      return {
        previewWidth: 960,
        previewHeight: 540,
        processScale: 0.5,
        analysisWidth: 128,
        analysisHeight: 72,
        targetFps: 60,
        histogramIntervalMs: 110,
      };
  }
}

/**
 * Progressive getUserMedia fallback cascade: tries desired resolution/lens first,
 * then degrades smoothly to 1080p -> 720p -> VGA -> `{ video: true }` so any device
 * with any camera sensor/driver opens cleanly without failing.
 */
export async function openCameraWithFallback(params: {
  facingMode: 'environment' | 'user';
  deviceId?: string;
  resolution: '1080p' | '4K' | '8K';
  fps: number;
}): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('UNSUPPORTED');
  }

  const resMap = {
    '1080p': { w: 1920, h: 1080 },
    '4K': { w: 3840, h: 2160 },
    '8K': { w: 7680, h: 4320 },
  };
  const desired = resMap[params.resolution];
  const idealFps = Math.min(60, Math.max(24, params.fps));

  const attempts: MediaTrackConstraints[] = [];

  if (params.deviceId) {
    attempts.push({
      deviceId: { exact: params.deviceId },
      width: { ideal: desired.w },
      height: { ideal: desired.h },
      frameRate: { ideal: idealFps },
    });
    attempts.push({
      deviceId: { exact: params.deviceId },
      width: { ideal: 1280 },
      height: { ideal: 720 },
    });
  }

  attempts.push({
    facingMode: { ideal: params.facingMode },
    width: { ideal: desired.w },
    height: { ideal: desired.h },
    frameRate: { ideal: idealFps },
  });
  attempts.push({
    facingMode: { ideal: params.facingMode },
    width: { ideal: 1920 },
    height: { ideal: 1080 },
  });
  attempts.push({
    facingMode: { ideal: params.facingMode },
    width: { ideal: 1280 },
    height: { ideal: 720 },
  });
  attempts.push({
    facingMode: { ideal: params.facingMode },
    width: { ideal: 640 },
    height: { ideal: 480 },
  });
  attempts.push({ facingMode: params.facingMode });

  let lastErr: unknown;
  for (const video of attempts) {
    try {
      return await navigator.mediaDevices.getUserMedia({ video, audio: false });
    } catch (err) {
      lastErr = err;
    }
  }

  // Final bare fallback for legacy desktop webcams that reject facingMode
  try {
    return await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
  } catch (err) {
    throw lastErr || err;
  }
}

/**
 * Legacy-safe requestAnimationFrame fallback for older WebViews.
 */
export function requestFrameSafe(cb: (now: number) => void): number {
  if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
    return window.requestAnimationFrame(cb);
  }
  return window.setTimeout(() => cb(performance.now()), 16);
}

export function cancelFrameSafe(id: number): void {
  if (typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
    window.cancelAnimationFrame(id);
  } else {
    window.clearTimeout(id);
  }
}

/**
 * Requests DeviceOrientation permission cleanly on iOS 13+ Safari.
 */
export async function requestOrientationPermissionIfNeeded(): Promise<boolean> {
  try {
    const DO = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (typeof DO?.requestPermission === 'function') {
      const res = await DO.requestPermission();
      return res === 'granted';
    }
    return true;
  } catch {
    return false;
  }
}
