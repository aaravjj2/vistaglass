import { useState } from 'react';
import type { A2uiNodeViewProps } from '@/app/lib/a2ui/catalog.tsx';
import { useSurfaceAction } from '@/app/lib/a2ui/surface-context.ts';
import { ExploreContent } from '@/app/lib/a2ui/ExploreContent.tsx';
import { str, arr } from '@/app/lib/a2ui/props.ts';
import { ArrowRight } from 'lucide-react';
import { TOPICS, SPACES, WEEKEND, LODGING, isEstateTopic, type EstateTopic } from '../../../../../shared/vistaglass-estate.ts';
import { estateAsset, SPACE_ASSET, ASSET_CAPTION } from '../../../../../shared/vistaglass-assets.ts';
import { estateMinimum } from '../../../../../shared/vistaglass-pricing.ts';
import { dollars } from '../../../../../shared/vistaglass-proposal.ts';

import AtelierExhibit from "./AtelierExhibit.tsx";

function Topics({ topics }: { topics: EstateTopic[] }) {
  const dispatch = useSurfaceAction();
  if (!topics.length) return null;
  return (
    <div role="group" aria-label="Planning directions" className="grid gap-x-6 sm:grid-cols-2">
      {topics.map(t => (
        <button key={t} type="button" disabled={!dispatch} onClick={() => dispatch?.('exploreEstate', { topic: t }, TOPICS[t].request)}
          className="vg-row group flex w-full min-w-0 items-start gap-3 border-b border-border px-2 py-4 text-left">
          <span className="min-w-0 flex-1"><span className="block text-lg font-medium">{TOPICS[t].label}</span><span className="mt-1 block text-base leading-relaxed text-muted-foreground">{TOPICS[t].description}</span></span>
          <ArrowRight className="mt-1 h-5 w-5 shrink-0 text-primary transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}

function Figure({ role, className }: { role: Parameters<typeof estateAsset>[0]; className: string }) {
  const a = estateAsset(role);
  return a ? <img src={a.url} alt={a.alt} loading="lazy" decoding="async" className={className} /> : null;
}

export function VistaglassEstate({ node }: A2uiNodeViewProps) {
  const p = node.props;
  const view = str(p.view);
  const topics = arr(p.nextTopics).filter(isEstateTopic);
  const arrival = view === 'arrival';
  return (
    <section className="vg mx-auto w-full max-w-container-2xl space-y-8">
      {arrival && <AtelierExhibit />}
      <header className={arrival ? 'grid gap-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-end' : ''}>
        <div className="min-w-0 max-w-[40rem]">
          <p className="vg-kicker mb-3">Private planning atelier</p>
          <h1 className="text-3xl leading-tight sm:text-4xl break-words">{str(p.heading)}</h1>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">{str(p.message)}</p>
        </div>
        {arrival && (
          <dl className="flex gap-8 border-t border-border pt-4 md:border-l md:border-t-0 md:pl-6 md:pt-0">
            <div><dt className="text-base text-muted-foreground">Wedding capacity</dt><dd className="vg-num mt-1 text-2xl">225 guests</dd></div>
            <div><dt className="text-base text-muted-foreground">Overnight</dt><dd className="vg-num mt-1 text-2xl">15 units</dd></div>
          </dl>
        )}
      </header>

      {view === 'spaces' && (
        <div className="ax-space-index"><figure><img src="/atelier-assets/estate-hero.webp" alt="Concept study of the glass estate approach"/><figcaption>Plate 05 · Arrival court / concept study</figcaption></figure>
          {SPACES.map(s => (
            <ExploreContent key={s.id} node={node} subject={s.label} selection={{ space: s.id, label: s.label, detail: s.detail }} className="ax-index-row">
              
              <div className="p-5"><p className="vg-kicker">{s.category}</p><h2 className="mt-2 text-xl">{s.label}</h2><p className="mt-2 text-base leading-relaxed text-muted-foreground">{s.detail}</p></div>
            </ExploreContent>
          ))}
        </div>
      )}

      {view === 'weekend' && (
        <ol className="grid gap-4 md:grid-cols-3">
          {WEEKEND.map(d => (
            <li key={d.day} className="vg-panel p-5"><p className="vg-kicker">{d.day}</p><p className="vg-num mt-3 text-2xl">{d.time}</p><p className="mt-2 text-base leading-relaxed text-muted-foreground">{d.detail}</p></li>
          ))}
        </ol>
      )}

      {view === 'lodging' && <Lodging node={node} />}

      {topics.length > 0 && <div><p className="vg-kicker mb-2">{arrival ? 'Where would you like to begin?' : 'Continue planning'}</p><Topics topics={topics} /></div>}
      {!arrival && <p className="text-sm text-muted-foreground">Reference information for an illustrative estate concept. Availability is not confirmed.</p>}
    </section>
  );
}

function Lodging({ node }: { node: A2uiNodeViewProps["node"] }) {
  const peak = estateMinimum('peak');
  const off = estateMinimum('offPeak');
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div className="grid gap-4 sm:grid-cols-2">
        {LODGING.map(l => (
          <ExploreContent key={l.id} node={node} subject={l.label} selection={{ lodging: l.id, label: l.label, detail: l.detail }} className="vg-panel overflow-hidden">
            {(l.id === 'village' || l.id === 'honeymoon') && <Figure role={l.id} className="aspect-[4/3] w-full object-cover" />}
            <div className="p-5"><h2 className="text-xl">{l.label}</h2><p className="mt-2 text-base leading-relaxed text-muted-foreground">{l.detail}</p></div>
          </ExploreContent>
        ))}
      </div>
      <aside className="vg-panel p-5">
        <p className="vg-kicker">3-Day Signature Estate minimums</p>
        <dl className="mt-4 text-base">
          {[['Lodging block, 12 units × 2 nights', peak.lodging, off.lodging], ['Minimum cleaning', peak.cleaning, off.cleaning]].map(([label, p, o]) => (
            <div key={label as string} className="border-t border-border py-3">
              <dt>{label}</dt>
              <dd className="mt-2 grid grid-cols-2 gap-3">
                <span><span className="block text-sm text-muted-foreground">April–November</span><span className="vg-num">{dollars(p as number)}</span></span>
                <span><span className="block text-sm text-muted-foreground">December–March</span><span className="vg-num">{dollars(o as number)}</span></span>
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">Lodging tax is additional. Nightly rates for other collections are not in the supplied reference rates.</p>
      </aside>
    </div>
  );
}
