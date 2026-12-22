/**
 * Scroll-stage definitions for the Rivaro WebGL landing.
 *
 * `progress` is the normalized scroll position (0 → 1) across the pinned stage.
 * Both the Three.js scene and the DOM overlays read these ranges so the 3D
 * choreography and the text stay in lockstep. Tune the boundaries here.
 */

export interface Stage {
  id: string;
  /** Inclusive progress window [from, to] where this stage's copy is centered. */
  range: [from: number, to: number];
  railLabel: string;
  kicker: string;
  /** Two display lines, rendered uppercase. */
  headline: [string, string];
  body: string;
  cta: { label: string; to: string };
}

export const STAGES: Stage[] = [
  {
    id: 'decode',
    range: [0.0, 0.35],
    railLabel: 'ANALYZE',
    kicker: 'Knowledge core',
    headline: ['WE DECODE THE', 'JOB YOU WANT'],
    body: 'Upload a job description — PDF, DOCX, or pasted text. Rivaro reads it and extracts a weighted skill map, grounded in the role. Nothing invented.',
    cta: { label: 'ANALYZE A JD', to: '/signup' },
  },
  {
    id: 'fracture',
    range: [0.35, 0.72],
    railLabel: 'MAP',
    kicker: 'Signal morph',
    headline: ['WE BREAK IT INTO', 'A DAILY PLAN'],
    body: 'The role fractures into skills and topics, then reassembles into a day-by-day roadmap bounded by your interview date and the hours you can give.',
    cta: { label: 'SEE THE ROADMAP', to: '/signup' },
  },
  {
    id: 'prove',
    range: [0.72, 1.0],
    railLabel: 'PROVE',
    kicker: 'Guarded answers',
    headline: ["WE PROVE YOU'RE", 'READY'],
    body: 'Graded assessments across three difficulty tiers. Clear 85% — scored on the server, never the browser — to unlock the next level. Progress saved everywhere.',
    cta: { label: 'LAUNCH RIVARO', to: '/signup' },
  },
];

/** Returns the active stage index for a given normalized progress. */
export function stageIndexFor(progress: number): number {
  if (progress >= STAGES[2]!.range[0]) return 2;
  if (progress >= STAGES[1]!.range[0]) return 1;
  return 0;
}
