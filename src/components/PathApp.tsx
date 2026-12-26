import { useEffect, useState } from 'react';
import type { Exercise, GrammarPoint, Unit } from '../lib/types';
import { COURSE_UNITS, GENKI_UNITS, SUMMARY_ONLY, UPCOMING } from '../lib/path';
import {
  doneCount,
  loadProgress,
  nextSession,
  reviewSession,
  seenCount,
  type Progress,
} from '../lib/progress';
import LessonPlayer from './LessonPlayer';

type Run = { title: string; points?: GrammarPoint[]; exercises: Exercise[] };
const MIN_REVIEW = 5;

/** Home: the path. One obvious next step, everything else one tap away. */
export default function PathApp({ base }: { base: string }) {
  const root = base.replace(/\/$/, '');
  const [progress, setProgress] = useState<Progress>({});
  const [run, setRun] = useState<Run | null>(null);
  useEffect(() => setProgress(loadProgress()), []);

  function start(u: Unit) {
    const fresh = doneCount(u, progress) === 0;
    setRun({
      title: u.title,
      // The grammar card opens the first sitting; afterwards it's behind «Regla».
      points: u.points && fresh ? u.points : undefined,
      exercises: nextSession(u, progress),
    });
    window.scrollTo(0, 0);
  }
  function exit() {
    setRun(null);
    setProgress(loadProgress());
    window.scrollTo(0, 0);
  }

  if (run) {
    return (
      <LessonPlayer
        key={run.title + run.exercises[0]?.id}
        title={run.title}
        points={run.points}
        exercises={run.exercises}
        onExit={exit}
      />
    );
  }

  const nextUnit =
    GENKI_UNITS.find((u) => doneCount(u, progress) < u.exercises.length) ?? null;
  const seen = seenCount(progress);

  return (
    <div className="flex flex-col gap-6">
      {/* ── what now ── */}
      <section className="card border border-base-300 bg-base-200">
        <div className="card-body gap-3 p-4 sm:p-6">
          {nextUnit ? (
            <>
              <div className="text-xs font-bold uppercase tracking-widest text-accent">
                {doneCount(nextUnit, progress) ? 'Seguís en' : 'Lo próximo'} · Genki II, lección{' '}
                {nextUnit.badge}
              </div>
              <div>
                <h1 className="text-2xl font-extrabold">{nextUnit.title}</h1>
                <p className="jp opacity-70">{nextUnit.subtitle}</p>
              </div>
            </>
          ) : (
            <>
              <div className="text-xs font-bold uppercase tracking-widest text-accent">Al día</div>
              <h1 className="text-2xl font-extrabold">Terminaste todo lo que hay escrito.</h1>
            </>
          )}
          <div className="flex flex-wrap gap-2">
            {nextUnit && (
              <button className="btn btn-primary" onClick={() => start(nextUnit)}>
                {doneCount(nextUnit, progress) ? 'Continuar →' : 'Empezar →'}
              </button>
            )}
            <button
              className="btn btn-outline"
              disabled={seen < MIN_REVIEW}
              title={seen < MIN_REVIEW ? 'Se activa cuando hayas respondido algunas preguntas' : ''}
              onClick={() => {
                setRun({ title: 'Repaso', exercises: reviewSession(progress) });
                window.scrollTo(0, 0);
              }}
            >
              Repaso rápido
            </button>
            <a className="btn btn-ghost" href={`${root}/gramatica`}>
              Todo lo aprendido
            </a>
          </div>
        </div>
      </section>

      {/* ── Genki II ── */}
      <Section title="Genki II · Lección 13" hint="Lo nuevo. Cada parada: la regla y unas 8–10 frases distintas.">
        {GENKI_UNITS.map((u) => (
          <Node key={u.id} unit={u} progress={progress} onStart={() => start(u)} current={u === nextUnit} />
        ))}
      </Section>

      <Section title="Lo que viene" hint="Todavía sin escribir.">
        <ul className="flex flex-col gap-1.5">
          {UPCOMING.map((l) => (
            <li
              key={l.lesson}
              className="flex items-baseline gap-3 rounded-box border border-dashed border-base-300 px-3 py-2 opacity-60"
            >
              <span className="w-6 shrink-0 text-right font-extrabold tabular-nums">{l.lesson}</span>
              <span className="jp text-sm">{l.topics}</span>
            </li>
          ))}
        </ul>
      </Section>

      {/* ── the course so far ── */}
      <Section title="Del curso · capítulos 14–21" hint="Ya lo viste en clase. Para mantenerlo fresco.">
        {COURSE_UNITS.map((u) => (
          <Node key={u.id} unit={u} progress={progress} onStart={() => start(u)} />
        ))}
      </Section>

      <Section title="Capítulos 1–13" hint="Sólo resumen, sin ejercicios.">
        <div className="flex flex-wrap gap-1.5">
          {SUMMARY_ONLY.map((c) => (
            <a
              key={c.n}
              href={`${root}/gramatica#c${c.n}`}
              title={c.title}
              className="btn btn-sm btn-outline min-w-10 tabular-nums opacity-80"
            >
              {c.n}
            </a>
          ))}
        </div>
      </Section>
    </div>
  );
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-2 flex flex-wrap items-baseline gap-x-3 px-1">
        <h2 className="text-sm font-extrabold uppercase tracking-widest">{title}</h2>
        {hint && <span className="text-xs opacity-60">{hint}</span>}
      </div>
      <div className="flex flex-col gap-2">{children}</div>
    </section>
  );
}

function Node({
  unit,
  progress,
  onStart,
  current = false,
}: {
  unit: Unit;
  progress: Progress;
  onStart: () => void;
  current?: boolean;
}) {
  const total = unit.exercises.length;
  const done = doneCount(unit, progress);
  const pct = Math.round((done / total) * 100);
  const complete = done === total;
  return (
    <button
      onClick={onStart}
      className={`flex w-full items-center gap-3 rounded-box border bg-base-100 px-3 py-2.5 text-left transition hover:border-primary ${
        current ? 'border-primary shadow-md' : 'border-base-300'
      }`}
    >
      <div
        className={`radial-progress shrink-0 text-sm font-extrabold ${
          complete ? 'bg-success/15 text-success' : 'text-primary'
        }`}
        style={{ '--value': pct, '--size': '2.75rem', '--thickness': '3px' } as React.CSSProperties}
        role="progressbar"
        aria-valuenow={pct}
      >
        <span className={complete ? '' : 'text-base-content'}>{complete ? '✓' : unit.badge}</span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate font-bold">{unit.title}</div>
        {unit.subtitle && <div className="jp truncate text-sm opacity-60">{unit.subtitle}</div>}
      </div>
      <div className="shrink-0 text-xs tabular-nums opacity-60">
        {done}/{total}
      </div>
    </button>
  );
}
