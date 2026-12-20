import React, { forwardRef, memo, useImperativeHandle, useRef } from 'react';
import { GridType, HistogramData, HistogramMode } from '../types/camera';

interface GridProps {
  type: GridType;
  rotation: 0 | 90 | 180 | 270;
}

export const CompositionGrid: React.FC<GridProps> = memo(({ type, rotation }) => {
  if (type === 'none') return null;

  const phi = 0.381966;
  const phi2 = 1 - phi;

  return (
    <svg
      className="pointer-events-none absolute inset-0 w-full h-full z-10"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {type === 'thirds' && (
        <g stroke="rgba(255,255,255,0.28)" strokeWidth="0.25" fill="none">
          <line x1="33.33" y1="0" x2="33.33" y2="100" />
          <line x1="66.66" y1="0" x2="66.66" y2="100" />
          <line x1="0" y1="33.33" x2="100" y2="33.33" />
          <line x1="0" y1="66.66" x2="100" y2="66.66" />
          <circle cx="33.33" cy="33.33" r="0.7" fill="rgba(255,255,255,0.38)" stroke="none" />
          <circle cx="66.66" cy="33.33" r="0.7" fill="rgba(255,255,255,0.38)" stroke="none" />
          <circle cx="33.33" cy="66.66" r="0.7" fill="rgba(255,255,255,0.38)" stroke="none" />
          <circle cx="66.66" cy="66.66" r="0.7" fill="rgba(255,255,255,0.38)" stroke="none" />
        </g>
      )}

      {type === 'golden' && (
        <g stroke="rgba(229,169,60,0.42)" strokeWidth="0.26" fill="none">
          <line x1={phi * 100} y1="0" x2={phi * 100} y2="100" />
          <line x1={phi2 * 100} y1="0" x2={phi2 * 100} y2="100" />
          <line x1="0" y1={phi * 100} x2="100" y2={phi * 100} />
          <line x1="0" y1={phi2 * 100} x2="100" y2={phi2 * 100} />
        </g>
      )}

      {type === 'diagonal' && (
        <g stroke="rgba(255,255,255,0.28)" strokeWidth="0.25" fill="none">
          <line x1="0" y1="0" x2="100" y2="100" />
          <line x1="100" y1="0" x2="0" y2="100" />
          <line x1="0" y1="100" x2="36" y2="0" strokeOpacity="0.45" />
          <line x1="100" y1="0" x2="64" y2="100" strokeOpacity="0.45" />
        </g>
      )}

      {type === 'fibonacci' && (
        <g
          transform={`rotate(${rotation} 50 50)`}
          stroke="rgba(229,169,60,0.52)"
          strokeWidth="0.32"
          fill="none"
        >
          <line x1="61.8" y1="0" x2="61.8" y2="100" strokeOpacity="0.38" />
          <line x1="61.8" y1="61.8" x2="100" y2="61.8" strokeOpacity="0.38" />
          <line x1="76.4" y1="61.8" x2="76.4" y2="100" strokeOpacity="0.38" />
          <line x1="61.8" y1="76.4" x2="76.4" y2="76.4" strokeOpacity="0.38" />
          <path
            d="M 0 100 A 61.8 100 0 0 1 61.8 0 A 38.2 61.8 0 0 1 100 61.8 A 23.6 38.2 0 0 1 76.4 100 A 14.6 23.6 0 0 1 61.8 76.4 A 9 14.6 0 0 1 70.8 61.8 A 5.6 9 0 0 1 76.4 70.8 A 3.5 5.6 0 0 1 72.9 76.4"
            strokeWidth="0.42"
            strokeLinecap="round"
          />
          <circle cx="72.4" cy="72.4" r="0.9" fill="rgba(229,169,60,0.85)" stroke="none" />
        </g>
      )}
    </svg>
  );
});

CompositionGrid.displayName = 'CompositionGrid';

interface LevelProps {
  roll: number;
  pitch: number;
  accent: string;
}

export const VirtualHorizon: React.FC<LevelProps> = memo(({ roll, pitch, accent }) => {
  const isLevel = Math.abs(roll) < 1.2 && Math.abs(pitch) < 2.2;
  const lineColor = isLevel ? '#22c55e' : accent;
  const pitchOffset = Math.max(-28, Math.min(28, pitch * 1.4));

  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10" aria-hidden="true">
      <div className="relative w-56 h-24 flex items-center justify-center">
        <div className="absolute left-0 w-9 h-[1.5px] bg-white/55" />
        <div className="absolute right-0 w-9 h-[1.5px] bg-white/55" />
        <div className="absolute w-2 h-2 border border-white/40 rounded-full" />

        <div
          className="absolute flex items-center justify-center"
          style={{
            transform: `translate3d(0, ${pitchOffset}px, 0) rotate(${roll}deg)`,
            willChange: 'transform',
          }}
        >
          <div className="w-32 h-[1.5px] rounded-full" style={{ backgroundColor: lineColor }} />
        </div>

        <span
          className="absolute -bottom-1 font-mono-tech text-[10px] tracking-wider px-1.5 py-0.5 rounded bg-black/55"
          style={{ color: lineColor }}
        >
          {roll >= 0 ? `+${roll.toFixed(1)}` : roll.toFixed(1)}°
        </span>
      </div>
    </div>
  );
});

