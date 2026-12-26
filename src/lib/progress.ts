// Progress lives in localStorage: per exercise, how many times it was answered
// right (c) / wrong (m) and when it was last seen (t). Everything else is derived.
import type { Exercise, Unit } from './types';
import { ALL_EXERCISES } from './path';

const KEY = 'nihongo-progress-v1';
export type Stat = { c: number; m: number; t: number };
export type Progress = Record<string, Stat>;

export function loadProgress(): Progress {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}') as Progress;
  } catch {
    return {};
  }
}

export function record(id: string, ok: boolean): void {
  const p = loadProgress();
  const s = p[id] ?? { c: 0, m: 0, t: 0 };
  if (ok) s.c += 1;
  else s.m += 1;
  s.t = Date.now();
  p[id] = s;
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* private mode / quota: progress just isn't saved */
  }
}

export function resetProgress(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing to do */
  }
}

export const doneCount = (u: Unit, p: Progress): number =>
  u.exercises.filter((e) => (p[e.id]?.c ?? 0) > 0).length;

function shuffle<T>(a: T[]): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

export const SESSION = 10;

/** Next session of a unit: only questions not yet answered right. Genki units keep
 *  their written order (it builds up); course chapters are mixed. Once the unit is
 *  complete, a session is a random sample of it. */
export function nextSession(u: Unit, p: Progress): Exercise[] {
  const pending = u.exercises.filter((e) => (p[e.id]?.c ?? 0) === 0);
  if (pending.length === 0) return shuffle(u.exercises).slice(0, SESSION);
  return (u.section === 'genki2' ? pending : shuffle(pending)).slice(0, SESSION);
}

/** Quick review across everything seen: what you miss most first, then what you
 *  haven't seen for the longest. */
export function reviewSession(p: Progress): Exercise[] {
  const seen = Object.entries(p)
    .map(([id, s]) => ({ ex: ALL_EXERCISES.get(id), s }))
    .filter((x): x is { ex: Exercise; s: Stat } => !!x.ex);
  seen.sort((a, b) => b.s.m - b.s.c - (a.s.m - a.s.c) || a.s.t - b.s.t);
  return shuffle(seen.slice(0, SESSION).map((x) => x.ex));
}
export const seenCount = (p: Progress): number =>
  Object.keys(p).filter((id) => ALL_EXERCISES.has(id)).length;
