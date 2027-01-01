import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface BaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  className?: string;
  titleClassName?: string;
  allowOutsideClick?: boolean;
  /** Optional slot rendered below the title row, flush inside the header */
  headerContent?: ReactNode;
}

const BaseModal = ({ isOpen, onClose, title, children, className, titleClassName, allowOutsideClick = false, headerContent }: BaseModalProps) => {
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      // Prevent body scroll
      document.body.style.overflow = 'hidden';
      document.addEventListener('keydown', handleEscape);
      return () => {
        document.body.style.overflow = 'unset';
        document.removeEventListener('keydown', handleEscape);
      };
    }
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleBackdropClick = allowOutsideClick ? onClose : undefined;

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm"
      onClick={handleBackdropClick}
    >
      <div className="flex items-start justify-center p-2 sm:p-4">
        <div
          className={`flex w-full min-w-0 max-w-4xl flex-col rounded-xl border border-border bg-card shadow-2xl animate-in fade-in-0 zoom-in-95 duration-200 ${className || ''}`}
          onClick={(e) => e.stopPropagation()}
        >
          <header className="border-b border-border bg-background">
            <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4">
              <h5 className={`text-lg font-semibold tracking-tight text-text-primary ${titleClassName || ''}`}>{title}</h5>
              <button
                type="button"
                className="rounded-lg p-1.5 text-text-secondary transition-colors hover:bg-muted/50 hover:text-text-primary"
                onClick={onClose}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {headerContent && (
              <div className="px-6 pb-0">{headerContent}</div>
            )}
          </header>
          {/* overflow-x-auto: a wide table inside scrolls here instead of stretching the dialog past the screen and hiding its right/left edge and buttons */}
          <div className="min-w-0 overflow-x-auto p-4 sm:p-6">{children}</div>
        </div>
      </div>
    </div>
  );
};

export default BaseModal;