import {PACKAGES,PACKAGE_LABELS,type PackageId} from './vistaglass-proposal.ts';
export const TOUR_PATHS=['inPerson','virtual','discovery'] as const;
export type TourPath=typeof TOUR_PATHS[number];
export const TOUR_LABELS:Record<TourPath,string>={inPerson:'In-person estate tour',virtual:'Virtual estate tour',discovery:'1-on-1 discovery call'};
export interface TourDraft {path:TourPath;target:string;guests:string;package:PackageId|'undecided';slot:string;questions:string}
export function validateTourDraft(d:TourDraft):string[]{
 const errors:string[]=[];
 if(!TOUR_PATHS.includes(d.path))errors.push('Select a tour format.');
 if(d.target.length>120||d.slot.length>120||d.questions.length>1500)errors.push('Please shorten the planning details.');
 if(!d.target.trim())errors.push('Enter your target wedding date or approximate month.');
 if(!d.slot.trim())errors.push('Enter your preferred tour time or say you are flexible.');
 if(!['undecided',...PACKAGES].includes(d.package))errors.push('Select a supported collection.');
 if(!/^\d+$/.test(d.guests.trim())||Number(d.guests)<1||Number(d.guests)>(d.package==='micro'?50:225))errors.push('Enter a valid whole guest count for the selected collection.');
 return errors;
}
export function tourBrief(d:TourDraft):string{
 if(validateTourDraft(d).length)throw new RangeError('Incomplete tour draft');
 return ['DRAFT ONLY — not sent, reserved or confirmed',TOUR_LABELS[d.path],'Wedding target: '+d.target.trim(),'Estimated guests: '+Number(d.guests),'Collection: '+(d.package==='undecided'?'Undecided':PACKAGE_LABELS[d.package]),'Preferred appointment: '+d.slot.trim(),...(d.questions.trim()?['Questions: '+d.questions.trim()]:[]),'Coordinator must verify actual availability, pricing and any requested exceptions.'].join('\n');
}
/** Canonical coordinator prompts offered as an interactive checklist. Wording mirrors the
 *  existing "worth asking" guidance; this list invents no new facts, pricing or schedules. */
export const COORDINATOR_PROMPTS=['Actual date availability','The weather backup plan','Catering or bar approvals','The lodging block','Payment terms','Insurance'] as const;
function splitQuestions(current:string):string[]{return current.split(',').map(s=>s.trim()).filter(Boolean);}
/** Whether a coordinator prompt is already present in the free-text questions field. */
export function hasQuestion(current:string,prompt:string):boolean{return splitQuestions(current).includes(prompt);}
/** Add or remove a coordinator prompt from the free-text questions field, comma-joined. */
export function toggleQuestion(current:string,prompt:string):string{
 const items=splitQuestions(current);
 const idx=items.indexOf(prompt);
 if(idx>=0)items.splice(idx,1);else items.push(prompt);
 return items.join(', ');
}
