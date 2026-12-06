import type {ComponentContract} from '../../vendor/agentplace-a2ui/contract-schema.ts';
import {TOUR_PATHS,TOUR_LABELS} from '../../../shared/vistaglass-tour.ts';
import {PACKAGES} from '../../../shared/vistaglass-proposal.ts';
export const VISTAGLASS_TOUR:ComponentContract={
 component:'VistaglassTour',
 purpose:'Prepare an editable tour or discovery-call draft, not a booking or staff submission. Prefill only visitor-provided facts. No calendar, CRM or email integration is connected.',
 props:{
 mode:{type:'string',enum:['prepare','review'],description:'Use review for the response to a staged tour draft. It displays the prepared visit notes, coordinator questions and an edit action.'},
 heading:{type:'string',required:true,description:'Concise heading for the tour preparation.'},
 message:{type:'string',required:true,description:'Explain the next useful planning step without asserting real booking or submission.'},
 path:{type:'string',enum:[...TOUR_PATHS],description:'Visitor-selected tour format when known.'},
 target:{type:'string',description:'The wedding date or month the visitor already gave anywhere in this conversation (carry it forward, e.g. from an earlier estimate); omit only if never stated.'},
 guests:{type:'number',description:'The latest guest count the visitor gave anywhere in this conversation; omit only if never stated.'},
 package:{type:'string',enum:['undecided',...PACKAGES],description:'The collection currently being discussed or estimated in this conversation, or undecided.'},
 slot:{type:'string',description:'Visitor-supplied preferred tour time, not verified availability.'},
 questions:{type:'string',description:'Visitor-provided outstanding questions.'}
 },
 validateProps:p=>p.guests!==undefined&&(typeof p.guests!=='number'||!Number.isInteger(p.guests)||p.guests<1||p.guests>225)?['Invalid guest count.']:[],
 fallbackTemplate:p=>[String(p.heading),String(p.message),p.path&&TOUR_PATHS.includes(p.path as typeof TOUR_PATHS[number])?TOUR_LABELS[p.path as typeof TOUR_PATHS[number]]:'Choose in-person, virtual or discovery call.',p.target?'Wedding target: '+p.target:'',p.guests?'Guests: '+p.guests:'',p.slot?'Preferred time: '+p.slot:'','Draft only. No request has been sent and no booking is confirmed.'].filter(Boolean).join('\n')
};
