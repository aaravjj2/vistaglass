// The single Vistaglass planning projection. The quote tool, every surface and the
// channel fallbacks call this module; rates live only in vistaglass-pricing.ts.
import { momentum, venueOnly, micro, estateMinimum, winterReference, cashBar, type Season, type Day } from './vistaglass-pricing.ts';
import { classifyEventDate, isEventDate, shiftDate } from './vistaglass-calendar.ts';
import { WEEKEND } from './vistaglass-estate.ts';

export const PACKAGES = ['elopement','micro','venueOnly','winterReference','momentum','estate'] as const;
export type PackageId = typeof PACKAGES[number];
export const PACKAGE_LABELS:Record<PackageId,string>={elopement:'Elopement',micro:'Micro-Wedding',venueOnly:'Single-Day Venue-Only',winterReference:'Winter Promo (historical)',momentum:'Momentum Almost All-Inclusive',estate:'3-Day Signature Estate'};
export const MAX_GUESTS:Record<PackageId,number>={elopement:225,micro:50,venueOnly:225,winterReference:225,momentum:225,estate:225};

/** Supplied reference facts for each collection. Nothing here is a verified current offer. */
export const COLLECTION_FACTS:Record<PackageId,{summary:string;capacity:string}>={
 elopement:{summary:'An intimate ceremony with a published starting rate. Guest limits and inclusions need coordinator confirmation.',capacity:'Guest limit unconfirmed'},
 micro:{summary:'A small wedding priced for 20 guests, plus $50.00 for each additional guest. Photography and a custom bar are separate.',capacity:'Up to 50 guests'},
 venueOnly:{summary:'One day of estate venue rental. Food, beverage and other services are arranged separately.',capacity:'Up to 225 guests'},
 winterReference:{summary:'Historical 2026 off-peak venue-only rates, shown for reference. Not a confirmed future offer.',capacity:'Up to 225 guests'},
 momentum:{summary:'Venue, culinary and bar (beer, wine and seltzer) and service in one estimate, on a Friday, Saturday or Sunday.',capacity:'Up to 225 guests'},
 estate:{summary:'A three-day estate weekend with a minimum Canopy Village lodging block and the Cedar Ridge Honeymoon Treehouse.',capacity:'Wedding up to 225 · lodging up to 50'},
};

export interface ProposalInputs {package:PackageId;season:Season;day:Day;guests:number;mocktails:boolean;bonusDay:boolean;tourIncentive:boolean;payInFull:boolean;eventDate?:string}
export type Line={label:string;cents:number;high?:number};
export interface Alternative {label:string;saving:number;low:number;high:number;detail:string}
export interface Proposal {
 kind:'estimate'|'reference'|'incomplete';low?:number;high?:number;lines:Line[];payments:number[];insurance?:[number,number];exclusions:string[];note:string;
 alternatives?:Alternative[];perGuest?:[number,number];dateLabel?:string;
 bar?:{notes:string[];cashBarStaffing:number};lodging?:string;schedule?:string;
}
export const dollars=(n:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n/100);

export function readInputs(p:Record<string,unknown>):ProposalInputs|null {
  if(!PACKAGES.some(x=>x===p.package)||!['peak','offPeak'].some(x=>x===p.season)||!['weekday','fridaySunday','saturday'].some(x=>x===p.day)||typeof p.guests!=='number'||!Number.isInteger(p.guests)||p.guests<1||p.guests>225)return null;
  if(['mocktails','bonusDay','tourIncentive','payInFull'].some(k=>typeof p[k]!=='boolean'))return null;
  const x={package:p.package,season:p.season,day:p.day,guests:p.guests,mocktails:p.mocktails,bonusDay:p.bonusDay,tourIncentive:p.tourIncentive,payInFull:p.payInFull} as ProposalInputs;
  if(p.eventDate!==undefined&&p.eventDate!==null&&p.eventDate!==''){
   if(!isEventDate(p.eventDate))return null;
   const d=classifyEventDate(p.eventDate);
   if(d.season!==x.season||d.day!==x.day)return null; // an exact date must agree with its categories
   x.eventDate=p.eventDate;
  }
  return x;
}

