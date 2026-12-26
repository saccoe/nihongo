import type { GrammarPoint } from '../lib/types';
import { renderRuby } from './Ruby';

/** **key** → highlighted; the rest goes through the furigana markup. */
export function renderFormula(text: string) {
  return text.split('**').map((part, i) =>
    i % 2 ? (
      <b key={i} className="text-accent">
        {renderRuby(part)}
      </b>
    ) : (
      <span key={i}>{renderRuby(part)}</span>
    ),
  );
}

/** One grammar point: formula, short rule, examples. */
export default function PointCard({ point }: { point: GrammarPoint }) {
  return (
    <div className="rounded-box border border-base-300 bg-base-200/50 p-4">
      <h3 className="font-bold">{renderRuby(point.title)}</h3>
      {point.formula && (
        <div className="jp mt-2 rounded-field border border-base-300 bg-base-100 px-3 py-2 text-sm">
          {renderFormula(point.formula)}
        </div>
      )}
      {point.note && <p className="mt-2 text-sm opacity-80">{renderRuby(point.note)}</p>}
      <ul className="mt-3 flex flex-col gap-2">
        {point.examples.map((e, i) => (
          <li key={i} className="border-l-2 border-primary/40 pl-3">
            <div className="jp text-lg leading-loose">{renderRuby(e.jp)}</div>
            <div className="text-sm opacity-60">{e.es}</div>
          </li>
        ))}
      </ul>
    </div>
  );
}
