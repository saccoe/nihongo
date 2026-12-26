// The path: the course chapters that already have exercises, then Genki II.
// Everything is open — order is a suggestion, not a lock.
import genki2 from '../data/genki2.json';
import chaptersJson from '../data/chapters.json';
import { exercisesOf, lessonsInOrder } from './db';
import type { Exercise, GrammarPoint, Unit } from './types';

export interface ChapterInfo {
  n: number;
  title: string;
  points: string[];
}
export const CHAPTERS = chaptersJson as ChapterInfo[];

type RawUnit = {
  id: string;
  lesson: number;
  title: string;
  subtitle?: string;
  points: GrammarPoint[];
  exercises: Omit<Exercise, 'skill'>[];
};

const courseUnits: Unit[] = lessonsInOrder().map((l) => ({
  id: l.id,
  section: 'course',
  badge: String(l.chapter ?? ''),
  title: l.title,
  subtitle: l.subtitle,
  summaryAnchor: l.chapter ? `c${l.chapter}` : undefined,
  exercises: exercisesOf(l),
}));

const genkiUnits: Unit[] = (genki2.units as RawUnit[]).map((u) => ({
  id: u.id,
  section: 'genki2',
  badge: String(u.lesson),
  title: u.title,
  subtitle: u.subtitle,
  points: u.points,
  summaryAnchor: u.id,
  exercises: u.exercises.map((e) => ({ ...e, skill: 'grammar' as const })),
}));

export const UNITS: Unit[] = [...courseUnits, ...genkiUnits];
export const COURSE_UNITS = courseUnits;
export const GENKI_UNITS = genkiUnits;
export const UPCOMING = genki2.upcoming as { lesson: number; topics: string }[];

/** Course chapters that only exist as a written summary (no exercises yet). */
const withExercises = new Set(courseUnits.map((u) => u.badge));
export const SUMMARY_ONLY = CHAPTERS.filter((c) => !withExercises.has(String(c.n)));

export const ALL_EXERCISES = new Map<string, Exercise>(
  UNITS.flatMap((u) => u.exercises).map((e) => [e.id, e]),
);
