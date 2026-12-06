import { useContext, useState } from 'react';
import type { A2uiNodeViewProps } from '@/app/lib/a2ui/catalog.tsx';
import { A2uiSurfaceContext } from '@/app/lib/a2ui/surface-context.ts';
import { ExploreContent } from '@/app/lib/a2ui/ExploreContent.tsx';
import { str } from '@/app/lib/a2ui/props.ts';
import { compareCollections, readCollectionsScenario, readPackageIds, dollars, type CollectionRow } from '../../../../../shared/vistaglass-proposal.ts';
import { classifyEventDate } from '../../../../../shared/vistaglass-calendar.ts';

const dayLabels = { weekday: 'Monday–Thursday', fridaySunday: 'Friday or Sunday', saturday: 'Saturday' };
const seasonLabels = { peak: 'April–November', offPeak: 'December–March' };

function statusLabel(r: CollectionRow, guests: number): string {
  if (!r.fits) return 'Exceeds capacity (' + guests + ' guests)';
  if (r.kind === 'incomplete') return 'Coordinator confirmation required';
  if (r.id === 'winterReference') return 'Historical reference rate';
  if (r.id === 'estate') return 'Minimum subtotal (12-unit lodging)';
  if (r.id === 'venueOnly') return 'Venue-only subtotal';
  return r.kind === 'reference' ? 'Starting reference rate' : 'Planning estimate';
}

export function VistaglassCollections({ node }: A2uiNodeViewProps) {
  const api = useContext(A2uiSurfaceContext);
  const [staged, setStaged] = useState<string | null>(null);
  const s = readCollectionsScenario(node.props);
  const ids = readPackageIds(node.props.collections);

  if (!s || ids.length < 2) {
    return <p role="status" className="atelier-folio text-base text-muted-foreground p-6">Preparing architectural collection comparison…</p>;
  }

  const rows = compareCollections(s, ids);
  const recommended = str(node.props.recommended);
  const when = s.eventDate ? classifyEventDate(s.eventDate).label : dayLabels[s.day] + ' · ' + seasonLabels[s.season];

  const choose = (r: CollectionRow) => {
    if (!api?.addToMessage) return;
    api.addToMessage({
      id: 'vistaglass-collection-choice',
      label: r.label + ' · ' + s.guests + ' guests',
      instruction: 'Build my proposal with ' + r.label + ' for ' + s.guests + ' guests on ' + when + '.',
      context: { package: r.id, guests: s.guests, eventDate: s.eventDate, season: s.season, day: s.day },
    });
    setStaged(r.id);
  };

  return (
    <section className="atelier-folio mx-auto w-full max-w-container-2xl space-y-8">
      <figure className="ax-banner"><img src="/atelier-assets/wedding-table.webp" alt="Concept study of a dressed reception table"/><figcaption>Collection register &nbsp; / &nbsp; Table study</figcaption></figure>
      <header className="border-b border-border pb-6 max-w-[48rem]">
        <div className="flex flex-wrap items-center gap-3 mb-2">
          <p className="atelier-kicker mb-0">Collections Folio</p>
          <span className="text-muted-foreground text-xs">/</span>
          <p className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">
            <span className="atelier-num">{s.guests}</span> guests · {when}
          </p>
        </div>
        <h1 className="atelier-heading text-3xl sm:text-4xl text-foreground break-words">{str(node.props.heading)}</h1>
        <p className="mt-3 text-base leading-relaxed text-muted-foreground sm:text-lg">{str(node.props.summary)}</p>
      </header>

      {/* Asymmetrical Architectural Comparison Ledger / Folio Sheets */}
      <div className="ax-collection-index grid gap-3">
        {rows.map((r) => {
          const rec = r.id === recommended;
          const priced = r.fits && r.low !== undefined && r.kind !== 'incomplete';
          const isStaged = staged === r.id;

          return (
            <ExploreContent
              key={r.id}
              node={node}
              subject={r.label}
              selection={{ package: r.id, label: r.label, status: statusLabel(r, s.guests), low: r.low, high: r.high }}
              surrounding={{ guests: s.guests, eventDate: s.eventDate, season: s.season, day: s.day }}
              className={
                'atelier-sheet flex flex-col p-6 ' +
                (rec ? 'border-primary ring-1 ring-primary ring-offset-1 ring-offset-background' : '') +
                (r.fits ? '' : ' opacity-75')
              }
            >
              {/* Card Meta & Header */}
              <div className="flex items-start justify-between gap-2">
                <span className={'atelier-badge ' + (rec ? 'atelier-badge-bronze' : '')}>
                  {rec ? 'Recommended · ' : ''}
                  {statusLabel(r, s.guests)}
                </span>
                <span className="text-xs text-muted-foreground uppercase tracking-widest">{r.capacity}</span>
              </div>

              <h2 className="atelier-heading text-xl mt-4 text-foreground">{r.label}</h2>

              {/* Price Block with Tabular Figures */}
              <div className="mt-4 pt-4 border-t border-border">
                <p className="text-xs uppercase tracking-wider text-muted-foreground">Reference Investment</p>
                <div className="mt-1 flex flex-wrap items-baseline gap-2">
                  <span className="atelier-num text-2xl sm:text-3xl font-medium text-foreground">
                    {priced ? (r.kind === 'reference' && r.id === 'elopement' ? 'From ' : '') + dollars(r.low!) : '—'}
                  </span>
                  {priced && r.high !== undefined && (
                    <span className="atelier-num text-sm text-muted-foreground">
                      to {dollars(r.high)}
                    </span>
                  )}
                </div>
              </div>

              {/* Architectural Description */}
              <p className="mt-4 flex-1 text-sm sm:text-base leading-relaxed text-foreground/90">{r.summary}</p>
              
              {r.note && (
                <p className="mt-3 text-xs sm:text-sm leading-relaxed text-muted-foreground border-l-2 border-primary/40 pl-3">
                  {r.note}
                </p>
              )}

              {/* Action */}
              {priced && api?.addToMessage && (
                <div className="mt-6 pt-4 border-t border-border">
                  <button
                    type="button"
                    className={
                      'w-full ' +
                      (rec || isStaged ? 'atelier-btn-primary' : 'atelier-btn-secondary')
                    }
                    aria-pressed={isStaged}
                    onClick={(e) => {
                      e.stopPropagation();
                      choose(r);
                    }}
                  >
                    {isStaged ? '✓ Added to your message' : 'Select for proposal'}
                  </button>
                </div>
              )}
            </ExploreContent>
          );
        })}
      </div>

      {/* Architectural Folio Footer Note */}
      <footer className="border-t border-border pt-4">
        <p className="text-xs leading-relaxed text-muted-foreground">
          All figures are computed via the shared Vistaglass rate primitives. Partial subtotals represent specific scope components and exclude full food, beverage, or lodging taxes unless specified. Realized availability and rates lock upon contract writing.
        </p>
      </footer>
    </section>
  );
}
