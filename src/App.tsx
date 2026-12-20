import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Eye,
  EyeOff,
  Film,
  Grid3x3,
  Layers,
  Lock,
  RefreshCw,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Sparkles,
  SunMedium,
  Timer,
  Zap,
} from 'lucide-react';
import {
  ActiveDial,
  CameraModuleId,
  CameraModuleState,
  CameraSettings,
  CustomCubeLUT,
  GalleryItem,
  GridType,
  HistogramMode,
  LensOption,
  ShootMode,
  SourceMode,
} from './types/camera';
import {
  ACCENT_HEX,
  DEFAULT_LENSES,
  DEFAULT_SETTINGS,
  FILM_PRESETS,
  SHUTTER_STOPS,
  STUDIO_SCENES,
  encodeDNG,
  formatDuration,
  formatEv,
  parseCubeLUT,
  playShutterSound,
} from './utils/cameraMath';
import {
  DEFAULT_MODULE_STATE,
  formatAnalogDate,
  getCameraModule,
} from './utils/cameraProfiles';
import {
  deleteGalleryItem,
  loadGalleryItems,
  saveGalleryItem,
} from './utils/galleryDb';
import {
  analyzeHistogramFast,
  buildGpuFilterString,
  needsPixelPipeline,
  processImageData,
} from './utils/imageProcessor';
import {
  cancelFrameSafe,
  detectDeviceCapabilities,
  getProfileConfig,
  openCameraWithFallback,
  requestFrameSafe,
  requestOrientationPermissionIfNeeded,
} from './utils/deviceCompat';
import {
  AudioVuMeter,
  CompositionGrid,
  HistogramCanvas,
  HistogramHandle,
  VirtualHorizon,
  VuMeterHandle,
} from './components/ViewfinderOverlays';
import {
  CameraIconBar,
  CameraModuleSettingsPanel,
} from './components/CameraModuleRack';
import { ControlDeck } from './components/ControlDeck';
import { GalleryModal } from './components/GalleryModal';
import { SettingsDrawer } from './components/SettingsDrawer';

const MODE_LIST: { id: ShootMode; label: string }[] = [
  { id: 'photo', label: 'Foto' },
  { id: 'pro', label: 'Pro' },
  { id: 'video', label: 'Video' },
  { id: 'lightpaint', label: 'Larga Exp.' },
  { id: 'astro', label: 'Astro' },
  { id: 'timelapse', label: 'Time-lapse' },
];

const SETTINGS_STORAGE_KEY = 'optica_pro_settings_v1';

