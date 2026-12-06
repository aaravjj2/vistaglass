import type { ComponentContract } from '../../vendor/agentplace-a2ui/contract-schema.ts';
import { readInputs, projectProposal, dollars, PACKAGES, PACKAGE_LABELS } from '../../../shared/vistaglass-proposal.ts';
export const VISTAGLASS_PROPOSAL:ComponentContract={
 component:'VistaglassProposal',
 purpose:'The visitor’s living wedding proposal: an interactive deterministic Vistaglass estimate after CalculateVistaglassQuote returned a result. Shows the total range, per-guest figures, itemized ledger with both tax bounds, savings alternatives with exact nearby dates, payments, bar and lodging notes and separate insurance. Pass the exact validated inputs from the tool result, never model-authored prices. Reuse the same surfaceId for revisions of the same proposal. The visitor can adjust locally and stage a revision to the composer; this is not a booking or persisted quote.',
 props:{
  heading:{type:'string',required:true,description:'Short, natural heading about this visitor’s wedding (not a slogan).'},
  summary:{type:'string',required:true,description:'One or two sentences of grounded advice: what changed, what matters, or what to consider next. No model-calculated prices.'},
  package:{type:'string',required:true,enum:[...PACKAGES],description:'Exact package from the quote tool inputs.'},
  eventDate:{type:'string',description:'Exact YYYY-MM-DD date from the quote tool inputs when present; omit otherwise.'},
  season:{type:'string',required:true,enum:['peak','offPeak'],description:'Exact validated season from the quote tool inputs.'},
  day:{type:'string',required:true,enum:['weekday','fridaySunday','saturday'],description:'Exact validated day category from the quote tool inputs.'},
  guests:{type:'number',required:true,description:'Integer visitor guest count between 1 and 225.'},
  mocktails:{type:'boolean',required:true,description:'Exact mocktail scenario input.'},
  bonusDay:{type:'boolean',required:true,description:'Exact bonus day scenario input.'},
  tourIncentive:{type:'boolean',required:true,description:'Conditional tour savings scenario; not an entitlement.'},
  payInFull:{type:'boolean',required:true,description:'Conditional pay-in-full scenario; not payment authorization.'},
  focus:{type:'string',enum:['overview','savings'],description:'overview (default) leads with the full ledger; savings leads with the date comparison when the visitor asked how to save.'},
 },
 validateProps:p=>readInputs(p)?[]:['Invalid proposal inputs: use the exact inputs returned by CalculateVistaglassQuote (eventDate must agree with season and day).'],
 fallbackTemplate:p=>{const x=readInputs(p);if(!x)return 'No valid estimate.';const q=projectProposal(x);return [String(p.heading),PACKAGE_LABELS[x.package]+' · '+x.guests+' guests'+(q.dateLabel?' · '+q.dateLabel:''),q.low===undefined?'No complete estimate':dollars(q.low)+(q.high!==undefined?'–'+dollars(q.high):''),...q.lines.map(l=>l.label+': '+dollars(l.cents)+(l.high!==undefined?'–'+dollars(l.high):'')),...(q.alternatives??[]).map(a=>a.label+': save '+dollars(a.saving)+' ('+a.detail+')'),q.note,q.insurance?'Separate insurance: '+q.insurance.map(dollars).join('–'):'',q.exclusions.length?'Excluded: '+q.exclusions.join('; '):'','Illustrative estimate; no availability or booking confirmed.'].filter(Boolean).join('\n');}
};
