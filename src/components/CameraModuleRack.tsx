import React, { memo } from 'react';
import {
  Aperture,
  Camera,
  Clapperboard,
  Eraser,
  Film,
  Focus,
  MoonStar,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CameraModuleId,
  CameraModuleState,
  CameraSettings,
  ColorProfile,
  ImageFormat,
  VideoFps,
  VideoResolution,
} from '../types/camera';
import { FILM_PRESETS } from '../utils/cameraMath';
import { CAMERA_MODULES, getCameraModule } from '../utils/cameraProfiles';

export function CameraModuleIcon({
  id,
  className = 'w-5 h-5',
}: {
  id: CameraModuleId;
  className?: string;
}) {
  switch (id) {
    case 'pro':
      return <Camera className={className} />;
    case 'cinema':
      return <Clapperboard className={className} />;
    case 'portrait':
      return <Aperture className={className} />;
    case 'night':
      return <MoonStar className={className} />;
    case 'lightpaint':
      return <Sparkles className={className} />;
    case 'macro':
      return <Focus className={className} />;
    case 'analog':
      return <Film className={className} />;
  }
}

interface IconBarProps {
  activeId: CameraModuleId;
  accent: string;
  settingsOpen: boolean;
  onSelect: (id: CameraModuleId) => void;
  onToggleModuleSettings: () => void;
}

/**
 * Visible rail of distinct specialized camera icons.
 * Desktop: sleek left vertical camera dock. Mobile: compact horizontal strip.
 */
export const CameraIconBar: React.FC<IconBarProps> = memo(
  ({ activeId, accent, settingsOpen, onSelect, onToggleModuleSettings }) => {
    return (
      <nav
        aria-label="Selector de cámaras especializadas"
        className="flex lg:flex-col items-center justify-start gap-1 bg-[#0a0a0d] border-b lg:border-b-0 lg:border-r border-white/8 px-2 py-1.5 lg:px-1.5 lg:py-3 overflow-x-auto lg:overflow-y-auto no-scrollbar shrink-0 lg:w-[70px] z-20"
      >
        {CAMERA_MODULES.map((cam) => {
          const active = cam.id === activeId;
          return (
            <button
              key={cam.id}
              type="button"
              onClick={() => onSelect(cam.id)}
              title={`${cam.name} — ${cam.tagline}`}
              className="group relative shrink-0 flex flex-col items-center justify-center min-w-[54px] lg:w-full h-[46px] lg:h-[54px] rounded-lg border transition-colors"
              style={{
                backgroundColor: active ? 'rgba(255,255,255,0.1)' : 'transparent',
                borderColor: active ? accent : 'transparent',
                color: active ? accent : '#a1a1aa',
              }}
            >
              <CameraModuleIcon id={cam.id} className="w-[18px] h-[18px] transition-transform group-hover:scale-105" />
              <span
                className="font-mono-tech text-[9px] leading-none mt-1 tracking-wide"
                style={{ color: active ? '#ffffff' : '#71717a' }}
              >
                {cam.short}
              </span>
            </button>
          );
        })}

        <div className="hidden lg:block w-8 h-px bg-white/10 my-1.5" />

        <button
          type="button"
          onClick={onToggleModuleSettings}
          title="Ajustes específicos de esta cámara"
          className="shrink-0 flex flex-col items-center justify-center min-w-[54px] lg:w-full h-[46px] lg:h-[48px] rounded-lg border transition-colors ml-auto lg:ml-0 lg:mt-auto"
          style={{
            backgroundColor: settingsOpen ? accent : 'rgba(255,255,255,0.04)',
            borderColor: settingsOpen ? accent : 'rgba(255,255,255,0.1)',
            color: settingsOpen ? '#080809' : '#e4e4e7',
          }}
        >
          <SlidersHorizontal className="w-4 h-4" />
          <span className="font-mono-tech text-[8px] leading-none mt-1">AJUST.</span>
        </button>
      </nav>
    );
  }
);

CameraIconBar.displayName = 'CameraIconBar';

