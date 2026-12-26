import { useEffect, useRef, type AriaRole, type ReactNode } from 'react';

export interface CollapsibleProps {
  open: boolean;
  children: ReactNode;
  id?: string;
  role?: AriaRole;
  ariaLabel?: string;
  className?: string;
  innerClassName?: string;
}

/**
 * Pure-CSS grid-template-rows (0fr -> 1fr) + opacity disclosure panel.
 * Zero layout jank, zero JS measurement, safe under prefers-reduced-motion.
 */
export function Collapsible({
  open,
  children,
  id,
  role,
  ariaLabel,
  className = '',
  innerClassName = '',
}: CollapsibleProps) {
  const innerRef = useRef<HTMLDivElement | null>(null);

  // Prevent keyboard focus & ghost taps inside collapsed content
  useEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    if (open) {
      el.removeAttribute('inert');
    } else {
      el.setAttribute('inert', '');
    }
  }, [open]);

  return (
    <div
      id={id}
      role={role}
      aria-label={ariaLabel}
      data-open={open ? 'true' : 'false'}
      aria-hidden={!open}
      className={`nutre-collapsible ${className}`}
    >
      <div ref={innerRef} className={`nutre-collapsible-inner ${innerClassName}`}>
        {children}
      </div>
    </div>
  );
}
