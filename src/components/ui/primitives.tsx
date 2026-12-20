import React from 'react';
import { X } from 'lucide-react';

/* ------------------------------- Wordmark -------------------------------- */
export const MonoBoardMark: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <span className="inline-flex items-center gap-2 select-none">
    <span
      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-sm bg-ink text-ink-contrast shadow-control"
      aria-hidden="true"
    >
      <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
        <rect x="1.5" y="1.5" width="4.5" height="4.5" rx="1" fill="currentColor" />
        <rect x="8" y="1.5" width="4.5" height="7" rx="1" fill="currentColor" opacity="0.55" />
        <rect x="1.5" y="8" width="4.5" height="4.5" rx="1" fill="currentColor" opacity="0.55" />
        <rect x="8" y="10.25" width="4.5" height="2.25" rx="0.8" fill="currentColor" />
      </svg>
    </span>
    {!compact && (
      <span className="font-mono text-[13.5px] font-semibold tracking-[-0.02em] text-text-primary">
        mono<span className="text-text-tertiary">/</span>board
      </span>
    )}
  </span>
);

/* -------------------------------- Button --------------------------------- */
type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-ink text-ink-contrast hover:bg-ink-hover active:scale-[0.985] shadow-control',
  secondary:
    'bg-surface-hover text-text-primary border border-border hover:bg-surface-active active:scale-[0.985]',
  ghost:
    'bg-transparent text-text-secondary hover:bg-surface-hover hover:text-text-primary active:bg-surface-active',
  danger:
    'bg-danger-soft text-danger hover:bg-danger hover:text-white active:scale-[0.985]',
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'h-7 px-2.5 text-[12px] rounded-sm gap-1.5',
  md: 'h-8 px-3 text-[12.5px] rounded-md gap-1.5',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  className = '',
  type = 'button',
  ...rest
}) => (
  <button
    type={type}
    className={`inline-flex items-center justify-center font-medium transition-all duration-micro ease-apple disabled:pointer-events-none disabled:opacity-40 ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${className}`}
    {...rest}
  />
);

/* ------------------------------ IconButton ------------------------------- */
interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  size?: 'sm' | 'md';
  danger?: boolean;
}

export const IconButton: React.FC<IconButtonProps> = ({
  active = false,
  size = 'sm',
  danger = false,
  className = '',
  type = 'button',
  ...rest
}) => (
  <button
    type={type}
    className={`inline-flex shrink-0 items-center justify-center rounded-sm transition-all duration-micro ease-apple disabled:pointer-events-none disabled:opacity-35 ${
      size === 'sm' ? 'h-7 w-7' : 'h-8 w-8'
    } ${
      active
        ? 'bg-accent-soft text-accent'
        : danger
          ? 'text-text-secondary hover:bg-danger-soft hover:text-danger'
          : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary active:bg-surface-active'
    } ${className}`}
    {...rest}
  />
);

/* --------------------------------- Input --------------------------------- */
export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className = '', ...rest }, ref) => (
    <input
      ref={ref}
      className={`h-8 w-full rounded-md border border-border bg-surface px-2.5 text-[13px] text-text-primary placeholder:text-text-tertiary transition-colors duration-micro focus:border-accent focus:outline-none ${className}`}
      {...rest}
    />
  )
);
Input.displayName = 'Input';

/* -------------------------------- Toggle --------------------------------- */
export const Toggle: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
}> = ({ checked, onChange, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={() => onChange(!checked)}
    className={`relative h-[22px] w-[38px] shrink-0 rounded-full p-[2px] transition-colors duration-micro ease-apple ${
      checked ? 'bg-accent' : 'bg-border-strong'
    }`}
  >
    <span
      className={`block h-[18px] w-[18px] rounded-full bg-white shadow-control transition-transform duration-micro ease-apple ${
        checked ? 'translate-x-4' : 'translate-x-0'
      }`}
    />
  </button>
);

/* --------------------------------- Kbd ----------------------------------- */
export const Kbd: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <kbd className="inline-flex h-5 items-center rounded-xs border border-border bg-surface-hover px-1.5 font-mono text-[10.5px] font-medium text-text-secondary">
    {children}
  </kbd>
);

/* -------------------------------- Dialog --------------------------------- */
export const Dialog: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  maxWidth?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, description, maxWidth = 'max-w-[440px]', children }) => {
  if (!open) return null;

  return (
    <div
      className="animate-mb-fade fixed inset-0 z-[9800] flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`animate-mb-dialog w-full ${maxWidth} rounded-xl border border-border bg-surface-elevated p-5 text-text-primary shadow-dialog`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-text-primary">
              {title}
            </h2>
            {description && (
              <p className="mt-0.5 text-[12.5px] text-text-secondary">{description}</p>
            )}
          </div>
          <IconButton onClick={onClose} aria-label="Close dialog">
            <X size={15} />
          </IconButton>
        </div>
        {children}
      </div>
    </div>
  );
};