interface ModuleSettingsProps {
  activeId: CameraModuleId;
  settings: CameraSettings;
  moduleState: CameraModuleState;
  accent: string;
  onUpdateSetting: <K extends keyof CameraSettings>(key: K, value: CameraSettings[K]) => void;
  onUpdateModule: <K extends keyof CameraModuleState>(key: K, value: CameraModuleState[K]) => void;
  onResetModule: (id: CameraModuleId) => void;
  onClearLightPaint: () => void;
  onClose: () => void;
}

export const CameraModuleSettingsPanel: React.FC<ModuleSettingsProps> = ({
  activeId,
  settings,
  moduleState,
  accent,
  onUpdateSetting,
  onUpdateModule,
  onResetModule,
  onClearLightPaint,
  onClose,
}) => {
  const cam = getCameraModule(activeId);

  return (
    <div className="w-full bg-[#101013]/96 backdrop-blur-xl border-t border-white/10 px-4 py-3 z-30">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between gap-3 mb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <span style={{ color: accent }}>
              <CameraModuleIcon id={activeId} className="w-4 h-4" />
            </span>
            <span className="font-display text-xs font-semibold text-white whitespace-nowrap">
              {cam.name}
            </span>
            <span className="hidden sm:inline text-[11px] text-zinc-400 truncate">
              {cam.tagline}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onResetModule(activeId)}
              title="Restablecer ajustes de esta cámara"
              className="h-7 px-2 rounded-md text-[11px] text-zinc-400 hover:text-white hover:bg-white/10 flex items-center gap-1 transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span className="hidden sm:inline">Restablecer</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 flex items-center justify-center rounded-md text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
              aria-label="Cerrar ajustes de cámara"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 1. PRO MANUAL */}
        {activeId === 'pro' && (
          <div className="flex items-center gap-2 flex-wrap">
            {(['jpeg', 'raw', 'raw+jpeg'] as ImageFormat[]).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => onUpdateSetting('format', fmt)}
                className="h-8 px-3 rounded-md font-mono-tech text-xs border transition-colors"
                style={{
                  backgroundColor: settings.format === fmt ? accent : 'rgba(255,255,255,0.05)',
                  color: settings.format === fmt ? '#080809' : '#e4e4e7',
                  borderColor: settings.format === fmt ? accent : 'rgba(255,255,255,0.1)',
                }}
              >
                {fmt === 'raw+jpeg' ? 'RAW + JPEG' : fmt === 'raw' ? 'RAW / DNG' : 'JPEG'}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onUpdateSetting('hdrEnabled', !settings.hdrEnabled)}
              className="h-8 px-3 rounded-md font-mono-tech text-xs border transition-colors"
              style={{
                backgroundColor: settings.hdrEnabled ? accent : 'rgba(255,255,255,0.05)',
                color: settings.hdrEnabled ? '#080809' : '#e4e4e7',
                borderColor: settings.hdrEnabled ? accent : 'rgba(255,255,255,0.1)',
              }}
            >
              HDR+
            </button>
            <button
              type="button"
              onClick={() => onUpdateSetting('aebEnabled', !settings.aebEnabled)}
              className="h-8 px-3 rounded-md font-mono-tech text-xs border transition-colors"
              style={{
                backgroundColor: settings.aebEnabled ? accent : 'rgba(255,255,255,0.05)',
                color: settings.aebEnabled ? '#080809' : '#e4e4e7',
                borderColor: settings.aebEnabled ? accent : 'rgba(255,255,255,0.1)',
              }}
            >
              AEB ({settings.aebCount}×)
            </button>
            <button
              type="button"
              onClick={() => onUpdateSetting('burstEnabled', !settings.burstEnabled)}
              className="h-8 px-3 rounded-md font-mono-tech text-xs border transition-colors"
              style={{
                backgroundColor: settings.burstEnabled ? accent : 'rgba(255,255,255,0.05)',
                color: settings.burstEnabled ? '#080809' : '#e4e4e7',
                borderColor: settings.burstEnabled ? accent : 'rgba(255,255,255,0.1)',
              }}
            >
              Ráfaga {settings.burstFps} fps
            </button>
          </div>
        )}

        {/* 2. CINEMA */}
        {activeId === 'cinema' && (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              {(['1080p', '4K', '8K'] as VideoResolution[]).map((res) => (
                <button
                  key={res}
                  type="button"
                  onClick={() => onUpdateSetting('videoResolution', res)}
                  className="h-7 px-2.5 rounded font-mono-tech text-xs border"
                  style={{
                    backgroundColor: settings.videoResolution === res ? accent : 'rgba(255,255,255,0.05)',
                    color: settings.videoResolution === res ? '#080809' : '#e4e4e7',
                    borderColor: settings.videoResolution === res ? accent : 'rgba(255,255,255,0.1)',
                  }}
                >
                  {res}
                </button>
              ))}
              {([24, 30, 60, 120, 240] as VideoFps[]).map((fps) => (
                <button
                  key={fps}
                  type="button"
                  onClick={() => onUpdateSetting('videoFps', fps)}
                  className="h-7 px-2 rounded font-mono-tech text-xs border"
                  style={{
                    backgroundColor: settings.videoFps === fps ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.04)',
                    color: settings.videoFps === fps ? '#fff' : '#a1a1aa',
                    borderColor: settings.videoFps === fps ? accent : 'rgba(255,255,255,0.08)',
                  }}
                >
                  {fps} fps
                </button>
              ))}
              {(['normal', 'log', 'hdr10', 'hlg'] as ColorProfile[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => onUpdateSetting('colorProfile', p)}
                  className="h-7 px-2.5 rounded font-mono-tech text-[11px] border uppercase"
                  style={{
                    backgroundColor: settings.colorProfile === p ? 'rgba(255,255,255,0.15)' : 'rgba(255,255,255,0.03)',
                    color: settings.colorProfile === p ? accent : '#a1a1aa',
                    borderColor: settings.colorProfile === p ? accent : 'rgba(255,255,255,0.08)',
                  }}
                >
                  {p === 'normal' ? 'Rec709' : p}
                </button>
              ))}
              <button
                type="button"
                onClick={() => onUpdateModule('cinemaScope', !moduleState.cinemaScope)}
                className="h-7 px-2.5 rounded font-mono-tech text-[11px] border"
                style={{
                  backgroundColor: moduleState.cinemaScope ? accent : 'transparent',
                  color: moduleState.cinemaScope ? '#080809' : '#a1a1aa',
                  borderColor: moduleState.cinemaScope ? accent : 'rgba(255,255,255,0.15)',
                }}
              >
                2.39:1
              </button>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-mono-tech text-[10px] text-zinc-400 w-16">BITRATE</span>
              <input
                type="range"
                min={10}
                max={150}
                step={5}
                value={settings.videoBitrateMbps}
                onChange={(e) => onUpdateSetting('videoBitrateMbps', Number(e.target.value))}
                className="cam-slider flex-1"
              />
              <span className="font-mono-tech text-xs text-white w-20 text-right">
                {settings.videoBitrateMbps} Mbps
              </span>
            </div>
          </div>
        )}

        {/* 3. PORTRAIT (BOKEH) */}
        {activeId === 'portrait' && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-3">
              <span className="font-mono-tech text-[10px] text-zinc-400 w-18">APERTURA</span>
              <input
                type="range"
                min={1.4}
                max={8.0}
                step={0.2}
                value={moduleState.portraitAperture}
                onChange={(e) => onUpdateModule('portraitAperture', Number(e.target.value))}
                className="cam-slider flex-1"
              />
              <span className="font-mono-tech text-xs font-medium w-14 text-right" style={{ color: accent }}>
                f/{moduleState.portraitAperture.toFixed(1)}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-mono-tech text-[10px] text-zinc-400 w-18">CALIDEZ</span>
              <input
                type="range"
                min={0}
                max={100}
                value={moduleState.portraitWarmth}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onUpdateModule('portraitWarmth', val);
                  onUpdateSetting('wbMode', 'custom');
                  onUpdateSetting('kelvin', Math.round(5200 + val * 18));
                }}
                className="cam-slider flex-1"
              />
              <span className="font-mono-tech text-xs text-zinc-200 w-14 text-right">
                {moduleState.portraitWarmth}%
              </span>
            </div>
            <p className="text-[11px] text-zinc-400">
              Toca el sujeto en el visor para mover el centro de enfoque nítido y ajustar el bokeh en vivo.
            </p>
          </div>
        )}

        {/* 4. NIGHT / ASTRO */}
        {activeId === 'night' && (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono-tech text-[10px] text-zinc-400 mr-1">APILADO</span>
              {[4, 6, 8, 12, 16].map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => onUpdateSetting('astroStackCount', cnt)}
                  className="h-7 px-2.5 rounded font-mono-tech text-xs border"
                  style={{
                    backgroundColor: settings.astroStackCount === cnt ? accent : 'rgba(255,255,255,0.05)',
                    color: settings.astroStackCount === cnt ? '#080809' : '#e4e4e7',
                    borderColor: settings.astroStackCount === cnt ? accent : 'rgba(255,255,255,0.1)',
                  }}
                >
                  {cnt}× tomas
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  onUpdateSetting('manualFocusEnabled', true);
                  onUpdateSetting('manualFocus', 98);
                }}
                className="h-7 px-2.5 rounded font-mono-tech text-xs border border-white/15 text-zinc-200 hover:bg-white/10"
              >
                Foco ∞
              </button>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-mono-tech text-[10px] text-zinc-400 w-18">REALCE</span>
              <input
                type="range"
                min={0}
                max={100}
                value={moduleState.nightBoost}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onUpdateModule('nightBoost', val);
                  onUpdateSetting('ev', Math.round((val / 100) * 18) / 10);
                }}
                className="cam-slider flex-1"
              />
              <span className="font-mono-tech text-xs text-white w-14 text-right">
                +{moduleState.nightBoost}%
              </span>
            </div>
          </div>
        )}

        {/* 5. LIGHT PAINTING */}
        {activeId === 'lightpaint' && (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5">
                <span className="font-mono-tech text-[10px] text-zinc-400 mr-1">COLOR</span>
                {['#e5a93c', '#ffffff', '#38bdf8', '#f43f5e', '#4ade80', '#a78bfa'].map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => onUpdateModule('lightBrushColor', col)}
                    className="w-6 h-6 rounded-full border-2"
                    style={{
                      backgroundColor: col,
                      borderColor: moduleState.lightBrushColor === col ? '#ffffff' : 'transparent',
                    }}
                    aria-label={`Color de luz ${col}`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={onClearLightPaint}
                className="h-7 px-2.5 rounded-md border border-white/15 text-xs text-zinc-200 hover:bg-white/10 flex items-center gap-1.5"
              >
                <Eraser className="w-3.5 h-3.5" />
                Limpiar estelas
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex items-center gap-2">
                <span className="font-mono-tech text-[10px] text-zinc-400 w-18">PERSIST.</span>
                <input
                  type="range"
                  min={0}
                  max={60}
                  value={settings.lightPaintDecay}
                  onChange={(e) => onUpdateSetting('lightPaintDecay', Number(e.target.value))}
                  className="cam-slider flex-1"
                />
                <span className="font-mono-tech text-xs text-zinc-200 w-12 text-right">
                  {settings.lightPaintDecay === 0 ? '∞' : `${settings.lightPaintDecay}%`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono-tech text-[10px] text-zinc-400 w-18">TRAZO</span>
                <input
                  type="range"
                  min={2}
                  max={18}
                  value={moduleState.lightBrushSize}
                  onChange={(e) => onUpdateModule('lightBrushSize', Number(e.target.value))}
                  className="cam-slider flex-1"
                />
                <span className="font-mono-tech text-xs text-zinc-200 w-12 text-right">
                  {moduleState.lightBrushSize}px
                </span>
              </div>
            </div>
          </div>
        )}

        {/* 6. MACRO */}
        {activeId === 'macro' && (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onUpdateSetting('focusPeaking', !settings.focusPeaking);
                    if (!settings.focusPeaking) onUpdateSetting('manualFocusEnabled', true);
                  }}
                  className="h-7 px-2.5 rounded font-mono-tech text-xs border"
                  style={{
                    backgroundColor: settings.focusPeaking ? accent : 'rgba(255,255,255,0.05)',
                    color: settings.focusPeaking ? '#080809' : '#e4e4e7',
                    borderColor: settings.focusPeaking ? accent : 'rgba(255,255,255,0.1)',
                  }}
                >
                  Peaking {settings.focusPeaking ? 'ON' : 'OFF'}
                </button>
                <div className="flex items-center gap-1.5">
                  {(['#ef4444', '#f59e0b', '#22c55e', '#06b6d4'] as const).map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => onUpdateSetting('peakingColor', col)}
                      className="w-5 h-5 rounded-full border-2"
                      style={{
                        backgroundColor: col,
                        borderColor: settings.peakingColor === col ? '#ffffff' : 'transparent',
                      }}
                      aria-label={`Color peaking ${col}`}
                    />
                  ))}
                </div>
              </div>
              <span className="font-mono-tech text-[11px] text-zinc-400">
                Nitidez: {settings.sharpness} · Sensibilidad: {settings.peakingSensitivity}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex items-center gap-2">
                <span className="font-mono-tech text-[10px] text-zinc-400 w-16">ENFOQUE</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={settings.manualFocus}
                  onChange={(e) => {
                    onUpdateSetting('manualFocusEnabled', true);
                    onUpdateSetting('manualFocus', Number(e.target.value));
                  }}
                  className="cam-slider flex-1"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono-tech text-[10px] text-zinc-400 w-16">NITIDEZ</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={settings.sharpness}
                  onChange={(e) => onUpdateSetting('sharpness', Number(e.target.value))}
                  className="cam-slider flex-1"
                />
              </div>
            </div>
          </div>
        )}

        {/* 7. ANALOG FILM */}
        {activeId === 'analog' && (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {FILM_PRESETS.filter((p) => p.id !== 'none').map((preset) => {
                const active = settings.activeLutId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onUpdateSetting('activeLutId', preset.id)}
                    className="shrink-0 h-8 px-2.5 rounded-md font-mono-tech text-[11px] border whitespace-nowrap"
                    style={{
                      backgroundColor: active ? accent : 'rgba(255,255,255,0.05)',
                      color: active ? '#080809' : '#e4e4e7',
                      borderColor: active ? accent : 'rgba(255,255,255,0.08)',
                    }}
                  >
                    {preset.name}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5">
                {(['full', '3:2', '4:3'] as const).map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => onUpdateModule('analogFrameRatio', ratio)}
                    className="h-7 px-2.5 rounded font-mono-tech text-[11px] border"
                    style={{
                      backgroundColor: moduleState.analogFrameRatio === ratio ? 'rgba(255,255,255,0.16)' : 'transparent',
                      color: moduleState.analogFrameRatio === ratio ? '#fff' : '#a1a1aa',
                      borderColor: moduleState.analogFrameRatio === ratio ? accent : 'rgba(255,255,255,0.1)',
                    }}
                  >
                    {ratio === 'full' ? 'Completo' : ratio}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => onUpdateModule('analogDateStamp', !moduleState.analogDateStamp)}
                  className="h-7 px-2.5 rounded font-mono-tech text-[11px] border"
                  style={{
                    backgroundColor: moduleState.analogDateStamp ? 'rgba(249,115,22,0.2)' : 'transparent',
                    color: moduleState.analogDateStamp ? '#fb923c' : '#a1a1aa',
                    borderColor: moduleState.analogDateStamp ? 'rgba(251,146,60,0.45)' : 'rgba(255,255,255,0.1)',
                  }}
                >
                  Fecha 90s {moduleState.analogDateStamp ? 'ON' : 'OFF'}
                </button>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono-tech text-[11px] text-amber-300">
                  {moduleState.analogRollLeft}/36 EXP
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateModule('analogRollLeft', 36)}
                  className="h-7 px-2 rounded border border-white/15 text-[11px] text-zinc-200 hover:bg-white/10"
                >
                  Nuevo rollo
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
