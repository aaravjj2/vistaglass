import { useContext, useState } from 'react';
import type { A2uiNodeViewProps } from '@/app/lib/a2ui/catalog.tsx';
import { A2uiSurfaceContext } from '@/app/lib/a2ui/surface-context.ts';
import { str, num } from '@/app/lib/a2ui/props.ts';
import { PACKAGES, PACKAGE_LABELS } from '../../../../../shared/vistaglass-proposal.ts';
import { TOUR_PATHS, TOUR_LABELS, validateTourDraft, tourBrief, COORDINATOR_PROMPTS, hasQuestion, toggleQuestion, type TourDraft } from '../../../../../shared/vistaglass-tour.ts';
import { estateAsset, ASSET_CAPTION } from '../../../../../shared/vistaglass-assets.ts';

const PATH_NOTES = { inPerson: 'Walk the pavilion, hall and Canopy Village with a coordinator.', virtual: 'A guided video walkthrough from wherever you are.', discovery: 'A conversation about your plans before choosing a visit.' };

function TourEditor({ initial, heading, message, review }: { review:boolean; initial: TourDraft; heading: string; message: string }) {
  const api = useContext(A2uiSurfaceContext);
  const [editing,edit]=useState(false);
  const [draft, setDraft] = useState(initial);
  const [staged, setStaged] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const errors = validateTourDraft(draft);
  const patch = (p: Partial<TourDraft>) => { setDraft(d => ({ ...d, ...p })); setStaged(false); };
  const stage = () => {
    setAttempted(true);
    if (errors.length || !api?.addToMessage) return;
    api.addToMessage({ id: 'vistaglass-tour-draft', label: TOUR_LABELS[draft.path] + ' · draft only', instruction: 'Review this draft and prepare a coordinator checklist. Do not send or book anything.\n' + tourBrief(draft), context: { draftOnly: true, path: draft.path, target: draft.target, guests: Number(draft.guests), package: draft.package, slot: draft.slot, questions: draft.questions } });
    setStaged(true);
  };
  const image = estateAsset('evening') ?? estateAsset('exterior');
  return (
    <section className="vg mx-auto w-full max-w-container-2xl space-y-8">
      {image && <figure className="relative overflow-hidden rounded-md"><img src={image.url} alt={image.alt} className="aspect-[21/8] w-full object-cover" decoding="async" /><figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent px-4 pb-3 pt-8 text-sm text-white/80">{ASSET_CAPTION}</figcaption></figure>}
      <header className="max-w-[44rem]">
        <p className="vg-kicker mb-3">{review ? 'Visit notes · Private working copy' : 'Private visit · Draft only'}</p>
        <h1 className="text-3xl leading-tight sm:text-4xl break-words">{heading}</h1>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">{message}</p>
        <p className="mt-4 inline-block rounded-md border border-border px-3 py-1.5 text-base">Not sent to staff · No reservation · No contact details needed</p>
      </header>
      {review && !editing ? <section className="atelier-folio border-y border-border py-6"><p className="atelier-kicker">Prepared for your conversation</p><h2 className="atelier-heading text-2xl">{TOUR_LABELS[draft.path]}</h2><dl className="my-4">{[['Wedding target',draft.target],['Guest count',draft.guests],['Collection',draft.package==='undecided'?'Undecided':PACKAGE_LABELS[draft.package]],['Preferred visit time',draft.slot]].map(([k,v])=><div key={k} className="atelier-ledger-row"><dt>{k}</dt><dd>{v||'Still open'}</dd></div>)}</dl><h3 className="atelier-heading text-xl">Questions to take with you</h3><p className="mt-2 whitespace-pre-line break-words">{draft.questions||'No questions added yet.'}</p><button type="button" className="atelier-btn-secondary mt-5" onClick={()=>edit(true)}>Edit visit notes</button></section> : <div className="grid gap-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-5">
          <fieldset className="grid gap-3">
            <legend className="mb-3 text-xl">Choose your visit</legend>
            {TOUR_PATHS.map(p => (
              <label key={p} data-selected={draft.path === p} className="vg-panel vg-row flex cursor-pointer items-start gap-3 p-4 data-[selected=true]:border-primary data-[selected=true]:ring-1 data-[selected=true]:ring-primary">
                <input type="radio" name="vista-tour-path" checked={draft.path === p} onChange={() => patch({ path: p })} className="mt-1 h-5 w-5 shrink-0 accent-primary" />
                <span className="min-w-0"><span className="block font-medium">{TOUR_LABELS[p]}</span><span className="block text-base leading-relaxed text-muted-foreground">{PATH_NOTES[p]}</span></span>
              </label>
            ))}
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-2 text-base font-medium">Wedding date or month<input className="vg-control" value={draft.target} maxLength={120} onChange={e => patch({ target: e.target.value })} placeholder="e.g. October 2027" /></label>
            <label className="grid gap-2 text-base font-medium">Estimated guests<input className="vg-control vg-num" type="number" inputMode="numeric" min={1} max={draft.package === 'micro' ? 50 : 225} step={1} value={draft.guests} onChange={e => patch({ guests: e.target.value })} /></label>
            <label className="grid gap-2 text-base font-medium">Collection<select className="vg-control" value={draft.package} onChange={e => patch({ package: e.target.value as TourDraft['package'] })}><option value="undecided">Undecided</option>{PACKAGES.map(p => <option key={p} value={p}>{PACKAGE_LABELS[p]}</option>)}</select></label>
            <label className="grid gap-2 text-base font-medium">Preferred visit time<input className="vg-control" value={draft.slot} maxLength={120} onChange={e => patch({ slot: e.target.value })} placeholder="e.g. Saturday afternoon, flexible" /></label>
          </div>
          <label className="grid gap-2 text-base font-medium">Questions for the coordinator<textarea className="vg-control resize-y" rows={3} maxLength={1500} value={draft.questions} onChange={e => patch({ questions: e.target.value })} placeholder="Lodging, catering, accessibility…" /></label>
          <fieldset className="grid gap-2">
            <legend className="mb-1 text-base font-medium">Worth asking the coordinator</legend>
            <div role="group" aria-label="Worth asking the coordinator" className="grid gap-2 sm:grid-cols-2">
              {COORDINATOR_PROMPTS.map(prompt => {
                const checked = hasQuestion(draft.questions, prompt);
                return (
                  <label key={prompt} data-checked={checked} className="vg-panel vg-row flex min-h-11 cursor-pointer items-center gap-3 px-4 py-2.5 data-[checked=true]:border-primary data-[checked=true]:ring-1 data-[checked=true]:ring-primary">
                    <input type="checkbox" checked={checked} onChange={() => patch({ questions: toggleQuestion(draft.questions, prompt) })} className="h-5 w-5 shrink-0 accent-primary" />
                    <span className="min-w-0 text-base">{prompt}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
          <button type="button" disabled={!api?.addToMessage} onClick={stage} className="vg-primary w-full sm:w-auto">Add draft to my message</button>
          <p role="status" className="text-base text-muted-foreground">{staged ? 'Draft added to your message. Send it to review with me. Nothing is booked or transmitted.' : attempted && errors.length ? errors.join(' ') : 'You can also tell me any of these details in the conversation.'}</p>
        </div>
        <aside className="vg-panel min-w-0 self-start p-5">
          <p className="vg-kicker">Your draft</p>
          <h2 className="mt-2 text-xl">{TOUR_LABELS[draft.path]}</h2>
          <dl className="mt-4 text-base">
            {[['Wedding target', draft.target], ['Guests', draft.guests], ['Collection', draft.package === 'undecided' ? 'Undecided' : PACKAGE_LABELS[draft.package]], ['Preferred time', draft.slot]].map(([k, v]) => (
              <div key={k} className="border-b border-border py-3"><dt className="text-muted-foreground">{k}</dt><dd className="mt-1 break-words">{v || 'Not supplied'}</dd></div>
            ))}
          </dl>

        </aside>
      </div>}
    </section>
  );
}

export function VistaglassTour({ node }: A2uiNodeViewProps) {
  const p = node.props;
  const path = TOUR_PATHS.find(t => t === p.path) ?? 'inPerson';
  const pack = PACKAGES.find(t => t === p.package) ?? 'undecided';
  const initial: TourDraft = { path, target: str(p.target), guests: num(p.guests)?.toString() ?? '', package: pack, slot: str(p.slot), questions: str(p.questions) };
  return <TourEditor review={p.mode==='review'} key={JSON.stringify([initial,p.mode])} initial={initial} heading={str(p.heading)} message={str(p.message)} />;
}