/** Resolve season and day from an exact date when supplied; the date always wins. */
export function resolveSchedule(x:{season?:Season|null;day?:Day|null;eventDate?:string|null}):{season:Season;day:Day;eventDate?:string;dateLabel?:string}{
 if(x.eventDate){const d=classifyEventDate(x.eventDate);return {season:d.season,day:d.day,eventDate:d.iso,dateLabel:d.label};}
 if(!x.season||!x.day)throw new RangeError('Share an exact date, or a season and day category.');
 return {season:x.season,day:x.day};
}

const monthDay=(iso:string)=>new Intl.DateTimeFormat('en-US',{weekday:'long',month:'long',day:'numeric',timeZone:'UTC'}).format(new Date(iso+'T00:00:00Z'));

function momentumAlternatives(x:ProposalInputs&{day:'fridaySunday'|'saturday'},low:number):Alternative[]{
 const out:Alternative[]=[];
 if(x.day==='saturday'){
  const f=momentum({...x,day:'fridaySunday'});
  out.push({label:'Friday or Sunday, same season',saving:low-f.low,low:f.low,high:f.high,detail:x.eventDate?'Same weekend: '+monthDay(shiftDate(x.eventDate,-1))+' or '+monthDay(shiftDate(x.eventDate,1)):'Friday/Sunday reference rate in the same season'});
 }
 if(x.season==='peak'){
  const o=momentum({...x,season:'offPeak'});
  out.push({label:'Off-peak, same day',saving:low-o.low,low:o.low,high:o.high,detail:(x.day==='saturday'?'A Saturday':'A Friday or Sunday')+' from December to March'});
 }
 return out.filter(a=>a.saving>0);
}

const LODGING_NOT_SUPPLIED='Canopy Village has 15 units (8 bungalows, 7 treehouses) for about 38–46 guests, up to 50. Nightly lodging rates outside the 3-Day Signature Estate are not in the supplied reference rates.';

export function projectProposal(x:ProposalInputs):Proposal{
 const base={lines:[],payments:[],exclusions:[]} as Pick<Proposal,'lines'|'payments'|'exclusions'>;
 const incomplete=(note:string):Proposal=>({...base,kind:'incomplete',note});
 if(!readInputs({...x}))return incomplete('Choose a valid date or season and day, and a guest count from 1 to 225.');
 const dateLabel=x.eventDate?classifyEventDate(x.eventDate).label:undefined;
 if(x.package!=='momentum'&&(x.mocktails||x.bonusDay||x.tourIncentive||x.payInFull))return incomplete('These options require coordinator confirmation for this package.');
 try {
  if(x.package==='momentum'){
   if(x.day==='weekday')return incomplete('Momentum is priced for Friday, Saturday or Sunday. Monday–Thursday pricing is not supplied.');
   const y={...x,day:x.day};
   const q=momentum(y);
   return {kind:'estimate',low:q.low,high:q.high,dateLabel,perGuest:[q.perGuestLow,q.perGuestHigh],
    lines:[{label:'Venue base',cents:q.venueBase},...(q.incentives?[{label:'Conditional incentives',cents:-q.incentives}]:[]),...(q.bonus?[{label:'Bonus day',cents:q.bonus}]:[]),{label:x.mocktails?'Culinary & bar + mocktails':'Culinary & bar',cents:q.fb},{label:'Service charge (20%)',cents:q.service},{label:'F&B tax (7.475%, two bases)',cents:q.taxLow,high:q.taxHigh}],
    payments:q.payments,insurance:[20000,25000],alternatives:momentumAlternatives(y,q.low),
    bar:{notes:['Beer, wine and seltzer are included. Hard liquor is not.',x.mocktails?'Mocktail service is modeled at $100.00 per guest for culinary & bar.':'Adding mocktail service raises culinary & bar from $80.00 to $100.00 per guest.','A custom bar or outside catering needs management confirmation.'],cashBarStaffing:cashBar(x.guests)},
    lodging:LODGING_NOT_SUPPLIED,
    exclusions:['Photography, attire, fresh florals, hair and makeup','Event insurance','Overnight lodging'],note:'Tax range reflects unresolved service-charge tax treatment. Incentives are conditional; availability and current rates are not confirmed.'};
  }
  if(x.package==='micro'){const n=micro(x.guests);return {...base,kind:'estimate',low:n,dateLabel,lines:[{label:'Micro-Wedding package',cents:n}],insurance:[15000,20000],lodging:LODGING_NOT_SUPPLIED,exclusions:['Photography','Custom bar','Event insurance'],note:'Reference package estimate; inclusions and availability require confirmation.'};}
  if(x.package==='venueOnly'){const n=venueOnly(x.season,x.day,x.guests);return {...base,kind:'estimate',low:n,dateLabel,lines:[{label:'Venue rental',cents:n}],insurance:[20000,25000],bar:{notes:['Food and beverage are arranged separately.'],cashBarStaffing:cashBar(x.guests)},lodging:LODGING_NOT_SUPPLIED,exclusions:['Food and beverage','Event insurance'],note:'Venue-only subtotal, not a complete wedding budget.'};}
  if(x.package==='estate'){const q=estateMinimum(x.season);return {...base,kind:'estimate',low:q.minimumSubtotal,dateLabel,lines:[{label:'Venue',cents:q.venue},{label:'Minimum lodging block',cents:q.lodging},{label:'Minimum cleaning',cents:q.cleaning}],payments:q.payments,insurance:[20000,35000],
   lodging:'Minimum 12 Canopy Village units for two nights, plus the Cedar Ridge Honeymoon Treehouse. Canopy Village sleeps about 38–46 guests, up to 50. Lodging tax is additional.',
   schedule:'Reference weekend: '+WEEKEND.map(d=>d.day+' '+d.time).join(' · ')+'. Music, bar and breakdown deadlines need confirmation.',
   exclusions:q.excludes,note:'Minimum subtotal; lodging tax and food and beverage are additional.'};}
  if(x.package==='winterReference'){if(x.season!=='offPeak'||x.day==='weekday')return incomplete('Historical winter rates apply only to an off-peak Friday/Sunday or Saturday.');const q=winterReference(x.day);return {...base,kind:'reference',low:q.referenceRate,dateLabel,note:'Historical 2026 reference only; not a confirmed future offer.',exclusions:['Food and beverage','Event insurance']};}
  return {...base,kind:'reference',low:190500,dateLabel,note:'Starting price only. Guest limits, inclusions and availability need coordinator confirmation.',exclusions:['Lodging and other unconfirmed inclusions']};
 }catch(e){return incomplete(e instanceof RangeError?e.message:'Unable to calculate this scenario.');}
}

