// Anonymized owner-supplied reference information; not verified inventory or availability.
export const ESTATE_TOPICS=['proposal','collections','estate','spaces','weekend','lodging','tour'] as const;
export type EstateTopic=typeof ESTATE_TOPICS[number];
export const TOPICS:Record<EstateTopic,{label:string;description:string;request:string}>={
 proposal:{label:'Shape your wedding',description:'Tell me your date and guest count for an itemized planning estimate.',request:'Help me shape a wedding proposal.'},
 collections:{label:'Compare the collections',description:'From an intimate ceremony to a full estate weekend.',request:'Help me compare the six wedding collections.'},
 spaces:{label:'Explore the estate',description:'Ceremony, reception and lakeside gathering spaces.',request:'Show me the estate spaces and their planning considerations.'},
 estate:{label:'Explore the estate',description:'Ceremony, reception and lakeside gathering spaces.',request:'Show me the estate spaces and their planning considerations.'},
 weekend:{label:'Make a weekend of it',description:'The three-day experience, from welcome dinner to farewell brunch.',request:'Explain the three-day estate weekend.'},
 lodging:{label:'Stay overnight',description:'Canopy Village bungalows, treehouses and the honeymoon retreat.',request:'Tell me about lodging at Canopy Village.'},
 tour:{label:'Prepare a private tour',description:'Draft an in-person visit, virtual tour or discovery call.',request:'Help me prepare a tour request, without making a booking.'},
};
export const SPACES=[
 {id:'pavilion',label:'Glass Pavilion',category:'Ceremony',detail:'Indoor ceremony and rain-backup option.'},
 {id:'hall',label:'Lakeside Hall',category:'Reception',detail:'Reception space for the estate celebration; specific layout and availability require confirmation.'},
 {id:'patio',label:'Horizon Edge Patio',category:'Outdoors',detail:'Lakeside outdoor gathering space; weather and use restrictions need review.'},
 {id:'lounge',label:'Mezzanine Lounge',category:'Gathering',detail:'Reference capacity: 50 guests.'},
 {id:'village',label:'Canopy Village',category:'Overnight',detail:'15 units: eight bungalows and seven treehouses. Reference lodging capacity 38–46, up to 50 maximum.'},
 {id:'honeymoon',label:'Cedar Ridge Honeymoon Treehouse',category:'Overnight',detail:'Included in the three-day Signature Estate reference offering; availability unconfirmed.'},
] as const;
export const WEEKEND=[
 {day:'Day one',time:'12 pm–9 pm',detail:'Welcome or rehearsal dinner and early vendor/decor access.'},
 {day:'Day two',time:'8 am–11:59 pm',detail:'Wedding day; confirm the actual music, bar and breakdown deadlines.'},
 {day:'Day three',time:'8 am–3 pm',detail:'Farewell brunch and departure.'},
] as const;
export const LODGING=[
 {id:'village',label:'Canopy Village',detail:'15 units: eight bungalows and seven treehouses, sleeping about 38–46 guests and up to 50.'},
 {id:'honeymoon',label:'Cedar Ridge Honeymoon Treehouse',detail:'Included with the 3-Day Signature Estate; availability unconfirmed.'},
 {id:'block',label:'Estate lodging block',detail:'The 3-Day Signature Estate requires at least 12 units for two nights. Lodging tax is additional.'},
 {id:'rates',label:'Other stays',detail:'Nightly rates outside the Signature Estate are not in the supplied reference rates; a coordinator can confirm them.'},
] as const;
export function isEstateTopic(v:unknown):v is EstateTopic{return ESTATE_TOPICS.some(t=>t===v);}
