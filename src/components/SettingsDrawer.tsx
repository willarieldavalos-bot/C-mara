import React, { useRef } from 'react';
import {
  Camera,
  Cloud,
  FolderOpen,
  ImagePlus,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  CameraSettings,
  GridType,
  HistogramMode,
  PerformanceProfile,
  PhysicalAction,
  SourceMode,
} from '../types/camera';
import { ACCENT_HEX, STUDIO_SCENES } from '../utils/cameraMath';
import { detectDeviceCapabilities } from '../utils/deviceCompat';

interface SettingsDrawerProps {
  open: boolean;
  settings: CameraSettings;
  sourceMode: SourceMode;
  accent: string;
  hasCameraHardware: boolean;
  onUpdate: <K extends keyof CameraSettings>(key: K, value: CameraSettings[K]) => void;
  onSourceChange: (mode: SourceMode) => void;
  onUploadPhoto: (file: File) => void;
  onResetDefaults: () => void;
  onClose: () => void;
}

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  open,
  settings,
  sourceMode,
  accent,
  hasCameraHardware,
  onUpdate,
  onSourceChange,
  onUploadPhoto,
  onResetDefaults,
  onClose,
}) => {
  const uploadRef = useRef<HTMLInputElement | null>(null);
  const caps = detectDeviceCapabilities();

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-md h-full bg-[#101013] border-l border-white/10 flex flex-col">
        <div className="flex items-center justify-between px-5 h-14 border-b border-white/10 shrink-0">
          <h2 className="font-display text-base font-semibold text-white">
            Ajustes y flujo profesional
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded-md text-zinc-300 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Cerrar ajustes"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto thin-scroll px-5 py-5 space-y-6">
          {/* Fuente de visor (Cámara real vs escenas de calibración) */}
          <section className="space-y-3">
            <h3 className="text-xs font-medium text-zinc-400">Fuente de entrada</h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onSourceChange('camera')}
                className="flex items-center gap-2 p-2.5 rounded-lg border text-left text-xs transition-colors"
                style={{
                  backgroundColor: sourceMode === 'camera' ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.03)',
                  borderColor: sourceMode === 'camera' ? accent : 'rgba(255,255,255,0.08)',
                }}
              >
                <Camera className="w-4 h-4 shrink-0" style={{ color: accent }} />
                <div>
                  <div className="text-white font-medium">Cámara en vivo</div>
                  <div className="text-[10px] text-zinc-400">
                    {hasCameraHardware ? 'Sensor detectado' : 'Solicitar permiso'}
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => uploadRef.current?.click()}
                className="flex items-center gap-2 p-2.5 rounded-lg border border-white/10 bg-white/[0.03] hover:bg-white/[0.07] text-left text-xs transition-colors"
              >
                <ImagePlus className="w-4 h-4 text-zinc-300 shrink-0" />
                <div>
                  <div className="text-white font-medium">Cargar foto</div>
                  <div className="text-[10px] text-zinc-400">Probar LUTs y peaking</div>
                </div>
              </button>
              <input
                ref={uploadRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadPhoto(file);
                  e.target.value = '';
                }}
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(STUDIO_SCENES) as (keyof typeof STUDIO_SCENES)[]).map((key) => {
                const scene = STUDIO_SCENES[key];
                const active = sourceMode === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onSourceChange(key)}
                    className="rounded-lg overflow-hidden border-2 transition-colors text-left bg-black"
                    style={{ borderColor: active ? accent : 'rgba(255,255,255,0.08)' }}
                  >
                    <img
                      src={scene.url}
                      alt={scene.label}
                      className="w-full h-14 object-cover"
                    />
                    <div className="px-1.5 py-1 text-[10px] text-zinc-200 truncate">
                      {scene.label}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Rendimiento y compatibilidad universal */}
          <section className="space-y-2.5 pt-4 border-t border-white/10">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-medium text-zinc-400">Rendimiento y hardware</h3>
              <span className="font-mono-tech text-[10px] text-zinc-500">
                Detectado: {caps.label}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'auto', label: 'Auto adaptativo', desc: 'Ajusta escala para 60 fps constantes.' },
                  { id: 'ultra', label: 'Ultra (60 fps+)', desc: 'Máxima nitidez en equipos potentes.' },
                  { id: 'balanced', label: 'Equilibrado', desc: 'Ideal para móviles y laptops estándar.' },
                  { id: 'eco', label: 'Eco / Gama baja', desc: 'Cero lag en procesadores antiguos.' },
                ] as { id: PerformanceProfile; label: string; desc: string }[]
              ).map((p) => {
                const active = settings.performanceProfile === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onUpdate('performanceProfile', p.id)}
                    className="p-2 rounded-lg border text-left transition-colors"
                    style={{
                      backgroundColor: active ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.025)',
                      borderColor: active ? accent : 'rgba(255,255,255,0.08)',
                    }}
                  >
                    <div className="text-[11px] font-medium text-white">{p.label}</div>
                    <div className="text-[10px] text-zinc-400 leading-tight mt-0.5">{p.desc}</div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Calidad y procesado de imagen */}
          <section className="space-y-3 pt-4 border-t border-white/10">
            <h3 className="text-xs font-medium text-zinc-400">Calidad de imagen y procesado</h3>
            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-zinc-200">Calidad JPEG</span>
                <span className="font-mono-tech text-zinc-300">{settings.jpegQuality}%</span>
              </div>
              <input
                type="range"
                min={50}
                max={100}
                value={settings.jpegQuality}
                onChange={(e) => onUpdate('jpegQuality', Number(e.target.value))}
                className="cam-slider"
              />
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-zinc-200">Nitidez</span>
                <span className="font-mono-tech text-zinc-300">{settings.sharpness}</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={settings.sharpness}
                onChange={(e) => onUpdate('sharpness', Number(e.target.value))}
                className="cam-slider"
              />
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-zinc-200">Contraste</span>
                <span className="font-mono-tech text-zinc-300">
                  {settings.contrast > 0 ? `+${settings.contrast}` : settings.contrast}
                </span>
              </div>
              <input
                type="range"
                min={-50}
                max={50}
                value={settings.contrast}
                onChange={(e) => onUpdate('contrast', Number(e.target.value))}
                className="cam-slider"
              />
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-zinc-200">Reducción de ruido</span>
                <span className="font-mono-tech text-zinc-300">{settings.noiseReduction}</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={settings.noiseReduction}
                onChange={(e) => onUpdate('noiseReduction', Number(e.target.value))}
                className="cam-slider"
              />
            </div>
          </section>

          {/* Asistencia de composición */}
          <section className="space-y-3 pt-4 border-t border-white/10">
            <h3 className="text-xs font-medium text-zinc-400">Composición y asistencia</h3>

            <div className="space-y-1.5">
              <span className="text-xs text-zinc-200">Cuadrícula</span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'none', label: 'Ninguna' },
                    { id: 'thirds', label: 'Tercios' },
                    { id: 'golden', label: 'Áurea' },
                    { id: 'fibonacci', label: 'Fibonacci' },
                    { id: 'diagonal', label: 'Diagonales' },
                  ] as { id: GridType; label: string }[]
                ).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onUpdate('gridType', g.id)}
                    className="h-8 px-2 rounded-md text-xs border transition-colors"
                    style={{
                      backgroundColor: settings.gridType === g.id ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.03)',
                      borderColor: settings.gridType === g.id ? accent : 'rgba(255,255,255,0.08)',
                      color: settings.gridType === g.id ? '#fff' : '#a1a1aa',
                    }}
                  >
                    {g.label}
                  </button>
                ))}
                {settings.gridType === 'fibonacci' && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate(
                        'fibonacciRotation',
                        (((settings.fibonacciRotation + 90) % 360) as 0 | 90 | 180 | 270)
                      )
                    }
                    className="h-8 px-2 rounded-md text-xs border border-white/15 text-zinc-200 hover:bg-white/10"
                  >
                    Rotar {settings.fibonacciRotation}°
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between py-1">
              <span className="text-xs text-zinc-200">Histograma en tiempo real</span>
              <div className="flex gap-1">
                {(['off', 'rgb', 'luma'] as HistogramMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onUpdate('histogramMode', m)}
                    className="px-2.5 py-1 rounded text-[11px] font-mono-tech border uppercase"
                    style={{
                      backgroundColor: settings.histogramMode === m ? 'rgba(255,255,255,0.15)' : 'transparent',
                      borderColor: settings.histogramMode === m ? accent : 'rgba(255,255,255,0.1)',
                      color: settings.histogramMode === m ? '#fff' : '#a1a1aa',
                    }}
                  >
                    {m === 'off' ? 'Off' : m}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between py-1">
              <span className="text-xs text-zinc-200">Patrón Cebra (sobreexposición)</span>
              <button
                type="button"
                onClick={() => onUpdate('zebraEnabled', !settings.zebraEnabled)}
                className="h-7 px-3 rounded font-mono-tech text-xs border"
                style={{
                  backgroundColor: settings.zebraEnabled ? accent : 'transparent',
                  color: settings.zebraEnabled ? '#080809' : '#a1a1aa',
                  borderColor: settings.zebraEnabled ? accent : 'rgba(255,255,255,0.15)',
                }}
              >
                {settings.zebraEnabled ? `ON (${settings.zebraThreshold}%)` : 'OFF'}
              </button>
            </div>
            {settings.zebraEnabled && (
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-zinc-400">
                  <span>Umbral IRE</span>
                  <span className="font-mono-tech">{settings.zebraThreshold}%</span>
                </div>
                <input
                  type="range"
                  min={70}
                  max={100}
                  value={settings.zebraThreshold}
                  onChange={(e) => onUpdate('zebraThreshold', Number(e.target.value))}
                  className="cam-slider"
                />
              </div>
            )}

            <div className="flex items-center justify-between py-1">
              <span className="text-xs text-zinc-200">Nivel electrónico (horizonte)</span>
              <button
                type="button"
                onClick={() => onUpdate('levelEnabled', !settings.levelEnabled)}
                className="h-7 px-3 rounded font-mono-tech text-xs border"
                style={{
                  backgroundColor: settings.levelEnabled ? 'rgba(255,255,255,0.14)' : 'transparent',
                  color: settings.levelEnabled ? '#fff' : '#a1a1aa',
                  borderColor: settings.levelEnabled ? accent : 'rgba(255,255,255,0.15)',
                }}
              >
                {settings.levelEnabled ? 'ON' : 'OFF'}
              </button>
            </div>
          </section>

          {/* Intervalómetro, Larga Exposición y Astro */}
          <section className="space-y-3 pt-4 border-t border-white/10">
            <h3 className="text-xs font-medium text-zinc-400">Modos especiales</h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-zinc-300">Intervalo Time-lapse (seg)</span>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={settings.timelapseIntervalSec}
                  onChange={(e) => onUpdate('timelapseIntervalSec', Math.max(1, Math.min(60, Number(e.target.value))))}
                  className="w-full h-9 px-2.5 rounded-md bg-white/5 border border-white/12 font-mono-tech text-white focus:outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-zinc-300">Apilado Astro (tomas)</span>
                <input
                  type="number"
                  min={3}
                  max={16}
                  value={settings.astroStackCount}
                  onChange={(e) => onUpdate('astroStackCount', Math.max(3, Math.min(16, Number(e.target.value))))}
                  className="w-full h-9 px-2.5 rounded-md bg-white/5 border border-white/12 font-mono-tech text-white focus:outline-none"
                />
              </label>
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-zinc-200">Persistencia Pintura de Luz</span>
                <span className="font-mono-tech text-zinc-300">
                  {settings.lightPaintDecay === 0 ? 'Infinita' : `${settings.lightPaintDecay}%`}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={60}
                value={settings.lightPaintDecay}
                onChange={(e) => onUpdate('lightPaintDecay', Number(e.target.value))}
                className="cam-slider"
              />
            </div>
          </section>

          {/* Botones físicos */}
          <section className="space-y-3 pt-4 border-t border-white/10">
            <h3 className="text-xs font-medium text-zinc-400">
              Botones físicos (teclas de volumen / flechas ↑↓ / espacio)
            </h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-zinc-300">Subir volumen (↑)</span>
                <select
                  value={settings.volumeUpAction}
                  onChange={(e) => onUpdate('volumeUpAction', e.target.value as PhysicalAction)}
                  className="w-full h-9 px-2.5 rounded-md bg-white/5 border border-white/12 text-white focus:outline-none"
                >
                  <option value="shutter" className="bg-[#111114]">Obturador</option>
                  <option value="zoom" className="bg-[#111114]">Zoom +</option>
                  <option value="ev" className="bg-[#111114]">EV +</option>
                  <option value="focus" className="bg-[#111114]">Enfoque +</option>
                  <option value="none" className="bg-[#111114]">Desactivado</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-zinc-300">Bajar volumen (↓)</span>
                <select
                  value={settings.volumeDownAction}
                  onChange={(e) => onUpdate('volumeDownAction', e.target.value as PhysicalAction)}
                  className="w-full h-9 px-2.5 rounded-md bg-white/5 border border-white/12 text-white focus:outline-none"
                >
                  <option value="shutter" className="bg-[#111114]">Obturador</option>
                  <option value="zoom" className="bg-[#111114]">Zoom −</option>
                  <option value="ev" className="bg-[#111114]">EV −</option>
                  <option value="focus" className="bg-[#111114]">Enfoque −</option>
                  <option value="none" className="bg-[#111114]">Desactivado</option>
                </select>
              </label>
            </div>
          </section>

          {/* Sincronización en la nube & Interfaz */}
          <section className="space-y-3 pt-4 border-t border-white/10">
            <h3 className="text-xs font-medium text-zinc-400">Flujo de trabajo y apariencia</h3>

            <div className="flex items-center justify-between gap-2 p-3 rounded-lg bg-white/[0.03] border border-white/8">
              <div className="flex items-center gap-2.5 min-w-0">
                <Cloud className="w-4 h-4 text-zinc-300 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs text-white font-medium">Copia / sincronización local-nube</div>
                  <div className="text-[11px] text-zinc-400 truncate">
                    Carpeta: {settings.cloudSyncFolder}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onUpdate('cloudAutoSync', !settings.cloudAutoSync)}
                className="shrink-0 h-7 px-2.5 rounded font-mono-tech text-[11px] border"
                style={{
                  backgroundColor: settings.cloudAutoSync ? accent : 'transparent',
                  color: settings.cloudAutoSync ? '#080809' : '#a1a1aa',
                  borderColor: settings.cloudAutoSync ? accent : 'rgba(255,255,255,0.15)',
                }}
              >
                {settings.cloudAutoSync ? 'Auto ON' : 'Manual'}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <FolderOpen className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <input
                type="text"
                value={settings.cloudSyncFolder}
                onChange={(e) => onUpdate('cloudSyncFolder', e.target.value)}
                placeholder="Nombre de carpeta de respaldo"
                className="flex-1 h-8 px-2.5 rounded-md bg-white/5 border border-white/12 text-xs text-white focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between py-1">
              <span className="text-xs text-zinc-200">Color de acento</span>
              <div className="flex items-center gap-2">
                {(Object.keys(ACCENT_HEX) as (keyof typeof ACCENT_HEX)[]).map((theme) => (
                  <button
                    key={theme}
                    type="button"
                    onClick={() => onUpdate('accentTheme', theme)}
                    className="w-6 h-6 rounded-full border-2 transition-transform"
                    style={{
                      backgroundColor: ACCENT_HEX[theme].hex,
                      borderColor: settings.accentTheme === theme ? '#ffffff' : 'transparent',
                    }}
                    title={ACCENT_HEX[theme].label}
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between py-1">
              <span className="text-xs text-zinc-200">Sonido mecánico de obturación</span>
              <button
                type="button"
                onClick={() => onUpdate('soundEnabled', !settings.soundEnabled)}
                className="h-7 px-3 rounded font-mono-tech text-xs border border-white/15 text-zinc-200"
              >
                {settings.soundEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="flex items-center justify-between py-1">
              <span className="text-xs text-zinc-200">Temporizador</span>
              <div className="flex gap-1">
                {([0, 3, 10] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => onUpdate('timerSec', t)}
                    className="px-2.5 py-1 rounded text-[11px] font-mono-tech border"
                    style={{
                      backgroundColor: settings.timerSec === t ? 'rgba(255,255,255,0.14)' : 'transparent',
                      borderColor: settings.timerSec === t ? accent : 'rgba(255,255,255,0.1)',
                      color: settings.timerSec === t ? '#fff' : '#a1a1aa',
                    }}
                  >
                    {t === 0 ? 'OFF' : `${t}s`}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <button
            type="button"
            onClick={onResetDefaults}
            className="w-full h-9 rounded-lg border border-white/12 text-xs text-zinc-300 flex items-center justify-center gap-2 hover:bg-white/10 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restablecer parámetros de fábrica
          </button>

          <p className="text-[11px] text-zinc-500 text-center pb-2">
            Óptica Pro es completamente gratuita, sin anuncios ni rastreadores.
          </p>
        </div>
      </div>
    </div>
  );
};
