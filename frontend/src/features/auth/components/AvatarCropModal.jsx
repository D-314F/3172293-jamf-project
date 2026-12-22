import { useState, useRef } from "react";
import { ZoomIn, ZoomOut, Move, Check } from "lucide-react";
import { Modal, Button } from "@/shared";

const CROP_VIEW_SIZE = 260;
const OUTPUT_SIZE = 400;

/**
 * Recortador circular interactivo (arrastrar + zoom) con HTML5 Canvas
 * para encuadrar fotos de perfil sin dependencias externas.
 */
export default function AvatarCropModal({
  isOpen,
  imageSrc,
  fileName = "avatar.png",
  onCancel,
  onConfirm,
}) {
  const imgRef = useRef(null);
  const [imgMeta, setImgMeta] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragStart, setDragStart] = useState(null);
  const [exporting, setExporting] = useState(false);

  if (!isOpen || !imageSrc) return null;

  const baseScale =
    imgMeta.width && imgMeta.height
      ? Math.max(CROP_VIEW_SIZE / imgMeta.width, CROP_VIEW_SIZE / imgMeta.height)
      : 1;
  const totalScale = baseScale * zoom;
  const drawW = imgMeta.width * totalScale;
  const drawH = imgMeta.height * totalScale;

  const clampOffset = (nextX, nextY, nextZoom = zoom) => {
    const scale = baseScale * nextZoom;
    const w = imgMeta.width * scale;
    const h = imgMeta.height * scale;
    const maxX = Math.max(0, (w - CROP_VIEW_SIZE) / 2);
    const maxY = Math.max(0, (h - CROP_VIEW_SIZE) / 2);
    return {
      x: Math.max(-maxX, Math.min(maxX, nextX)),
      y: Math.max(-maxY, Math.min(maxY, nextY)),
    };
  };

  const handlePointerDown = (e) => {
    e.preventDefault();
    setDragStart({
      x: e.clientX - offset.x,
      y: e.clientY - offset.y,
    });
  };

  const handlePointerMove = (e) => {
    if (!dragStart) return;
    setOffset(clampOffset(e.clientX - dragStart.x, e.clientY - dragStart.y));
  };

  const handlePointerUp = () => {
    setDragStart(null);
  };

  const handleZoomChange = (nextZoomValue) => {
    const clampedZoom = Math.max(1, Math.min(3, Number(nextZoomValue) || 1));
    setZoom(clampedZoom);
    setOffset((prev) => clampOffset(prev.x, prev.y, clampedZoom));
  };

  const handleApplyCrop = async () => {
    if (!imgRef.current || !imgMeta.width) return;

    try {
      setExporting(true);
      const canvas = document.createElement("canvas");
      canvas.width = OUTPUT_SIZE;
      canvas.height = OUTPUT_SIZE;
      const ctx = canvas.getContext("2d");

      const ratio = OUTPUT_SIZE / CROP_VIEW_SIZE;
      const destW = drawW * ratio;
      const destH = drawH * ratio;
      const destX = (OUTPUT_SIZE - destW) / 2 + offset.x * ratio;
      const destY = (OUTPUT_SIZE - destH) / 2 + offset.y * ratio;

      ctx.clearRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
      ctx.drawImage(imgRef.current, destX, destY, destW, destH);

      const blob = await new Promise((resolve) =>
        canvas.toBlob(resolve, "image/webp", 0.92)
      );
      if (!blob) return;

      const cleanBase = String(fileName || "avatar")
        .replace(/\.[^.]+$/, "")
        .slice(0, 40);
      const croppedFile = new File([blob], `${cleanBase}-crop.webp`, {
        type: "image/webp",
      });
      onConfirm?.(croppedFile);
    } finally {
      setExporting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onCancel}
      title="Ajustar foto de perfil"
      className="!max-w-md"
    >
      <div className="space-y-4">
        <p className="text-small text-[var(--color-text-muted)] text-center flex items-center justify-center gap-1.5">
          <Move className="w-4 h-4 text-[var(--color-brand)]" />
          Arrastra la imagen y ajusta el zoom para encuadrar el círculo
        </p>

        {/* Área de recorte interactiva */}
        <div className="flex justify-center">
          <div
            style={{ width: CROP_VIEW_SIZE, height: CROP_VIEW_SIZE }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            className={`relative rounded-2xl overflow-hidden bg-black border border-[var(--color-brand)]/40 select-none touch-none ${
              dragStart ? "cursor-grabbing" : "cursor-grab"
            }`}
          >
            <img
              ref={imgRef}
              src={imageSrc}
              alt="Vista previa para recorte"
              draggable={false}
              onLoad={(e) => {
                const { naturalWidth, naturalHeight } = e.currentTarget;
                setImgMeta({ width: naturalWidth, height: naturalHeight });
              }}
              style={{
                width: drawW || "100%",
                height: drawH || "100%",
                transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
              }}
              className="absolute left-1/2 top-1/2 max-w-none pointer-events-none"
            />

            {/* Máscara circular oscura alrededor del área seleccionada */}
            <div
              className="absolute inset-0 pointer-events-none rounded-full border-2 border-[var(--color-brand)]"
              style={{
                boxShadow: "0 0 0 9999px rgba(0, 0, 0, 0.58)",
              }}
            />
          </div>
        </div>

        {/* Control de Zoom */}
        <div className="flex items-center gap-3 px-2">
          <button
            type="button"
            onClick={() => handleZoomChange(zoom - 0.2)}
            aria-label="Alejar zoom"
            className="min-w-[48px] min-h-[48px] inline-flex items-center justify-center rounded-xl bg-[var(--color-surface-dark)] text-[var(--color-text-inverse)] hover:text-[var(--color-brand)] cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <input
            type="range"
            min="1"
            max="3"
            step="0.05"
            value={zoom}
            onChange={(e) => handleZoomChange(e.target.value)}
            aria-label="Nivel de zoom"
            className="flex-1 accent-[var(--color-brand)] cursor-pointer"
          />
          <button
            type="button"
            onClick={() => handleZoomChange(zoom + 0.2)}
            aria-label="Acercar zoom"
            className="min-w-[48px] min-h-[48px] inline-flex items-center justify-center rounded-xl bg-[var(--color-surface-dark)] text-[var(--color-text-inverse)] hover:text-[var(--color-brand)] cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-2 border-t border-[var(--color-border)]/40">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onCancel}
            disabled={exporting}
            className="w-full sm:w-auto"
          >
            Cancelar
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={handleApplyCrop}
            disabled={exporting || !imgMeta.width}
            className="w-full sm:w-auto"
          >
            <Check className="w-4 h-4" />
            {exporting ? "Aplicando..." : "Aplicar recorte"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