VirtualHorizon.displayName = 'VirtualHorizon';

export interface HistogramHandle {
  draw: (data: HistogramData, mode: HistogramMode) => void;
}

interface HistogramProps {
  mode: HistogramMode;
  onToggleMode?: () => void;
  compact?: boolean;
}

/**
 * Zero-re-render real-time Histogram monitor.
 * Draws directly to its <canvas> and updates numeric indicators via DOM refs so
 * App.tsx never re-renders during live video/camera frames.
 */
export const HistogramCanvas = forwardRef<HistogramHandle, HistogramProps>(
  ({ mode, onToggleMode, compact = false }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const evRef = useRef<HTMLSpanElement | null>(null);
    const shDotRef = useRef<HTMLSpanElement | null>(null);
    const hiDotRef = useRef<HTMLSpanElement | null>(null);

    useImperativeHandle(
      ref,
      () => ({
        draw: (data: HistogramData, activeMode: HistogramMode) => {
          if (evRef.current) {
            evRef.current.textContent = `${data.meteredEv >= 0 ? '+' : ''}${data.meteredEv.toFixed(1)}`;
          }
          if (shDotRef.current) {
            shDotRef.current.style.opacity = data.clipShadowsPct > 4.5 ? '1' : '0';
          }
          if (hiDotRef.current) {
            hiDotRef.current.style.opacity = data.clipHighlightsPct > 1.2 ? '1' : '0';
          }

          const canvas = canvasRef.current;
          if (!canvas || activeMode === 'off') return;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;

          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);

          ctx.strokeStyle = 'rgba(255,255,255,0.08)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(w * 0.25, 0); ctx.lineTo(w * 0.25, h);
          ctx.moveTo(w * 0.5, 0);  ctx.lineTo(w * 0.5, h);
          ctx.moveTo(w * 0.75, 0); ctx.lineTo(w * 0.75, h);
          ctx.stroke();

          const maxVal = data.maxCount * 1.08;
          const invMax = (h - 2) / maxVal;

          const drawChannel = (arr: Uint32Array, fill: string, stroke: string) => {
            ctx.beginPath();
            ctx.moveTo(0, h);
            // Step by 2 bins on compact histogram for extra smoothness & speed
            const step = compact ? 4 : 2;
            for (let i = 0; i < 256; i += step) {
              const x = (i / 255) * w;
              const y = h - Math.min(h - 2, arr[i] * invMax);
              ctx.lineTo(x, y);
            }
            ctx.lineTo(w, h);
            ctx.closePath();
            ctx.fillStyle = fill;
            ctx.fill();
            ctx.strokeStyle = stroke;
            ctx.lineWidth = 0.85;
            ctx.stroke();
          };

          if (activeMode === 'rgb') {
            ctx.globalCompositeOperation = 'screen';
            drawChannel(data.r, 'rgba(239,68,68,0.46)', 'rgba(248,113,113,0.82)');
            drawChannel(data.g, 'rgba(34,197,94,0.46)', 'rgba(74,222,128,0.82)');
            drawChannel(data.b, 'rgba(59,130,246,0.50)', 'rgba(96,165,250,0.88)');
            ctx.globalCompositeOperation = 'source-over';
          } else {
            drawChannel(data.luma, 'rgba(244,244,245,0.34)', 'rgba(244,244,245,0.85)');
          }
        },
      }),
      [compact]
    );

    if (mode === 'off') return null;

    return (
      <button
        type="button"
        onClick={onToggleMode}
        title="Cambiar modo de histograma (RGB / Luminancia / Oculto)"
        className={`flex flex-col bg-black/68 border border-white/10 rounded-md overflow-hidden text-left transition-colors hover:border-white/25 ${
          compact ? 'w-[116px] p-1.5' : 'w-full p-2.5'
        }`}
      >
        <div className="flex items-center justify-between w-full mb-1">
          <span className="font-mono-tech text-[9px] uppercase tracking-wider text-zinc-300">
            {mode === 'rgb' ? 'RGB' : 'LUMA'}
          </span>
          <div className="flex items-center gap-1.5">
            <span
              ref={shDotRef}
              className="w-1.5 h-1.5 rounded-full bg-sky-400 transition-opacity"
              style={{ opacity: 0 }}
              title="Sombras empastadas"
            />
            <span
              ref={hiDotRef}
              className="w-1.5 h-1.5 rounded-full bg-red-500 transition-opacity"
              style={{ opacity: 0 }}
              title="Altas luces quemadas"
            />
            <span ref={evRef} className="font-mono-tech text-[9px] text-zinc-400">
              0.0
            </span>
          </div>
        </div>
        <canvas
          ref={canvasRef}
          width={compact ? 104 : 220}
          height={compact ? 42 : 76}
          className="w-full h-auto block"
        />
      </button>
    );
  }
);

