import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import type { ToastMessage } from '../types';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: number) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  return (
    <div
      className="fixed top-20 right-5 z-50 flex flex-col gap-2.5 max-w-xs w-[calc(100%-2.5rem)] pointer-events-none"
      aria-live="polite"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            layout
            role="status"
            initial={{ opacity: 0, x: 28, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 28, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-auto bg-[#EFE6D5] text-[#1A1815] border border-[#C59B5F] rounded shadow-[0_14px_30px_rgba(0,0,0,0.65)] overflow-hidden"
          >
            <div className="p-4 flex items-start justify-between gap-3">
              <div className="space-y-0.5">
                <p
                  className={`font-display font-bold text-sm ${
                    toast.variant === 'error' ? 'text-[#991B1B]' : 'text-[#1B5E20]'
                  }`}
                >
                  {toast.title}
                </p>
                <p className="text-xs text-[#3A332B] leading-relaxed">{toast.message}</p>
              </div>
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                className="p-1 text-[#8C6D3B] hover:text-[#1A1815] rounded transition-colors shrink-0"
                aria-label={`Tutup notifikasi ${toast.title}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="h-1 bg-[#C59B5F]/25">
              <div
                className={`vintage-toast-progress h-full ${
                  toast.variant === 'error' ? 'bg-[#991B1B]' : 'bg-[#C59B5F]'
                }`}
              />
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};
