import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classifyEventDate, isEventDate, shiftDate } from './vistaglass-calendar.ts';
import { projectProposal, readInputs, compareCollections, resolveSchedule, PACKAGES } from './vistaglass-proposal.ts';

const base = { package: 'momentum', season: 'peak', day: 'saturday', guests: 140, mocktails: false, bonusDay: false, tourIncentive: false, payInFull: false } as const;

test('exact dates map to the supplied season and day categories', () => {
  assert.deepEqual([classifyEventDate('2026-10-17').season, classifyEventDate('2026-10-17').day], ['peak', 'saturday']);
  assert.equal(classifyEventDate('2026-10-17').label, 'Saturday, October 17, 2026');
  assert.equal(classifyEventDate('2026-10-16').day, 'fridaySunday');
  assert.equal(classifyEventDate('2026-10-18').day, 'fridaySunday');
  assert.equal(classifyEventDate('2026-10-14').day, 'weekday');
  assert.equal(classifyEventDate('2027-01-16').season, 'offPeak');
  assert.equal(classifyEventDate('2026-11-30').season, 'peak');
  assert.equal(classifyEventDate('2026-12-01').season, 'offPeak');
  for (const bad of ['2026-02-30', '2026-13-01', '17/10/2026', '', '2040-06-01']) assert.equal(isEventDate(bad), false, bad);
  assert.equal(shiftDate('2026-12-31', 1), '2027-01-01');
});

test('flagship 140-guest peak Saturday from an exact date keeps every validated figure', () => {
  const q = projectProposal({ ...base, eventDate: '2026-10-17' });
  assert.deepEqual([q.low, q.high], [3436520, 3453264]);
  assert.deepEqual(q.insurance, [20000, 25000]);
  assert.deepEqual(q.alternatives?.map(a => a.saving), [108800, 174800]);
  assert.match(q.alternatives![0].detail, /Friday, October 16 or Sunday, October 18/);
  assert.deepEqual(q.perGuest, [24547, 24666]);
  assert.equal(q.lines.reduce((n, l) => n + l.cents, 0), q.low);
  assert.equal(q.lines.reduce((n, l) => n + (l.high ?? l.cents), 0), q.high);
  assert.ok(q.lines.some(l => /7\.475%/.test(l.label) && l.high !== undefined && l.high > l.cents), 'tax range stays transparent');
  assert.equal(q.bar?.cashBarStaffing, 60000);
  assert.match(q.lodging ?? '', /not in the supplied reference rates/);
});

test('an exact date must agree with its categories', () => {
  assert.equal(readInputs({ ...base, eventDate: '2027-01-16' }), null);
  assert.ok(readInputs({ ...base, season: 'offPeak', eventDate: '2027-01-16' }));
  assert.deepEqual(resolveSchedule({ season: 'peak', day: 'weekday', eventDate: '2027-01-16' }).season, 'offPeak');
  assert.throws(() => resolveSchedule({ season: 'peak' }));
});

test('collections comparison uses the same projection and capacity rules', () => {
  const rows = compareCollections({ guests: 140, season: 'peak', day: 'saturday', eventDate: '2026-10-17' });
  assert.deepEqual(rows.map(r => r.id), [...PACKAGES]);
  const by = Object.fromEntries(rows.map(r => [r.id, r]));
  assert.deepEqual([by.momentum.low, by.momentum.high], [3436520, 3453264]);
  assert.equal(by.micro.fits, false);
  assert.equal(by.micro.kind, 'incomplete');
  assert.equal(by.winterReference.kind, 'incomplete', 'historical winter rate never applies to a peak date');
  assert.equal(by.elopement.kind, 'reference');
  assert.equal(by.estate.low, 3448080);
  assert.match(projectProposal({ ...base, package: 'estate' }).schedule ?? '', /11:59 pm/);
  const winter = compareCollections({ guests: 140, season: 'offPeak', day: 'saturday' }, ['winterReference']);
  assert.equal(winter[0].kind, 'reference');
  assert.match(winter[0].note, /not a confirmed future offer/);
});
