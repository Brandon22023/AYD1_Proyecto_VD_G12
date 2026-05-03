import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";

type Props = {
  show?: boolean;
  onClose: () => void;
  children: React.ReactNode;
  closeOnBackdropClick?: boolean;
  title?: string;
};

const Modal: React.FC<Props> = ({
  show,
  onClose,
  children,
  closeOnBackdropClick = true,
  title,
}) => {
  const [closing, setClosing] = useState(false);
  // keep hooks in same order: declare effects before any early return
  const isShown = show ?? true;

  useEffect(() => {
    const prev =
      typeof document !== "undefined"
        ? document.body.style.overflow
        : undefined;
    if (isShown) {
      document.body.style.overflow = "hidden";
    }
    return () => {
      if (typeof document !== "undefined" && prev !== undefined) {
        document.body.style.overflow = prev;
      }
    };
  }, [isShown]);

  // keep mounted while opening OR while exit animation runs
  if (!isShown && !closing) return null;

  const requestClose = () => {
    // start leave animation; call onClose after animation ends
    setClosing(true);
  };

  const handleBackdrop = () => {
    if (closeOnBackdropClick) requestClose();
  };

  const handleAnimationEnd = (e: React.AnimationEvent) => {
    // only trigger onClose when we were closing and the animation finished on the content element
    if (closing) {
      setClosing(false);
      onClose();
    }
  };

  const node = typeof document !== "undefined" ? document.body : null;
  const modal = (
    <div className="fixed inset-0 z-[60] flex items-center justify-center pointer-events-auto">
      <div
        className={`fixed inset-0 bg-black/70 backdrop-blur-sm ${
          closing ? "overlay-leave pointer-events-none" : "overlay-enter"
        }`}
        onClick={handleBackdrop}
        aria-hidden
      />

      <div
        className={`relative z-[70] max-w-lg w-full mx-4 ${
          closing ? "modal-leave" : "modal-enter"
        }`}
        onAnimationEnd={handleAnimationEnd}
      >
        <div className="bg-slate-900/95 text-white backdrop-blur-md border border-white/10 rounded-2xl shadow-card-lg p-6">
          <div
            style={{ maxHeight: "calc(100vh - 5rem)" }}
            className="overflow-auto"
          >
            {title && (
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-semibold">{title}</h3>
                <button
                  onClick={requestClose}
                  className="text-sm text-slate-300 hover:text-white"
                >
                  Cerrar
                </button>
              </div>
            )}

            {children}
          </div>
        </div>
      </div>
    </div>
  );

  return node ? createPortal(modal, node) : modal;
};

export default Modal;
