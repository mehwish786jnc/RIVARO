import type { SkillPriority } from '@rivaro/shared';

export interface WeightedSkill {
  name: string;
  priority: SkillPriority;
  weight: number;
  isExplicit: boolean;
  category: string | null;
}

export interface NormalizedSkill extends WeightedSkill {
  order: number;
}

const round1 = (n: number): number => Math.round(n * 10) / 10;

/**
 * Normalises skill weights so they always sum to exactly 100, regardless of
 * what the model returned (weights that sum to 70, to 350, or are all zero).
 * The model's arithmetic is never trusted — this is the single source of truth
 * for the weighted skill map. Skills are then ordered by descending weight and
 * any rounding drift is absorbed by the largest skill.
 */
export function normalizeWeights(skills: WeightedSkill[]): NormalizedSkill[] {
  if (skills.length === 0) return [];

  const clamped = skills.map((s) => ({
    ...s,
    weight: Number.isFinite(s.weight) && s.weight > 0 ? s.weight : 0,
  }));

  const total = clamped.reduce((sum, s) => sum + s.weight, 0);
  const scaled = clamped.map((s) => ({
    ...s,
    weight: total > 0 ? (s.weight / total) * 100 : 100 / clamped.length,
  }));

  scaled.sort((a, b) => b.weight - a.weight || a.name.localeCompare(b.name));
  scaled.forEach((s) => {
    s.weight = round1(s.weight);
  });

  const sum = scaled.reduce((acc, s) => acc + s.weight, 0);
  const drift = round1(100 - sum);
  if (drift !== 0 && scaled[0]) {
    scaled[0].weight = round1(scaled[0].weight + drift);
  }

  return scaled.map((s, i) => ({ ...s, order: i }));
}