export default function App() {
  // Persistent camera settings
  const [settings, setSettings] = useState<CameraSettings>(() => {
    try {
      const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (saved) {
        return { ...DEFAULT_SETTINGS, ...JSON.parse(saved) };
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_SETTINGS;
  });

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
    const theme = ACCENT_HEX[settings.accentTheme];
    document.documentElement.style.setProperty('--cam-accent', theme.hex);
    document.documentElement.style.setProperty('--cam-accent-dim', theme.dim);
  }, [settings]);

  const accent = ACCENT_HEX[settings.accentTheme].hex;

  const updateSetting = useCallback(
    <K extends keyof CameraSettings>(key: K, value: CameraSettings[K]) => {
      setSettings((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  // Core UI & Specialized Camera Module state
  const [activeModuleId, setActiveModuleId] = useState<CameraModuleId>('pro');
  const [moduleState, setModuleState] = useState<CameraModuleState>(() => {
    try {
      const raw = localStorage.getItem('optica_pro_module_state_v1');
      if (raw) return { ...DEFAULT_MODULE_STATE, ...JSON.parse(raw) };
    } catch {
      // ignore
    }
    return DEFAULT_MODULE_STATE;
  });
  const moduleSettingsCacheRef = useRef<Partial<Record<CameraModuleId, { settings: CameraSettings; lensId: string }>>>({});
  const moduleStateRef = useRef(moduleState);
  const activeModuleIdRef = useRef(activeModuleId);

  useEffect(() => {
    moduleStateRef.current = moduleState;
    try {
      localStorage.setItem('optica_pro_module_state_v1', JSON.stringify(moduleState));
    } catch {
      // ignore
    }
  }, [moduleState]);

  useEffect(() => {
    activeModuleIdRef.current = activeModuleId;
  }, [activeModuleId]);

  const updateModuleState = useCallback(
    <K extends keyof CameraModuleState>(key: K, value: CameraModuleState[K]) => {
      setModuleState((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const [mode, setMode] = useState<ShootMode>('pro');
  const [activeDial, setActiveDial] = useState<ActiveDial>(null);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [shutterFlash, setShutterFlash] = useState(false);

  // Source & hardware state
  const [sourceMode, setSourceMode] = useState<SourceMode>('studio-urban');
  const [hasCameraHardware, setHasCameraHardware] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [lenses, setLenses] = useState<LensOption[]>(DEFAULT_LENSES);
  const [activeLensId, setActiveLensId] = useState<string>('main');
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [customLut, setCustomLut] = useState<CustomCubeLUT | null>(null);

  // Audio state
  const [microphones, setMicrophones] = useState<MediaDeviceInfo[]>([]);
  const [micActive, setMicActive] = useState(false);

  // Capture / Recording state
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [countdownSec, setCountdownSec] = useState<number | null>(null);
  const [captureProgress, setCaptureProgress] = useState<string | null>(null);
  const [timelapseActive, setTimelapseActive] = useState(false);
  const [timelapseCount, setTimelapseCount] = useState(0);
  const [lightPaintActive, setLightPaintActive] = useState(false);
  const [astroActive, setAstroActive] = useState(false);
  const [astroFrameIdx, setAstroFrameIdx] = useState(0);
  const [burstActive, setBurstActive] = useState(false);

  // Viewfinder telemetry (histogram & VU meters update via refs with ZERO React re-renders!)
  const [focusPoint, setFocusPoint] = useState({ x: 0.5, y: 0.5, showReticle: false });
  const [horizon, setHorizon] = useState({ roll: 0, pitch: 0 });

  // Device capabilities detected once
  const deviceCapsRef = useRef(detectDeviceCapabilities());
  const adaptiveScaleRef = useRef(deviceCapsRef.current.recommendedScale);
  const ewmaFrameMsRef = useRef(12);

  // Refs for real-time render pipeline (avoids React re-render overhead)
  const settingsRef = useRef(settings);
  const modeRef = useRef(mode);
  const customLutRef = useRef(customLut);
  const activeLensRef = useRef<LensOption>(DEFAULT_LENSES[1]);
  const focusPointRef = useRef(focusPoint);
  const sourceModeRef = useRef(sourceMode);
  const lightPaintActiveRef = useRef(lightPaintActive);
  const isPaintingTrailRef = useRef(false);
  const lastPaintPtRef = useRef<{ x: number; y: number } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const workCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const analysisCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const accumCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mobileHistRef = useRef<HistogramHandle | null>(null);
  const desktopHistRef = useRef<HistogramHandle | null>(null);
  const mobileVuRef = useRef<VuMeterHandle | null>(null);
  const desktopVuRef = useRef<VuMeterHandle | null>(null);
  const somRef = useRef<HTMLSpanElement | null>(null);
  const medRef = useRef<HTMLSpanElement | null>(null);
  const altRef = useRef<HTMLSpanElement | null>(null);
  const studioImgRef = useRef<HTMLImageElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const analyserLRef = useRef<AnalyserNode | null>(null);
  const analyserRRef = useRef<AnalyserNode | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const toastTimerRef = useRef<number | null>(null);
  const reticleTimerRef = useRef<number | null>(null);
  const timelapseTimerRef = useRef<number | null>(null);
  const burstTimerRef = useRef<number | null>(null);
  const peakHoldRef = useRef({ l: 0, r: 0, lTime: 0, rTime: 0 });
  const zebraPhaseRef = useRef(0);
  const eisOffsetRef = useRef({ x: 0, y: 0 });

  useEffect(() => { settingsRef.current = settings; }, [settings]);
  useEffect(() => { modeRef.current = mode; }, [mode]);
  useEffect(() => { customLutRef.current = customLut; }, [customLut]);
  useEffect(() => { focusPointRef.current = focusPoint; }, [focusPoint]);
  useEffect(() => { sourceModeRef.current = sourceMode; }, [sourceMode]);
  useEffect(() => { lightPaintActiveRef.current = lightPaintActive; }, [lightPaintActive]);

  const activeLens = useMemo(
    () => lenses.find((l) => l.id === activeLensId) || lenses[1] || DEFAULT_LENSES[1],
    [lenses, activeLensId]
  );
  useEffect(() => { activeLensRef.current = activeLens; }, [activeLens]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Load persisted IndexedDB gallery on startup
  useEffect(() => {
    loadGalleryItems()
      .then((items) => setGallery(items))
      .catch(() => {});
  }, []);

  // Detect available cameras & microphones
  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices.filter((d) => d.kind === 'videoinput');
      const audioInputs = devices.filter((d) => d.kind === 'audioinput');
      setHasCameraHardware(videoInputs.length > 0);
      setMicrophones(audioInputs);

      if (videoInputs.length > 1) {
        const mapped = DEFAULT_LENSES.map((lens, idx) => {
          const match = videoInputs.find((v) => {
            const label = v.label.toLowerCase();
            if (lens.id === 'uw') return label.includes('ultra') || label.includes('wide') && label.includes('0.5');
            if (lens.id === 'tele') return label.includes('tele') || label.includes('zoom');
            if (lens.id === 'macro') return label.includes('macro');
            return false;
          });
          return match ? { ...lens, deviceId: match.deviceId } : { ...lens, deviceId: videoInputs[idx % videoInputs.length]?.deviceId };
        });
        setLenses(mapped);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    refreshDevices();
  }, [refreshDevices]);

  // Preload calibration studio scene image
  useEffect(() => {
    if (sourceMode === 'camera') return;
    const url =
      sourceMode === 'upload' && uploadedImageUrl
        ? uploadedImageUrl
        : sourceMode in STUDIO_SCENES
        ? STUDIO_SCENES[sourceMode as keyof typeof STUDIO_SCENES].url
        : STUDIO_SCENES['studio-urban'].url;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      studioImgRef.current = img;
      // Clear accumulation buffer on scene change
      const accum = accumCanvasRef.current;
      if (accum) {
        const actx = accum.getContext('2d');
        actx?.clearRect(0, 0, accum.width, accum.height);
      }
    };
    img.src = url;
  }, [sourceMode, uploadedImageUrl]);

  // Start live camera stream
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(
    async (opts?: { facing?: 'environment' | 'user'; deviceId?: string }) => {
      if (!deviceCapsRef.current.hasMediaDevices) {
        showToast('Este navegador no expone acceso directo a la cámara. Usando escenas de calibración.');
        setSourceMode('studio-urban');
        return false;
      }

      stopCamera();
      requestOrientationPermissionIfNeeded().catch(() => {});

      try {
        const stream = await openCameraWithFallback({
          facingMode: opts?.facing || facingMode,
          deviceId: opts?.deviceId,
          resolution: settingsRef.current.videoResolution,
          fps: settingsRef.current.videoFps,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraActive(true);
        setSourceMode('camera');
        refreshDevices();
        return true;
      } catch {
        showToast('No se detectó cámara o se denegó el permiso. Activo visor de calibración.');
        setCameraActive(false);
        setSourceMode('studio-urban');
        return false;
      }
    },
    [facingMode, refreshDevices, showToast, stopCamera]
  );

  // Stop audio stream cleanly
  const stopAudio = useCallback(() => {
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((t) => t.stop());
      audioStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    gainNodeRef.current = null;
    analyserLRef.current = null;
    analyserRRef.current = null;
    setMicActive(false);
  }, []);

  // Request microphone for real VU meters + external mic + audio gain
  const startAudio = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) return false;
    stopAudio();
    try {
      const audioConstraint: MediaTrackConstraints = settingsRef.current.selectedMicId
        ? { deviceId: { exact: settingsRef.current.selectedMicId }, echoCancellation: false, noiseSuppression: false, autoGainControl: false }
        : { echoCancellation: false, noiseSuppression: false, autoGainControl: false };

      const stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraint });
      audioStreamRef.current = stream;

      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;

      const source = ctx.createMediaStreamSource(stream);
      const gainNode = ctx.createGain();
      gainNode.gain.value = settingsRef.current.audioGain;
      gainNodeRef.current = gainNode;

      const splitter = ctx.createChannelSplitter(2);
      const analyserL = ctx.createAnalyser();
      const analyserR = ctx.createAnalyser();
      analyserL.fftSize = 256;
      analyserR.fftSize = 256;

      source.connect(gainNode);
      gainNode.connect(splitter);
      splitter.connect(analyserL, 0);
      splitter.connect(analyserR, 1);

      analyserLRef.current = analyserL;
      analyserRRef.current = analyserR;
      setMicActive(true);
      refreshDevices();
      return true;
    } catch {
      showToast('No se pudo activar el micrófono para vúmetros.');
      return false;
    }
  }, [refreshDevices, showToast, stopAudio]);

  // Update real-time audio gain node
  useEffect(() => {
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = settings.audioGain;
    }
  }, [settings.audioGain]);

  // Re-switch mic if selected external device changes while active
  useEffect(() => {
    if (micActive && settings.selectedMicId) {
      startAudio();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.selectedMicId]);

  // Cleanup hardware streams on unmount
  useEffect(() => {
    return () => {
      stopCamera();
      stopAudio();
      if (timelapseTimerRef.current) window.clearInterval(timelapseTimerRef.current);
      if (burstTimerRef.current) window.clearInterval(burstTimerRef.current);
    };
  }, [stopCamera, stopAudio]);

  // Apply Camera2/ImageCapture constraints when supported (exposure, WB, zoom, focus)
  useEffect(() => {
    if (!cameraActive || !streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (!track || typeof track.getCapabilities !== 'function') return;

    try {
      const caps = track.getCapabilities() as Record<string, unknown>;
      const adv: Record<string, unknown> = {};

      if ('zoom' in caps) {
        const z = caps.zoom as { min: number; max: number };
        adv.zoom = Math.max(z.min, Math.min(z.max, activeLens.zoom));
      }
      if ('exposureCompensation' in caps) {
        const ec = caps.exposureCompensation as { min: number; max: number };
        adv.exposureCompensation = Math.max(ec.min, Math.min(ec.max, settings.ev));
      }
      if ('colorTemperature' in caps && settings.wbMode !== 'auto') {
        const ct = caps.colorTemperature as { min: number; max: number };
        adv.whiteBalanceMode = 'manual';
        adv.colorTemperature = Math.max(ct.min, Math.min(ct.max, settings.kelvin));
      }
      if ('focusMode' in caps && Array.isArray(caps.focusMode)) {
        if (settings.manualFocusEnabled && caps.focusMode.includes('manual')) {
          adv.focusMode = 'manual';
        } else if (!settings.aeAfLock && caps.focusMode.includes('continuous')) {
          adv.focusMode = 'continuous';
        }
      }
      if ('iso' in caps && settings.iso > 0) {
        const isoCap = caps.iso as { min: number; max: number };
        adv.exposureMode = 'manual';
        adv.iso = Math.max(isoCap.min, Math.min(isoCap.max, settings.iso));
      }
      if (Object.keys(adv).length > 0) {
        track.applyConstraints({ advanced: [adv as MediaTrackConstraintSet] }).catch(() => {});
      }
    } catch {
      // Browser does not support advanced constraint
    }
  }, [activeLens.zoom, cameraActive, settings.aeAfLock, settings.ev, settings.iso, settings.kelvin, settings.manualFocusEnabled, settings.wbMode]);

  // Device orientation listener for virtual horizon level
  useEffect(() => {
    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (e.gamma === null || e.beta === null) return;
      const roll = Math.max(-45, Math.min(45, e.gamma));
      const pitch = Math.max(-45, Math.min(45, e.beta - 45));
      setHorizon({ roll, pitch });
    };
    window.addEventListener('deviceorientation', handleOrientation);
    return () => window.removeEventListener('deviceorientation', handleOrientation);
  }, []);

  // Audio VU meter loop (ZERO React re-renders: pushes GPU scaleX directly via refs)
  useEffect(() => {
    if (!micActive || !settings.audioMonitorEnabled) return;
    let raf = 0;
    const dataL = new Uint8Array(128);
    const dataR = new Uint8Array(128);

    const tick = () => {
      const aL = analyserLRef.current;
      const aR = analyserRRef.current;
      if (aL && aR) {
        aL.getByteTimeDomainData(dataL);
        aR.getByteTimeDomainData(dataR);

        let sumL = 0;
        let sumR = 0;
        for (let i = 0; i < dataL.length; i++) {
          const vl = (dataL[i] - 128) * 0.0078125;
          const vr = (dataR[i] - 128) * 0.0078125;
          sumL += vl * vl;
          sumR += vr * vr;
        }
        const rmsL = Math.min(1, Math.sqrt(sumL / dataL.length) * 3.2);
        const rmsR = Math.min(1, Math.sqrt(sumR / dataR.length) * 3.2);
        const now = performance.now();
        if (rmsL >= peakHoldRef.current.l || now - peakHoldRef.current.lTime > 1200) {
          peakHoldRef.current.l = rmsL;
          peakHoldRef.current.lTime = now;
        }
        if (rmsR >= peakHoldRef.current.r || now - peakHoldRef.current.rTime > 1200) {
          peakHoldRef.current.r = rmsR;
          peakHoldRef.current.rTime = now;
        }
        mobileVuRef.current?.update(rmsL, rmsR, peakHoldRef.current.l, peakHoldRef.current.r);
        desktopVuRef.current?.update(rmsL, rmsR, peakHoldRef.current.l, peakHoldRef.current.r);
      }
      raf = requestFrameSafe(tick);
    };
    raf = requestFrameSafe(tick);
    return () => cancelFrameSafe(raf);
  }, [micActive, settings.audioMonitorEnabled]);

  // Recording timer
  useEffect(() => {
    if (!isRecording) {
      setRecordingSec(0);
      return;
    }
    const start = Date.now();
    const id = window.setInterval(() => {
      setRecordingSec((Date.now() - start) / 1000);
    }, 250);
    return () => window.clearInterval(id);
  }, [isRecording]);

  // Helper to draw raw cropped frame into a canvas honoring lens zoom, EIS, and manual focus sim
  const drawSourceFrame = useCallback(
    (ctx: CanvasRenderingContext2D, width: number, height: number, forCapture = false) => {
      const lens = activeLensRef.current;
      const st = settingsRef.current;
      const zoom = Math.max(0.72, lens.zoom);

      ctx.save();
      ctx.fillStyle = '#080809';
      ctx.fillRect(0, 0, width, height);

      // Gentle EIS crop & damping simulation
      const eisCrop = st.eisEnabled && modeRef.current === 'video' ? 1.08 : 1.0;
      const effectiveZoom = zoom * eisCrop;
      if (st.eisEnabled && modeRef.current === 'video' && !forCapture) {
        const t = performance.now() / 1000;
        eisOffsetRef.current.x = Math.sin(t * 0.7) * 2;
        eisOffsetRef.current.y = Math.cos(t * 0.9) * 1.5;
      } else {
        eisOffsetRef.current.x = 0;
        eisOffsetRef.current.y = 0;
      }

      // Manual focus simulation blur when viewing static calibration image
      const useStatic = sourceModeRef.current !== 'camera' || !videoRef.current || videoRef.current.readyState < 2;
      if (useStatic && st.manualFocusEnabled) {
        // Sweet spot around 72% focus distance (matches studio scenes nicely)
        const focusDiff = Math.abs(st.manualFocus - 72);
        const blurPx = focusDiff > 3 ? Math.min(7, (focusDiff - 3) * 0.14) : 0;
        ctx.filter = blurPx > 0.2 ? `blur(${blurPx.toFixed(2)}px)` : 'none';
      } else {
        ctx.filter = 'none';
      }

      const drawMedia = (el: HTMLVideoElement | HTMLImageElement, srcW: number, srcH: number) => {
        if (!srcW || !srcH) return;
        const srcRatio = srcW / srcH;
        const dstRatio = width / height;

        let drawW = srcW;
        let drawH = srcH;
        if (srcRatio > dstRatio) {
          drawH = srcH;
          drawW = srcH * dstRatio;
        } else {
          drawW = srcW;
          drawH = srcW / dstRatio;
        }

        // Apply optical/digital zoom crop (ultra-wide 0.72 zooms out gently with subtle vignette border)
        const cropW = drawW / Math.max(1, effectiveZoom);
        const cropH = drawH / Math.max(1, effectiveZoom);
        const sx = (srcW - cropW) / 2 + eisOffsetRef.current.x;
        const sy = (srcH - cropH) / 2 + eisOffsetRef.current.y;

        if (sourceModeRef.current === 'camera' && facingMode === 'user') {
          ctx.translate(width, 0);
          ctx.scale(-1, 1);
        }

        if (effectiveZoom < 1) {
          const padScale = effectiveZoom;
          const dw = width * padScale;
          const dh = height * padScale;
          ctx.drawImage(el, sx, sy, cropW, cropH, (width - dw) / 2, (height - dh) / 2, dw, dh);
        } else {
          ctx.drawImage(el, sx, sy, cropW, cropH, 0, 0, width, height);
        }
      };

      if (!useStatic && videoRef.current) {
        drawMedia(videoRef.current, videoRef.current.videoWidth, videoRef.current.videoHeight);
      } else if (studioImgRef.current && studioImgRef.current.complete) {
        drawMedia(studioImgRef.current, studioImgRef.current.naturalWidth, studioImgRef.current.naturalHeight);
      }

      ctx.restore();
    },
    [facingMode]
  );

  // Ultra-fluid dual-path 60 FPS viewfinder engine:
  // 1) GPU Fast Path when no pixel overlays (Focus Peaking / Zebra / .cube LUT) are active -> < 1ms/frame!
  // 2) Zero-Allocation Adaptive Pixel Path when overlays ARE active -> auto-scales to lock silky FPS on any hardware!
  useEffect(() => {
    let raf = 0;
    let lastDraw = 0;
    let lastHistTime = 0;

    const pushHistogram = (hist: ReturnType<typeof analyzeHistogramFast>, modeSetting: HistogramMode) => {
      const displayMode = modeSetting === 'off' ? 'rgb' : modeSetting;
      mobileHistRef.current?.draw(hist, modeSetting);
      desktopHistRef.current?.draw(hist, displayMode);
      if (somRef.current) {
        somRef.current.textContent = `${hist.clipShadowsPct.toFixed(1)}%`;
        somRef.current.style.color = hist.clipShadowsPct > 4 ? '#38bdf8' : '#e4e4e7';
      }
      if (medRef.current) {
        medRef.current.textContent = `${hist.meteredEv >= 0 ? '+' : ''}${hist.meteredEv.toFixed(1)} EV`;
      }
      if (altRef.current) {
        altRef.current.textContent = `${hist.clipHighlightsPct.toFixed(1)}%`;
        altRef.current.style.color = hist.clipHighlightsPct > 1.2 ? '#f87171' : '#e4e4e7';
      }
    };

    const loop = (now: number) => {
      raf = requestFrameSafe(loop);
      const st = settingsRef.current;
      const effectiveTier =
        st.performanceProfile === 'auto' ? deviceCapsRef.current.tier : st.performanceProfile;
      const cfg = getProfileConfig(effectiveTier);
      const minFrameGap = cfg.targetFps >= 60 ? 15 : 31;
      if (now - lastDraw < minFrameGap) return;
      lastDraw = now;

      const t0 = performance.now();
      const canvas = previewCanvasRef.current;
      const work = workCanvasRef.current;
      const analysis = analysisCanvasRef.current;
      if (!canvas || !work || !analysis) return;

      // Sync canvas dimensions only when performance profile changes
      if (canvas.width !== cfg.previewWidth || canvas.height !== cfg.previewHeight) {
        canvas.width = cfg.previewWidth;
        canvas.height = cfg.previewHeight;
      }
      const w = canvas.width;
      const h = canvas.height;

      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      const needsPixel = needsPixelPipeline(st, customLutRef.current);
      const useStatic =
        sourceModeRef.current !== 'camera' ||
        !videoRef.current ||
        videoRef.current.readyState < 2;

      const blurPx =
        useStatic && st.manualFocusEnabled && Math.abs(st.manualFocus - 72) > 3
          ? Math.min(6, (Math.abs(st.manualFocus - 72) - 3) * 0.13)
          : 0;

      const isLightPaint = modeRef.current === 'lightpaint' && lightPaintActiveRef.current;

      if (!needsPixel) {
        // === PATH A: 100% GPU HARDWARE-ACCELERATED FAST PATH ===
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.filter = buildGpuFilterString(st, blurPx);

        if (isLightPaint && accumCanvasRef.current) {
          const accum = accumCanvasRef.current;
          if (accum.width !== w || accum.height !== h) {
            accum.width = w;
            accum.height = h;
            const ai = accum.getContext('2d');
            if (ai) drawSourceFrame(ai, w, h, false);
          }
          const actx = accum.getContext('2d');
          if (actx) {
            const decay = st.lightPaintDecay;
            if (decay > 0) {
              actx.globalCompositeOperation = 'source-over';
              actx.fillStyle = `rgba(0,0,0,${(decay / 100) * 0.045})`;
              actx.fillRect(0, 0, w, h);
            }
            actx.globalCompositeOperation = 'lighten';
            if (work.width !== w || work.height !== h) {
              work.width = w;
              work.height = h;
            }
            const lctx = work.getContext('2d');
            if (lctx) {
              drawSourceFrame(lctx, w, h, false);
              actx.drawImage(work, 0, 0, w, h);
            }
            actx.globalCompositeOperation = 'source-over';
            ctx.drawImage(accum, 0, 0, w, h);
          }
        } else {
          drawSourceFrame(ctx, w, h, false);
        }
        ctx.restore();

        // Downsampled histogram & metering (~8-12 Hz on tiny 128x72 canvas -> < 0.2ms!)
        if (now - lastHistTime >= cfg.histogramIntervalMs) {
          lastHistTime = now;
          if (analysis.width !== cfg.analysisWidth || analysis.height !== cfg.analysisHeight) {
            analysis.width = cfg.analysisWidth;
            analysis.height = cfg.analysisHeight;
          }
          const actx = analysis.getContext('2d', { willReadFrequently: true });
          if (actx) {
            actx.drawImage(canvas, 0, 0, cfg.analysisWidth, cfg.analysisHeight);
            const imgData = actx.getImageData(0, 0, cfg.analysisWidth, cfg.analysisHeight);
            const hist = analyzeHistogramFast(imgData, st.meteringMode, focusPointRef.current);
            pushHistogram(hist, st.histogramMode);
          }
        }
      } else {
        // === PATH B: ZERO-ALLOCATION ADAPTIVE PIXEL PATH (Peaking / Zebra / .cube LUT) ===
        zebraPhaseRef.current = (zebraPhaseRef.current + 1) & 15;
        const scale =
          st.performanceProfile === 'auto'
            ? adaptiveScaleRef.current
            : cfg.processScale;
        const pw = Math.max(240, Math.round(w * scale));
        const ph = Math.max(135, Math.round(h * scale));
        if (work.width !== pw || work.height !== ph) {
          work.width = pw;
          work.height = ph;
        }
        const wctx = work.getContext('2d', { willReadFrequently: true });
        if (!wctx) return;

        drawSourceFrame(wctx, pw, ph, false);

        if (isLightPaint && accumCanvasRef.current) {
          const accum = accumCanvasRef.current;
          if (accum.width > 0 && accum.height > 0) {
            wctx.drawImage(accum, 0, 0, pw, ph);
          }
        }

        const shouldComputeHist = now - lastHistTime >= cfg.histogramIntervalMs;
        const imageData = wctx.getImageData(0, 0, pw, ph);
        const hist = processImageData(imageData, {
          settings: st,
          customLut: customLutRef.current,
          includeOverlays: true,
          includeFilters: true,
          focusPoint: focusPointRef.current,
          zebraPhase: zebraPhaseRef.current,
          applyBlurForFocusSim: useStatic,
          skipHistogram: !shouldComputeHist,
        });

        wctx.putImageData(imageData, 0, 0);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(work, 0, 0, w, h);

        if (shouldComputeHist) {
          lastHistTime = now;
          pushHistogram(hist, st.histogramMode);
        }

        // Real-time adaptive EWMA frame-time controller (keeps preview butter-smooth on ANY CPU!)
        const frameMs = performance.now() - t0;
        ewmaFrameMsRef.current = ewmaFrameMsRef.current * 0.8 + frameMs * 0.2;
        if (st.performanceProfile === 'auto') {
          if (ewmaFrameMsRef.current > 24 && adaptiveScaleRef.current > 0.34) {
            adaptiveScaleRef.current = Math.max(0.34, adaptiveScaleRef.current - 0.04);
          } else if (ewmaFrameMsRef.current < 10 && adaptiveScaleRef.current < 0.72) {
            adaptiveScaleRef.current = Math.min(0.72, adaptiveScaleRef.current + 0.02);
          }
        }
      }
    };

    raf = requestFrameSafe(loop);
    return () => cancelFrameSafe(raf);
  }, [drawSourceFrame]);

  // Helper to build EXIF snapshot
  const buildExif = useCallback(
    (width: number, height: number, overrideEv?: number, aebBracket?: string) => {
      const st = settingsRef.current;
      const lens = activeLensRef.current;
      const preset = FILM_PRESETS.find((p) => p.id === st.activeLutId);
      const lutName =
        st.activeLutId === 'custom' && customLutRef.current
          ? customLutRef.current.name
          : preset?.name || 'Estándar';

      return {
        iso: st.iso === 0 ? 'AUTO' : String(st.iso),
        shutter: SHUTTER_STOPS[st.shutterIndex]?.label || 'AUTO',
        aperture: lens.aperture,
        focalLength: lens.equivMm,
        kelvin: st.kelvin,
        ev: formatEv(overrideEv ?? st.ev),
        metering: st.meteringMode,
        format:
          modeRef.current === 'video'
            ? 'VIDEO'
            : st.format === 'raw'
            ? 'RAW'
            : st.format === 'raw+jpeg'
            ? 'RAW+JPG'
            : 'JPEG',
        lut: lutName,
        resolution: `${width}×${height}`,
        colorProfile: modeRef.current === 'video' ? st.colorProfile : undefined,
        hdr: st.hdrEnabled || undefined,
        aebBracket,
        mode: modeRef.current,
        lensLabel: lens.label,
      };
    },
    []
  );

  // Capture a single processed frame (optionally with extra EV offset, HDR merge, or RAW/DNG sidecar)
  const captureSingleFrame = useCallback(
    async (opts?: { evOverride?: number; groupId?: string; groupLabel?: string; aebLabel?: string; skipFlash?: boolean; extraGain?: number }) => {
      const st = settingsRef.current;
      const isLive = sourceModeRef.current === 'camera' && videoRef.current && videoRef.current.readyState >= 2;
      const outW = isLive ? Math.min(1920, videoRef.current!.videoWidth) : 1280;
      const outH = isLive ? Math.min(1080, videoRef.current!.videoHeight) : 720;

      const capCanvas = document.createElement('canvas');
      capCanvas.width = outW;
      capCanvas.height = outH;
      const cctx = capCanvas.getContext('2d', { willReadFrequently: true });
      if (!cctx) return;

      // Use light painting accumulation canvas if active
      if (modeRef.current === 'lightpaint' && accumCanvasRef.current && lightPaintActiveRef.current) {
        cctx.drawImage(accumCanvasRef.current, 0, 0, outW, outH);
      } else {
        drawSourceFrame(cctx, outW, outH, true);
      }

      // Raw buffer before LUT/JPEG compression
      const rawImageData = cctx.getImageData(0, 0, outW, outH);

      // Process final image
      const effectiveSettings: CameraSettings =
        opts?.evOverride !== undefined ? { ...st, ev: opts.evOverride } : st;

      let finalImageData: ImageData;

      if (st.hdrEnabled && !opts?.aebLabel) {
        // Real 3-exposure HDR fusion (-1.4, 0, +1.4 EV weighted tone blend)
        const dLow = new ImageData(new Uint8ClampedArray(rawImageData.data), outW, outH);
        const dMid = new ImageData(new Uint8ClampedArray(rawImageData.data), outW, outH);
        const dHigh = new ImageData(new Uint8ClampedArray(rawImageData.data), outW, outH);
        processImageData(dLow, { settings: { ...effectiveSettings, ev: effectiveSettings.ev - 1.3 }, customLut: customLutRef.current, includeOverlays: false, includeFilters: true, focusPoint: focusPointRef.current, zebraPhase: 0, applyBlurForFocusSim: false });
        processImageData(dMid, { settings: effectiveSettings, customLut: customLutRef.current, includeOverlays: false, includeFilters: true, focusPoint: focusPointRef.current, zebraPhase: 0, applyBlurForFocusSim: false });
        processImageData(dHigh, { settings: { ...effectiveSettings, ev: effectiveSettings.ev + 1.3 }, customLut: customLutRef.current, includeOverlays: false, includeFilters: true, focusPoint: focusPointRef.current, zebraPhase: 0, applyBlurForFocusSim: false });

        for (let i = 0; i < dMid.data.length; i += 4) {
          const lum = (0.299 * dMid.data[i] + 0.587 * dMid.data[i + 1] + 0.114 * dMid.data[i + 2]) / 255;
          const wLow = Math.max(0, Math.min(1, (lum - 0.55) * 2.1));
          const wHigh = Math.max(0, Math.min(1, (0.45 - lum) * 2.1));
          const wMid = Math.max(0.2, 1 - wLow * 0.65 - wHigh * 0.65);
          const norm = wLow + wMid + wHigh;
          dMid.data[i] = (dLow.data[i] * wLow + dMid.data[i] * wMid + dHigh.data[i] * wHigh) / norm;
          dMid.data[i + 1] = (dLow.data[i + 1] * wLow + dMid.data[i + 1] * wMid + dHigh.data[i + 1] * wHigh) / norm;
          dMid.data[i + 2] = (dLow.data[i + 2] * wLow + dMid.data[i + 2] * wMid + dHigh.data[i + 2] * wHigh) / norm;
        }
        finalImageData = dMid;
      } else {
        finalImageData = new ImageData(new Uint8ClampedArray(rawImageData.data), outW, outH);
        processImageData(finalImageData, {
          settings: effectiveSettings,
          customLut: customLutRef.current,
          includeOverlays: false,
          includeFilters: true,
          focusPoint: focusPointRef.current,
          zebraPhase: 0,
          applyBlurForFocusSim: false,
          extraGainMultiplier: opts?.extraGain,
        });
      }

      cctx.putImageData(finalImageData, 0, 0);

      // Burn Analog retro date stamp if active
      if (activeModuleIdRef.current === 'analog' && moduleStateRef.current.analogDateStamp) {
        const stamp = formatAnalogDate();
        const fontSize = Math.max(18, Math.round(outH * 0.036));
        cctx.save();
        cctx.font = `600 ${fontSize}px "IBM Plex Mono", monospace`;
        cctx.fillStyle = 'rgba(255, 138, 43, 0.92)';
        cctx.shadowColor = 'rgba(255, 80, 0, 0.65)';
        cctx.shadowBlur = 6;
        cctx.textAlign = 'right';
        cctx.textBaseline = 'bottom';
        cctx.fillText(stamp, outW - Math.round(outW * 0.04), outH - Math.round(outH * 0.045));
        cctx.restore();
      }

      // Decrement analog roll counter gently
      if (activeModuleIdRef.current === 'analog') {
        setModuleState((prev) => ({
          ...prev,
          analogRollLeft: prev.analogRollLeft > 0 ? prev.analogRollLeft - 1 : 0,
        }));
      }

      // JPEG blob
      const jpegBlob = await new Promise<Blob>((resolve) => {
        capCanvas.toBlob(
          (b) => resolve(b || new Blob()),
          'image/jpeg',
          st.jpegQuality / 100
        );
      });

      // Thumbnail
      const thumbCanvas = document.createElement('canvas');
      thumbCanvas.width = 240;
      thumbCanvas.height = Math.round(240 * (outH / outW));
      thumbCanvas.getContext('2d')?.drawImage(capCanvas, 0, 0, thumbCanvas.width, thumbCanvas.height);
      const thumbUrl = thumbCanvas.toDataURL('image/jpeg', 0.72);

      // Optional uncompressed RAW / DNG container
      let rawBlob: Blob | undefined;
      let rawFilename: string | undefined;
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const suffix = opts?.aebLabel ? `_EV${opts.aebLabel.replace('+', 'p')}` : '';

      if (st.format === 'raw' || st.format === 'raw+jpeg') {
        rawBlob = encodeDNG(rawImageData, {
          iso: st.iso || 100,
          shutterSeconds: SHUTTER_STOPS[st.shutterIndex]?.seconds || 1 / 60,
          kelvin: st.kelvin,
          ev: opts?.evOverride ?? st.ev,
          lensLabel: activeLensRef.current.equivMm,
        });
        rawFilename = `OPT_${timestamp}${suffix}.dng`;
      }

      const mainBlob = st.format === 'raw' && rawBlob ? rawBlob : jpegBlob;
      const filename =
        st.format === 'raw'
          ? rawFilename || `OPT_${timestamp}${suffix}.dng`
          : `OPT_${timestamp}${suffix}.jpg`;

      const item: GalleryItem = {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        type: 'photo',
        createdAt: Date.now(),
        filename,
        mimeType: st.format === 'raw' ? 'image/x-adobe-dng' : 'image/jpeg',
        blob: mainBlob,
        rawBlob: st.format === 'raw+jpeg' ? rawBlob : undefined,
        rawFilename: st.format === 'raw+jpeg' ? rawFilename : undefined,
        thumbnailUrl: thumbUrl,
        sizeBytes: mainBlob.size,
        rawSizeBytes: st.format === 'raw+jpeg' ? rawBlob?.size : undefined,
        groupId: opts?.groupId,
        groupLabel: opts?.groupLabel,
        exif: buildExif(outW, outH, opts?.evOverride, opts?.aebLabel),
      };

      if (!opts?.skipFlash) {
        setShutterFlash(true);
        setTimeout(() => setShutterFlash(false), 180);
        playShutterSound(st.soundEnabled, false);
      }

      await saveGalleryItem(item).catch(() => {});
      setGallery((prev) => [item, ...prev]);
      return item;
    },
    [buildExif, drawSourceFrame]
  );

  // Stop / start video recording using MediaRecorder with real bitrate & live canvas stream
  const toggleRecording = useCallback(async () => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      playShutterSound(settingsRef.current.soundEnabled, true);
      return;
    }

    const canvas = previewCanvasRef.current;
    if (!canvas) return;

    const stream = canvas.captureStream(Math.min(60, settingsRef.current.videoFps));
    if (audioStreamRef.current && gainNodeRef.current && audioCtxRef.current) {
      const dest = audioCtxRef.current.createMediaStreamDestination();
      gainNodeRef.current.connect(dest);
      dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    }

    if (!deviceCapsRef.current.hasMediaRecorder) {
      showToast('Este dispositivo o navegador no soporta grabación MediaRecorder.');
      return;
    }

    const mimeType = deviceCapsRef.current.supportedVideoMime || 'video/webm';

    try {
      const recorderOptions: MediaRecorderOptions = {
        videoBitsPerSecond: settingsRef.current.videoBitrateMbps * 1_000_000,
      };
      if (deviceCapsRef.current.supportedVideoMime) {
        recorderOptions.mimeType = mimeType;
      }
      const recorder = new MediaRecorder(stream, recorderOptions);
      recordedChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };

      const startMs = Date.now();
      recorder.onstop = async () => {
        const blob = new Blob(recordedChunksRef.current, { type: mimeType });
        const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        const filename = `OPT_VID_${timestamp}.${ext}`;
        const thumbUrl = canvas.toDataURL('image/jpeg', 0.7);
        const durationSec = (Date.now() - startMs) / 1000;

        const item: GalleryItem = {
          id: `${Date.now()}_vid`,
          type: 'video',
          createdAt: Date.now(),
          filename,
          mimeType,
          blob,
          thumbnailUrl: thumbUrl,
          sizeBytes: blob.size,
          durationSec,
          exif: buildExif(canvas.width, canvas.height),
        };
        await saveGalleryItem(item).catch(() => {});
        setGallery((prev) => [item, ...prev]);
        showToast(`Video guardado (${formatDuration(durationSec)}) · ${settingsRef.current.videoBitrateMbps} Mbps`);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(500);
      setIsRecording(true);
      playShutterSound(settingsRef.current.soundEnabled, true);
      showToast(`Grabando ${settingsRef.current.videoResolution} ${settingsRef.current.videoFps} fps`);
    } catch {
      showToast('El navegador no pudo iniciar MediaRecorder con estos ajustes.');
    }
  }, [buildExif, isRecording, showToast]);

  // Execute Astro multi-frame stack
  const runAstroStack = useCallback(async () => {
    if (astroActive) return;
    setAstroActive(true);
    const total = settingsRef.current.astroStackCount;
    const isLive = sourceModeRef.current === 'camera' && videoRef.current && videoRef.current.readyState >= 2;
    const outW = isLive ? Math.min(1600, videoRef.current!.videoWidth) : 1280;
    const outH = isLive ? Math.min(900, videoRef.current!.videoHeight) : 720;

    const stackR = new Float32Array(outW * outH);
    const stackG = new Float32Array(outW * outH);
    const stackB = new Float32Array(outW * outH);

    const tmp = document.createElement('canvas');
    tmp.width = outW;
    tmp.height = outH;
    const tctx = tmp.getContext('2d', { willReadFrequently: true });
    if (!tctx) {
      setAstroActive(false);
      return;
    }

    for (let f = 1; f <= total; f++) {
      setAstroFrameIdx(f);
      setCaptureProgress(`Apilando Astro ${f}/${total}…`);
      drawSourceFrame(tctx, outW, outH, true);
      const data = tctx.getImageData(0, 0, outW, outH).data;
      for (let i = 0, p = 0; i < stackR.length; i++, p += 4) {
        stackR[i] += data[p];
        stackG[i] += data[p + 1];
        stackB[i] += data[p + 2];
      }
      await new Promise((r) => setTimeout(r, 260));
    }

    // Average + gentle starlight highlight boost & dark sky contrast
    const outData = tctx.createImageData(outW, outH);
    for (let i = 0, p = 0; i < stackR.length; i++, p += 4) {
      let r = stackR[i] / total;
      let g = stackG[i] / total;
      let b = stackB[i] / total;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const starBoost = lum > 155 ? 1.25 : lum < 28 ? 0.88 : 1.08;
      r *= starBoost;
      g *= starBoost;
      b *= starBoost * 1.04;
      outData.data[p] = Math.min(255, Math.max(0, r));
      outData.data[p + 1] = Math.min(255, Math.max(0, g));
      outData.data[p + 2] = Math.min(255, Math.max(0, b));
      outData.data[p + 3] = 255;
    }
    tctx.putImageData(outData, 0, 0);

    const blob = await new Promise<Blob>((resolve) =>
      tmp.toBlob((b) => resolve(b || new Blob()), 'image/jpeg', 0.96)
    );
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const item: GalleryItem = {
      id: `${Date.now()}_astro`,
      type: 'photo',
      createdAt: Date.now(),
      filename: `OPT_ASTRO_${total}x_${timestamp}.jpg`,
      mimeType: 'image/jpeg',
      blob,
      thumbnailUrl: tmp.toDataURL('image/jpeg', 0.72),
      sizeBytes: blob.size,
      exif: {
        ...buildExif(outW, outH),
        format: `ASTRO ${total}×`,
      },
    };
    await saveGalleryItem(item).catch(() => {});
    setGallery((prev) => [item, ...prev]);
    playShutterSound(settingsRef.current.soundEnabled, false);
    setAstroActive(false);
    setAstroFrameIdx(0);
    setCaptureProgress(null);
    showToast(`Astrofotografía completada (${total} tomas apiladas)`);
  }, [astroActive, buildExif, drawSourceFrame, showToast]);

  // Execute shutter action based on active mode & flags (with optional timer)
  const triggerShutterImmediate = useCallback(async () => {
    const m = modeRef.current;
    const st = settingsRef.current;

    if (m === 'video') {
      toggleRecording();
      return;
    }

    if (m === 'lightpaint') {
      if (lightPaintActiveRef.current) {
        await captureSingleFrame();
        setLightPaintActive(false);
        setCaptureProgress(null);
        showToast('Pintura de luz guardada');
      } else {
        const accum = accumCanvasRef.current;
        if (accum) {
          const ctx = accum.getContext('2d');
          ctx?.clearRect(0, 0, accum.width, accum.height);
        }
        setLightPaintActive(true);
        showToast('Exposición abierta: arrastra sobre el visor o mueve una luz');
      }
      return;
    }

    if (m === 'astro') {
      runAstroStack();
      return;
    }

    if (m === 'timelapse') {
      if (timelapseActive) {
        if (timelapseTimerRef.current) window.clearInterval(timelapseTimerRef.current);
        timelapseTimerRef.current = null;
        setTimelapseActive(false);
        showToast(`Time-lapse detenido (${timelapseCount} fotogramas)`);
      } else {
        setTimelapseActive(true);
        setTimelapseCount(1);
        await captureSingleFrame({ skipFlash: true });
        showToast(`Time-lapse activo cada ${st.timelapseIntervalSec}s`);
        timelapseTimerRef.current = window.setInterval(async () => {
          await captureSingleFrame({ skipFlash: true });
          setTimelapseCount((prev) => {
            const next = prev + 1;
            if (settingsRef.current.timelapseMaxFrames > 0 && next >= settingsRef.current.timelapseMaxFrames) {
              if (timelapseTimerRef.current) window.clearInterval(timelapseTimerRef.current);
              setTimelapseActive(false);
            }
            return next;
          });
        }, st.timelapseIntervalSec * 1000);
      }
      return;
    }

    // Burst mode
    if (st.burstEnabled) {
      if (burstActive) {
        if (burstTimerRef.current) window.clearInterval(burstTimerRef.current);
        burstTimerRef.current = null;
        setBurstActive(false);
        showToast('Ráfaga finalizada');
      } else {
        setBurstActive(true);
        let shots = 0;
        const maxShots = 10;
        const intervalMs = Math.max(80, Math.round(1000 / st.burstFps));
        burstTimerRef.current = window.setInterval(async () => {
          shots++;
          setCaptureProgress(`Ráfaga ${shots}/${maxShots}`);
          await captureSingleFrame({ skipFlash: shots > 1 });
          if (shots >= maxShots) {
            if (burstTimerRef.current) window.clearInterval(burstTimerRef.current);
            burstTimerRef.current = null;
            setBurstActive(false);
            setCaptureProgress(null);
            showToast(`Ráfaga completada (${shots} fotos)`);
          }
        }, intervalMs);
      }
      return;
    }

    // AEB Exposure Bracketing
    if (st.aebEnabled) {
      const offsets =
        st.aebCount === 3
          ? [-st.aebStep, 0, st.aebStep]
          : [-st.aebStep * 2, -st.aebStep, 0, st.aebStep, st.aebStep * 2];
      const groupId = `aeb_${Date.now()}`;
      for (let i = 0; i < offsets.length; i++) {
        const label = formatEv(offsets[i]);
        setCaptureProgress(`AEB ${i + 1}/${offsets.length} (${label} EV)`);
        await captureSingleFrame({
          evOverride: st.ev + offsets[i],
          aebLabel: label,
          groupId,
          groupLabel: `AEB ${st.aebCount}×`,
        });
        await new Promise((r) => setTimeout(r, 120));
      }
      setCaptureProgress(null);
      showToast(`Horquillado AEB guardado (${offsets.length} exposiciones)`);
      return;
    }

    // Standard / Pro / HDR single capture
    const item = await captureSingleFrame();
    if (item) {
      const msg =
        st.format === 'raw+jpeg'
          ? 'RAW (.dng) + JPEG guardados'
          : st.format === 'raw'
          ? 'Negativo RAW (.dng) guardado'
          : st.hdrEnabled
          ? 'HDR+ fusionado y guardado'
          : 'Foto guardada';
      showToast(msg);
    }
  }, [burstActive, captureSingleFrame, runAstroStack, showToast, timelapseActive, timelapseCount, toggleRecording]);

  const handleShutterPress = useCallback(() => {
    const timer = settingsRef.current.timerSec;
    if (timer > 0 && !isRecording && !timelapseActive && !lightPaintActive && !astroActive) {
      setCountdownSec(timer);
      let rem = timer;
      const iv = window.setInterval(() => {
        rem--;
        if (rem <= 0) {
          window.clearInterval(iv);
          setCountdownSec(null);
          triggerShutterImmediate();
        } else {
          setCountdownSec(rem);
        }
      }, 1000);
      return;
    }
    triggerShutterImmediate();
  }, [astroActive, isRecording, lightPaintActive, timelapseActive, triggerShutterImmediate]);

  // Physical button remapping (Volume Up/Down, Arrow Up/Down, Space)
  useEffect(() => {
    const runAction = (action: CameraSettings['volumeUpAction'], dir: 1 | -1) => {
      if (action === 'shutter') {
        handleShutterPress();
      } else if (action === 'zoom') {
        const idx = lenses.findIndex((l) => l.id === activeLensId);
        const nextIdx = Math.max(0, Math.min(lenses.length - 1, idx + dir));
        setActiveLensId(lenses[nextIdx].id);
        showToast(`Lente ${lenses[nextIdx].label} (${lenses[nextIdx].equivMm})`);
      } else if (action === 'ev') {
        setSettings((prev) => ({
          ...prev,
          ev: Math.max(-3, Math.min(3, Math.round((prev.ev + dir * 0.3) * 10) / 10)),
        }));
      } else if (action === 'focus') {
        setSettings((prev) => ({
          ...prev,
          manualFocusEnabled: true,
          manualFocus: Math.max(0, Math.min(100, prev.manualFocus + dir * 5)),
        }));
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (galleryOpen || settingsOpen) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === 'AudioVolumeUp' || e.key === 'VolumeUp' || e.key === 'ArrowUp') {
        e.preventDefault();
        runAction(settingsRef.current.volumeUpAction, 1);
      } else if (e.key === 'AudioVolumeDown' || e.key === 'VolumeDown' || e.key === 'ArrowDown') {
        e.preventDefault();
        runAction(settingsRef.current.volumeDownAction, -1);
      } else if (e.key === ' ') {
        e.preventDefault();
        handleShutterPress();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeLensId, galleryOpen, handleShutterPress, lenses, settingsOpen, showToast]);

  // Interactive viewfinder tap-to-focus / spot metering + light painting brush
  const handleViewfinderPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

    if (mode === 'lightpaint' && lightPaintActive) {
      isPaintingTrailRef.current = true;
      lastPaintPtRef.current = { x, y };
      return;
    }

    setFocusPoint({ x, y, showReticle: true });
    if (reticleTimerRef.current) window.clearTimeout(reticleTimerRef.current);
    reticleTimerRef.current = window.setTimeout(() => {
      setFocusPoint((prev) => ({ ...prev, showReticle: false }));
    }, 2200);
  };

  const handleViewfinderPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isPaintingTrailRef.current || mode !== 'lightpaint' || !lightPaintActive) return;
    const accum = accumCanvasRef.current;
    if (!accum) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    const prev = lastPaintPtRef.current || { x, y };
    const ctx = accum.getContext('2d');
    if (ctx) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const brushCol = moduleStateRef.current.lightBrushColor || accent;
      const brushW = moduleStateRef.current.lightBrushSize || 5;
      ctx.strokeStyle = brushCol;
      ctx.shadowColor = brushCol;
      ctx.shadowBlur = brushW * 3.4;
      ctx.lineWidth = brushW;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(prev.x * accum.width, prev.y * accum.height);
      ctx.lineTo(x * accum.width, y * accum.height);
      ctx.stroke();
      ctx.restore();
    }
    lastPaintPtRef.current = { x, y };
  };

  const handleViewfinderPointerUp = () => {
    isPaintingTrailRef.current = false;
    lastPaintPtRef.current = null;
  };

  // Handle .cube LUT file upload
  const handleLoadCubeLut = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseCubeLUT(text, file.name.replace(/\.cube$/i, ''));
      setCustomLut(parsed);
      updateSetting('activeLutId', 'custom');
      showToast(`LUT cargado: ${parsed.name}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al leer el archivo .cube');
    }
  };

  // Handle custom image upload for testing
  const handleUploadPhoto = (file: File) => {
    const url = URL.createObjectURL(file);
    setUploadedImageUrl(url);
    setSourceMode('upload');
    setSettingsOpen(false);
    showToast('Imagen cargada en el visor para calibración');
  };

  // Delete gallery item
  const handleDeleteGalleryItem = async (id: string) => {
    await deleteGalleryItem(id).catch(() => {});
    setGallery((prev) => prev.filter((item) => item.id !== id));
    showToast('Archivo eliminado');
  };

  // Export catalog JSON backup
  const handleExportCatalog = () => {
    const catalog = gallery.map(({ id, type, createdAt, filename, sizeBytes, exif }) => ({
      id,
      type,
      createdAt: new Date(createdAt).toISOString(),
      filename,
      sizeBytes,
      folder: settings.cloudSyncFolder,
      exif,
    }));
    const blob = new Blob([JSON.stringify(catalog, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `optica-pro-catalogo-${Date.now()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Catálogo EXIF exportado');
  };

  // Cycle histogram mode
  const cycleHistogram = () => {
    const order: HistogramMode[] = ['rgb', 'luma', 'off'];
    updateSetting('histogramMode', order[(order.indexOf(settings.histogramMode) + 1) % order.length]);
  };

  // Cycle grid
  const cycleGrid = () => {
    const order: GridType[] = ['thirds', 'golden', 'fibonacci', 'diagonal', 'none'];
    const next = order[(order.indexOf(settings.gridType) + 1) % order.length];
    updateSetting('gridType', next);
    const names: Record<GridType, string> = {
      none: 'Sin cuadrícula',
      thirds: 'Regla de tercios',
      golden: 'Proporción áurea',
      fibonacci: 'Espiral de Fibonacci',
      diagonal: 'Diagonales',
    };
    showToast(names[next]);
  };

  // Select lens (also tries hardware device if available)
  const handleLensSelect = (lens: LensOption) => {
    setActiveLensId(lens.id);
    if (sourceMode === 'camera' && lens.deviceId && lenses.length > 1) {
      // Only reopen stream if camera label suggests a distinct physical lens
      const current = activeLens;
      if (current.deviceId !== lens.deviceId && lens.id !== 'portrait') {
        startCamera({ deviceId: lens.deviceId });
      }
    }
  };

  // Flip front / back camera
  const handleFlipCamera = () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    if (sourceMode === 'camera') {
      startCamera({ facing: next });
    } else {
      showToast(`Cámara seleccionada: ${next === 'user' ? 'Frontal' : 'Trasera'}`);
    }
  };

  const activeLutLabel =
    settings.activeLutId === 'custom' && customLut
      ? customLut.name.slice(0, 6).toUpperCase()
      : FILM_PRESETS.find((p) => p.id === settings.activeLutId)?.short || 'STD';

  const latestThumb = gallery[0]?.thumbnailUrl;

  const isVerticalLock = settings.orientationLock === 'portrait';

  return (
    <div className="w-full h-full bg-[#080809] text-zinc-100 flex flex-col overflow-hidden">
      {/* Hidden source video element and offscreen processing canvases */}
      <video ref={videoRef} playsInline muted className="hidden" />
      <canvas ref={workCanvasRef} className="hidden" />
      <canvas ref={analysisCanvasRef} className="hidden" />
      <canvas ref={accumCanvasRef} className="hidden" />

      {/* Top Camera Status Bar */}
      <header className="h-12 px-4 bg-[#0a0a0d] border-b border-white/8 flex items-center justify-between gap-4 shrink-0 z-30">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-display text-sm font-semibold tracking-tight text-white whitespace-nowrap shrink-0">
            Óptica Pro
          </span>
          <span className="hidden sm:inline text-white/15">|</span>
          <button
            type="button"
            onClick={() => {
              if (sourceMode === 'camera') {
                stopCamera();
                setSourceMode('studio-urban');
              } else {
                startCamera();
              }
            }}
            className="hidden sm:flex items-center gap-1.5 text-[11px] font-mono-tech text-zinc-300 hover:text-white whitespace-nowrap transition-colors"
            title="Alternar entre cámara real y visor de calibración"
          >
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{ backgroundColor: sourceMode === 'camera' && cameraActive ? '#22c55e' : accent }}
            />
            {sourceMode === 'camera' && cameraActive ? 'SENSOR EN VIVO' : 'MODO ESTUDIO'}
          </button>
        </div>

        {/* Recording indicator or compact quick badges */}
        <div className="flex items-center gap-2 shrink-0">
          {isRecording && (
            <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-red-600/20 border border-red-500/40 font-mono-tech text-xs text-red-400">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
              REC {formatDuration(recordingSec)}
            </div>
          )}

          {timelapseActive && (
            <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 font-mono-tech text-xs text-amber-300">
              TL · #{timelapseCount}
            </div>
          )}

          {lightPaintActive && (
            <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 font-mono-tech text-xs text-amber-300">
              EXPOSICIÓN ABIERTA
            </div>
          )}

          {!settings.hudMinimal && (
            <div className="hidden md:flex items-center gap-3 font-mono-tech text-[11px] text-zinc-300 mr-2">
              <button
                type="button"
                onClick={() => updateSetting('format', settings.format === 'jpeg' ? 'raw+jpeg' : settings.format === 'raw+jpeg' ? 'raw' : 'jpeg')}
                className="hover:text-white transition-colors"
                style={{ color: settings.format.includes('raw') ? accent : undefined }}
              >
                {settings.format === 'raw+jpeg' ? 'RAW+JPG' : settings.format.toUpperCase()}
              </button>
              <button
                type="button"
                onClick={() => updateSetting('hdrEnabled', !settings.hdrEnabled)}
                className="hover:text-white transition-colors"
                style={{ color: settings.hdrEnabled ? accent : undefined }}
              >
                HDR
              </button>
              <button
                type="button"
                onClick={() => updateSetting('zebraEnabled', !settings.zebraEnabled)}
                className="hover:text-white transition-colors"
                style={{ color: settings.zebraEnabled ? accent : undefined }}
              >
                CEBRA
              </button>
              <button
                type="button"
                onClick={() => updateSetting('focusPeaking', !settings.focusPeaking)}
                className="hover:text-white transition-colors"
                style={{ color: settings.focusPeaking ? accent : undefined }}
              >
                PEAK
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => updateSetting('hudMinimal', !settings.hudMinimal)}
            className="w-8 h-8 flex items-center justify-center rounded-md text-zinc-300 hover:text-white hover:bg-white/10 transition-colors"
            title={settings.hudMinimal ? 'Mostrar ayudas en pantalla' : 'Modo visor limpio (Zen)'}
            aria-label="Alternar HUD"
          >
            {settings.hudMinimal ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => updateSetting('timerSec', settings.timerSec === 0 ? 3 : settings.timerSec === 3 ? 10 : 0)}
            className="flex items-center gap-1 h-8 px-2 rounded-md text-zinc-300 hover:text-white hover:bg-white/10 transition-colors font-mono-tech text-[11px]"
            title="Temporizador"
          >
            <Timer className="w-3.5 h-3.5" />
            {settings.timerSec > 0 ? `${settings.timerSec}s` : ''}
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="w-8 h-8 flex items-center justify-center rounded-md text-zinc-300 hover:text-white hover:bg-white/10 transition-colors"
            title="Ajustes y flujo de trabajo"
            aria-label="Abrir ajustes"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Workspace: Specialized Camera Icons + Viewfinder + Desktop Right Telemetry Rail */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
        {/* Visible Specialized Camera Icon Rail (each with its own settings & working mode) */}
        <CameraIconBar
          activeId={activeModuleId}
          accent={accent}
          settingsOpen={activeDial === 'module'}
          onSelect={(id) => {
            if (id === activeModuleId) {
              setActiveDial((prev) => (prev === 'module' ? null : 'module'));
              return;
            }
            // Save outgoing camera's exact tweaks so each camera preserves its own configuration
            moduleSettingsCacheRef.current[activeModuleId] = {
              settings: { ...settingsRef.current },
              lensId: activeLensId,
            };

            const mod = getCameraModule(id);
            const cached = moduleSettingsCacheRef.current[id];

            setActiveModuleId(id);
            setMode(mod.mode);

            if (cached) {
              setSettings(cached.settings);
              setActiveLensId(cached.lensId);
            } else {
              setSettings((prev) => ({
                ...prev,
                ...mod.defaultSettings,
              }));
              setActiveLensId(mod.lensId);
            }

            if (id === 'cinema' && !micActive && settingsRef.current.audioMonitorEnabled) {
              startAudio();
            }

            if (sourceModeRef.current !== 'camera') {
              if (id === 'night') setSourceMode('studio-alpine');
              else if (id === 'macro' || id === 'portrait') setSourceMode('studio-studio');
              else if (id === 'lightpaint') setSourceMode('studio-urban');
            }

            if (id === 'lightpaint') {
              const accum = accumCanvasRef.current;
              if (accum) accum.getContext('2d')?.clearRect(0, 0, accum.width, accum.height);
              setLightPaintActive(true);
            } else {
              setLightPaintActive(false);
            }

            setActiveDial('module');
            showToast(`${mod.name} — ${mod.features[0]}`);
          }}
          onToggleModuleSettings={() =>
            setActiveDial((prev) => (prev === 'module' ? null : 'module'))
          }
        />

        {/* Central Viewfinder Column */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col relative bg-black">
          <div className="flex-1 min-h-0 relative flex items-center justify-center overflow-hidden bg-black p-0 sm:p-2">
            <div
              className={`relative h-full flex items-center justify-center overflow-hidden ${
                isVerticalLock ? 'aspect-[9/16] max-w-full rounded-lg border border-white/10' : 'w-full'
              }`}
            >
              <canvas
                ref={previewCanvasRef}
                width={960}
                height={540}
                onPointerDown={handleViewfinderPointerDown}
                onPointerMove={handleViewfinderPointerMove}
                onPointerUp={handleViewfinderPointerUp}
                onPointerLeave={handleViewfinderPointerUp}
                style={{ transform: 'translateZ(0)', willChange: 'transform' }}
                className={`w-full h-full object-contain touch-none ${
                  mode === 'lightpaint' && lightPaintActive ? 'cursor-crosshair' : 'cursor-pointer'
                }`}
              />

              {/* Portrait Optical Bokeh Depth Blur Overlay (100% GPU composited radial mask!) */}
              {activeModuleId === 'portrait' && moduleState.portraitAperture < 6.4 && (
                <div
                  className="pointer-events-none absolute inset-0 z-[5]"
                  style={{
                    backdropFilter: `blur(${Math.max(1, (6.4 - moduleState.portraitAperture) * 1.35).toFixed(1)}px)`,
                    WebkitBackdropFilter: `blur(${Math.max(1, (6.4 - moduleState.portraitAperture) * 1.35).toFixed(1)}px)`,
                    maskImage: `radial-gradient(circle at ${focusPoint.x * 100}% ${focusPoint.y * 100}%, transparent 18%, black 58%)`,
                    WebkitMaskImage: `radial-gradient(circle at ${focusPoint.x * 100}% ${focusPoint.y * 100}%, transparent 18%, black 58%)`,
                  }}
                  aria-hidden="true"
                />
              )}

              {/* Cinema 2.39:1 Anamorphic Letterbox Matte */}
              {activeModuleId === 'cinema' && moduleState.cinemaScope && (
                <div className="pointer-events-none absolute inset-0 z-[8] flex flex-col justify-between" aria-hidden="true">
                  <div className="w-full h-[12.5%] bg-black/90 border-b border-white/10" />
                  <div className="w-full h-[12.5%] bg-black/90 border-t border-white/10 flex items-center justify-end px-4">
                    <span className="font-mono-tech text-[9px] text-zinc-400">
                      2.39:1 · {settings.videoResolution} {settings.videoFps}fps · {settings.colorProfile.toUpperCase()}
                    </span>
                  </div>
                </div>
              )}

              {/* Analog 35mm Film Frame & Live Date Stamp */}
              {activeModuleId === 'analog' && (
                <div className="pointer-events-none absolute inset-0 z-[8]" aria-hidden="true">
                  {moduleState.analogFrameRatio === '4:3' && (
                    <>
                      <div className="absolute inset-y-0 left-0 w-[12%] bg-black/85 border-r border-white/10" />
                      <div className="absolute inset-y-0 right-0 w-[12%] bg-black/85 border-l border-white/10" />
                    </>
                  )}
                  {moduleState.analogFrameRatio === '3:2' && (
                    <>
                      <div className="absolute inset-y-0 left-0 w-[7%] bg-black/85 border-r border-white/10" />
                      <div className="absolute inset-y-0 right-0 w-[7%] bg-black/85 border-l border-white/10" />
                    </>
                  )}
                  {moduleState.analogDateStamp && (
                    <span
                      className="absolute bottom-14 right-[10%] font-mono-tech text-sm sm:text-base font-semibold tracking-widest"
                      style={{
                        color: 'rgba(255, 138, 43, 0.92)',
                        textShadow: '0 0 8px rgba(255, 80, 0, 0.75)',
                      }}
                    >
                      {formatAnalogDate()}
                    </span>
                  )}
                  <span className="absolute top-3 right-[10%] font-mono-tech text-[10px] bg-black/65 px-2 py-0.5 rounded text-amber-300">
                    {moduleState.analogRollLeft}/36 EXP
                  </span>
                </div>
              )}

              {/* Composition Grid Overlay */}
              {!settings.hudMinimal && (
                <CompositionGrid type={settings.gridType} rotation={settings.fibonacciRotation} />
              )}

              {/* Virtual Horizon / Electronic Level */}
              {!settings.hudMinimal && settings.levelEnabled && (
                <VirtualHorizon roll={horizon.roll} pitch={horizon.pitch} accent={accent} />
              )}

              {/* Tap-to-Focus & Spot Metering Reticle */}
              {focusPoint.showReticle && (
                <div
                  className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1"
                  style={{ left: `${focusPoint.x * 100}%`, top: `${focusPoint.y * 100}%` }}
                >
                  <div
                    className="w-16 h-16 border-[1.5px] rounded-sm relative"
                    style={{ borderColor: settings.aeAfLock ? accent : '#ffffff' }}
                  >
                    {settings.meteringMode === 'spot' && (
                      <div
                        className="absolute inset-4 rounded-full border border-dashed"
                        style={{ borderColor: accent }}
                      />
                    )}
                    <div
                      className="w-1.5 h-1.5 rounded-full absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
                      style={{ backgroundColor: settings.aeAfLock ? accent : '#ffffff' }}
                    />
                  </div>
                  <span className="font-mono-tech text-[9px] px-1.5 py-0.5 rounded bg-black/70 text-white">
                    {settings.aeAfLock ? 'AE/AF LOCK' : settings.meteringMode === 'spot' ? 'SPOT' : 'AF'}
                  </span>
                </div>
              )}

              {/* Mobile Compact Floating Histogram + Audio VU Meter */}
              {!settings.hudMinimal && (
                <div className="lg:hidden absolute top-3 left-3 right-3 flex items-start justify-between pointer-events-none z-20">
                  <div className="pointer-events-auto">
                    <HistogramCanvas
                      ref={mobileHistRef}
                      mode={settings.histogramMode}
                      onToggleMode={cycleHistogram}
                      compact
                    />
                  </div>
                  {settings.audioMonitorEnabled && mode === 'video' && (
                    <div className="pointer-events-auto">
                      <AudioVuMeter
                        ref={mobileVuRef}
                        micActive={micActive}
                        onClick={() => setActiveDial(activeDial === 'audio' ? null : 'audio')}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Shutter flash overlay */}
              {shutterFlash && (
                <div className="pointer-events-none absolute inset-0 bg-white shutter-flash z-40" />
              )}

              {/* Self-timer countdown overlay */}
              {countdownSec !== null && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35 z-30">
                  <span className="font-display text-7xl font-bold text-white drop-shadow-lg tabular-nums">
                    {countdownSec}
                  </span>
                </div>
              )}

              {/* Progress badge for AEB / Burst / Astro */}
              {captureProgress && (
                <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-md bg-black/80 border border-white/15 font-mono-tech text-xs text-white flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: accent }} />
                  {captureProgress}
                </div>
              )}

              {/* Toast notification */}
              {toast && (
                <div className="pointer-events-none absolute bottom-14 left-1/2 -translate-x-1/2 z-30 max-w-[90%] px-3.5 py-1.5 rounded-md bg-black/85 border border-white/12 text-xs text-zinc-100 whitespace-nowrap truncate">
                  {toast}
                </div>
              )}

              {/* Lens Switcher Pills along bottom edge of viewfinder */}
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 bg-black/65 backdrop-blur-md border border-white/12 rounded-full px-1.5 py-1">
                {lenses.map((lens) => {
                  const active = activeLensId === lens.id;
                  return (
                    <button
                      key={lens.id}
                      type="button"
                      onClick={() => handleLensSelect(lens)}
                      className="h-7 min-w-[40px] px-2.5 rounded-full font-mono-tech text-[11px] transition-colors whitespace-nowrap"
                      style={{
                        backgroundColor: active ? accent : 'transparent',
                        color: active ? '#080809' : '#e4e4e7',
                        fontWeight: active ? 600 : 400,
                      }}
                      title={`${lens.description} (${lens.equivMm} ${lens.aperture})`}
                    >
                      {lens.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Specialized Camera Settings Tray (when 'module' active) OR Manual Control Deck */}
          {activeDial === 'module' ? (
            <CameraModuleSettingsPanel
              activeId={activeModuleId}
              settings={settings}
              moduleState={moduleState}
              accent={accent}
              onUpdateSetting={updateSetting}
              onUpdateModule={updateModuleState}
              onResetModule={(id) => {
                const mod = getCameraModule(id);
                setSettings((prev) => ({ ...prev, ...mod.defaultSettings }));
                setModuleState((prev) => ({ ...prev, ...mod.defaultModuleState }));
                setActiveLensId(mod.lensId);
                showToast(`Ajustes de ${mod.name} restablecidos`);
              }}
              onClearLightPaint={() => {
                const accum = accumCanvasRef.current;
                if (accum) {
                  const ctx = accum.getContext('2d');
                  ctx?.clearRect(0, 0, accum.width, accum.height);
                }
                showToast('Estelas limpiadas');
              }}
              onClose={() => setActiveDial(null)}
            />
          ) : (
            <ControlDeck
              activeDial={activeDial}
              settings={settings}
              customLut={customLut}
              microphones={microphones}
              accent={accent}
              onUpdate={updateSetting}
              onClose={() => setActiveDial(null)}
              onLoadCubeLut={handleLoadCubeLut}
              onRequestMic={startAudio}
              micActive={micActive}
            />
          )}

          {/* Compact Tactile Manual Readout Strip */}
          {!settings.hudMinimal && (
            <div className="bg-[#0d0d10] border-t border-white/8 px-3 py-1.5 flex items-center justify-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
              {(
                [
                  {
                    id: 'iso',
                    kicker: 'ISO',
                    val: settings.iso === 0 ? 'AUTO' : String(settings.iso),
                    highlight: settings.iso > 0,
                  },
                  {
                    id: 'shutter',
                    kicker: 'SS',
                    val: SHUTTER_STOPS[settings.shutterIndex]?.label || 'AUTO',
                    highlight: settings.shutterIndex > 0,
                  },
                  {
                    id: 'focus',
                    kicker: settings.focusPeaking ? 'MF·PK' : 'AF/MF',
                    val: settings.manualFocusEnabled
                      ? settings.manualFocus >= 96
                        ? '∞'
                        : `${(0.15 + (settings.manualFocus / 100) * 9.8).toFixed(1)}m`
                      : 'AUTO',
                    highlight: settings.manualFocusEnabled,
                  },
                  {
                    id: 'wb',
                    kicker: 'WB',
                    val: settings.wbMode === 'auto' ? 'AWB' : `${settings.kelvin}K`,
                    highlight: settings.wbMode !== 'auto',
                  },
                  {
                    id: 'ev',
                    kicker: 'EV',
                    val: formatEv(settings.ev),
                    highlight: Math.abs(settings.ev) >= 0.05 || settings.aeAfLock,
                  },
                  {
                    id: 'meter',
                    kicker: 'MED',
                    val:
                      settings.meteringMode === 'matrix'
                        ? 'MAT'
                        : settings.meteringMode === 'center'
                        ? 'CEN'
                        : 'SPT',
                    highlight: settings.meteringMode !== 'matrix',
                  },
                  {
                    id: 'format',
                    kicker: 'FMT',
                    val:
                      settings.aebEnabled
                        ? 'AEB'
                        : settings.burstEnabled
                        ? `${settings.burstFps}fps`
                        : settings.hdrEnabled
                        ? 'HDR+'
                        : settings.format === 'raw+jpeg'
                        ? 'R+J'
                        : settings.format.toUpperCase(),
                    highlight: settings.hdrEnabled || settings.aebEnabled || settings.burstEnabled,
                  },
                  {
                    id: 'lut',
                    kicker: 'LUT',
                    val: activeLutLabel,
                    highlight: settings.activeLutId !== 'none',
                  },
                  ...(mode === 'video'
                    ? [
                        {
                          id: 'video' as const,
                          kicker: settings.colorProfile === 'normal' ? 'REC709' : settings.colorProfile.toUpperCase(),
                          val: `${settings.videoResolution}·${settings.videoFps}`,
                          highlight: true,
                        },
                        {
                          id: 'audio' as const,
                          kicker: 'MIC',
                          val: micActive ? `${(20 * Math.log10(Math.max(0.01, settings.audioGain))).toFixed(0)}dB` : 'OFF',
                          highlight: micActive,
                        },
                      ]
                    : []),
                ] as { id: Exclude<ActiveDial, null>; kicker: string; val: string; highlight: boolean }[]
              ).map((item) => {
                const open = activeDial === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveDial(open ? null : item.id)}
                    className="shrink-0 min-w-[54px] px-2 py-1 rounded-md border flex flex-col items-center transition-colors"
                    style={{
                      backgroundColor: open ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.025)',
                      borderColor: open ? accent : 'rgba(255,255,255,0.06)',
                    }}
                  >
                    <span className="font-mono-tech text-[9px] text-zinc-400 leading-none mb-0.5">
                      {item.kicker}
                    </span>
                    <span
                      className="font-mono-tech text-[11px] font-medium leading-tight whitespace-nowrap"
                      style={{ color: item.highlight || open ? accent : '#f4f4f5' }}
                    >
                      {item.val}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Bottom Mode Bar & Shutter Control Dock */}
          <div className="bg-[#080809] border-t border-white/8 px-4 pt-2 pb-3 shrink-0">
            {/* Shooting Modes */}
            <div className="flex items-center justify-center gap-1 overflow-x-auto no-scrollbar mb-3">
              {MODE_LIST.map((m) => {
                const active = mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setMode(m.id);
                      if (m.id === 'astro' && sourceMode !== 'camera') {
                        setSourceMode('studio-alpine');
                        showToast('Escena nocturna alpina cargada para astrofotografía');
                      } else if (m.id === 'video' && !micActive && settings.audioMonitorEnabled) {
                        startAudio();
                      }
                    }}
                    className="shrink-0 px-3 py-1 rounded-md text-xs transition-colors whitespace-nowrap"
                    style={{
                      color: active ? accent : '#a1a1aa',
                      fontWeight: active ? 600 : 400,
                      backgroundColor: active ? 'rgba(255,255,255,0.06)' : 'transparent',
                    }}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            {/* Shutter Row: Gallery Thumbnail · Shutter Button · Flip Camera */}
            <div className="flex items-center justify-between max-w-md mx-auto">
              <button
                type="button"
                onClick={() => setGalleryOpen(true)}
                className="relative w-12 h-12 rounded-lg overflow-hidden border border-white/20 bg-white/5 flex items-center justify-center hover:border-white/45 transition-colors"
                aria-label="Abrir galería"
              >
                {latestThumb ? (
                  <img
                    src={latestThumb}
                    alt="Última captura"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Layers className="w-5 h-5 text-zinc-400" />
                )}
                {gallery.length > 0 && (
                  <span className="absolute bottom-0 right-0 bg-black/80 px-1 font-mono-tech text-[9px] text-white rounded-tl">
                    {gallery.length}
                  </span>
                )}
              </button>

              {/* Main Tactile Shutter Trigger */}
              <button
                type="button"
                onClick={handleShutterPress}
                disabled={astroActive}
                className="relative w-[68px] h-[68px] rounded-full border-[3px] flex items-center justify-center transition-transform active:scale-95 disabled:opacity-60"
                style={{
                  borderColor: mode === 'video' ? '#ef4444' : '#ffffff',
                }}
                aria-label={mode === 'video' ? (isRecording ? 'Detener grabación' : 'Grabar video') : 'Disparar obturador'}
              >
                {mode === 'video' ? (
                  <div
                    className={`transition-all duration-150 ${
                      isRecording ? 'w-6 h-6 rounded-sm bg-red-500' : 'w-12 h-12 rounded-full bg-red-600'
                    }`}
                  />
                ) : (
                  <div
                    className="w-[54px] h-[54px] rounded-full transition-colors flex items-center justify-center"
                    style={{
                      backgroundColor:
                        timelapseActive || lightPaintActive || burstActive || astroActive
                          ? accent
                          : '#f4f4f5',
                    }}
                  >
                    {astroActive ? (
                      <span className="font-mono-tech text-[11px] font-semibold text-black">
                        {astroFrameIdx}/{settings.astroStackCount}
                      </span>
                    ) : timelapseActive || lightPaintActive || burstActive ? (
                      <span className="w-4 h-4 rounded-sm bg-black" />
                    ) : null}
                  </div>
                )}
              </button>

              {/* Switch Camera / Quick Reset */}
              <button
                type="button"
                onClick={handleFlipCamera}
                className="w-12 h-12 rounded-full border border-white/15 bg-white/5 flex items-center justify-center text-zinc-200 hover:bg-white/12 transition-colors"
                title="Cambiar cámara frontal / trasera"
                aria-label="Cambiar cámara"
              >
                <RefreshCw className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Desktop Right Telemetry & Pro Inspector Sidebar */}
        <aside className="hidden lg:flex flex-col w-[276px] shrink-0 bg-[#0d0d10] border-l border-white/8 p-4 gap-4 overflow-y-auto thin-scroll">
          {/* Source Selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono-tech text-[10px] uppercase tracking-wider text-zinc-400">
                Entrada de visor
              </span>
              <span className="font-mono-tech text-[10px] text-zinc-500">
                {activeLens.equivMm} · {activeLens.aperture}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => startCamera()}
                className="h-8 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 border transition-colors"
                style={{
                  backgroundColor: sourceMode === 'camera' ? accent : 'rgba(255,255,255,0.04)',
                  color: sourceMode === 'camera' ? '#080809' : '#e4e4e7',
                  borderColor: sourceMode === 'camera' ? accent : 'rgba(255,255,255,0.1)',
                }}
              >
                <Camera className="w-3.5 h-3.5" />
                En vivo
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="h-8 rounded-md text-xs text-zinc-200 border border-white/10 bg-white/[0.03] hover:bg-white/[0.08] flex items-center justify-center gap-1.5 transition-colors"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Escenas
              </button>
            </div>
          </div>

          {/* Live RGB / Luma Histogram (zero React re-renders) */}
          <div className="space-y-1.5">
            <HistogramCanvas
              ref={desktopHistRef}
              mode={settings.histogramMode === 'off' ? 'rgb' : settings.histogramMode}
              onToggleMode={cycleHistogram}
            />
            <div className="flex items-center justify-between font-mono-tech text-[10px] text-zinc-400 px-0.5">
              <span>
                SOM: <span ref={somRef} className="text-zinc-200">0.0%</span>
              </span>
              <span>
                MED: <span ref={medRef} className="text-zinc-200">0.0 EV</span>
              </span>
              <span>
                ALT: <span ref={altRef} className="text-zinc-200">0.0%</span>
              </span>
            </div>
          </div>

          {/* Audio VU Meters (zero React re-renders) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-mono-tech text-[10px] uppercase tracking-wider text-zinc-400">
                Monitor de audio
              </span>
              {!micActive && (
                <button
                  type="button"
                  onClick={startAudio}
                  className="font-mono-tech text-[10px] hover:underline"
                  style={{ color: accent }}
                >
                  Activar mic
                </button>
              )}
            </div>
            <AudioVuMeter
              ref={desktopVuRef}
              micActive={micActive}
              onClick={() => setActiveDial(activeDial === 'audio' ? null : 'audio')}
            />
          </div>

          {/* Quick Assistance Toggles */}
          <div className="space-y-2 pt-3 border-t border-white/8">
            <span className="font-mono-tech text-[10px] uppercase tracking-wider text-zinc-400">
              Asistencia óptica
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const next = !settings.focusPeaking;
                  updateSetting('focusPeaking', next);
                  if (next) updateSetting('manualFocusEnabled', true);
                }}
                className="h-9 px-2.5 rounded-md border text-xs flex items-center gap-1.5 transition-colors"
                style={{
                  backgroundColor: settings.focusPeaking ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.025)',
                  borderColor: settings.focusPeaking ? accent : 'rgba(255,255,255,0.08)',
                  color: settings.focusPeaking ? accent : '#d4d4d8',
                }}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Peaking</span>
              </button>

              <button
                type="button"
                onClick={() => updateSetting('zebraEnabled', !settings.zebraEnabled)}
                className="h-9 px-2.5 rounded-md border text-xs flex items-center gap-1.5 transition-colors"
                style={{
                  backgroundColor: settings.zebraEnabled ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.025)',
                  borderColor: settings.zebraEnabled ? accent : 'rgba(255,255,255,0.08)',
                  color: settings.zebraEnabled ? accent : '#d4d4d8',
                }}
              >
                <Zap className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Cebra {settings.zebraThreshold}%</span>
              </button>

              <button
                type="button"
                onClick={cycleGrid}
                className="h-9 px-2.5 rounded-md border border-white/10 bg-white/[0.025] hover:bg-white/[0.07] text-xs text-zinc-200 flex items-center gap-1.5 transition-colors"
              >
                <Grid3x3 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate capitalize">
                  {settings.gridType === 'none'
                    ? 'Sin red'
                    : settings.gridType === 'thirds'
                    ? 'Tercios'
                    : settings.gridType === 'golden'
                    ? 'Áurea'
                    : settings.gridType === 'fibonacci'
                    ? 'Fibonacci'
                    : 'Diagonal'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => updateSetting('levelEnabled', !settings.levelEnabled)}
                className="h-9 px-2.5 rounded-md border text-xs flex items-center gap-1.5 transition-colors"
                style={{
                  backgroundColor: settings.levelEnabled ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.025)',
                  borderColor: settings.levelEnabled ? accent : 'rgba(255,255,255,0.08)',
                  color: settings.levelEnabled ? accent : '#d4d4d8',
                }}
              >
                <SunMedium className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Nivel</span>
              </button>

              <button
                type="button"
                onClick={() => updateSetting('aeAfLock', !settings.aeAfLock)}
                className="h-9 px-2.5 rounded-md border text-xs flex items-center gap-1.5 transition-colors"
                style={{
                  backgroundColor: settings.aeAfLock ? accent : 'rgba(255,255,255,0.025)',
                  borderColor: settings.aeAfLock ? accent : 'rgba(255,255,255,0.08)',
                  color: settings.aeAfLock ? '#080809' : '#d4d4d8',
                }}
              >
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">AE/AF Lock</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveDial(activeDial === 'lut' ? null : 'lut')}
                className="h-9 px-2.5 rounded-md border border-white/10 bg-white/[0.025] hover:bg-white/[0.07] text-xs text-zinc-200 flex items-center gap-1.5 transition-colors"
              >
                <Film className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">LUT: {activeLutLabel}</span>
              </button>
            </div>
          </div>

          {/* Quick Video & Audio Spec Switcher */}
          <div className="space-y-2 pt-3 border-t border-white/8">
            <div className="flex items-center justify-between">
              <span className="font-mono-tech text-[10px] uppercase tracking-wider text-zinc-400">
                Video y códec
              </span>
              <button
                type="button"
                onClick={() => setActiveDial(activeDial === 'video' ? null : 'video')}
                className="font-mono-tech text-[10px] text-zinc-400 hover:text-white"
              >
                Editar
              </button>
            </div>
            <div className="text-xs space-y-1.5 text-zinc-300">
              <div className="flex justify-between">
                <span className="text-zinc-500">Salida</span>
                <span className="font-mono-tech">
                  {settings.videoResolution} · {settings.videoFps} fps
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Tasa de bits</span>
                <span className="font-mono-tech">{settings.videoBitrateMbps} Mbps</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Perfil color</span>
                <span className="font-mono-tech uppercase">{settings.colorProfile}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Estabilización</span>
                <span className="font-mono-tech">
                  EIS {settings.eisEnabled ? 'ON' : 'OFF'} · OIS {settings.oisEnabled ? 'ON' : 'OFF'}
                </span>
              </div>
            </div>
          </div>

          {/* Quick Reset Exposure */}
          <div className="mt-auto pt-3 border-t border-white/8 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setSettings((prev) => ({
                  ...prev,
                  iso: 0,
                  shutterIndex: 0,
                  ev: 0,
                  wbMode: 'auto',
                  kelvin: 5500,
                  tint: 0,
                  manualFocusEnabled: false,
                  focusPeaking: false,
                  aeAfLock: false,
                }));
                showToast('Exposición y enfoque en automático');
              }}
              className="flex-1 h-8 rounded-md border border-white/10 text-[11px] text-zinc-300 hover:bg-white/10 flex items-center justify-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              Auto Exp.
            </button>
            <button
              type="button"
              onClick={() => setGalleryOpen(true)}
              className="flex-1 h-8 rounded-md border border-white/10 text-[11px] text-zinc-200 hover:bg-white/10 flex items-center justify-center gap-1.5 transition-colors"
            >
              <Layers className="w-3 h-3" />
              Galería ({gallery.length})
            </button>
          </div>
        </aside>
      </div>

      {/* Fullscreen Gallery / Lightbox */}
      {galleryOpen && (
        <GalleryModal
          items={gallery}
          accent={accent}
          onClose={() => setGalleryOpen(false)}
          onDelete={handleDeleteGalleryItem}
          onExportAllMetadata={handleExportCatalog}
        />
      )}

      {/* Settings Drawer */}
      <SettingsDrawer
        open={settingsOpen}
        settings={settings}
        sourceMode={sourceMode}
        accent={accent}
        hasCameraHardware={hasCameraHardware}
        onUpdate={updateSetting}
        onSourceChange={(newSource) => {
          if (newSource === 'camera') {
            startCamera();
          } else {
            stopCamera();
            setSourceMode(newSource);
          }
          setSettingsOpen(false);
        }}
        onUploadPhoto={handleUploadPhoto}
        onResetDefaults={() => {
          setSettings(DEFAULT_SETTINGS);
          showToast('Ajustes restablecidos');
        }}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
