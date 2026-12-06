import { z } from 'zod';
import { ToolModel, type ToolExecuteResult } from '../../agent/agent-library.ts';
import { PACKAGES, projectProposal, resolveSchedule, type ProposalInputs } from '../../../../../shared/vistaglass-proposal.ts';
import { isEventDate, classifyEventDate, shiftDate } from '../../../../../shared/vistaglass-calendar.ts';

// One pricing engine: this tool only validates, resolves an exact date and delegates to the
// shared projection that the proposal surface and channel fallbacks also use.
export const QuoteSchema = z.object({
  package: z.enum(PACKAGES),
  eventDate: z.string().refine(isEventDate, 'Use a real calendar date in YYYY-MM-DD form between 2024 and 2035.').optional()
    .describe('Exact wedding date (YYYY-MM-DD) when the visitor named one. Season and day are derived from it and override season/day.'),
  season: z.enum(['peak','offPeak']).optional().describe('Required without eventDate. Peak is April–November.'),
  day: z.enum(['weekday','fridaySunday','saturday']).optional().describe('Required without eventDate. weekday is Monday–Thursday.'),
  guests: z.number().int().min(1).max(225),
  mocktails: z.boolean().default(false).describe('Include the Momentum mocktail option'),
  bonusDay: z.boolean().default(false).describe('Include the Momentum bonus day'),
  tourIncentive: z.boolean().default(false).describe('Model the conditional $500 tour incentive, not a confirmed entitlement'),
  payInFull: z.boolean().default(false).describe('Model the conditional pay-in-full check incentive and replace installments'),
}).strict();
type QuoteInput = z.input<typeof QuoteSchema>;

const STATUS = { estimate: 'planning_estimate', reference: 'reference_only', incomplete: 'needs_confirmation' } as const;
const DISCLAIMER = 'Illustrative planning estimate based on supplied reference rates, not a binding contract or confirmed availability. Rates and terms lock at contract writing. Event insurance is separate.';
const utcToday = () => new Date().toISOString().slice(0, 10);

/** Correctly labelled future candidates for a past date: the same calendar date and the nearest same weekday in the next upcoming year. */
function nextYearSuggestions(iso: string, today: string): string[] {
  const [y, md] = [Number(iso.slice(0, 4)), iso.slice(4)];
  for (let year = y + 1; year <= 2035; year++) {
    const same = year + md;
    if (!isEventDate(same) || same < today) continue;
    const weekday = classifyEventDate(iso).weekday;
    const delta = ((weekday - classifyEventDate(same).weekday + 10) % 7) - 3; // nearest same weekday, -3..+3
    const out = [classifyEventDate(same).label];
    if (delta !== 0) { const near = shiftDate(same, delta); if (near >= today) out.push(classifyEventDate(near).label); }
    return out;
  }
  return [];
}

export function calculateQuote(input: QuoteInput, today: string = utcToday()) {
  const x = QuoteSchema.parse(input);
  let schedule: ReturnType<typeof resolveSchedule>;
  try { schedule = resolveSchedule(x); }
  catch (e) { if (e instanceof RangeError) return { status: STATUS.incomplete, message: e.message, disclaimer: DISCLAIMER }; throw e; }
  // A wedding date that has already passed is almost always a wrong year; never quote it silently.
  if (schedule.eventDate && schedule.eventDate < today) return { status: 'date_passed', message: schedule.dateLabel + ' has already passed (today is ' + today + '). Confirm the intended date or year with the visitor before quoting.', suggestions: nextYearSuggestions(schedule.eventDate, today), disclaimer: DISCLAIMER };
  const inputs: ProposalInputs = { package: x.package, season: schedule.season, day: schedule.day, guests: x.guests, mocktails: x.mocktails, bonusDay: x.bonusDay, tourIncentive: x.tourIncentive, payInFull: x.payInFull, ...(schedule.eventDate ? { eventDate: schedule.eventDate } : {}) };
  const quote = projectProposal(inputs);
  if (quote.kind === 'incomplete') return { status: STATUS.incomplete, message: quote.note, inputs, disclaimer: DISCLAIMER };
  return {
    status: STATUS[quote.kind], inputs, dateLabel: schedule.dateLabel,
    ...(x.eventDate && (x.season || x.day) && (x.season !== schedule.season || x.day !== schedule.day) ? { adjustment: 'Season and day were derived from the exact date ' + schedule.dateLabel + '.' } : {}),
    quote, currency: 'USD', unit: 'cents', disclaimer: DISCLAIMER,
    render: 'Pass these exact inputs (including eventDate when present) to VistaglassProposal.',
  };
}

export class VistaglassQuoteTool extends ToolModel<QuoteInput> {
  private readonly today: () => string;
  constructor(today: () => string = utcToday) {
    super({name:'CalculateVistaglassQuote', description:'Compute a Vistaglass planning estimate for one collection using exact integer-cent reference rates. Accepts an exact date (preferred when the visitor names one) or a season and day category. Call for every quote, revision and savings question; never infer or invent totals. A date_passed result means the date is in the past: confirm the intended year with the visitor instead of quoting. The result does not confirm availability or incentive eligibility.', parametersSchema:QuoteSchema, toolType:'function', isStrict:false, isStreaming:false, skipOffload:true});
    this.today = today;
  }
  async execute(input: QuoteInput): Promise<ToolExecuteResult> {
    const result = calculateQuote(input, this.today());
    console.info('[vistaglass-quote]', JSON.stringify({ package: input.package, hasDate: !!input.eventDate, guests: input.guests, status: result.status }));
    return {output:JSON.stringify(result)};
  }
}
