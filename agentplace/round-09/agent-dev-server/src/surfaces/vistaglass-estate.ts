import type { ComponentContract } from '../../vendor/agentplace-a2ui/contract-schema.ts';
import { ESTATE_TOPICS, TOPICS, SPACES, WEEKEND, LODGING, isEstateTopic } from '../../../shared/vistaglass-estate.ts';
export const VISTAGLASS_ESTATE:ComponentContract={
 component:'VistaglassEstate',
 purpose:'The estate itself. arrival: the Through the Glass opening (lakeside exterior framed in architectural glass; the visitor can step through to the ceremony aisle and back) with conversational starting points. spaces: ceremony, reception and gathering spaces. weekend: the three-day timeline. lodging: Canopy Village and the honeymoon treehouse with lodging rules. The renderer owns the reference facts and imagery. No live availability or booking.',
 props:{
  heading:{type:'string',required:true,description:'Natural, inviting heading for the visitor’s current intent. Short; not a slogan.'},
  message:{type:'string',required:true,description:'Concise, grounded welcome or answer in your own voice. Do not repeat the displayed facts or claim availability.'},
  view:{type:'string',required:true,enum:['arrival','spaces','weekend','lodging'],description:'arrival for opening, spaces for venue exploration, weekend for the three-day timeline, lodging for overnight stays.'},
  nextTopics:{type:'array',required:true,description:'One to four distinct topic ids, exactly from: proposal, collections, estate, weekend, lodging, tour. The renderer supplies their labels.',items:{type:'string',enum:[...ESTATE_TOPICS],description:'One of: proposal, collections, estate, weekend, lodging, tour.'}},
 },
 actions:{exploreEstate:{context:{topic:{type:'string',required:true,enum:[...ESTATE_TOPICS],description:'The chosen conversational direction.'}}}},
 validateProps:p=>Array.isArray(p.nextTopics)&&p.nextTopics.length>=1&&p.nextTopics.length<=4&&p.nextTopics.every(isEstateTopic)&&new Set(p.nextTopics).size===p.nextTopics.length?[]:['nextTopics must be one to four distinct ids from: '+ESTATE_TOPICS.join(', ')+' (ids, not labels).'],
 fallbackTemplate:p=>[String(p.heading),String(p.message),...(p.view==='spaces'?SPACES.map(s=>s.label+': '+s.detail):p.view==='weekend'?WEEKEND.map(d=>d.day+' ('+d.time+'): '+d.detail):p.view==='lodging'?LODGING.map(l=>l.label+': '+l.detail):[]),...(Array.isArray(p.nextTopics)?p.nextTopics.filter(isEstateTopic).map(t=>TOPICS[t].label):[]),'Illustrative estate concept; availability unconfirmed.'].join('\n'),
};
