import React, { useMemo, useState } from 'react';
import {
  Download,
  FileCode2,
  Film,
  Image as ImageIcon,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import { GalleryItem } from '../types/camera';
import { formatDuration, formatFileSize, generateXMP } from '../utils/cameraMath';

interface GalleryModalProps {
  items: GalleryItem[];
  accent: string;
  onClose: () => void;
  onDelete: (id: string) => void;
  onExportAllMetadata: () => void;
}

type GalleryFilter = 'all' | 'photo' | 'raw' | 'video';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const GalleryModal: React.FC<GalleryModalProps> = ({
  items,
  accent,
  onClose,
  onDelete,
  onExportAllMetadata,
}) => {
  const [filter, setFilter] = useState<GalleryFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(items[0]?.id ?? null);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (filter === 'all') return true;
      if (filter === 'video') return item.type === 'video';
      if (filter === 'raw') return Boolean(item.rawBlob) || item.exif.format.includes('RAW');
      return item.type === 'photo';
    });
  }, [items, filter]);

  const selected = useMemo(
    () => items.find((i) => i.id === selectedId) ?? filtered[0] ?? null,
    [items, selectedId, filtered]
  );

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  React.useEffect(() => {
    if (!selected) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selected.blob);
    setPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [selected]);

  const selectedVideoUrl = selected?.type === 'video' ? previewUrl : null;
  const selectedPhotoUrl = selected?.type === 'photo' ? previewUrl : null;

  const handleDownloadXmp = (item: GalleryItem) => {
    const xmp = generateXMP({
      filename: item.filename,
      kelvin: item.exif.kelvin,
      tint: 0,
      ev: parseFloat(item.exif.ev) || 0,
      contrast: 0,
      sharpness: 25,
      noiseReduction: 15,
      lutName: item.exif.lut,
      iso: item.exif.iso,
      shutter: item.exif.shutter,
      lens: item.exif.lensLabel,
    });
    const blob = new Blob([xmp], { type: 'application/rdf+xml' });
    triggerDownload(blob, `${item.filename.replace(/\.[^.]+$/, '')}.xmp`);
  };

  const handleShare = async (item: GalleryItem) => {
    try {
      const file = new File([item.blob], item.filename, { type: item.mimeType });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `Óptica Pro — ${item.filename}`,
        });
      } else {
        triggerDownload(item.blob, item.filename);
      }
    } catch {
      // User canceled share
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#080809] flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between gap-4 px-5 h-14 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-6">
          <h2 className="font-display text-base font-semibold text-white whitespace-nowrap">
            Galería y revelado
          </h2>
          <div className="flex items-center gap-1 bg-white/5 p-0.5 rounded-lg">
            {(
              [
                { id: 'all', label: `Todo (${items.length})` },
                { id: 'photo', label: 'Fotos' },
                { id: 'raw', label: 'RAW / DNG' },
                { id: 'video', label: 'Video' },
              ] as { id: GalleryFilter; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className="px-3 py-1 rounded-md text-xs transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: filter === tab.id ? 'rgba(255,255,255,0.14)' : 'transparent',
                  color: filter === tab.id ? '#fff' : '#a1a1aa',
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {items.length > 0 && (
            <button
              type="button"
              onClick={onExportAllMetadata}
              className="hidden sm:flex items-center gap-1.5 h-8 px-3 rounded-md border border-white/12 text-xs text-zinc-200 hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar catálogo JSON
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded-md text-zinc-300 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Cerrar galería"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Body */}
      {items.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
          <ImageIcon className="w-10 h-10 text-zinc-600 mb-3" />
          <p className="text-sm text-zinc-300 mb-1">Aún no hay capturas guardadas</p>
          <p className="text-xs text-zinc-500 max-w-sm">
            Pulsa el obturador para guardar fotografías JPEG, negativos RAW / DNG, horquillados AEB o grabaciones de video directamente en el almacenamiento local del navegador.
          </p>
        </div>
      ) : (
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[1fr_340px]">
          {/* Preview + Thumbnail Filmstrip */}
          <div className="flex flex-col min-h-0 bg-black">
            <div className="flex-1 min-h-0 flex items-center justify-center p-4 overflow-hidden">
              {selected ? (
                selected.type === 'video' && selectedVideoUrl ? (
                  <video
                    key={selected.id}
                    src={selectedVideoUrl}
                    controls
                    playsInline
                    className="max-w-full max-h-full rounded-md bg-black"
                  />
                ) : selectedPhotoUrl ? (
                  <img
                    src={selectedPhotoUrl}
                    alt={selected.filename}
                    className="max-w-full max-h-full object-contain rounded-md"
                  />
                ) : null
              ) : (
                <p className="text-xs text-zinc-500">Sin elementos para este filtro.</p>
              )}
            </div>

            {/* Filmstrip */}
            <div className="h-24 border-t border-white/10 bg-[#0d0d10] px-4 flex items-center gap-2 overflow-x-auto thin-scroll shrink-0">
              {filtered.map((item) => {
                const active = selected?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className="relative shrink-0 w-20 h-16 rounded-md overflow-hidden border-2 transition-transform"
                    style={{
                      borderColor: active ? accent : 'rgba(255,255,255,0.1)',
                    }}
                  >
                    <img
                      src={item.thumbnailUrl}
                      alt={item.filename}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-0.5 right-0.5 font-mono-tech text-[9px] bg-black/75 text-white px-1 rounded">
                      {item.type === 'video'
                        ? item.durationSec
                          ? formatDuration(item.durationSec)
                          : 'VID'
                        : item.rawBlob
                        ? 'DNG'
                        : 'JPG'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* EXIF Inspector & Export Actions */}
          {selected && (
            <aside className="border-t lg:border-t-0 lg:border-l border-white/10 bg-[#101013] p-5 flex flex-col justify-between overflow-y-auto thin-scroll">
              <div>
                <div className="flex items-start justify-between gap-2 mb-4">
                  <div className="min-w-0">
                    <p className="font-mono-tech text-xs text-white truncate">{selected.filename}</p>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      {new Date(selected.createdAt).toLocaleString('es-ES')} · {formatFileSize(selected.sizeBytes)}
                    </p>
                  </div>
                  {selected.type === 'video' && (
                    <Film className="w-4 h-4 text-zinc-400 shrink-0" />
                  )}
                </div>

                {/* Clean hairline EXIF list */}
                <div className="border-t border-white/10 divide-y divide-white/8 text-xs">
                  <div className="flex items-center justify-between py-2">
                    <span className="text-zinc-400">Modo</span>
                    <span className="font-mono-tech text-zinc-100 uppercase">{selected.exif.mode}</span>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="text-zinc-400">Lente / Focal</span>
                    <span className="font-mono-tech text-zinc-100">
                      {selected.exif.lensLabel} · {selected.exif.focalLength} · {selected.exif.aperture}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="text-zinc-400">ISO / Obturación</span>
                    <span className="font-mono-tech text-zinc-100">
                      ISO {selected.exif.iso} · {selected.exif.shutter}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="text-zinc-400">Compensación EV</span>
                    <span className="font-mono-tech text-zinc-100">{selected.exif.ev} EV</span>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="text-zinc-400">Balance blancos</span>
                    <span className="font-mono-tech text-zinc-100">{selected.exif.kelvin}K</span>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="text-zinc-400">Medición</span>
                    <span className="font-mono-tech text-zinc-100 capitalize">{selected.exif.metering}</span>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="text-zinc-400">Perfil / LUT</span>
                    <span className="font-mono-tech text-zinc-100">{selected.exif.lut}</span>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="text-zinc-400">Formato</span>
                    <span className="font-mono-tech text-zinc-100">
                      {selected.exif.format}
                      {selected.exif.hdr ? ' · HDR+' : ''}
                      {selected.exif.aebBracket ? ` · AEB ${selected.exif.aebBracket}` : ''}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="text-zinc-400">Resolución</span>
                    <span className="font-mono-tech text-zinc-100">{selected.exif.resolution}</span>
                  </div>
                  {selected.rawBlob && (
                    <div className="flex items-center justify-between py-2">
                      <span className="text-zinc-400">Negativo RAW</span>
                      <span className="font-mono-tech text-amber-300">
                        DNG · {formatFileSize(selected.rawSizeBytes ?? selected.rawBlob.size)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Workflow Actions */}
              <div className="flex flex-col gap-2 pt-5 mt-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => triggerDownload(selected.blob, selected.filename)}
                  className="w-full h-10 rounded-lg font-medium text-xs flex items-center justify-center gap-2 transition-opacity hover:opacity-90"
                  style={{ backgroundColor: accent, color: '#080809' }}
                >
                  <Download className="w-4 h-4" />
                  Descargar {selected.type === 'video' ? 'video' : selected.exif.format === 'RAW' ? 'DNG' : 'JPEG'}
                </button>

                {selected.rawBlob && (
                  <button
                    type="button"
                    onClick={() =>
                      triggerDownload(
                        selected.rawBlob!,
                        selected.rawFilename || `${selected.filename.replace(/\.[^.]+$/, '')}.dng`
                      )
                    }
                    className="w-full h-9 rounded-lg border border-white/15 text-xs text-zinc-100 flex items-center justify-center gap-2 hover:bg-white/10 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Descargar negativo RAW (.dng)
                  </button>
                )}

                {selected.type === 'photo' && (
                  <button
                    type="button"
                    onClick={() => handleDownloadXmp(selected)}
                    className="w-full h-9 rounded-lg border border-white/15 text-xs text-zinc-100 flex items-center justify-center gap-2 hover:bg-white/10 transition-colors"
                  >
                    <FileCode2 className="w-3.5 h-3.5" />
                    Exportar ajustes XMP (Lightroom / Capture One)
                  </button>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleShare(selected)}
                    className="h-9 rounded-lg border border-white/12 text-xs text-zinc-200 flex items-center justify-center gap-1.5 hover:bg-white/10 transition-colors"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    Compartir
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(selected.id)}
                    className="h-9 rounded-lg border border-red-500/30 text-xs text-red-400 flex items-center justify-center gap-1.5 hover:bg-red-500/15 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Eliminar
                  </button>
                </div>
              </div>
            </aside>
          )}
        </div>
      )}
    </div>
  );
};
