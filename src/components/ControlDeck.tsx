import React, { useRef } from 'react';
import {
  Check,
  Lock,
  Mic,
  RotateCw,
  Upload,
  X,
} from 'lucide-react';
import {
  ActiveDial,
  CameraSettings,
  ColorProfile,
  CustomCubeLUT,
  ImageFormat,
  MeteringMode,
  OrientationLock,
  VideoFps,
  VideoResolution,
  WBMode,
} from '../types/camera';
import {
  FILM_PRESETS,
  ISO_VALUES,
  SHUTTER_STOPS,
  WB_PRESETS,
  formatEv,
} from '../utils/cameraMath';

interface ControlDeckProps {
  activeDial: ActiveDial;
  settings: CameraSettings;
  customLut: CustomCubeLUT | null;
  microphones: MediaDeviceInfo[];
  accent: string;
  onUpdate: <K extends keyof CameraSettings>(key: K, value: CameraSettings[K]) => void;
  onClose: () => void;
  onLoadCubeLut: (file: File) => void;
  onRequestMic: () => void;
  micActive: boolean;
}

export const ControlDeck: React.FC<ControlDeckProps> = ({
  activeDial,
  settings,
  customLut,
  microphones,
  accent,
  onUpdate,
  onClose,
  onLoadCubeLut,
  onRequestMic,
  micActive,
}) => {
  const cubeInputRef = useRef<HTMLInputElement | null>(null);

  if (!activeDial || activeDial === 'module') return null;

  const titles: Record<Exclude<ActiveDial, null | 'module'>, string> = {
    iso: 'Sensibilidad ISO',
    shutter: 'Velocidad de obturación',
    focus: 'Enfoque manual & Focus Peaking',
    wb: 'Balance de blancos (Kelvin)',
    ev: 'Compensación EV & Bloqueo',
    meter: 'Medición de luz',
    format: 'Formato, HDR, AEB y ráfaga',
    lut: 'Película analógica & LUTs',
    video: 'Video avanzado',
    audio: 'Audio & Micrófono externo',
  };

  return (
    <div className="w-full bg-[#101013]/95 backdrop-blur-xl border-t border-white/10 px-4 py-3 z-30">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-2.5">
          <span className="font-mono-tech text-[11px] uppercase tracking-wider text-zinc-300">
            {titles[activeDial]}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-md text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Cerrar control"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ISO Dial */}
        {activeDial === 'iso' && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {ISO_VALUES.map((val) => {
              const active = settings.iso === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => onUpdate('iso', val)}
                  className="shrink-0 min-w-[56px] h-9 px-2.5 rounded-md font-mono-tech text-xs transition-colors border"
                  style={{
                    backgroundColor: active ? accent : 'rgba(255,255,255,0.05)',
                    color: active ? '#080809' : '#e4e4e7',
                    borderColor: active ? accent : 'rgba(255,255,255,0.08)',
                    fontWeight: active ? 600 : 400,
                  }}
                >
                  {val === 0 ? 'AUTO' : val}
                </button>
              );
            })}
          </div>
        )}

        {/* Shutter Speed Dial */}
        {activeDial === 'shutter' && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {SHUTTER_STOPS.map((stop, idx) => {
              const active = settings.shutterIndex === idx;
              return (
                <button
                  key={stop.label}
                  type="button"
                  onClick={() => onUpdate('shutterIndex', idx)}
                  className="shrink-0 min-w-[56px] h-9 px-2.5 rounded-md font-mono-tech text-xs transition-colors border"
                  style={{
                    backgroundColor: active ? accent : 'rgba(255,255,255,0.05)',
                    color: active ? '#080809' : '#e4e4e7',
                    borderColor: active ? accent : 'rgba(255,255,255,0.08)',
                    fontWeight: active ? 600 : 400,
                  }}
                >
                  {stop.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Manual Focus + Focus Peaking */}
        {activeDial === 'focus' && (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onUpdate('manualFocusEnabled', !settings.manualFocusEnabled)}
                  className="h-8 px-3 rounded-md font-mono-tech text-xs border transition-colors whitespace-nowrap"
                  style={{
                    backgroundColor: settings.manualFocusEnabled ? accent : 'rgba(255,255,255,0.05)',
                    color: settings.manualFocusEnabled ? '#080809' : '#e4e4e7',
                    borderColor: settings.manualFocusEnabled ? accent : 'rgba(255,255,255,0.1)',
                  }}
                >
                  {settings.manualFocusEnabled ? 'MF Activo' : 'AF Automático'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdate('focusPeaking', !settings.focusPeaking);
                    if (!settings.manualFocusEnabled) onUpdate('manualFocusEnabled', true);
                  }}
                  className="h-8 px-3 rounded-md font-mono-tech text-xs border transition-colors whitespace-nowrap"
                  style={{
                    backgroundColor: settings.focusPeaking ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.04)',
                    color: settings.focusPeaking ? settings.peakingColor : '#a1a1aa',
                    borderColor: settings.focusPeaking ? settings.peakingColor : 'rgba(255,255,255,0.1)',
                  }}
                >
                  Focus Peaking
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                {(['#ef4444', '#f59e0b', '#22c55e', '#06b6d4'] as const).map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => onUpdate('peakingColor', col)}
                    className="w-6 h-6 rounded-full border-2 transition-transform"
                    style={{
                      backgroundColor: col,
                      borderColor: settings.peakingColor === col ? '#ffffff' : 'transparent',
                      transform: settings.peakingColor === col ? 'scale(1.12)' : 'scale(1)',
                    }}
                    aria-label={`Color de peaking ${col}`}
                  />
                ))}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-mono-tech text-[10px] text-zinc-400 w-10">MACRO</span>
              <input
                type="range"
                min={0}
                max={100}
                value={settings.manualFocus}
                onChange={(e) => {
                  onUpdate('manualFocusEnabled', true);
                  onUpdate('manualFocus', Number(e.target.value));
                }}
                className="cam-slider flex-1"
              />
              <span className="font-mono-tech text-[10px] text-zinc-400 w-10 text-right">∞</span>
              <span className="font-mono-tech text-xs text-zinc-200 w-12 text-right">
                {settings.manualFocus >= 96 ? '∞' : `${(0.15 + (settings.manualFocus / 100) * 9.8).toFixed(1)}m`}
              </span>
            </div>
          </div>
        )}

        {/* White Balance Kelvin + Presets */}
        {activeDial === 'wb' && (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(Object.keys(WB_PRESETS) as WBMode[]).filter((k) => k !== 'custom').map((mode) => {
                const p = WB_PRESETS[mode];
                const active = settings.wbMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      onUpdate('wbMode', mode);
                      onUpdate('kelvin', p.kelvin);
                      onUpdate('tint', p.tint);
                    }}
                    className="shrink-0 h-8 px-2.5 rounded-md font-mono-tech text-[11px] border transition-colors whitespace-nowrap"
                    style={{
                      backgroundColor: active ? accent : 'rgba(255,255,255,0.05)',
                      color: active ? '#080809' : '#e4e4e7',
                      borderColor: active ? accent : 'rgba(255,255,255,0.08)',
                    }}
                  >
                    {p.short} · {mode === 'auto' ? 'Auto' : `${p.kelvin}K`}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-3">
              <span className="font-mono-tech text-[10px] text-sky-300 w-12">2000K</span>
              <input
                type="range"
                min={2000}
                max={10000}
                step={50}
                value={settings.kelvin}
                onChange={(e) => {
                  onUpdate('wbMode', 'custom');
                  onUpdate('kelvin', Number(e.target.value));
                }}
                className="cam-slider flex-1"
              />
              <span className="font-mono-tech text-[10px] text-amber-300 w-12 text-right">10000K</span>
              <span className="font-mono-tech text-xs text-white w-14 text-right">{settings.kelvin}K</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-mono-tech text-[10px] text-emerald-300 w-12">Verde</span>
              <input
                type="range"
                min={-50}
                max={50}
                value={settings.tint}
                onChange={(e) => {
                  onUpdate('wbMode', 'custom');
                  onUpdate('tint', Number(e.target.value));
                }}
                className="cam-slider flex-1"
              />
              <span className="font-mono-tech text-[10px] text-fuchsia-300 w-12 text-right">Magenta</span>
              <span className="font-mono-tech text-xs text-zinc-200 w-14 text-right">
                {settings.tint > 0 ? `+${settings.tint}` : settings.tint}
              </span>
            </div>
          </div>
        )}

        {/* Exposure Compensation EV & AE/AF Lock */}
        {activeDial === 'ev' && (
          <div className="flex items-center gap-4">
            <span className="font-mono-tech text-xs text-zinc-400 w-8">-3.0</span>
            <input
              type="range"
              min={-3}
              max={3}
              step={0.3}
              value={settings.ev}
              onChange={(e) => onUpdate('ev', Number(e.target.value))}
              className="cam-slider flex-1"
            />
            <span className="font-mono-tech text-xs text-zinc-400 w-8 text-right">+3.0</span>
            <span className="font-mono-tech text-sm font-medium w-12 text-right" style={{ color: accent }}>
              {formatEv(settings.ev)}
            </span>
            <button
              type="button"
              onClick={() => onUpdate('aeAfLock', !settings.aeAfLock)}
              className="flex items-center gap-1.5 h-8 px-3 rounded-md font-mono-tech text-xs border whitespace-nowrap transition-colors"
              style={{
                backgroundColor: settings.aeAfLock ? accent : 'rgba(255,255,255,0.06)',
                color: settings.aeAfLock ? '#080809' : '#e4e4e7',
                borderColor: settings.aeAfLock ? accent : 'rgba(255,255,255,0.1)',
              }}
            >
              <Lock className="w-3.5 h-3.5" />
              AE/AF
            </button>
          </div>
        )}

        {/* Metering Mode */}
        {activeDial === 'meter' && (
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'matrix', label: 'Matricial', desc: 'Evalúa toda la escena equilibrando altas luces y sombras.' },
                { id: 'center', label: 'Ponderada al centro', desc: 'Prioriza la exposición en el 40% central del encuadre.' },
                { id: 'spot', label: 'Puntual', desc: 'Mide exclusivamente en el punto de enfoque seleccionado.' },
              ] as { id: MeteringMode; label: string; desc: string }[]
            ).map((m) => {
              const active = settings.meteringMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onUpdate('meteringMode', m.id)}
                  className="p-2.5 rounded-lg border text-left transition-colors"
                  style={{
                    backgroundColor: active ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.03)',
                    borderColor: active ? accent : 'rgba(255,255,255,0.08)',
                  }}
                >
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-xs font-medium text-white">{m.label}</span>
                    {active && <Check className="w-3.5 h-3.5" style={{ color: accent }} />}
                  </div>
                  <p className="text-[11px] text-zinc-400 leading-snug">{m.desc}</p>
                </button>
              );
            })}
          </div>
        )}

        {/* Format, HDR, AEB & Burst */}
        {activeDial === 'format' && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              {(
                [
                  { id: 'jpeg', label: 'JPEG' },
                  { id: 'raw', label: 'RAW / DNG' },
                  { id: 'raw+jpeg', label: 'RAW + JPEG' },
                ] as { id: ImageFormat; label: string }[]
              ).map((f) => {
                const active = settings.format === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onUpdate('format', f.id)}
                    className="h-8 px-3 rounded-md font-mono-tech text-xs border transition-colors"
                    style={{
                      backgroundColor: active ? accent : 'rgba(255,255,255,0.05)',
                      color: active ? '#080809' : '#e4e4e7',
                      borderColor: active ? accent : 'rgba(255,255,255,0.1)',
                    }}
                  >
                    {f.label}
                  </button>
                );
              })}

              <div className="h-5 w-px bg-white/10 mx-1" />

              <button
                type="button"
                onClick={() => onUpdate('hdrEnabled', !settings.hdrEnabled)}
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
                onClick={() => onUpdate('aebEnabled', !settings.aebEnabled)}
                className="h-8 px-3 rounded-md font-mono-tech text-xs border transition-colors"
                style={{
                  backgroundColor: settings.aebEnabled ? accent : 'rgba(255,255,255,0.05)',
                  color: settings.aebEnabled ? '#080809' : '#e4e4e7',
                  borderColor: settings.aebEnabled ? accent : 'rgba(255,255,255,0.1)',
                }}
              >
                AEB ({settings.aebCount}× ±{settings.aebStep})
              </button>

              <button
                type="button"
                onClick={() => onUpdate('burstEnabled', !settings.burstEnabled)}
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

            {settings.aebEnabled && (
              <div className="flex items-center gap-4 text-xs text-zinc-300 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <span className="text-zinc-400">Tomas:</span>
                  {([3, 5] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => onUpdate('aebCount', n)}
                      className={`px-2 py-0.5 rounded font-mono-tech border ${
                        settings.aebCount === n ? 'bg-white/15 border-white/40 text-white' : 'border-white/10 text-zinc-400'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-zinc-400">Paso EV:</span>
                  {([0.7, 1.0, 2.0] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => onUpdate('aebStep', st)}
                      className={`px-2 py-0.5 rounded font-mono-tech border ${
                        settings.aebStep === st ? 'bg-white/15 border-white/40 text-white' : 'border-white/10 text-zinc-400'
                      }`}
                    >
                      ±{st}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {settings.burstEnabled && (
              <div className="flex items-center gap-2 text-xs text-zinc-300">
                <span className="text-zinc-400">Velocidad de ráfaga:</span>
                {([3, 5, 10, 15] as const).map((fps) => (
                  <button
                    key={fps}
                    type="button"
                    onClick={() => onUpdate('burstFps', fps)}
                    className={`px-2 py-0.5 rounded font-mono-tech border ${
                      settings.burstFps === fps ? 'bg-white/15 border-white/40 text-white' : 'border-white/10 text-zinc-400'
                    }`}
                  >
                    {fps} fps
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Film Simulations & Custom .cube LUT */}
        {activeDial === 'lut' && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {FILM_PRESETS.map((preset) => {
              const active = settings.activeLutId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onUpdate('activeLutId', preset.id)}
                  className="shrink-0 flex flex-col items-start px-3 py-2 rounded-lg border transition-colors min-w-[96px]"
                  style={{
                    backgroundColor: active ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.03)',
                    borderColor: active ? accent : 'rgba(255,255,255,0.08)',
                  }}
                >
                  <span className="font-mono-tech text-[10px]" style={{ color: active ? accent : '#a1a1aa' }}>
                    {preset.short}
                  </span>
                  <span className="text-xs text-zinc-100 whitespace-nowrap">{preset.name}</span>
                </button>
              );
            })}

            {customLut && (
              <button
                type="button"
                onClick={() => onUpdate('activeLutId', 'custom')}
                className="shrink-0 flex flex-col items-start px-3 py-2 rounded-lg border transition-colors min-w-[110px]"
                style={{
                  backgroundColor: settings.activeLutId === 'custom' ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.03)',
                  borderColor: settings.activeLutId === 'custom' ? accent : 'rgba(255,255,255,0.08)',
                }}
              >
                <span className="font-mono-tech text-[10px]" style={{ color: settings.activeLutId === 'custom' ? accent : '#a1a1aa' }}>
                  .CUBE
                </span>
                <span className="text-xs text-zinc-100 truncate max-w-[120px]">{customLut.name}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => cubeInputRef.current?.click()}
              className="shrink-0 flex items-center gap-1.5 h-[50px] px-3 rounded-lg border border-dashed border-white/25 text-xs text-zinc-300 hover:border-white/50 hover:text-white transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              Cargar .cube
            </button>
            <input
              ref={cubeInputRef}
              type="file"
              accept=".cube,.txt"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onLoadCubeLut(file);
                e.target.value = '';
              }}
            />
          </div>
        )}

        {/* Advanced Video Settings */}
        {activeDial === 'video' && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono-tech text-[10px] text-zinc-400 mr-1">RES</span>
              {(['1080p', '4K', '8K'] as VideoResolution[]).map((res) => (
                <button
                  key={res}
                  type="button"
                  onClick={() => onUpdate('videoResolution', res)}
                  className="h-7 px-2.5 rounded font-mono-tech text-xs border transition-colors"
                  style={{
                    backgroundColor: settings.videoResolution === res ? accent : 'rgba(255,255,255,0.05)',
                    color: settings.videoResolution === res ? '#080809' : '#e4e4e7',
                    borderColor: settings.videoResolution === res ? accent : 'rgba(255,255,255,0.1)',
                  }}
                >
                  {res}
                </button>
              ))}

              <span className="font-mono-tech text-[10px] text-zinc-400 ml-2 mr-1">FPS</span>
              {([24, 30, 60, 120, 240] as VideoFps[]).map((fps) => (
                <button
                  key={fps}
                  type="button"
                  onClick={() => onUpdate('videoFps', fps)}
                  className="h-7 px-2 rounded font-mono-tech text-xs border transition-colors"
                  style={{
                    backgroundColor: settings.videoFps === fps ? accent : 'rgba(255,255,255,0.05)',
                    color: settings.videoFps === fps ? '#080809' : '#e4e4e7',
                    borderColor: settings.videoFps === fps ? accent : 'rgba(255,255,255,0.1)',
                  }}
                >
                  {fps}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono-tech text-[10px] text-zinc-400 mr-1">PERFIL</span>
              {(
                [
                  { id: 'normal', label: 'Rec.709' },
                  { id: 'log', label: 'Log Plano' },
                  { id: 'hdr10', label: 'HDR10' },
                  { id: 'hlg', label: 'HLG' },
                ] as { id: ColorProfile; label: string }[]
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onUpdate('colorProfile', p.id)}
                  className="h-7 px-2.5 rounded font-mono-tech text-[11px] border transition-colors"
                  style={{
                    backgroundColor: settings.colorProfile === p.id ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.04)',
                    color: settings.colorProfile === p.id ? '#fff' : '#a1a1aa',
                    borderColor: settings.colorProfile === p.id ? accent : 'rgba(255,255,255,0.08)',
                  }}
                >
                  {p.label}
                </button>
              ))}

              <button
                type="button"
                onClick={() => onUpdate('eisEnabled', !settings.eisEnabled)}
                className={`h-7 px-2.5 rounded font-mono-tech text-[11px] border ml-1 ${
                  settings.eisEnabled ? 'bg-white/15 border-white/40 text-white' : 'border-white/10 text-zinc-400'
                }`}
              >
                EIS {settings.eisEnabled ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => onUpdate('oisEnabled', !settings.oisEnabled)}
                className={`h-7 px-2.5 rounded font-mono-tech text-[11px] border ${
                  settings.oisEnabled ? 'bg-white/15 border-white/40 text-white' : 'border-white/10 text-zinc-400'
                }`}
              >
                OIS {settings.oisEnabled ? 'ON' : 'OFF'}
              </button>

              <button
                type="button"
                onClick={() => {
                  const order: OrientationLock[] = ['auto', 'landscape', 'portrait'];
                  const next = order[(order.indexOf(settings.orientationLock) + 1) % order.length];
                  onUpdate('orientationLock', next);
                }}
                className="flex items-center gap-1 h-7 px-2.5 rounded font-mono-tech text-[11px] border border-white/15 text-zinc-200 hover:bg-white/10"
              >
                <RotateCw className="w-3 h-3" />
                {settings.orientationLock === 'auto'
                  ? 'Giro auto'
                  : settings.orientationLock === 'landscape'
                  ? 'Bloq. Horiz.'
                  : 'Bloq. Vert.'}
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
                onChange={(e) => onUpdate('videoBitrateMbps', Number(e.target.value))}
                className="cam-slider flex-1"
              />
              <span className="font-mono-tech text-xs text-white w-20 text-right">
                {settings.videoBitrateMbps} Mbps
              </span>
            </div>
          </div>
        )}

        {/* Audio & External Microphone Gain */}
        {activeDial === 'audio' && (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onRequestMic}
                  className="flex items-center gap-1.5 h-8 px-3 rounded-md font-mono-tech text-xs border transition-colors"
                  style={{
                    backgroundColor: micActive ? 'rgba(34,197,94,0.18)' : accent,
                    color: micActive ? '#4ade80' : '#080809',
                    borderColor: micActive ? 'rgba(74,222,128,0.45)' : accent,
                  }}
                >
                  <Mic className="w-3.5 h-3.5" />
                  {micActive ? 'Micrófono activo' : 'Activar micrófono'}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdate('audioMonitorEnabled', !settings.audioMonitorEnabled)}
                  className="h-8 px-3 rounded-md font-mono-tech text-xs border border-white/15 text-zinc-200 hover:bg-white/10"
                >
                  Vúmetros: {settings.audioMonitorEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
              {microphones.length > 0 && (
                <select
                  value={settings.selectedMicId}
                  onChange={(e) => onUpdate('selectedMicId', e.target.value)}
                  className="h-8 px-2.5 rounded-md bg-white/5 border border-white/12 text-xs text-zinc-200 max-w-[220px] focus:outline-none"
                >
                  <option value="" className="bg-[#111114]">Micrófono predeterminado</option>
                  {microphones.map((m, i) => (
                    <option key={m.deviceId} value={m.deviceId} className="bg-[#111114]">
                      {m.label || `Micrófono externo ${i + 1}`}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div className="flex items-center gap-3">
              <span className="font-mono-tech text-[10px] text-zinc-400 w-16">GANANCIA</span>
              <input
                type="range"
                min={0}
                max={3}
                step={0.05}
                value={settings.audioGain}
                onChange={(e) => onUpdate('audioGain', Number(e.target.value))}
                className="cam-slider flex-1"
              />
              <span className="font-mono-tech text-xs text-white w-20 text-right">
                {settings.audioGain === 0
                  ? 'MUTE'
                  : `${(20 * Math.log10(settings.audioGain)).toFixed(1)} dB`}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
