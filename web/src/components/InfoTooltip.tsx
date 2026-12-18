import type { ReactNode } from 'react';
import { HelpCircle } from 'lucide-react';

interface InfoTooltipProps {
  title?: string;
  body: string;
  align?: 'left' | 'center' | 'right';
  position?: 'top' | 'bottom';
  width?: 'sm' | 'md' | 'lg';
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

/**
 * Pure-CSS / Tailwind hover + focus tooltip (zero inline style={}) compatible with strict style-src 'self' CSP.
 */
export function InfoTooltip({
  title,
  body,
  align = 'center',
  position = 'bottom',
  width = 'md',
  children,
}: InfoTooltipProps) {
  return (
    <span className="group/tip relative inline-flex max-w-full items-center">
      {children}
      <span
        role="tooltip"
        className={`pointer-events-none absolute z-50 ${POSITION_CLASSES[position]} ${ALIGN_CLASSES[align]} ${WIDTH_CLASSES[width]} rounded-xl border border-zinc-700 bg-zinc-950/98 p-2.5 text-left text-[11px] font-normal normal-case leading-relaxed tracking-normal text-zinc-300 opacity-0 shadow-2xl transition-opacity duration-150 group-hover/tip:opacity-100 group-focus-within/tip:opacity-100`}
      >
        {title && (
          <span className="mb-0.5 block font-semibold text-amber-300">{title}</span>
        )}
        <span className="block">{body}</span>
      </span>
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
    <InfoTooltip title={title} body={body} align={align} position={position} width={width}>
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
