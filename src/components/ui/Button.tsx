import React from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  /** Compact square/icon button mode while preserving 44px mobile touch height */
  iconOnly?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#10B981] hover:bg-[#059669] active:bg-[#047857] text-[#06241C] border border-[#10B981] shadow-sm',
  secondary:
    'bg-white hover:bg-emerald-50/70 active:bg-emerald-50 text-[#0F172A] border border-stone-200 shadow-2xs',
  ghost:
    'bg-transparent hover:bg-stone-100/80 active:bg-stone-200/70 text-[#0F172A] border border-transparent',
  danger:
    'bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white border border-rose-600 shadow-sm',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[44px] sm:min-h-[36px] sm:h-9 px-3 text-xs',
  md: 'min-h-[44px] h-11 px-4 text-xs sm:text-sm',
  lg: 'min-h-[48px] h-12 sm:h-14 px-5 text-sm font-bold',
};

const ICON_ONLY_SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] sm:h-9 sm:w-9 px-0 text-xs',
  md: 'min-h-[44px] min-w-[44px] h-11 w-11 px-0 text-sm',
  lg: 'min-h-[48px] min-w-[48px] h-12 w-12 px-0 text-sm',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'secondary',
      size = 'md',
      loading = false,
      disabled = false,
      fullWidth = false,
      leftIcon,
      rightIcon,
      iconOnly = false,
      type = 'button',
      className = '',
      children,
      ...rest
    },
    ref
  ) => {
    const isDisabled = disabled || loading;
    const sizeCls = iconOnly ? ICON_ONLY_SIZE_CLASSES[size] : SIZE_CLASSES[size];
    const isCol = className.includes('flex-col');
    const isItemsStart = className.includes('items-start');
    const isSpread = className.includes('justify-between') && !isCol;

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        className={[
          'inline-flex items-center justify-center gap-2 rounded-xl font-semibold whitespace-nowrap select-none cursor-pointer',
          'transition-all duration-150 ease-out active:scale-[0.98]',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981] focus-visible:ring-offset-2',
          'disabled:opacity-50 disabled:pointer-events-none disabled:cursor-not-allowed',
          VARIANT_CLASSES[variant],
          sizeCls,
          fullWidth ? 'w-full' : '',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        {...rest}
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
        ) : leftIcon ? (
          <span className="inline-flex items-center justify-center shrink-0 [&>svg]:w-4 [&>svg]:h-4">
            {leftIcon}
          </span>
        ) : null}
        {children !== undefined && children !== null && (
          <span
            className={
              isCol
                ? `inline-flex flex-col ${
                    isItemsStart ? 'items-start' : 'items-center'
                  } justify-center gap-1 w-full min-w-0 leading-none`
                : isSpread
                ? 'inline-flex items-center justify-between gap-2 w-full min-w-0 leading-none'
                : 'inline-flex items-center justify-center gap-1.5 leading-none'
            }
          >
            {children}
          </span>
        )}
        {!loading && rightIcon ? (
          <span className="inline-flex items-center justify-center shrink-0 [&>svg]:w-4 [&>svg]:h-4">
            {rightIcon}
          </span>
        ) : null}
      </button>
    );
  }
);

Button.displayName = 'Button';
