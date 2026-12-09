// Synced from reimagined @ 149b3d52 (design-system/src/lib/fit-row.ts). Edit only to fix imports.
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
 * applied pills collapse behind the overflow trigger.
 */
export function fitRow({ applied, idle, overflow, budget, gap }: FitRowInput): FitRowResult {
  const span = (widths: number[]) => widths.reduce((total, width) => total + width + gap, 0);

  for (let keep = idle.length; keep >= 0; keep--) {
    if (span(applied) + span(idle.slice(0, keep)) <= budget) {
      return { applied: applied.length, idle: keep };
    }
  }
  for (let keep = applied.length - 1; keep >= 0; keep--) {
    if (span(applied.slice(0, keep)) + overflow + gap <= budget) return { applied: keep, idle: 0 };
  }
  return { applied: 0, idle: 0 };
}
