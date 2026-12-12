/** Keep both currency pills short. Round down so the display never promises extra spending power. */
export function compactBalance(value: number): string {
  if (value < 1000) return String(value);
  const [unit, suffix] = value >= 1e9 ? [1e9, 'B'] : value >= 1e6 ? [1e6, 'M'] : [1e3, 'K'];
  const precision = value >= unit * 100 ? 1 : 10;
  return String(Math.floor(value * precision / unit) / precision) + suffix;
}

export function levelProgress(xp = 0, target = 0): number {
  if (!Number.isFinite(xp) || !Number.isFinite(target) || target <= 0) return 0;
  return Math.min(1, Math.max(0, xp / target));
}