HistogramCanvas.displayName = 'HistogramCanvas';

export interface VuMeterHandle {
  update: (left: number, right: number, peakLeft: number, peakRight: number) => void;
}

interface VuMeterProps {
  micActive: boolean;
  onClick?: () => void;
}

/**
 * Zero-re-render GPU-composited Stereo Audio VU Meter using transform: scaleX().
 */
export const AudioVuMeter = forwardRef<VuMeterHandle, VuMeterProps>(
  ({ micActive, onClick }, ref) => {
    const barLRef = useRef<HTMLDivElement | null>(null);
    const barRRef = useRef<HTMLDivElement | null>(null);
    const peakLRef = useRef<HTMLDivElement | null>(null);
    const peakRRef = useRef<HTMLDivElement | null>(null);
    const dbLRef = useRef<HTMLSpanElement | null>(null);
    const dbRRef = useRef<HTMLSpanElement | null>(null);

    const toDb = (val: number) => (val <= 0.002 ? '-∞' : `${(20 * Math.log10(val)).toFixed(0)}`);

    useImperativeHandle(ref, () => ({
      update: (left, right, peakL, peakR) => {
        const l = Math.min(1, Math.max(0, left));
        const r = Math.min(1, Math.max(0, right));
        const pl = Math.min(1, Math.max(0, peakL));
        const pr = Math.min(1, Math.max(0, peakR));

        if (barLRef.current) barLRef.current.style.transform = `scaleX(${l})`;
        if (barRRef.current) barRRef.current.style.transform = `scaleX(${r})`;
        if (peakLRef.current) {
          peakLRef.current.style.opacity = pl > 0.02 ? '1' : '0';
          peakLRef.current.style.left = `calc(${(pl * 100).toFixed(1)}% - 1px)`;
        }
        if (peakRRef.current) {
          peakRRef.current.style.opacity = pr > 0.02 ? '1' : '0';
          peakRRef.current.style.left = `calc(${(pr * 100).toFixed(1)}% - 1px)`;
        }
        if (dbLRef.current) dbLRef.current.textContent = toDb(l);
        if (dbRRef.current) dbRRef.current.textContent = toDb(r);
      },
    }));

    return (
      <button
        type="button"
        onClick={onClick}
        className="flex flex-col gap-1 bg-black/68 border border-white/10 rounded-md px-2 py-1.5 hover:border-white/25 transition-colors text-left"
        title={micActive ? 'Monitor de audio activo (clic para ajustar ganancia)' : 'Conectar micrófono'}
      >
        <div className="flex items-center justify-between gap-3">
          <span className="font-mono-tech text-[9px] uppercase tracking-wider text-zinc-400">
            {micActive ? 'AUDIO dBFS' : 'SIN MIC'}
          </span>
        </div>
        <div className="flex flex-col gap-1 w-32">
          <div className="flex items-center gap-1.5 w-full">
            <span className="font-mono-tech text-[9px] text-zinc-400 w-2.5">L</span>
            <div className="relative flex-1 h-1.5 bg-white/12 rounded-full overflow-hidden">
              <div
                ref={barLRef}
                className="absolute inset-0 origin-left rounded-full"
                style={{
                  transform: 'scaleX(0)',
                  willChange: 'transform',
                  background: 'linear-gradient(to right, #22c55e 0%, #22c55e 65%, #eab308 82%, #ef4444 100%)',
                }}
              />
              <div
                ref={peakLRef}
                className="absolute inset-y-0 w-[2px] bg-white"
                style={{ opacity: 0, left: '0%' }}
              />
            </div>
            <span ref={dbLRef} className="font-mono-tech text-[9px] text-zinc-300 w-6 text-right">
              -∞
            </span>
          </div>
          <div className="flex items-center gap-1.5 w-full">
            <span className="font-mono-tech text-[9px] text-zinc-400 w-2.5">R</span>
            <div className="relative flex-1 h-1.5 bg-white/12 rounded-full overflow-hidden">
              <div
                ref={barRRef}
                className="absolute inset-0 origin-left rounded-full"
                style={{
                  transform: 'scaleX(0)',
                  willChange: 'transform',
                  background: 'linear-gradient(to right, #22c55e 0%, #22c55e 65%, #eab308 82%, #ef4444 100%)',
                }}
              />
              <div
                ref={peakRRef}
                className="absolute inset-y-0 w-[2px] bg-white"
                style={{ opacity: 0, left: '0%' }}
              />
            </div>
            <span ref={dbRRef} className="font-mono-tech text-[9px] text-zinc-300 w-6 text-right">
              -∞
            </span>
          </div>
        </div>
      </button>
    );
  }
);

AudioVuMeter.displayName = 'AudioVuMeter';
