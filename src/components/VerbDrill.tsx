import { useEffect, useMemo, useRef, useState } from 'react';
import { db } from '../lib/db';
import type { FormKey, Forms, Group, Item } from '../lib/types';
import { FORM_LABELS, acceptedFor, conjugate, normalize } from '../lib/conjugator';
import { shuffleArr } from './QuizRunner';
import { Chip, Label } from './Chip';

type Verb = Item & { group: Group };
const VERBS = db.items.all.filter((i): i is Verb => i.kind === 'verb' && i.group != null);

const SECTIONS: { title: string; keys: FormKey[] }[] = [
  { title: 'Cortés', keys: ['masu', 'masen', 'mashita', 'masendeshita'] },
  { title: 'Informal', keys: ['dict', 'nai', 'ta', 'nakatta'] },
  { title: 'Otras', keys: ['te', 'teiru', 'tari', 'tai', 'nakereba'] },
];
const ALL_KEYS = SECTIONS.flatMap((s) => s.keys);
const GROUP_LABEL: Record<Group, string> = { 1: 'Grupo 1 · ごだん', 2: 'Grupo 2 · いちだん', 3: 'Grupo 3 · irregulares' };
const GROUP_COLOR: Record<Group, string> = { 1: 'badge-info', 2: 'badge-warning', 3: 'badge-secondary' };

type Given = 'random' | 'dict' | 'masu';
type Len = '10' | '20' | 'all';
type Setup = { forms: FormKey[]; groups: Group[]; given: Given; len: Len };
const DEFAULT: Setup = { forms: ALL_KEYS, groups: [1, 2, 3], given: 'random', len: '10' };
const STORE_KEY = 'nihongo-verbos-setup';

function loadSetup(): Setup {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null');
    if (!s) return DEFAULT;
    const forms = (s.forms ?? []).filter((k: FormKey) => ALL_KEYS.includes(k));
    return { ...DEFAULT, ...s, forms: forms.length >= 2 ? forms : DEFAULT.forms };
  } catch {
    return DEFAULT;
  }
}

function toggle<T>(list: T[], x: T, min = 1): T[] {
  if (list.includes(x)) return list.length <= min ? list : list.filter((y) => y !== x);
  return [...list, x];
}

type Card = { verb: Verb; forms: Forms; given: FormKey; ask: FormKey[] };

function buildCard(verb: Verb, setup: Setup): Card {
  const forms = conjugate(verb.kana, verb.group);
  const selected = ALL_KEYS.filter((k) => setup.forms.includes(k));
  const given =
    setup.given === 'random' ? selected[Math.floor(Math.random() * selected.length)] : setup.given;
  return { verb, forms, given, ask: selected.filter((k) => k !== given) };
}

// The learner may type the kanji too: 書いた as well as かいた.
function isRight(card: Card, key: FormKey, typed: string): boolean {
  const { verb, forms } = card;
  const accepted = acceptedFor(key, forms[key]);
  if (verb.kanji && verb.furi) {
    for (const a of [...accepted]) {
      if (a.startsWith(verb.furi)) accepted.push(verb.kanji + a.slice(verb.furi.length));
    }
  }
  return accepted.map(normalize).includes(normalize(typed));
}

type Miss = { card: Card; wrong: { key: FormKey; typed: string }[] };

