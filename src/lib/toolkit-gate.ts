export const TOOLKIT_GATE_MODULES: Array<{ id: string; label: string }> = [
  { id: 'w4-underwriting', label: 'Week 4 · Underwriting' },
  { id: 'w5-stress',       label: 'Week 5 · Stress Testing & CapEx' },
  { id: 'w8-capital',      label: 'Week 8 · Capital Raising' },
  { id: 'w9-ppm',          label: 'Week 9 · PPM & Legal' },
];

type ProgressMap = Record<string, Record<string, boolean>>;

function quizAttempts(progressMap: ProgressMap): Record<string, boolean> {
  return ((progressMap as unknown as { _quizAttempts?: Record<string, boolean> })._quizAttempts) || {};
}

export function isToolkitUnlocked(progressMap: ProgressMap): boolean {
  const mastery = progressMap['multifamily-mastery'] || {};
  const quizzed = quizAttempts(progressMap);
  return TOOLKIT_GATE_MODULES.every(m => Boolean(mastery[m.id]) && Boolean(quizzed[m.id]));
}

export interface ToolkitStatusRow {
  id: string;
  label: string;
  moduleDone: boolean;
  quizAttempted: boolean;
  bothDone: boolean;
}

export function toolkitStatus(progressMap: ProgressMap): ToolkitStatusRow[] {
  const mastery = progressMap['multifamily-mastery'] || {};
  const quizzed = quizAttempts(progressMap);
  return TOOLKIT_GATE_MODULES.map(m => {
    const moduleDone = Boolean(mastery[m.id]);
    const quizAttempted = Boolean(quizzed[m.id]);
    return { ...m, moduleDone, quizAttempted, bothDone: moduleDone && quizAttempted };
  });
}
