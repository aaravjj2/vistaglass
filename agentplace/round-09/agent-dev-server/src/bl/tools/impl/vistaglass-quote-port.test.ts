import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateQuote, QuoteSchema, VistaglassQuoteTool } from './vistaglass-quote.tool.ts';
import { projectProposal } from '../../../../../shared/vistaglass-proposal.ts';

const momentum140 = { package: 'momentum', guests: 140 } as const;
const TODAY = '2026-06-01';
test('exact-date quote derives categories and matches the shared projection exactly', async () => {
  const r = JSON.parse((await new VistaglassQuoteTool(() => TODAY).execute({ ...momentum140, eventDate: '2026-10-17' })).output as string);
  assert.equal(r.status, 'planning_estimate');
  assert.deepEqual([r.inputs.season, r.inputs.day, r.inputs.eventDate], ['peak', 'saturday', '2026-10-17']);
  assert.equal(r.dateLabel, 'Saturday, October 17, 2026');
  assert.deepEqual([r.quote.low, r.quote.high], [3436520, 3453264]);
  assert.deepEqual(r.quote.alternatives.map((a: { saving: number }) => a.saving), [108800, 174800]);
  assert.deepEqual(r.quote.insurance, [20000, 25000]);
  assert.deepEqual(r.quote, JSON.parse(JSON.stringify(projectProposal(r.inputs))), 'no second pricing engine');
});
test('the date wins over conflicting categories, and the adjustment is reported', () => {
  const r = calculateQuote({ ...momentum140, eventDate: '2027-01-16', season: 'peak', day: 'saturday' }, TODAY);
  assert.equal(r.status, 'planning_estimate');
  assert.ok('adjustment' in r && /January 16, 2027/.test(String(r.adjustment)));
  assert.ok('quote' in r && r.quote.low === 3261720);
});
test('weekday dates, impossible dates and missing schedules never produce a price', () => {
  assert.equal(calculateQuote({ ...momentum140, eventDate: '2026-10-14' }, TODAY).status, 'needs_confirmation');
  assert.throws(() => QuoteSchema.parse({ ...momentum140, eventDate: '2026-02-30' }));
  assert.equal(calculateQuote({ ...momentum140 }, TODAY).status, 'needs_confirmation');
  assert.equal(calculateQuote({ package: 'venueOnly', guests: 225, eventDate: '2027-02-13' }, TODAY).status, 'planning_estimate');
});
test('a date that has already passed is never quoted silently', () => {
  const r = calculateQuote({ ...momentum140, eventDate: '2026-10-17' }, '2026-12-05');
  assert.equal(r.status, 'date_passed');
  assert.ok(!('quote' in r));
  assert.match(String(r.message), /already passed/);
  assert.deepEqual('suggestions' in r && r.suggestions, ['Sunday, October 17, 2027', 'Saturday, October 16, 2027'], 'weekday labels are computed, never guessed');
  assert.equal(calculateQuote({ ...momentum140, eventDate: '2026-12-05' }, '2026-12-05').status, 'planning_estimate', 'today is still quotable');
});
