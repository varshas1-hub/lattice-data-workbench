export const CHART_PALETTE = [
  '#2563EB', // Cobalt Blue
  '#0D9488', // Deep Teal
  '#D97706', // Amber Gold
  '#DC2626', // Crimson Coral
  '#7C3AED', // Royal Violet
  '#0284C7', // Cerulean
  '#059669', // Emerald
  '#EA580C', // Burnt Orange
  '#4F46E5', // Indigo
  '#64748B', // Cool Slate
];

export function getSeriesColor(index: number): string {
  return CHART_PALETTE[index % CHART_PALETTE.length];
}

export function interpolateColor(ratio: number, isDark: boolean): string {
  const clamped = Math.max(0, Math.min(1, ratio));
  if (isDark) {
    // Deep slate (#1E293B) -> Teal-Blue (#0284C7) -> Bright Sky (#38BDF8)
    const r = Math.round(30 + (56 - 30) * clamped);
    const g = Math.round(41 + (189 - 41) * clamped);
    const b = Math.round(59 + (248 - 59) * clamped);
    return `rgb(${r}, ${g}, ${b})`;
  }
  // Soft Ice (#EFF6FF) -> Cobalt (#2563EB) -> Deep Navy (#1E3A8A)
  if (clamped < 0.5) {
    const t = clamped * 2;
    const r = Math.round(239 + (59 - 239) * t);
    const g = Math.round(246 + (130 - 246) * t);
    const b = Math.round(255 + (246 - 255) * t);
    return `rgb(${r}, ${g}, ${b})`;
  }
  const t = (clamped - 0.5) * 2;
  const r = Math.round(59 + (30 - 59) * t);
  const g = Math.round(130 + (58 - 130) * t);
  const b = Math.round(246 + (138 - 246) * t);
  return `rgb(${r}, ${g}, ${b})`;
}