export default function VerbDrill() {
  const [setup, setSetup] = useState<Setup>(loadSetup);
  const [run, setRun] = useState<Verb[] | null>(null);
  const set = (patch: Partial<Setup>) => setSetup((s) => ({ ...s, ...patch }));

  useEffect(() => {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(setup));
    } catch {}
  }, [setup]);

  const pool = useMemo(() => VERBS.filter((v) => setup.groups.includes(v.group)), [setup.groups]);
  const target = setup.len === 'all' ? pool.length : Math.min(+setup.len, pool.length);

  if (run) return <Drill verbs={run} setup={setup} onExit={() => setRun(null)} />;

  return (
    <section className="card border border-base-300 bg-base-100 shadow-xl">
      <div className="card-body p-4 sm:p-6">
        <span className="text-xs font-bold uppercase tracking-widest text-accent">
          Conjugación de verbos
        </span>
        <p className="mt-1 text-sm opacity-70">
          Te muestro una forma del verbo y escribís todas las demás.
        </p>

        <Label>Formas a practicar</Label>
        <div className="flex flex-col gap-2">
          {SECTIONS.map((s) => (
            <div key={s.title} className="flex flex-wrap items-center gap-2">
              <span className="w-16 shrink-0 text-xs font-semibold opacity-60">{s.title}</span>
              {s.keys.map((k) => (
                <Chip
                  key={k}
                  active={setup.forms.includes(k)}
                  onClick={() => set({ forms: toggle(setup.forms, k, 2) })}
                >
                  <span className="jp">{FORM_LABELS[k]}</span>
                </Chip>
              ))}
            </div>
          ))}
        </div>

        <Label>Forma que te muestro</Label>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['random', 'Al azar'],
              ['dict', 'Diccionario'],
              ['masu', 'ます'],
            ] as [Given, string][]
          ).map(([g, label]) => (
            <Chip key={g} color="secondary" active={setup.given === g} onClick={() => set({ given: g })}>
              <span className="jp">{label}</span>
            </Chip>
          ))}
        </div>

        <Label>Grupos</Label>
        <div className="flex flex-wrap gap-2">
          {([1, 2, 3] as Group[]).map((g) => (
            <Chip
              key={g}
              color="secondary"
              active={setup.groups.includes(g)}
              onClick={() => set({ groups: toggle(setup.groups, g) })}
            >
              <span className="jp">{GROUP_LABEL[g]}</span>
            </Chip>
          ))}
        </div>

        <Label>Cantidad</Label>
        <div className="flex flex-wrap gap-2">
          {(['10', '20', 'all'] as Len[]).map((l) => (
            <Chip key={l} color="accent" active={setup.len === l} onClick={() => set({ len: l })}>
              {l === 'all' ? 'Todos' : `${l} verbos`}
            </Chip>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            className="btn btn-primary"
            disabled={pool.length === 0}
            onClick={() => setRun(shuffleArr(pool).slice(0, target))}
          >
            Empezar →
          </button>
          <span className="text-xs opacity-60">
            {target} de {pool.length} verbos · {setup.forms.length - (setup.given === 'random' || setup.forms.includes(setup.given) ? 1 : 0)} formas por verbo
          </span>
        </div>
      </div>
    </section>
  );
}

function Drill({ verbs, setup, onExit }: { verbs: Verb[]; setup: Setup; onExit: () => void }) {
  const [queue, setQueue] = useState<Card[]>(() => verbs.map((v) => buildCard(v, setup)));
  const [idx, setIdx] = useState(0);
  const [values, setValues] = useState<Partial<Record<FormKey, string>>>({});
  const [checked, setChecked] = useState(false);
  const [misses, setMisses] = useState<Miss[]>([]);
  const [stats, setStats] = useState({ verbsOk: 0, formsOk: 0, forms: 0 });
  const [done, setDone] = useState(false);
  const inputs = useRef<Partial<Record<FormKey, HTMLInputElement | null>>>({});

  const card = queue[idx];

  useEffect(() => {
    window.__nihongoQuizActive = !done;
    return () => {
      window.__nihongoQuizActive = false;
    };
  }, [done]);

  useEffect(() => {
    if (!done && card) inputs.current[card.ask[0]]?.focus();
  }, [idx, done]);

  function check() {
    if (checked) return;
    const wrong = card.ask
      .filter((k) => !isRight(card, k, values[k] ?? ''))
      .map((k) => ({ key: k, typed: (values[k] ?? '').trim() }));
    setChecked(true);
    setStats((s) => ({
      verbsOk: s.verbsOk + (wrong.length === 0 ? 1 : 0),
      formsOk: s.formsOk + card.ask.length - wrong.length,
      forms: s.forms + card.ask.length,
    }));
    if (wrong.length) setMisses((m) => [...m, { card, wrong }]);
    (document.activeElement as HTMLElement | null)?.blur();
  }

  function next() {
    if (idx + 1 >= queue.length) setDone(true);
    else {
      setIdx((i) => i + 1);
      setValues({});
      setChecked(false);
    }
  }

  function restart(cards: Card[]) {
    setQueue(shuffleArr(cards.map((c) => buildCard(c.verb, setup))));
    setIdx(0);
    setValues({});
    setChecked(false);
    setMisses([]);
    setStats({ verbsOk: 0, formsOk: 0, forms: 0 });
    setDone(false);
  }

  // Enter moves to the next empty field; on the last one it checks. Once checked, Enter advances.
  function onEnter(k: FormKey) {
    const i = card.ask.indexOf(k);
    const nextEmpty = card.ask.slice(i + 1).find((x) => !(values[x] ?? '').trim());
    if (nextEmpty) inputs.current[nextEmpty]?.focus();
    else check();
  }
  const nextRef = useRef({ active: false, next });
  nextRef.current = { active: checked && !done, next };
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Enter' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (!nextRef.current.active) return;
      e.preventDefault();
      nextRef.current.next();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (done) {
    const total = queue.length;
    const pct = stats.forms ? Math.round((stats.formsOk / stats.forms) * 100) : 0;
    return (
      <section className="card border border-base-300 bg-base-100 shadow-xl">
        <div className="card-body p-4 sm:p-6">
          <div className="text-center">
            <div className="text-6xl font-extrabold text-primary sm:text-7xl">{stats.verbsOk}</div>
            <div className="font-semibold opacity-60">/ {total} verbos perfectos</div>
            <p className="mt-2 text-lg font-bold">
              {stats.formsOk} / {stats.forms} formas ({pct}%)
            </p>
          </div>

          {misses.length > 0 ? (
            <div className="mt-5 flex flex-col gap-2.5">
              <h3 className="text-xs font-bold uppercase tracking-widest text-accent">
                Para repasar ({misses.length})
              </h3>
              {misses.map((m, i) => (
                <div
                  key={i}
                  className="rounded-box border border-base-300 border-l-4 border-l-error bg-base-200 px-3.5 py-3"
                >
                  <div className="text-sm">
                    <VerbName verb={m.card.verb} /> <span className="opacity-70">— {m.card.verb.meaning}</span>{' '}
                    <span className={`badge badge-sm ${GROUP_COLOR[m.card.verb.group]}`}>
                      G{m.card.verb.group}
                    </span>
                  </div>
                  <ul className="mt-1 flex flex-col gap-0.5 text-sm">
                    {m.wrong.map((w) => (
                      <li key={w.key} className="jp">
                        <span className="opacity-60">{FORM_LABELS[w.key]}:</span>{' '}
                        <span className="text-error line-through opacity-80">{w.typed || '(vacío)'}</span> →{' '}
                        <b className="text-success">{m.card.forms[w.key]}</b>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-center text-lg font-bold text-success">Sin errores. 完璧！</p>
          )}

          <div className="mt-5 flex justify-center gap-3">
            {misses.length > 0 && (
              <button className="btn btn-primary" onClick={() => restart(misses.map((m) => m.card))}>
                Repasar los errores
              </button>
            )}
            <button className="btn btn-ghost" onClick={onExit}>
              Volver al inicio
            </button>
          </div>
        </div>
      </section>
    );
  }

  const { verb, forms, given } = card;
  const givenForm = forms[given];
  const withKanji = !!verb.kanji && !!verb.furi && givenForm.startsWith(verb.furi);
  const isLast = idx + 1 >= queue.length;

  return (
    <section className="card border border-base-300 bg-base-100 shadow-xl">
      <div className="card-body p-4 sm:p-6">
        <div className="flex items-center gap-3 text-sm font-semibold">
          <span className="badge badge-ghost shrink-0 tabular-nums opacity-70">
            {stats.verbsOk} / {checked ? idx + 1 : idx}
          </span>
          <progress className="progress progress-primary min-w-0 flex-1" value={idx} max={queue.length} />
          <button className="btn btn-ghost btn-sm shrink-0" onClick={onExit}>
            Salir
          </button>
        </div>

        <div className="mt-3 rounded-box border border-base-300 bg-base-200/50 p-4 text-center">
          <div className="text-xs font-bold uppercase tracking-wider text-accent">
            Forma <span className="jp">{FORM_LABELS[given]}</span>
          </div>
          <div className="jp eva-titlecard mt-1 whitespace-nowrap text-[clamp(1.5rem,8vw,3rem)] font-extrabold">
            {withKanji ? (
              <>
                <ruby>
                  {verb.kanji}
                  <rt>{verb.furi}</rt>
                </ruby>
                {givenForm.slice(verb.furi!.length)}
              </>
            ) : (
              givenForm
            )}
          </div>
          <div className="mt-1 flex items-center justify-center gap-2 text-sm">
            <span className="opacity-70">{verb.meaning}</span>
            {checked && (
              <span className={`badge badge-sm ${GROUP_COLOR[verb.group]}`}>
                G{verb.group}
                {verb.falseG2 ? ' · falso G2' : ''}
              </span>
            )}
          </div>
        </div>

        <div className="mt-3 flex flex-col gap-3">
          {SECTIONS.map((s) => {
            const keys = s.keys.filter((k) => card.ask.includes(k));
            if (!keys.length) return null;
            return (
              <div key={s.title}>
                <div className="mb-1 text-xs font-bold uppercase tracking-wider opacity-60">{s.title}</div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {keys.map((k) => {
                    const ok = checked && isRight(card, k, values[k] ?? '');
                    return (
                      <label key={k} className="grid grid-cols-[6.5rem_1fr] items-center gap-x-2 gap-y-0.5">
                        <span className="jp text-xs font-semibold leading-tight opacity-70">{FORM_LABELS[k]}</span>
                        <input
                          ref={(el) => {
                            inputs.current[k] = el;
                          }}
                          className={`jp input input-bordered h-10 w-full text-lg ${
                            checked ? (ok ? 'input-success' : 'input-error') : ''
                          }`}
                          autoComplete="off"
                          autoCapitalize="off"
                          spellCheck={false}
                          enterKeyHint={k === card.ask[card.ask.length - 1] ? 'done' : 'next'}
                          value={values[k] ?? ''}
                          readOnly={checked}
                          onChange={(e) => setValues((v) => ({ ...v, [k]: e.target.value }))}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !checked) {
                              e.preventDefault();
                              e.stopPropagation();
                              onEnter(k);
                            }
                          }}
                        />
                        {checked && !ok && (
                          <span className="jp col-start-2 text-sm font-bold text-success">→ {forms[k]}</span>
                        )}
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex h-12 items-center justify-center">
          {checked ? (
            <button className="btn btn-primary px-8" onClick={next}>
              {isLast ? 'Ver resultado →' : 'Siguiente →'}
            </button>
          ) : (
            <button className="btn btn-primary px-8" onClick={check}>
              Revisar
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

function VerbName({ verb }: { verb: Verb }) {
  if (!verb.kanji) return <b className="jp">{verb.kana}</b>;
  return (
    <b className="jp">
      <ruby>
        {verb.kanji}
        <rt>{verb.furi}</rt>
      </ruby>
      {verb.okuri}
    </b>
  );
}
