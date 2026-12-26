import { useEffect, useMemo, useRef, useState } from 'react';
import type { Exercise, GrammarPoint } from '../lib/types';
import { normalize } from '../lib/conjugator';
import { record } from '../lib/progress';
import { renderRuby } from './Ruby';
import Choices from './Choices';
import PointCard from './PointCard';

declare global {
  interface Window {
    __nihongoQuizActive?: boolean;
  }
}

function shuffle<T>(a: T[]): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}
const hasJP = (s: string) => /[぀-ゟ゠-ヿ一-鿿]/.test(s);
const plain = (s: string) => s.replace(/\[([^|\]]+)\|[^\]]+\]/g, '$1');
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

const YES = ['Eso.', 'Exacto.', 'Sí.', 'Bien ahí.', 'そのとおり。', 'Correcto.'];
const NO = ['Casi.', 'No era esa.', 'Mirá la regla:', 'おしい。'];

type Feedback = { ok: boolean; sol: string; exp: string; head: string };
type Tile = { key: number; text: string };

/** One sitting: the grammar card(s) first (if any), then the questions — each one
 *  once. A miss comes back a single time at the end; nothing else repeats. */
export default function LessonPlayer({
  title,
  points,
  exercises,
  onExit,
}: {
  title: string;
  points?: GrammarPoint[];
  exercises: Exercise[];
  onExit: () => void;
}) {
  const [phase, setPhase] = useState<'intro' | 'quiz' | 'result'>(
    points?.length ? 'intro' : 'quiz',
  );
  const [queue, setQueue] = useState<Exercise[]>(exercises);
  const [idx, setIdx] = useState(0);
  const [retried] = useState(() => new Set<string>());
  const [firstTry, setFirstTry] = useState(0);
  const [missed, setMissed] = useState<Exercise[]>([]);
  const [showRule, setShowRule] = useState(false);

  const [picked, setPicked] = useState<number | null>(null);
  const [typed, setTyped] = useState('');
  const [placed, setPlaced] = useState<Tile[]>([]);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const q = queue[idx];
  const answered = feedback !== null;

  // Options are written with the right answer first; shuffle them per question.
  const mc = useMemo(() => {
    if (!q || q.type !== 'mc') return null;
    const order = shuffle(q.options!.map((_, i) => i));
    return { options: order.map((i) => q.options![i]), correct: order.indexOf(q.correct!) };
  }, [q]);
  const bank = useMemo<Tile[]>(() => {
    if (!q || q.type !== 'build') return [];
    return shuffle([...q.tiles!, ...(q.extra ?? [])]).map((text, key) => ({ key, text }));
  }, [q]);

  function settle(ok: boolean, sol: string) {
    if (!q) return;
    const isRetry = retried.has(q.id);
    if (!isRetry) {
      record(q.id, ok);
      if (ok) setFirstTry((n) => n + 1);
      else {
        setMissed((m) => [...m, q]);
        retried.add(q.id);
        setQueue((qu) => [...qu, q]);
      }
    }
    setFeedback({ ok, sol, exp: q.exp ?? '', head: pick(ok ? YES : NO) });
  }

  function answerMC(i: number) {
    if (answered || !mc) return;
    setPicked(i);
    settle(i === mc.correct, mc.options[mc.correct]);
  }
  function checkType() {
    if (answered || !q) return;
    const val = normalize(typed);
    if (!val) return;
    settle(q.answers!.map(normalize).includes(val), q.answers![0]);
  }
  function checkBuild() {
    if (answered || !q || placed.length === 0) return;
    const got = placed.map((t) => t.text).join('');
    const accepted = [q.tiles!, ...(q.alts ?? [])].map((o) => o.join(''));
    settle(accepted.includes(got), q.tiles!.join(' '));
  }
  function next() {
    if (idx + 1 >= queue.length) setPhase('result');
    else {
      setIdx((i) => i + 1);
      setPicked(null);
      setTyped('');
      setPlaced([]);
      setFeedback(null);
      setShowRule(false);
    }
  }

  // Enter: start / check / next.
  const keyRef = useRef(() => {});
  keyRef.current = () => {
    if (phase === 'intro') setPhase('quiz');
    else if (phase === 'quiz') {
      if (answered) next();
      else if (q?.type === 'build') checkBuild();
    }
  };
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Enter' || e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      e.preventDefault();
      keyRef.current();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    window.__nihongoQuizActive = phase === 'quiz';
    return () => {
      window.__nihongoQuizActive = false;
    };
  }, [phase]);

  const shell = (children: React.ReactNode) => (
    <section className="card border border-base-300 bg-base-100 shadow-xl">
      <div className="card-body p-4 sm:p-6">{children}</div>
    </section>
  );

  /* ---------- INTRO: the grammar, once, skippable ---------- */
  if (phase === 'intro') {
    return shell(
      <>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold">{title}</h2>
          <button className="btn btn-ghost btn-sm" onClick={onExit}>
            Salir
          </button>
        </div>
        <div className="mt-3 flex flex-col gap-3">
          {points!.map((p, i) => (
            <PointCard key={i} point={p} />
          ))}
        </div>
        <div className="mt-5 flex justify-center">
          <button className="btn btn-primary px-8" autoFocus onClick={() => setPhase('quiz')}>
            Entendido, a practicar →
          </button>
        </div>
      </>,
    );
  }

  /* ---------- RESULT ---------- */
  if (phase === 'result') {
    const total = exercises.length;
    const line =
      missed.length === 0
        ? '完璧。Ni un error.'
        : missed.length <= 2
          ? 'Muy bien. Lo que falló ya lo repasaste.'
          : 'Hecho. Las que fallaste van a volver en el repaso.';
    return shell(
      <>
        <div className="text-center">
          <div className="text-6xl font-extrabold text-primary">
            {firstTry}
            <span className="text-2xl opacity-50"> / {total}</span>
          </div>
          <p className="mt-2 text-lg font-bold">{line}</p>
        </div>
        {missed.length > 0 && (
          <div className="mt-4 flex flex-col gap-2">
            {missed.map((ex) => (
              <div
                key={ex.id}
                className="rounded-box border border-base-300 border-l-4 border-l-error bg-base-200 px-3.5 py-2.5 text-sm"
              >
                <div className="jp font-bold">{renderRuby(solutionOf(ex))}</div>
                <div className="opacity-70">{renderRuby(ex.exp ?? '')}</div>
              </div>
            ))}
          </div>
        )}
        <div className="mt-5 flex justify-center">
          <button className="btn btn-primary px-8" autoFocus onClick={onExit}>
            Volver al camino
          </button>
        </div>
      </>,
    );
  }

  /* ---------- QUIZ ---------- */
  if (!q) return null;
  const optJP = hasJP(mc?.options[0] ?? '');
  const mcLayout =
    optJP && (mc?.options.every((o) => plain(o).length <= 10) ?? false) ? 'grid' : 'stack';
  const isLast = idx + 1 >= queue.length;
  const used = new Set(placed.map((t) => t.key));

  return shell(
    <>
      <div className="flex items-center gap-3 text-sm font-semibold">
        <progress className="progress progress-primary min-w-0 flex-1" value={idx} max={queue.length} />
        {points?.length ? (
          <button className="btn btn-ghost btn-sm shrink-0" onClick={() => setShowRule((s) => !s)}>
            Regla
          </button>
        ) : null}
        <button className="btn btn-ghost btn-sm shrink-0" onClick={onExit}>
          Salir
        </button>
      </div>

      {showRule && points && (
        <div className="mt-3 flex flex-col gap-3">
          {points.map((p, i) => (
            <PointCard key={i} point={p} />
          ))}
        </div>
      )}

      <div className="mt-3 rounded-box border border-base-300 bg-base-200/50 p-4 text-center">
        {idx >= exercises.length && (
          <div className="mb-1 text-xs font-bold uppercase tracking-wider text-warning">
            Esta otra vez
          </div>
        )}
        <div
          className={`mx-auto max-w-prose text-pretty text-xl font-semibold sm:text-2xl ${
            hasJP(q.prompt ?? '') ? 'jp leading-loose' : ''
          }`}
        >
          {(q.prompt ?? '').split('＿＿').map((part, i, arr) => (
            <span key={i}>
              {renderRuby(part)}
              {i < arr.length - 1 && <span className="jp font-extrabold text-primary">＿＿</span>}
            </span>
          ))}
        </div>
        {q.cue && (
          <div className="jp eva-titlecard mt-3 text-3xl font-extrabold sm:text-4xl">
            {renderRuby(q.cue)}
          </div>
        )}
      </div>

      <div className="mt-3 flex min-h-[12rem] flex-col justify-center">
        {q.type === 'mc' && mc ? (
          <Choices
            options={mc.options}
            correct={mc.correct}
            picked={picked}
            onPick={answerMC}
            jp={optJP}
            layout={mcLayout}
          />
        ) : q.type === 'build' ? (
          <div className="flex flex-col gap-4">
            <div
              className={`jp flex min-h-[4.5rem] flex-wrap items-end gap-2 rounded-box border-2 border-dashed p-3 ${
                answered ? (feedback!.ok ? 'border-success' : 'border-error') : 'border-base-300'
              }`}
            >
              {placed.length === 0 && (
                <span className="text-sm opacity-50" style={{ fontFamily: 'inherit' }}>
                  Tocá las piezas en orden
                </span>
              )}
              {placed.map((t) => (
                <button
                  key={t.key}
                  className="btn btn-primary btn-soft h-auto px-3 py-2 text-lg"
                  disabled={answered}
                  onClick={() => setPlaced((p) => p.filter((x) => x.key !== t.key))}
                >
                  {renderRuby(t.text)}
                </button>
              ))}
            </div>
            <div className="jp flex flex-wrap justify-center gap-2">
              {bank.map((t) => (
                <button
                  key={t.key}
                  className={`btn btn-outline h-auto px-3 py-2 text-lg ${used.has(t.key) ? 'invisible' : ''}`}
                  disabled={answered}
                  onClick={() => setPlaced((p) => [...p, t])}
                >
                  {renderRuby(t.text)}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto w-full max-w-sm">
            <input
              key={q.id + idx}
              className={`jp input input-bordered w-full text-center text-2xl ${
                answered ? (feedback!.ok ? 'input-success' : 'input-error') : ''
              }`}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              lang="ja"
              placeholder="en hiragana…"
              value={typed}
              readOnly={answered}
              autoFocus
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
                e.preventDefault();
                if (answered) next();
                else checkType();
              }}
            />
          </div>
        )}
      </div>

      <div className="mt-3 min-h-[5.5rem]">
        {feedback && (
          <div
            className={`rounded-box border px-4 py-3 text-sm ${
              feedback.ok ? 'border-success bg-success/10' : 'border-error bg-error/10'
            }`}
          >
            <div className={`font-extrabold ${feedback.ok ? 'text-success' : 'text-error'}`}>
              {feedback.head}
            </div>
            {!feedback.ok && <div className="jp mt-1 text-base font-bold">{renderRuby(feedback.sol)}</div>}
            <div className="mt-1 opacity-70">{renderRuby(feedback.exp)}</div>
          </div>
        )}
      </div>

      <div className="mt-2 flex h-12 items-center justify-center">
        {answered ? (
          <button className="btn btn-primary px-8" onClick={next}>
            {isLast ? 'Terminar →' : 'Siguiente →'}
          </button>
        ) : q.type === 'mc' ? (
          <span className="text-sm opacity-60">Elegí una opción</span>
        ) : (
          <button
            className="btn btn-primary px-8"
            disabled={q.type === 'build' ? placed.length === 0 : !typed.trim()}
            onClick={q.type === 'build' ? checkBuild : checkType}
          >
            Revisar
          </button>
        )}
      </div>
    </>,
  );
}

function solutionOf(ex: Exercise): string {
  if (ex.type === 'mc') return ex.options![ex.correct!];
  if (ex.type === 'build') return ex.tiles!.join(' ');
  const cue = ex.cue ? `${ex.cue} → ` : '';
  return cue + (ex.answers?.[0] ?? '');
}