export type Scenario={guests:number;season:Season;day:Day;eventDate?:string};
/** Read a comparison scenario: guests plus an exact date (preferred) or season and day. */
export function readCollectionsScenario(p:Record<string,unknown>):Scenario|null{
 if(typeof p.guests!=='number'||!Number.isInteger(p.guests)||p.guests<1||p.guests>225)return null;
 if(p.eventDate!==undefined&&p.eventDate!==null&&p.eventDate!==''){if(!isEventDate(p.eventDate))return null;const d=classifyEventDate(p.eventDate);return {guests:p.guests,season:d.season,day:d.day,eventDate:d.iso};}
 if(!['peak','offPeak'].some(s=>s===p.season)||!['weekday','fridaySunday','saturday'].some(s=>s===p.day))return null;
 return {guests:p.guests,season:p.season as Season,day:p.day as Day};
}
export const readPackageIds=(v:unknown):PackageId[]=>Array.isArray(v)?v.filter((x):x is PackageId=>PACKAGES.some(p=>p===x)):[];

export interface CollectionRow {id:PackageId;label:string;kind:Proposal['kind'];low?:number;high?:number;note:string;fits:boolean;capacity:string;summary:string}
/** Compare every requested collection for one guest count and date with the same projection. */
export function compareCollections(s:{guests:number;season:Season;day:Day;eventDate?:string},ids:readonly PackageId[]=PACKAGES):CollectionRow[]{
 return ids.map(id=>{
  const q=projectProposal({package:id,season:s.season,day:s.day,guests:s.guests,eventDate:s.eventDate,mocktails:false,bonusDay:false,tourIncentive:false,payInFull:false});
  const fits=s.guests<=MAX_GUESTS[id];
  return {id,label:PACKAGE_LABELS[id],kind:q.kind,low:q.low,high:q.high,note:fits?q.note:PACKAGE_LABELS[id]+' is limited to '+MAX_GUESTS[id]+' guests.',fits,capacity:COLLECTION_FACTS[id].capacity,summary:COLLECTION_FACTS[id].summary};
 });
}
