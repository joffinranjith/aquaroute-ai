import type { RiskTier } from '../engine/hydroRiskEngine';

export interface TierStyle {
  hex: string;
  textClass: string;
  bgClass: string;
  borderClass: string;
  badgeClass: string;
}

export const TIER_STYLES: Record<RiskTier, TierStyle> = {
  LOW: {
    hex: '#10B981',
    textClass: 'text-signal-emerald',
    bgClass: 'bg-emerald-500/10',
    borderClass: 'border-emerald-500/40',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  },
  MODERATE: {
    hex: '#06B6D4',
    textClass: 'text-signal-cyan',
    bgClass: 'bg-cyan-500/10',
    borderClass: 'border-cyan-500/40',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40',
  },
  HIGH: {
    hex: '#F59E0B',
    textClass: 'text-signal-amber',
    bgClass: 'bg-amber-500/10',
    borderClass: 'border-amber-500/40',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  },
  CRITICAL: {
    hex: '#EF4444',
    textClass: 'text-signal-crimson',
    bgClass: 'bg-red-500/10',
    borderClass: 'border-red-500/40',
    badgeClass: 'bg-red-500/15 text-red-300 border-red-500/40',
  },
};

export function tierStyle(tier: RiskTier): TierStyle {
  return TIER_STYLES[tier];
}

export function hazardColor(score: number): string {
  if (score < 25) return TIER_STYLES.LOW.hex;
  if (score < 50) return TIER_STYLES.MODERATE.hex;
  if (score < 75) return TIER_STYLES.HIGH.hex;
  return TIER_STYLES.CRITICAL.hex;
}

export const CARD_CLASS =
  'rounded-2xl border border-command-border bg-command-900/80 shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset]';
