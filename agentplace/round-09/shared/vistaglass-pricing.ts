// Vistaglass anonymized PRD planning rates; not verified current offers.
// All amounts are integer USD cents. No booking or external side effects.
export type Season = 'peak' | 'offPeak';
export type Day = 'weekday' | 'fridaySunday' | 'saturday';
const assertGuests = (n: number, max = 225) => {
  if (!Number.isInteger(n) || n < 1 || n > max) throw new RangeError('Guest count outside supported capacity');
};
export function seasonForMonth(month: number): Season {
  if (!Number.isInteger(month) || month < 1 || month > 12) throw new RangeError('Invalid month');
  return month >= 4 && month <= 11 ? 'peak' : 'offPeak';
}
export function installments(cents: number): [number, number, number] {
  if (!Number.isSafeInteger(cents) || cents < 0) throw new RangeError('Invalid amount');
  const first = Math.round(cents / 3);
  return [first, first, cents - 2 * first];
}
export function momentum(input: { season: Season; day: Exclude<Day,'weekday'>; guests: number; mocktails?: boolean; bonusDay?: boolean; tourIncentive?: boolean; payInFull?: boolean }) {
  assertGuests(input.guests);
  const rates = { peak: { fridaySunday: 1900000, saturday: 2008800 }, offPeak: { fridaySunday: 1696000, saturday: 1834000 } };
  const venueBase = rates[input.season]?.[input.day];
  if (!Number.isSafeInteger(venueBase)) throw new RangeError('Unsupported Momentum date');
  const incentives = (Number(!!input.tourIncentive) + Number(!!input.payInFull)) * 50000;
  const bonus = input.bonusDay ? 335600 : 0;
  const venueNet = venueBase - incentives + bonus;
  const fb = input.guests * (input.mocktails ? 10000 : 8000);
  const service = fb / 5;
  const taxLow = Math.floor((fb * 7475 + 50000) / 100000);
  const taxHigh = Math.floor(((fb + service) * 7475 + 50000) / 100000);
  const low = venueNet + fb + service + taxLow;
  const high = venueNet + fb + service + taxHigh;
  return { venueBase, incentives, bonus, venueNet, fb, service, taxLow, taxHigh, low, high,
    perGuestLow: Math.round(low / input.guests), perGuestHigh: Math.round(high / input.guests),
    payments: input.payInFull ? [venueNet] : installments(venueNet),
    insurance: [20000,25000], incentiveConditional: !!input.tourIncentive || !!input.payInFull };
}
export function venueOnly(season: Season, day: Day, guests: number) {
  assertGuests(guests);
  const rates = {peak:{weekday:799800,fridaySunday:1199800,saturday:1386000},offPeak:{weekday:719800,fridaySunday:1079800,saturday:1247400}};
  const amount = rates[season]?.[day];
  if (!Number.isSafeInteger(amount)) throw new RangeError('Unsupported date');
  return amount;
}
export function micro(guests: number) { assertGuests(guests, 50); return 1160250 + Math.max(0,guests-20)*5000; }
export function estateMinimum(season: Season) {
  if (season !== 'peak' && season !== 'offPeak') throw new RangeError('Invalid season');
  const venue = season === 'peak' ? 2446080 : 2200000;
  const lodging = season === 'peak' ? 900000 : 810000;
  return {venue,lodging,cleaning:102000,minimumSubtotal:venue+lodging+102000, payments:installments(venue), excludes:['lodging tax','food and beverage','event insurance']};
}
export function winterReference(day: Exclude<Day,'weekday'>) {
  if (day !== 'saturday' && day !== 'fridaySunday') throw new RangeError('Unsupported winter promo day');
  return { referenceRate:day==='saturday'?1058400:948000, eligibility:'historical reference only; future-year eligibility unconfirmed' };
}
export function cashBar(guests: number) { assertGuests(guests); return Math.ceil(guests/75)*30000; }
