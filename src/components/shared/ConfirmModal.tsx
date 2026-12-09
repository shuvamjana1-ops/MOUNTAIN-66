import React, { useEffect, useRef } from 'react';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary' | 'amber';
  isLoading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  variant = 'primary',
  isLoading = false,
  onConfirm,
  onCancel,
}) => {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    cancelBtnRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (!isLoading) onCancel();
        return;
      }

      if (e.key === 'Tab' && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [isOpen, isLoading, onCancel]);

  if (!isOpen) return null;

  const confirmStyles =
    variant === 'danger'
      ? 'bg-[#C83E3B] hover:bg-[#AD2F2C] text-[#FFFFFF] border border-[#C83E3B]'
      : variant === 'amber'
        ? 'bg-[#D97706] hover:bg-[#B45309] text-[#FFFFFF] border border-[#D97706]'
        : 'mtn-btn-primary';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#17324D]/45 backdrop-blur-xs"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isLoading) {
          onCancel();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        aria-describedby="confirm-modal-desc"
        data-testid="accessible-confirm-modal"
        className="w-full max-w-md bg-[#FFFFFF] border border-[#D6F0FF] rounded-2xl p-4 sm:p-6 shadow-2xl space-y-4"
      >
        <h2
          id="confirm-modal-title"
          className="typo-card-heading"
        >
          {title}
        </h2>
        <p
          id="confirm-modal-desc"
          className="typo-body"
        >
          {description}
        </p>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
          <button
            ref={cancelBtnRef}
            type="button"
            disabled={isLoading}
            onClick={onCancel}
            data-testid="confirm-modal-cancel-btn"
            className="min-h-[48px] px-4 py-2 text-sm font-semibold text-[#17324D] bg-[#EAF7FF] hover:bg-[#BCE7FF] border border-[#D6F0FF] rounded-xl transition-colors cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={onConfirm}
            data-testid="confirm-modal-confirm-btn"
            className={`min-h-[48px] px-4 py-2 text-sm font-semibold rounded-xl transition-colors inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 ${confirmStyles}`}
          >
            {isLoading && (
              <span
                aria-hidden="true"
                className="w-4 h-4 rounded-full border-2 border-current border-t-transparent animate-spin"
              />
            )}
            <span>{isLoading ? 'Processing...' : confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
