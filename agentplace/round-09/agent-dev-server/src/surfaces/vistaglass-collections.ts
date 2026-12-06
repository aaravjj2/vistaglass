import type { ComponentContract } from '../../vendor/agentplace-a2ui/contract-schema.ts';
import { PACKAGES, compareCollections, dollars, readCollectionsScenario, readPackageIds as ids, type PackageId } from '../../../shared/vistaglass-proposal.ts';

export const VISTAGLASS_COLLECTIONS:ComponentContract={
 component:'VistaglassCollections',
 purpose:'Compare Vistaglass wedding collections side by side for the visitor’s guest count and date. The renderer computes each figure with the same deterministic engine as CalculateVistaglassQuote and marks capacity limits, reference-only and historical rates. Use when the visitor wants to compare packages or is unsure which fits. Choosing a collection stages it in the composer; it is not a booking.',
 props:{
  heading:{type:'string',required:true,description:'Short heading about the comparison for this visitor.'},
  summary:{type:'string',required:true,description:'Your recommendation and the trade-off that matters most for this visitor, stated directly in one to three sentences (not a description of what the comparison will show). Note that Venue-Only and 3-Day Estate figures are partial subtotals when comparing them with Momentum. No invented prices.'},
  guests:{type:'number',required:true,description:'Visitor’s integer guest count, 1–225. Ask or use a stated estimate; do not invent one.'},
  eventDate:{type:'string',description:'Exact YYYY-MM-DD date when known. Season and day are derived from it.'},
  season:{type:'string',enum:['peak','offPeak'],description:'Required when eventDate is omitted.'},
  day:{type:'string',enum:['weekday','fridaySunday','saturday'],description:'Required when eventDate is omitted.'},
  collections:{type:'array',required:true,description:'Two to six distinct collection ids in display order, exactly from: elopement, micro, venueOnly, winterReference, momentum, estate. Include all six for an open comparison.',items:{type:'string',enum:[...PACKAGES],description:'One of: elopement, micro, venueOnly, winterReference, momentum, estate.'}},
  recommended:{type:'string',enum:[...PACKAGES],description:'Optional collection you recommend for this visitor; must be in collections.'},
 },
 validateProps:p=>{const e:string[]=[];if(!readCollectionsScenario(p))e.push('Supply guests 1–225 and either a valid eventDate or season and day.');const c=ids(p.collections);if(c.length<2||c.length>6||new Set(c).size!==c.length||c.length!==(Array.isArray(p.collections)?p.collections.length:0))e.push('collections must be two to six distinct ids from: '+PACKAGES.join(', ')+'.');if(p.recommended!==undefined&&!c.includes(p.recommended as PackageId))e.push('recommended must be one of collections.');return e;},
 fallbackTemplate:p=>{const s=readCollectionsScenario(p);if(!s)return String(p.heading);return [String(p.heading),String(p.summary),...compareCollections(s,ids(p.collections)).map(r=>r.label+': '+(r.fits&&r.low!==undefined?(r.kind==='reference'?'reference ':'')+dollars(r.low)+(r.high!==undefined?'–'+dollars(r.high):''):r.note)+' · '+r.capacity),'Illustrative reference rates; availability unconfirmed.'].join('\n');},
};
