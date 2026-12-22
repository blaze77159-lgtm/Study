import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Download, Info, WifiOff, X } from 'lucide-react';
import { APP_IDENTITY, BRAND_ASSETS } from '../types';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const BrandLogo: React.FC<{ size?: 'sm' | 'md' | 'lg'; showWordmark?: boolean }> = ({
  size = 'md',
  showWordmark = true,
}) => {
  const dim = size === 'sm' ? 'h-8 w-8 rounded-lg' : size === 'lg' ? 'h-16 w-16 rounded-2xl' : 'h-9 w-9 rounded-xl';
  return (
    <div className="flex items-center gap-2.5 shrink-0">
      <img
        src={BRAND_ASSETS.icon}
        alt="EDU MASTER"
        referrerPolicy="no-referrer"
        className={`${dim} object-cover shrink-0 shadow-sm`}
      />
      {showWordmark && (
        <span className="font-[var(--font-display)] font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 text-lg">
          {APP_IDENTITY.name}
        </span>
      )}
    </div>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  icon?: React.ReactNode;
  image?: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}> = ({ title, description, icon, image, actionLabel, onAction, secondaryLabel, onSecondary }) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] px-6 py-12 text-center">
    {image ? (
      <img
        src={image}
        alt=""
        referrerPolicy="no-referrer"
        className="mb-5 h-36 w-48 rounded-xl object-cover"
      />
    ) : icon ? (
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/40 text-[#1D4ED8] dark:text-blue-400">
        {icon}
      </div>
    ) : null}
    <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
    <p className="mt-1.5 max-w-md text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{description}</p>
    {(actionLabel || secondaryLabel) && (
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        {actionLabel && onAction && (
          <button
            onClick={onAction}
            className="inline-flex items-center justify-center rounded-xl bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {actionLabel}
          </button>
        )}
        {secondaryLabel && onSecondary && (
          <button
            onClick={onSecondary}
            className="inline-flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-5 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {secondaryLabel}
          </button>
        )}
      </div>
    )}
  </div>
);

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  maxWidth?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, maxWidth = 'max-w-lg', children }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`w-full ${maxWidth} my-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] shadow-xl max-h-[90vh] flex flex-col`}
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 px-6 py-4 shrink-0">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">{title}</h3>
          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
};

export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}> = ({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  destructive = true,
  busy = false,
  onCancel,
  onConfirm,
}) => (
  <Modal open={open} onClose={onCancel} title={title} maxWidth="max-w-md">
    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{message}</p>
    <div className="mt-6 flex items-center justify-end gap-3">
      <button
        onClick={onCancel}
        disabled={busy}
        className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
      >
        Cancel
      </button>
      <button
        onClick={onConfirm}
        disabled={busy}
        className={`rounded-xl px-4 py-2 text-sm font-semibold text-white transition-colors cursor-pointer disabled:opacity-60 ${
          destructive ? 'bg-red-600 hover:bg-red-700' : 'bg-[#1D4ED8] hover:bg-[#1E40AF]'
        }`}
      >
        {busy ? 'Processing...' : confirmLabel}
      </button>
    </div>
  </Modal>
);

export const ToastBanner: React.FC<{
  toast: { type: 'success' | 'error' | 'info'; text: string } | null;
  onDismiss: () => void;
}> = ({ toast, onDismiss }) => {
  if (!toast) return null;
  const styles =
    toast.type === 'success'
      ? 'bg-emerald-600 text-white'
      : toast.type === 'error'
      ? 'bg-red-600 text-white'
      : 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900';
  const Icon = toast.type === 'success' ? CheckCircle2 : toast.type === 'error' ? AlertCircle : Info;
  return (
    <div className="fixed bottom-20 lg:bottom-6 right-4 z-[60] max-w-sm">
      <div className={`flex items-start gap-2.5 rounded-xl px-4 py-3 text-sm font-medium shadow-lg ${styles}`}>
        <Icon className="h-4 w-4 shrink-0 mt-0.5" />
        <span className="leading-snug">{toast.text}</span>
        <button onClick={onDismiss} aria-label="Dismiss message" className="ml-1 opacity-80 hover:opacity-100 cursor-pointer">
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        onClick={install}
        className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] text-white font-semibold hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm'
        }`}
      >
        <Download className="h-4 w-4" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          Install on iOS
        </button>
        <Modal open={showIOSGuide} onClose={() => setShowIOSGuide(false)} title="Install EDU MASTER on iOS" maxWidth="max-w-sm">
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            1. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.<br />
            2. Scroll down and tap <strong>Add to Home Screen</strong>.<br />
            3. Tap <strong>Add</strong> to launch EDU MASTER like a native app.
          </p>
        </Modal>
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;
  return (
    <div className="fixed bottom-20 lg:bottom-5 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg">
      <WifiOff className="h-3.5 w-3.5" />
      Offline Mode — Showing cached view
    </div>
  );
};

export const LoadingSpinner: React.FC<{ label?: string }> = ({ label = 'Loading...' }) => (
  <div className="flex flex-col items-center justify-center py-16 gap-3 text-slate-500 dark:text-slate-400">
    <div className="h-7 w-7 animate-spin rounded-full border-2 border-slate-300 dark:border-slate-700 border-t-[#1D4ED8]" />
    <span className="text-xs font-medium">{label}</span>
  </div>
);

export const FieldLabel: React.FC<{ htmlFor?: string; children: React.ReactNode; required?: boolean }> = ({
  htmlFor,
  children,
  required,
}) => (
  <label
    htmlFor={htmlFor}
    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
  >
    {children}
    {required && <span className="text-red-500 ml-0.5">*</span>}
  </label>
);

export const inputCls =
  'w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 transition-colors';

export const CourseThumbnailFallback: React.FC<{ title: string; className?: string }> = ({
  title,
  className = '',
}) => (
  <div
    className={`flex items-center justify-center bg-gradient-to-br from-[#1D4ED8] to-[#0F172A] text-white font-[var(--font-display)] font-bold p-3 text-center ${className}`}
  >
    <span className="line-clamp-2 text-xs sm:text-sm tracking-tight">{title || 'Course'}</span>
  </div>
);
