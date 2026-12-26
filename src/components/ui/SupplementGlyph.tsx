import {
  Droplets,
  HeartPulse,
  Pill,
  ShieldCheck,
  Sparkles,
  Sun,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { SupplementItem } from '../../types';

export interface SupplementGlyphProps {
  /** Pass either a full/partial SupplementItem or explicit id/name/color */
  item?: Pick<SupplementItem, 'id' | 'name' | 'color'>;
  id?: string;
  name?: string;
  color?: string;
  size?: number;
  strokeWidth?: number;
  className?: string;
}

/**
 * Single canonical icon resolver shared across Hoje (SupplementsStrip)
 * and Suplementos (SupplementsView) so icons match 100%.
 */
export function getSupplementIconComponent(
  id?: string,
  name?: string
): LucideIcon {
  const normalized = `${id ?? ''} ${name ?? ''}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (normalized.includes('creatina')) return Sparkles;
  if (normalized.includes('whey') || normalized.includes('proteina')) return Zap;
  if (
    normalized.includes('vitamina d') ||
    normalized.includes('vitamina-d') ||
    normalized.includes('d3')
  ) {
    return Sun;
  }
  if (normalized.includes('omega')) return Droplets;
  if (normalized.includes('vitamina c') || normalized.includes('vitamina-c')) {
    return ShieldCheck;
  }
  if (normalized.includes('multivit') || normalized.includes('polivit')) {
    return HeartPulse;
  }
  return Pill;
}

/**
 * Returns a soft translucent tint background derived from a hex accent color.
 */
export function getSupplementSoftBg(hex?: string, alpha = 0.16): string {
  if (!hex || !hex.startsWith('#') || (hex.length !== 7 && hex.length !== 4)) {
    return 'var(--violet-soft)';
  }
  let r = 139;
  let g = 92;
  let b = 246;
  if (hex.length === 7) {
    r = parseInt(hex.slice(1, 3), 16);
    g = parseInt(hex.slice(3, 5), 16);
    b = parseInt(hex.slice(5, 7), 16);
  } else {
    r = parseInt(hex[1] + hex[1], 16);
    g = parseInt(hex[2] + hex[2], 16);
    b = parseInt(hex[3] + hex[3], 16);
  }
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return 'var(--violet-soft)';
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function SupplementGlyph({
  item,
  id,
  name,
  color,
  size = 18,
  strokeWidth = 2,
  className = '',
}: SupplementGlyphProps) {
  const resolvedId = item?.id ?? id;
  const resolvedName = item?.name ?? name;
  const resolvedColor = color ?? item?.color;
  const Icon = getSupplementIconComponent(resolvedId, resolvedName);

  return (
    <Icon
      width={size}
      height={size}
      strokeWidth={strokeWidth}
      className={className}
      style={resolvedColor ? { color: resolvedColor } : undefined}
      aria-hidden="true"
    />
  );
}
