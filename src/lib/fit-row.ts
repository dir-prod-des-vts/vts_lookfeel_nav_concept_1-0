// Synced from reimagined @ 6cb94c6e (design-system/src/lib/fit-row.ts). Edit only to fix imports.
export interface FitRowInput {
  /** Widths of the pills that must stay unless collapsed into overflow, in order. */
  applied: number[];
  /** Widths of the optional pills, dropped from the end first. */
  idle: number[];
  /** Width of the overflow trigger at its widest. */
  overflow: number;
  /** Space available for the pills. */
  budget: number;
  gap: number;
}

export interface FitRowResult {
  applied: number;
  idle: number;
}

/**
 * How many pills fit on one line: idle pills drop from the end first, then
 * applied pills collapse. Whenever any pill is hidden, the overflow trigger
 * takes its place in the row, so its width is reserved.
 */
export function fitRow({ applied, idle, overflow, budget, gap }: FitRowInput): FitRowResult {
  const span = (widths: number[]) => widths.reduce((total, width) => total + width + gap, 0);

  if (span(applied) + span(idle) <= budget) return { applied: applied.length, idle: idle.length };

  for (let keep = idle.length - 1; keep >= 0; keep--) {
    if (span(applied) + span(idle.slice(0, keep)) + overflow + gap <= budget) {
      return { applied: applied.length, idle: keep };
    }
  }
  for (let keep = applied.length - 1; keep >= 0; keep--) {
    if (span(applied.slice(0, keep)) + overflow + gap <= budget) return { applied: keep, idle: 0 };
  }
  return { applied: 0, idle: 0 };
}
