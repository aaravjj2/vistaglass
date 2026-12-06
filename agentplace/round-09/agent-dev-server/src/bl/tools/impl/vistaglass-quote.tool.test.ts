import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateQuote, QuoteSchema, VistaglassQuoteTool } from './vistaglass-quote.tool.ts';

const base = {package:'momentum',season:'peak',day:'saturday',guests:140,mocktails:false,bonusDay:false,tourIncentive:false,payInFull:false} as const;
test('quote tool returns authoritative cents', async () => {
  const result = await new VistaglassQuoteTool().execute(base);
  const q = JSON.parse(result.output as string);
  assert.equal(q.status,'planning_estimate');
  assert.equal(q.quote.low,3436520);
  assert.equal(q.quote.high,3453264);
  assert.equal(q.unit,'cents');
});
test('Friday revision and pay-in-full',()=>{
  const q = calculateQuote({...base,day:'fridaySunday',tourIncentive:true,payInFull:true});
  assert.equal(q.status,'planning_estimate');
  assert.ok('quote' in q && q.quote);
  assert.deepEqual((q.quote as {payments:number[]}).payments,[1800000]);
});
test('capacity, unsupported options and historical promotions',()=>{
  assert.throws(()=>QuoteSchema.parse({...base,guests:226}));
  assert.throws(()=>QuoteSchema.parse({...base,confirmed:true}));
  assert.equal(calculateQuote({...base,package:'micro',guests:55}).status,'needs_confirmation');
  assert.equal(calculateQuote({...base,day:'weekday'}).status,'needs_confirmation');
  assert.equal(calculateQuote({...base,package:'venueOnly',mocktails:true}).status,'needs_confirmation');
  assert.equal(calculateQuote({...base,package:'winterReference',season:'offPeak'}).status,'reference_only');
});
