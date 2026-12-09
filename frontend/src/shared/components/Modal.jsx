// src/shared/components/Modal.jsx
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { IconButton } from "./IconButton";

export default function Modal({
  isOpen = true,
  onClose,
  title,
  children,
  className = "",
}) {
  if (!isOpen) return null;

  const modalNode = (
    <div className="fixed inset-0 z-50 flex items-center justify-center backdrop-blur-sm bg-[var(--color-background-inverse)]/75 p-3 sm:p-4 duration-200 whitespace-normal">
      <div
        className={`w-full max-w-md rounded-3xl bg-[var(--color-background-inverse)] border border-[var(--color-brand)] p-4 sm:p-6 shadow-2xl text-[var(--color-text-inverse)] space-y-4 max-h-[92vh] overflow-y-auto overflow-x-hidden whitespace-normal [scrollbar-width:thin] [scrollbar-color:var(--color-gray-700)_transparent] ${className}`}
      >
        {(title || onClose) && (
          <div className="flex items-center justify-between gap-3 border-[var(--color-brand)]/30">
            <h2 className="text-lg sm:text-xl font-bold font-[var(--font-heading)] text-[var(--color-text-inverse)] break-words">
              {title}
            </h2>
            {onClose && (
              <IconButton
                onClick={onClose}
                variant="primary"
                size="sm"
                ariaLabel="Cerrar ventana"
              >
                <X className="w-4 h-4" />
              </IconButton>
            )}
          </div>
        )}

        <div className="space-y-4 whitespace-normal">{children}</div>
      </div>
    </div>
  );

  if (typeof document !== "undefined") {
    return createPortal(modalNode, document.body);
  }

  return modalNode;
}
