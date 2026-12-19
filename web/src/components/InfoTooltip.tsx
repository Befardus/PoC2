import { useRef, useState, type FocusEvent, type KeyboardEvent, type ReactNode } from 'react';
import { HelpCircle } from 'lucide-react';

interface InfoTooltipProps {
  title?: string;
  body: string;
  align?: 'left' | 'center' | 'right';
  position?: 'top' | 'bottom';
  width?: 'sm' | 'md' | 'lg';
  hideOnInteract?: boolean;
  disabled?: boolean;
  children: ReactNode;
}

const ALIGN_CLASSES: Record<NonNullable<InfoTooltipProps['align']>, string> = {
  left: 'left-0',
  center: 'left-1/2 -translate-x-1/2',
  right: 'right-0',
};

const POSITION_CLASSES: Record<NonNullable<InfoTooltipProps['position']>, string> = {
  top: 'bottom-full mb-2',
  bottom: 'top-full mt-2',
};

const WIDTH_CLASSES: Record<NonNullable<InfoTooltipProps['width']>, string> = {
  sm: 'w-56',
  md: 'w-72',
  lg: 'w-80',
};

function matchesFocusVisible(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.matches !== 'function') return false;
  try {
    return el.matches(':focus-visible');
  } catch {
    return false;
  }
}

/**
 * State-controlled hover + focus tooltip (zero inline style={}) compatible with strict style-src 'self' CSP.
 * Immediately unmounts on interaction (e.g. opening a native <select> dropdown) so nothing lingers behind popups.
 */
export function InfoTooltip({
  title,
  body,
  align = 'center',
  position = 'bottom',
  width = 'md',
  hideOnInteract = true,
  disabled = false,
  children,
}: InfoTooltipProps) {
  const [open, setOpen] = useState(false);
  const suppressedUntilLeaveRef = useRef(false);
  const interactingWithPointerRef = useRef(false);
  const lastDismissAtRef = useRef(0);

  const isVisible = open && !disabled;

  const dismiss = (pointerActive: boolean) => {
    interactingWithPointerRef.current = pointerActive;
    suppressedUntilLeaveRef.current = true;
    lastDismissAtRef.current = Date.now();
    setOpen(false);
  };

  const handleMouseEnter = () => {
    if (disabled) return;
    if (suppressedUntilLeaveRef.current) {
      if (interactingWithPointerRef.current || Date.now() - lastDismissAtRef.current < 300) {
        return;
      }
      suppressedUntilLeaveRef.current = false;
    }
    setOpen(true);
  };

  const handleMouseLeave = () => {
    suppressedUntilLeaveRef.current = false;
    interactingWithPointerRef.current = false;
    setOpen(false);
  };

  const handlePointerDownCapture = () => {
    if (!hideOnInteract) return;
    dismiss(true);
  };

  const handleActivateCapture = () => {
    if (!hideOnInteract) return;
    dismiss(false);
  };

  const handleFocusCapture = (e: FocusEvent<HTMLSpanElement>) => {
    if (disabled) return;
    if (!hideOnInteract) {
      setOpen(true);
      return;
    }
    if (interactingWithPointerRef.current || suppressedUntilLeaveRef.current) {
      return;
    }
    if (matchesFocusVisible(e.target)) {
      setOpen(true);
    }
  };

  const handleBlurCapture = () => {
    interactingWithPointerRef.current = false;
    suppressedUntilLeaveRef.current = false;
    setOpen(false);
  };

  const handleKeyDownCapture = (e: KeyboardEvent<HTMLSpanElement>) => {
    if (e.key === 'Escape') {
      dismiss(false);
      return;
    }
    if (!hideOnInteract) return;

    const target = e.target as HTMLElement | null;
    if (!target) return;

    if (
      target.tagName === 'SELECT' &&
      (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowDown' || e.key === 'ArrowUp')
    ) {
      dismiss(false);
      return;
    }

    const isButton =
      target.tagName === 'BUTTON' || target.getAttribute('role') === 'button';
    if (isButton && (e.key === ' ' || e.key === 'Enter')) {
      dismiss(false);
    }
  };

  return (
    <span
      className="relative inline-flex max-w-full items-center"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onPointerDownCapture={handlePointerDownCapture}
      onMouseDownCapture={handlePointerDownCapture}
      onClickCapture={handleActivateCapture}
      onChangeCapture={handleActivateCapture}
      onFocusCapture={handleFocusCapture}
      onBlurCapture={handleBlurCapture}
      onKeyDownCapture={handleKeyDownCapture}
    >
      {children}
      {isVisible && (
        <span
          role="tooltip"
          className={`pointer-events-none absolute z-50 ${POSITION_CLASSES[position]} ${ALIGN_CLASSES[align]} ${WIDTH_CLASSES[width]} rounded-xl border border-zinc-700 bg-zinc-950/98 p-2.5 text-left text-[11px] font-normal normal-case leading-relaxed tracking-normal text-zinc-300 shadow-2xl`}
        >
          {title && (
            <span className="mb-0.5 block font-semibold text-amber-300">{title}</span>
          )}
          <span className="block">{body}</span>
        </span>
      )}
    </span>
  );
}

interface HelpIconTooltipProps {
  title: string;
  body: string;
  align?: 'left' | 'center' | 'right';
  position?: 'top' | 'bottom';
  width?: 'sm' | 'md' | 'lg';
}

export function HelpIconTooltip({
  title,
  body,
  align = 'center',
  position = 'top',
  width = 'md',
}: HelpIconTooltipProps) {
  return (
    <InfoTooltip
      title={title}
      body={body}
      align={align}
      position={position}
      width={width}
      hideOnInteract={false}
    >
      <button
        type="button"
        aria-label={`${title} erklären`}
        className="inline-flex h-4 w-4 items-center justify-center rounded text-zinc-500 hover:text-amber-300 focus:text-amber-300 focus:outline-none"
      >
        <HelpCircle className="h-3 w-3" />
      </button>
    </InfoTooltip>
  );
}
