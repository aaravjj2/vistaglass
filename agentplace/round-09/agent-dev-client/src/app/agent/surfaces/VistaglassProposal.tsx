import { useContext, useState } from 'react';
import type { A2uiNodeViewProps } from '@/app/lib/a2ui/catalog.tsx';
import { A2uiSurfaceContext } from '@/app/lib/a2ui/surface-context.ts';
import { str } from '@/app/lib/a2ui/props.ts';
import {
  PACKAGES,
  PACKAGE_LABELS,
  MAX_GUESTS,
  readInputs,
  projectProposal,
  dollars,
  type ProposalInputs,
  type PackageId,
  type Proposal,
} from '../../../../../shared/vistaglass-proposal.ts';
import { classifyEventDate, isEventDate } from '../../../../../shared/vistaglass-calendar.ts';

const seasonLabels = { peak: 'Peak season (April–November)', offPeak: 'Off-peak (December–March)' };
const dayLabels = { weekday: 'Monday–Thursday', fridaySunday: 'Friday or Sunday', saturday: 'Saturday' };
const OPTIONS = [
  ['mocktails', 'Mocktail service'],
  ['bonusDay', 'Bonus estate day'],
  ['tourIncentive', 'Conditional $500 tour incentive'],
  ['payInFull', 'Conditional $500 check payment in full'],
] as const;

function whenLabel(x: ProposalInputs) {
  return x.eventDate ? classifyEventDate(x.eventDate).label : dayLabels[x.day] + ' · ' + seasonLabels[x.season];
}

function SavingsLedger({ q }: { q: Proposal }) {
  if (!q.alternatives?.length || q.low === undefined) return null;
  const rows = [
    { label: 'Planned date', detail: 'As configured', low: q.low, high: q.high ?? q.low, saving: 0, current: true },
    ...q.alternatives.map((a) => ({ ...a, current: false })),
  ];
  const max = Math.max(...rows.map((r) => r.high));

  return (
    <section aria-labelledby="vg-savings" className="atelier-sheet p-6">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <h2 id="vg-savings" className="atelier-heading text-lg font-medium">What a different date saves</h2>
        <span className="atelier-badge">Same guest count</span>
      </div>
      <ul className="mt-4 space-y-4">
        {rows.map((r) => (
          <li key={r.label} className="border-b border-border/50 pb-3 last:border-b-0 last:pb-0">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
              <div className="min-w-0">
                <span className={'text-sm sm:text-base font-medium ' + (r.current ? 'text-primary' : 'text-foreground')}>
                  {r.label}
                </span>
                <span className="block text-xs sm:text-sm text-muted-foreground">{r.detail}</span>
              </div>
              <div className="atelier-num text-right">
                <span className="block text-sm sm:text-base font-medium">
                  {dollars(r.low)}–{dollars(r.high)}
                </span>
                {r.saving > 0 && (
                  <span className="block text-xs font-semibold text-primary uppercase tracking-wider">
                    Save {dollars(r.saving)}
                  </span>
                )}
              </div>
            </div>
            <div className="vg-bar mt-2" data-current={r.current} aria-hidden="true">
              <span style={{ width: `${Math.max(8, (r.high / max) * 100)}%` }} />
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-muted-foreground">
        These dates use the same guests and options. Availability has not been checked.
      </p>
    </section>
  );
}

function ItemizedLedger({ q, x }: { q: Proposal; x: ProposalInputs }) {
  return (
    <div className="space-y-6">
      {/* Line Item Ledger */}
      {q.lines.length > 0 && (
        <section aria-labelledby="vg-ledger" className="atelier-sheet p-6">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 id="vg-ledger" className="atelier-heading text-lg font-medium">Estimate breakdown</h2>
            <span className="atelier-badge">{PACKAGE_LABELS[x.package]}</span>
          </div>

          <dl className="mt-2 text-sm sm:text-base divide-y divide-border">
            {q.lines.map((l) => (
              <div key={l.label} className="atelier-ledger-row">
                <dt className="text-foreground/90 font-normal pr-4">{l.label}</dt>
                <dd className="atelier-num text-right font-medium">
                  {dollars(l.cents)}
                  {l.high !== undefined && (
                    <span className="block text-xs text-muted-foreground">to {dollars(l.high)}</span>
                  )}
                </dd>
              </div>
            ))}

            {q.low !== undefined && (
              <div className="atelier-ledger-row atelier-ledger-total">
                <dt className="text-foreground font-semibold">
                  {x.package === 'momentum' ? 'Estimated Total' : q.kind === 'reference' ? 'Reference Rate' : x.package === 'estate' ? 'Minimum subtotal' : 'Estimated subtotal'}
                </dt>
                <dd className="atelier-num text-right text-lg sm:text-xl font-semibold text-primary">
                  {dollars(q.low)}
                  {q.high !== undefined && (
                    <span className="block text-sm text-muted-foreground">to {dollars(q.high)}</span>
                  )}
                </dd>
              </div>
            )}
          </dl>
          {q.note && (
            <p className="mt-4 text-xs sm:text-sm leading-relaxed text-muted-foreground border-l-2 border-primary/40 pl-3">
              {q.note}
            </p>
          )}
        </section>
      )}

      {/* Structured Payment Timeline */}
      {q.payments.length > 0 && (
        <section aria-labelledby="vg-pay" className="atelier-sheet p-6">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 id="vg-pay" className="atelier-heading text-lg font-medium">Venue payments</h2>
            <span className="atelier-badge">Venue Schedule</span>
          </div>

          <div className="atelier-timeline mt-4">
            {q.payments.map((n, i) => {
              const label = q.payments.length === 1 ? 'Conditional payment in full' : ['At signing', '12 months before', '60 days before'][i];
              const timing = q.payments.length === 1 ? 'Check payment incentive applied' : ['First venue installment', 'Second venue installment', 'Final venue installment'][i];
              return (
                <div key={i} className="atelier-timeline-step">
                  <div className="atelier-timeline-node">{i + 1}</div>
                  <div className="min-w-0">
                    <p className="text-sm sm:text-base font-medium text-foreground">{label}</p>
                    <p className="text-xs text-muted-foreground">{timing}</p>
                  </div>
                  <div className="atelier-num text-right">
                    <span className="text-sm sm:text-base font-semibold text-foreground">{dollars(n)}</span>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            Illustrative venue payment milestones only; formal calendar dates and binding terms are established in the written agreement.
          </p>
        </section>
      )}

      {/* Specifications Ledger */}
      {(q.bar || q.lodging || q.schedule) && (
        <section aria-labelledby="vg-notes" className="atelier-sheet p-6">
          <h2 id="vg-notes" className="atelier-heading text-lg font-medium border-b border-border pb-3">
            What to plan for
          </h2>
          <div className="mt-4 grid gap-6 sm:grid-cols-2">
            {q.bar && (
              <div>
                <h3 className="atelier-kicker">Bar & Beverage</h3>
                <ul className="mt-2 space-y-1.5 text-xs sm:text-sm leading-relaxed text-muted-foreground">
                  {q.bar.notes.map((n) => (
                    <li key={n}>• {n}</li>
                  ))}
                  <li className="pt-1 text-foreground/80">
                    • Cash bar staffing reference for {x.guests} guests: <span className="atelier-num font-medium text-foreground">{dollars(q.bar.cashBarStaffing)}</span> (not included above; applicability subject to confirmation).
                  </li>
                </ul>
              </div>
            )}
            {q.lodging && (
              <div>
                <h3 className="atelier-kicker">Lodging & Accommodations</h3>
                <p className="mt-2 text-xs sm:text-sm leading-relaxed text-muted-foreground">{q.lodging}</p>
              </div>
            )}
            {q.schedule && (
              <div className="sm:col-span-2 border-t border-border/50 pt-3">
                <h3 className="atelier-kicker">Access & Schedule Timeline</h3>
                <p className="mt-2 text-xs sm:text-sm leading-relaxed text-muted-foreground">{q.schedule}</p>
              </div>
            )}
          </div>
        </section>
      )}

      {q.exclusions.length > 0 && (
        <p className="text-xs leading-relaxed text-muted-foreground">
          <strong className="font-semibold text-foreground uppercase tracking-wider text-[0.7rem]">Not included:</strong>{' '}
          {q.exclusions.join('; ')}.
        </p>
      )}
    </div>
  );
}

function ProposalEditor({
  initial,
  heading,
  summary,
  focus,
}: {
  initial: ProposalInputs;
  heading: string;
  summary: string;
  focus: string;
}) {
  const api = useContext(A2uiSurfaceContext);
  const [draft, setDraft] = useState(initial);
  const [guestsText, setGuestsText] = useState(String(initial.guests));
  const [staged, setStaged] = useState(false);

  const inputs = readInputs({ ...draft, guests: guestsText.trim() ? Number(guestsText) : NaN });
  const q = inputs ? projectProposal(inputs) : null;
  const shown = inputs ?? initial;
  const changed = JSON.stringify(inputs) !== JSON.stringify(readInputs({ ...initial }));

  const patch = (p: Partial<ProposalInputs>) => {
    setDraft((d) => ({ ...d, ...p }));
    setStaged(false);
  };

  const changePackage = (p: PackageId) =>
    patch({
      package: p,
      ...(p === 'momentum' ? {} : { mocktails: false, bonusDay: false, tourIncentive: false, payInFull: false }),
    });

  const setDate = (v: string) => {
    if (!v) {
      setDraft(({ eventDate: _drop, ...d }) => d);
      setStaged(false);
      return;
    }
    if (isEventDate(v)) {
      const d = classifyEventDate(v);
      patch({ eventDate: v, season: d.season, day: d.day });
    }
  };

  const stage = () => {
    if (!inputs || !q || q.kind === 'incomplete' || !api?.addToMessage) return;
    api.addToMessage({
      id: 'vistaglass-proposal-revision',
      label: PACKAGE_LABELS[inputs.package] + ' · ' + inputs.guests + ' guests · ' + whenLabel(inputs),
      instruction: 'Please recalculate this planning scenario with the quote tool: ' + JSON.stringify(inputs),
      context: { proposalInputs: inputs },
    });
    setStaged(true);
  };

  const ok = q && q.kind !== 'incomplete';
  const savingsFirst = focus === 'savings';

  return (
    <section className="atelier-folio mx-auto w-full max-w-container-2xl space-y-8">
      {/* Studio Proposal Folio Header */}
      <header className="border-b border-border pb-6 max-w-[50rem]">
        <div className="flex flex-wrap items-center gap-3 mb-2">
          <p className="atelier-kicker mb-0">Estate Proposal Folio</p>
          <span className="text-muted-foreground text-xs">/</span>
          <span className="atelier-badge atelier-badge-bronze">{PACKAGE_LABELS[shown.package]}</span>
        </div>
        <h1 className="atelier-heading text-3xl sm:text-4xl text-foreground break-words">{changed ? PACKAGE_LABELS[draft.package] + ' estimate' : heading || 'Your estimate'}</h1>
        {!changed && summary && <p className="mt-3 text-base leading-relaxed text-muted-foreground sm:text-lg">{summary}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-foreground/90 font-medium">
          <span className="atelier-num">{shown.guests} Guests</span>
          <span className="text-muted-foreground">·</span>
          <span>{whenLabel(shown)}</span>
        </div>
      </header>

      {/* 3-Column Metric Graticule Band */}
      <div aria-live="polite" aria-atomic="true">
        {!ok ? (
          <p className="atelier-sheet p-6 text-sm text-destructive" role="status">
            {q?.note || 'Enter a whole guest count from 1 to ' + MAX_GUESTS[draft.package] + '.'}
          </p>
        ) : (
          <div className="atelier-metric-band">
            <div className="atelier-metric-cell">
              <dt className="text-xs uppercase tracking-wider text-muted-foreground">
                {q!.kind === 'reference' ? 'Reference Rate' : shown.package === 'momentum' ? 'Estimated Total' : shown.package === 'estate' ? 'Minimum subtotal' : 'Estimated subtotal'}
              </dt>
              <dd className="atelier-num mt-2 text-2xl sm:text-3xl font-medium text-foreground">
                {q!.low !== undefined ? dollars(q!.low) : '—'}
                {q!.high !== undefined && (
                  <span className="block text-sm text-muted-foreground">to {dollars(q!.high)}</span>
                )}
              </dd>
            </div>
            <div className="atelier-metric-cell">
              <dt className="text-xs uppercase tracking-wider text-muted-foreground">{shown.package === 'momentum' ? 'Estimate per guest' : 'Subtotal per guest'}</dt>
              <dd className="atelier-num mt-2 text-2xl font-medium text-foreground">
                {q!.perGuest
                  ? dollars(q!.perGuest[0]) + '–' + dollars(q!.perGuest[1])
                  : q!.low !== undefined && q!.kind === 'estimate'
                  ? dollars(Math.round(q!.low / shown.guests))
                  : '—'}
              </dd>
            </div>
            <div className="atelier-metric-cell">
              <dt className="text-xs uppercase tracking-wider text-muted-foreground">Required Event Insurance</dt>
              <dd className="atelier-num mt-2 text-2xl font-medium text-foreground">
                {q!.insurance ? q!.insurance.map(dollars).join('–') : 'To confirm'}
                <span className="block text-xs text-muted-foreground">Separate $1M policy</span>
              </dd>
            </div>
          </div>
        )}
      </div>

      {/* Asymmetric Folio Layout: Primary Ledger & Scenario Controls */}
      <div className="grid min-w-0 gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-8">
          {ok && savingsFirst && <SavingsLedger q={q!} />}
          {ok && <ItemizedLedger q={q!} x={shown} />}
          {ok && !savingsFirst && <SavingsLedger q={q!} />}
        </div>

        {/* Studio Scenario Adjustment Sidebar */}
        <aside className="atelier-sheet min-w-0 space-y-5 self-start p-6" aria-labelledby="vg-adjust">
          <div className="border-b border-border pb-3">
            <h2 id="vg-adjust" className="atelier-heading text-lg font-medium">Adjust your estimate</h2>
            <p className="mt-1 text-xs text-muted-foreground">Adjust inputs to recalculate ledger live</p>
          </div>

          <label className="grid gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Collection
            <select
              className="atelier-control font-normal"
              value={draft.package}
              onChange={(e) => changePackage(e.target.value as PackageId)}
            >
              {PACKAGES.map((p) => (
                <option key={p} value={p}>
                  {PACKAGE_LABELS[p]}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Guest Count
            <input
              className="atelier-control atelier-num font-normal"
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_GUESTS[draft.package]}
              step={1}
              value={guestsText}
              onChange={(e) => {
                setGuestsText(e.target.value);
                setStaged(false);
              }}
              aria-invalid={!inputs}
            />
          </label>

          <label className="grid gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Exact Calendar Date
            <input
              className="atelier-control font-normal"
              type="date"
              min={new Date().toISOString().slice(0, 10)}
              max="2035-12-31"
              value={draft.eventDate ?? ''}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>

          {draft.eventDate ? (
            <p className="text-xs text-muted-foreground border-l border-primary/50 pl-2">
              {dayLabels[draft.day]} · {seasonLabels[draft.season]}
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <label className="grid gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Season
                <select
                  className="atelier-control font-normal"
                  value={draft.season}
                  onChange={(e) => patch({ season: e.target.value as ProposalInputs['season'] })}
                >
                  <option value="peak">April–November (Peak)</option>
                  <option value="offPeak">December–March (Off-peak)</option>
                </select>
              </label>
              <label className="grid gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Day Category
                <select
                  className="atelier-control font-normal"
                  value={draft.day}
                  onChange={(e) => patch({ day: e.target.value as ProposalInputs['day'] })}
                >
                  <option value="weekday">Monday–Thursday</option>
                  <option value="fridaySunday">Friday or Sunday</option>
                  <option value="saturday">Saturday</option>
                </select>
              </label>
            </div>
          )}

          {draft.package === 'momentum' && (
            <fieldset className="space-y-2 border-t border-border pt-4">
              <legend className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                Optional Provisions & Scenarios
              </legend>
              {OPTIONS.map(([key, label]) => (
                <label key={key} className="flex items-center gap-3 text-xs sm:text-sm cursor-pointer py-1">
                  <input
                    type="checkbox"
                    className="h-4 w-4 shrink-0 rounded border-border accent-primary"
                    checked={draft[key]}
                    onChange={(e) => patch({ [key]: e.target.checked })}
                  />
                  <span className="text-foreground/90">{label}</span>
                </label>
              ))}
            </fieldset>
          )}

          <div className="pt-2">
            <button
              type="button"
              className="atelier-btn-primary w-full"
              disabled={!ok || !changed || !api?.addToMessage}
              onClick={stage}
            >
              Add scenario to my message
            </button>
            <p className="mt-2 text-xs text-muted-foreground" role="status">
              {staged
                ? '✓ Added to your message. Send it to confirm with the concierge.'
                : changed
                ? 'Local calculation preview until sent.'
                : 'Modify any parameter above to evaluate alternatives.'}
            </p>
          </div>
        </aside>
      </div>

      {/* Footer Notes */}
      <footer className="border-t border-border pt-4">
        <p className="text-xs leading-relaxed text-muted-foreground">
          Illustrative planning estimate calculated via standard Vistaglass rate formulas. Figures exclude personal vendors, photography, and third-party event insurance. Realized dates and final contractual rates lock upon formal execution.
        </p>
      </footer>
    </section>
  );
}

export function VistaglassProposal({ node }: A2uiNodeViewProps) {
  const initial = readInputs(node.props);
  if (!initial) {
    return <p role="status" className="atelier-folio text-base text-muted-foreground p-6">Generating estate proposal ledger…</p>;
  }
  return (
    <ProposalEditor
      key={JSON.stringify(initial)}
      initial={initial}
      heading={str(node.props.heading)}
      summary={str(node.props.summary)}
      focus={str(node.props.focus)}
    />
  );
}
