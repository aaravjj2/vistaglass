import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import type {
  PackageDefinition,
  QuoteLine,
  QuoteRequest,
  QuoteResult,
} from "@vistaglass/domain";
import { ApiError, fetchCatalog, fetchQuote, type CatalogResponse } from "../api.js";
import { ArrowIcon } from "../components/Brand.js";
import { EstateImage } from "../components/EstateImage.js";
import { SiteFooter } from "../components/SiteFooter.js";
import { SiteHeader } from "../components/SiteHeader.js";
import { formatDate, formatDateShort, formatMoney, formatMoneyRange } from "../format.js";
import { parseProposalQuery, tourHref } from "../query.js";

const FLAGSHIP: QuoteRequest = {
  packageId: "momentum",
  eventDate: "2027-10-16",
  guestCount: 140,
};

const MAX_CAPACITY = 225;

function alternativeDate(iso: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  const weekday = date.getUTCDay();
  if (weekday === 6) date.setUTCDate(date.getUTCDate() - 1);
  else if (weekday === 5) date.setUTCDate(date.getUTCDate() + 1);
  else if (weekday === 0) date.setUTCDate(date.getUTCDate() + 6);
  else date.setUTCDate(date.getUTCDate() + (6 - weekday));
  return date.toISOString().slice(0, 10);
}

function packageFor(
  catalog: CatalogResponse | null,
  id: QuoteRequest["packageId"],
): PackageDefinition | undefined {
  return catalog?.packages.find((pkg) => pkg.id === id);
}

function quoteText(quote: QuoteResult): string {
  const lines = quote.lines.map((line) => {
    const amount =
      line.amountCents !== undefined
        ? ` — ${formatMoney(line.amountCents)}`
        : line.lowCents !== undefined && line.highCents !== undefined
          ? ` — ${formatMoneyRange(line.lowCents, line.highCents)}`
          : "";
    return `${line.label}${amount}`;
  });
  return [
    "Vistaglass Lakeside Estates — planning estimate",
    `${quote.packageName}`,
    `${formatDate(quote.eventDate)} · ${quote.guestCount} guests`,
    "",
    ...lines,
    "",
    `All-in estimate: ${formatMoneyRange(quote.totalLowCents, quote.totalHighCents)}`,
    `Per guest: ${formatMoneyRange(quote.perGuestLowCents, quote.perGuestHighCents)}`,
    "",
    "Planning estimate only; not a binding contract. Rates lock when a contract is written. $1M event insurance is separate.",
    `Pricing version: ${quote.pricingVersion}`,
  ].join("\n");
}

function offPeakDate(iso: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const source = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(source.getTime())) return null;
  const base = new Date("2028-02-12T00:00:00Z");
  const shift = source.getUTCDay() - base.getUTCDay();
  base.setUTCDate(base.getUTCDate() + shift);
  return base.toISOString().slice(0, 10);
}

/* The weekend around the chosen date: Fri/Sat/Sun of that week, plus the chosen day if it is Mon–Thu. */
function stripDatesFor(iso: string): string[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return [];
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return [];
  const weekday = date.getUTCDay();
  const offsetToFriday = weekday === 5 ? 0 : weekday === 6 ? -1 : weekday === 0 ? -2 : 5 - weekday;
  const friday = new Date(date);
  friday.setUTCDate(friday.getUTCDate() + offsetToFriday);
  const days = [0, 1, 2].map((step) => {
    const day = new Date(friday);
    day.setUTCDate(day.getUTCDate() + step);
    return day.toISOString().slice(0, 10);
  });
  return days.includes(iso) ? days : [iso, ...days];
}

const weekdayShort = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" });
const monthShort = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });

function dayParts(iso: string) {
  const date = new Date(`${iso}T00:00:00Z`);
  return {
    weekday: weekdayShort.format(date),
    day: date.getUTCDate(),
    month: monthShort.format(date),
  };
}

type Moment = "estate" | "evening" | "stay" | "close" | "outside";

function momentFor(line: QuoteLine): Moment {
  if (line.category === "note") return "outside";
  if (line.category === "lodging" || line.id.includes("cleaning") || line.id.includes("room")) {
    return "stay";
  }
  if (
    line.category === "catering" ||
    line.category === "service" ||
    line.category === "tax" ||
    line.id.includes("bar")
  ) {
    return "evening";
  }
  if (line.id === "bonus-day") return "close";
  return "estate";
}

function LineRow({ line }: { line: QuoteLine }) {
  return (
    <li
      className={`dl-line ${line.tone === "credit" ? "dl-line--credit" : ""} ${
        line.tone === "muted" ? "dl-line--muted" : ""
      }`}
    >
      <span className="dl-line__label">
        {line.label}
        {line.note && <small>{line.note}</small>}
      </span>
      <span className="dl-line__amount">
        {line.amountCents !== undefined && formatMoney(line.amountCents)}
        {line.amountCents === undefined &&
          line.lowCents !== undefined &&
          line.highCents !== undefined &&
          formatMoneyRange(line.lowCents, line.highCents)}
      </span>
    </li>
  );
}

export function ProposalPage() {
  const location = useLocation();
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [form, setForm] = useState<QuoteRequest>(() => ({
    ...FLAGSHIP,
    ...parseProposalQuery(location.search),
  }));
  const [quote, setQuote] = useState<QuoteResult | null>(null);
  const [comparison, setComparison] = useState<QuoteResult | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<number | null>(null);
  const [dayQuotes, setDayQuotes] = useState<Record<string, QuoteResult>>({});

  const selectedPackage = packageFor(catalog, form.packageId);
  const capabilities = selectedPackage?.capabilities;
  const guestMax =
    form.packageId === "micro_wedding" ? 50 : (catalog?.maxEventCapacity ?? MAX_CAPACITY);
  const formKey = JSON.stringify(form);

  useEffect(() => {
    const seed = parseProposalQuery(location.search);
    if (seed) setForm((current) => ({ ...current, ...seed }));
  }, [location.search]);

  useEffect(() => {
    const controller = new AbortController();
    fetchCatalog(controller.signal)
      .then(setCatalog)
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setCatalogError(
          error instanceof Error ? error.message : "The estate catalogue could not be loaded.",
        );
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      setQuoteError(null);

      const primary = fetchQuote(form, controller.signal)
        .then((result) => {
          if (controller.signal.aborted) return;
          setQuote(result);
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          if (error instanceof DOMException && error.name === "AbortError") return;
          setQuote(null);
          setComparison(null);
          setQuoteError(
            error instanceof ApiError
              ? error.message
              : "The proposal service could not calculate that revision.",
          );
          return;
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });

      const compareDate = alternativeDate(form.eventDate);
      const comparisonPromise =
        capabilities?.dayRates && compareDate && compareDate !== form.eventDate
          ? fetchQuote({ ...form, eventDate: compareDate }, controller.signal)
              .then((result) => {
                if (!controller.signal.aborted) setComparison(result);
              })
              .catch(() => {
                if (!controller.signal.aborted) setComparison(null);
              })
          : Promise.resolve(setComparison(null));

      void Promise.allSettled([primary, comparisonPromise]);
    }, 140);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [formKey, capabilities?.dayRates]);

  const stripDates = useMemo(() => stripDatesFor(form.eventDate), [form.eventDate]);

  /* Price the neighbouring days through the same quote endpoint, so each date shows a real delta. */
  useEffect(() => {
    if (!capabilities?.dayRates) {
      setDayQuotes({});
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      const others = stripDates.filter((date) => date !== form.eventDate);
      void Promise.allSettled(
        others.map((date) =>
          fetchQuote({ ...form, eventDate: date }, controller.signal).then(
            (result) => [date, result] as const,
          ),
        ),
      ).then((results) => {
        if (controller.signal.aborted) return;
        const next: Record<string, QuoteResult> = {};
        for (const result of results) {
          if (result.status === "fulfilled") next[result.value[0]] = result.value[1];
        }
        setDayQuotes(next);
      });
    }, 220);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [formKey, capabilities?.dayRates, stripDates]);

  useEffect(() => {
    return () => {
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    };
  }, []);

  const dinnerNote = useMemo(() => {
    if (!selectedPackage) return "";
    return selectedPackage.description;
  }, [selectedPackage]);

  function update<Key extends keyof QuoteRequest>(key: Key, value: QuoteRequest[Key]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function changePackage(packageId: QuoteRequest["packageId"]) {
    const nextPackage = packageFor(catalog, packageId);
    setForm((current) => ({
      ...current,
      packageId,
      mocktailUpgrade: nextPackage?.capabilities.mocktailUpgrade
        ? current.mocktailUpgrade
        : false,
      bonusDay: nextPackage?.capabilities.bonusDay ? current.bonusDay : false,
      tourIncentive: nextPackage?.capabilities.incentives ? current.tourIncentive : false,
      payInFullCheck: nextPackage?.capabilities.incentives ? current.payInFullCheck : false,
      lodgingUnits: nextPackage?.capabilities.lodgingUnits ? (current.lodgingUnits ?? 12) : undefined,
      barPlan: nextPackage?.capabilities.barPlan ? (current.barPlan ?? "none") : "none",
    }));
  }

  function resetProposal() {
    setForm(FLAGSHIP);
    setCopied(false);
  }

  async function copyEstimate() {
    if (!quote) return;
    try {
      await navigator.clipboard.writeText(quoteText(quote));
      setCopied(true);
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  }

  function scrollToLedger() {
    document.getElementById("proposal-ledger")?.scrollIntoView({ block: "start" });
  }

  const comparisonDifference =
    quote && comparison ? quote.totalLowCents - comparison.totalLowCents : 0;
  const offPeak =
    quote && quote.season === "peak" && quote.dayBand !== "monday_thursday"
      ? offPeakDate(form.eventDate)
      : null;
  const canPivotSeason = Boolean(
    offPeak && (capabilities?.dayRates || form.packageId === "three_day_signature"),
  );

  const linesBy = (moment: Moment) => (quote?.lines ?? []).filter((line) => momentFor(line) === moment);
  const estateLines = linesBy("estate");
  const eveningLines = linesBy("evening");
  const stayLines = linesBy("stay");
  const closeLines = linesBy("close");
  const outsideLines = linesBy("outside");
  const hasEvening =
    eveningLines.length > 0 || Boolean(capabilities?.mocktailUpgrade || capabilities?.barPlan);
  const hasStay = stayLines.length > 0 || Boolean(capabilities?.lodgingUnits);
  const attention = quote?.disclosures.filter((item) => item.severity === "attention") ?? [];

  return (
    <>
      <SiteHeader context="proposal" />
      <main id="main" className="studio-page dl-page">
        <section className="dl-intro" aria-labelledby="studio-title">
          <div>
            <p className="eyebrow">
              The proposal studio · {selectedPackage?.shortName ?? "Momentum"} · {form.guestCount}{" "}
              guests
            </p>
            <h1 id="studio-title">
              A considered estimate,
              <br />
              <em>hour by hour.</em>
            </h1>
          </div>
          <div className="dl-intro__aside">
            <div className="dl-intro__investment">
              <p className="dl-kicker">Estimated investment</p>
              <strong>{quote
                ? `${quote.isStartingAt ? "From " : ""}${formatMoneyRange(quote.totalLowCents, quote.totalHighCents)}`
                : "—"}</strong>
              <a className="text-link" href="#proposal-ledger">View the itemized proposal</a>
            </div>
            <p className="dl-intro__instructions">Choose your collection, date and guest count to revise the estimate.</p>
            <div className="dl-intro__meta">
              <span className="studio-intro__version">
                {catalog ? `Rates · ${catalog.pricingVersion}` : "Loading published rates…"}
              </span>
              <button type="button" className="text-button" onClick={resetProposal}>
                Reset proposal
              </button>
            </div>
          </div>
        </section>

        <fieldset className="dl-packages">
          <legend>Package</legend>
          <div className="dl-packages__list" role="radiogroup" aria-label="Wedding package">
            {(catalog?.packages ?? []).map((pkg) => (
              <label
                key={pkg.id}
                className={`dl-package ${form.packageId === pkg.id ? "dl-package--active" : ""}`}
              >
                <input
                  type="radio"
                  name="package"
                  value={pkg.id}
                  checked={form.packageId === pkg.id}
                  onChange={() => changePackage(pkg.id)}
                />
                <span className="dl-package__tier">{pkg.tier}</span>
                <span className="dl-package__name">{pkg.shortName}</span>
                <span className="dl-package__price">{pkg.pricingSummary}</span>
              </label>
            ))}
            {!catalog && !catalogError && Array.from({ length: 6 }, (_, index) => (
              <span key={index} className="dl-package dl-package--placeholder" aria-hidden="true" />
            ))}
          </div>
          {catalogError && <p className="field-error">{catalogError}</p>}
        </fieldset>

        <section className="dl-dates" aria-labelledby="dates-title">
          <h2 id="dates-title" className="dl-kicker">
            {quote ? `${quote.seasonLabel} · ` : ""}choose the day
          </h2>
          <div className="dl-dates__strip">
            {stripDates.map((date) => {
              const parts = dayParts(date);
              const selected = date === form.eventDate;
              const other = dayQuotes[date];
              const delta = quote && other ? other.totalLowCents - quote.totalLowCents : null;
              return (
                <button
                  key={date}
                  type="button"
                  className={`dl-day ${selected ? "dl-day--selected" : ""}`}
                  aria-pressed={selected}
                  onClick={() => update("eventDate", date)}
                >
                  <span className="dl-day__weekday">
                    {parts.weekday}
                    {selected ? " · your date" : ""}
                  </span>
                  <span className="dl-day__number">
                    {parts.day} <small>{parts.month}</small>
                  </span>
                  <span className="dl-day__price">
                    {selected && quote && formatMoneyRange(quote.totalLowCents, quote.totalHighCents)}
                    {!selected && delta !== null && delta < 0 && (
                      <span className="saving">{formatMoney(-delta)} less</span>
                    )}
                    {!selected && delta !== null && delta > 0 && (
                      <span className="premium">{formatMoney(delta)} more</span>
                    )}
                    {!selected && delta === 0 && "Same rate"}
                    {!selected && delta === null && (capabilities?.dayRates ? "Pricing…" : "Price this day")}
                  </span>
                </button>
              );
            })}
            <label className="dl-day dl-day--picker">
              <span className="dl-day__weekday">Any date</span>
              <input
                type="date"
                value={form.eventDate}
                min="2026-01-01"
                max="2028-12-31"
                aria-label="Event date"
                onChange={(event) => update("eventDate", event.target.value)}
              />
            </label>
            {canPivotSeason && offPeak && (
              <button
                type="button"
                className="dl-day dl-day--ghost"
                onClick={() => update("eventDate", offPeak)}
              >
                <span className="dl-day__weekday">Off-peak</span>
                <span className="dl-day__number dl-day__number--italic">A winter date</span>
                <span className="dl-day__price">{formatDateShort(offPeak)} · Dec–Mar</span>
              </button>
            )}
          </div>
        </section>

        <div className="dl-shell">
          <section className="dl-day-line" aria-labelledby="dayline-title">
            <h2 id="dayline-title" className="dl-kicker">
              {formatDate(form.eventDate)} · what the estimate buys, in order
            </h2>
            <h3 className="dl-package-title" data-testid="quote-package">
              {quote?.packageName ?? selectedPackage?.name ?? "Preparing proposal"}
            </h3>
            {dinnerNote && <p className="dl-package-note">{dinnerNote}</p>}

            <EstateImage
              name="lakeside-reception"
              alt="Lakeside Hall set for dinner, long tables facing the lake at golden hour"
              width={1536}
              height={1024}
              className="dl-hero-image"
              sizes="(max-width: 1080px) 100vw, 60vw"
            />

            {attention.length > 0 && (
              <div className="notice dl-notice">
                {attention.map((item) => (
                  <p key={item.code}>{item.message}</p>
                ))}
              </div>
            )}

            {quoteError && (
              <div className="notice notice--error" role="alert">
                <strong>That revision needs a different input.</strong>
                <p>{quoteError}</p>
                {form.packageId === "winter_promo_venue_only" && (
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => update("eventDate", "2027-01-16")}
                  >
                    Try a published January date
                  </button>
                )}
              </div>
            )}

            {!quote && !quoteError && (
              <div className="ledger-skeleton" aria-label="Calculating proposal">
                <span />
                <span />
                <span />
                <span />
              </div>
            )}

            {quote && (
              <ol className="dl-moments" aria-live="polite" aria-atomic="false">
                <li className="dl-moment">
                  <span className="dl-moment__time">Morning</span>
                  <span className="dl-moment__dot" aria-hidden="true" />
                  <h4>The estate is yours</h4>
                  {selectedPackage && (
                    <ul className="dl-includes">
                      {selectedPackage.inclusions.slice(0, 4).map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  )}
                  <ul className="dl-lines">
                    {estateLines.map((line) => (
                      <LineRow key={line.id} line={line} />
                    ))}
                  </ul>
                  {selectedPackage && <p className="dl-moment__note">{selectedPackage.capacityNote}</p>}
                </li>

                <li className={`dl-moment ${hasEvening ? "dl-moment--accent" : ""}`}>
                  <span className="dl-moment__time">Evening</span>
                  <span className="dl-moment__dot" aria-hidden="true" />
                  <h4>
                    {eveningLines.length > 0
                      ? `Dinner and the bar, for ${form.guestCount}`
                      : `The celebration, for ${form.guestCount}`}
                  </h4>
                  <div className="dl-guests">
                    <label className="dl-guests__number">
                      <span>Guests</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={guestMax}
                        value={form.guestCount}
                        onChange={(event) =>
                          update(
                            "guestCount",
                            Math.max(1, Math.min(guestMax, Number(event.target.value) || 1)),
                          )
                        }
                        data-testid="guest-count"
                      />
                    </label>
                    <input
                      type="range"
                      min={1}
                      max={guestMax}
                      value={form.guestCount}
                      aria-label="Guest count slider"
                      onChange={(event) => update("guestCount", Number(event.target.value))}
                    />
                    <span className="dl-guests__max">{guestMax} max</span>
                  </div>
                  {eveningLines.length > 0 && (
                    <ul className="dl-lines">
                      {eveningLines.map((line) => (
                        <LineRow key={line.id} line={line} />
                      ))}
                    </ul>
                  )}
                  <div className="dl-options">
                    {capabilities?.mocktailUpgrade && (
                      <button
                        type="button"
                        className={`dl-option ${form.mocktailUpgrade ? "dl-option--on" : ""}`}
                        aria-pressed={Boolean(form.mocktailUpgrade)}
                        onClick={() => update("mocktailUpgrade", !form.mocktailUpgrade)}
                      >
                        {form.mocktailUpgrade ? "✓ Level Up mocktails" : "+ Level Up mocktails"}
                        <em>+$20 per guest</em>
                      </button>
                    )}
                    {capabilities?.barPlan && (
                      <label className="dl-select">
                        <span>Bar arrangement</span>
                        <select
                          value={form.barPlan ?? "none"}
                          onChange={(event) =>
                            update("barPlan", event.target.value as QuoteRequest["barPlan"])
                          }
                        >
                          <option value="none">Not selected</option>
                          <option value="cash">Cash bar · staff only</option>
                          <option value="consumption">Consumption bar · deposit</option>
                        </select>
                      </label>
                    )}
                  </div>
                </li>

                <li className="dl-moment">
                  <span className="dl-moment__time">{quote.curfew.musicAndBarEnd}</span>
                  <span className="dl-moment__dot" aria-hidden="true" />
                  <h4>Last song, last pour</h4>
                  <p className="dl-moment__note">Music and the bar end; the floor clears for breakdown.</p>
                </li>

                <li className="dl-moment">
                  <span className="dl-moment__time">{quote.curfew.venueClose}</span>
                  <span className="dl-moment__dot dl-moment__dot--solid" aria-hidden="true" />
                  <h4>The estate closes</h4>
                  <p className="dl-moment__note">
                    Closing means breakdown is complete — allow your vendors a one-hour buffer.
                  </p>
                  {closeLines.length > 0 && (
                    <ul className="dl-lines">
                      {closeLines.map((line) => (
                        <LineRow key={line.id} line={line} />
                      ))}
                    </ul>
                  )}
                  {capabilities?.bonusDay && (
                    <button
                      type="button"
                      className={`dl-option dl-option--dashed ${form.bonusDay ? "dl-option--on" : ""}`}
                      aria-pressed={Boolean(form.bonusDay)}
                      onClick={() => update("bonusDay", !form.bonusDay)}
                    >
                      {form.bonusDay ? "✓ Bonus Day added" : "+ Keep the estate another day"}
                      <em>+$3,356</em>
                    </button>
                  )}
                </li>

                {hasStay && (
                  <li className="dl-moment">
                    <span className="dl-moment__time">Overnight</span>
                    <span className="dl-moment__dot" aria-hidden="true" />
                    <h4>The Canopy Village stay</h4>
                    {capabilities?.lodgingUnits && (
                      <label className="dl-guests">
                        <span className="dl-guests__label">Units</span>
                        <input
                          type="range"
                          min={12}
                          max={15}
                          value={form.lodgingUnits ?? 12}
                          aria-label="Canopy Village units"
                          onChange={(event) => update("lodgingUnits", Number(event.target.value))}
                        />
                        <strong className="dl-guests__value">{form.lodgingUnits ?? 12}</strong>
                        <span className="dl-guests__max">12 min · 15 max</span>
                      </label>
                    )}
                    <ul className="dl-lines">
                      {stayLines.map((line) => (
                        <LineRow key={line.id} line={line} />
                      ))}
                    </ul>
                  </li>
                )}

                {outsideLines.length > 0 && (
                  <li className="dl-moment dl-moment--outside">
                    <span className="dl-moment__time">Separately</span>
                    <span className="dl-moment__dot" aria-hidden="true" />
                    <h4>Outside the estate total</h4>
                    <ul className="dl-lines">
                      {outsideLines.map((line) => (
                        <LineRow key={line.id} line={line} />
                      ))}
                    </ul>
                  </li>
                )}
              </ol>
            )}
          </section>

          <aside className="dl-summary" id="proposal-ledger" aria-labelledby="summary-title">
            <div className="dl-summary__head">
              <h2 id="summary-title" className="dl-kicker dl-kicker--gold">
                {quote?.isStartingAt ? "Starting estimate" : "All-in planning estimate"}
              </h2>
              <div className="quote-sheet__badges">
                {quote && <span className="badge">{quote.seasonLabel}</span>}
                {loading && <span className="badge badge--pulse">Updating</span>}
              </div>
            </div>
            <strong className="dl-summary__total" data-testid="proposal-total">
              {quote
                ? `${quote.isStartingAt ? "From " : ""}${formatMoneyRange(
                    quote.totalLowCents,
                    quote.totalHighCents,
                  )}`
                : "—"}
            </strong>
            {quote && (
              <p className="dl-summary__per">
                {formatMoneyRange(quote.perGuestLowCents, quote.perGuestHighCents)} per guest ·{" "}
                {quote.isFullyPriced ? "published components" : "before separate costs"}
              </p>
            )}

            {capabilities?.incentives && (
              <div className="dl-summary__block">
                <p className="dl-kicker">Conditional incentives</p>
                <label className="dl-check">
                  <input
                    type="checkbox"
                    checked={Boolean(form.tourIncentive)}
                    onChange={(event) => update("tourIncentive", event.target.checked)}
                  />
                  <span>Book within 24 hours of the tour</span>
                  <em>−$500</em>
                </label>
                <label className="dl-check">
                  <input
                    type="checkbox"
                    checked={Boolean(form.payInFullCheck)}
                    onChange={(event) => update("payInFullCheck", event.target.checked)}
                  />
                  <span>Pay in full by check</span>
                  <em>−$500</em>
                </label>
              </div>
            )}

            {quote && comparison && comparison.eventDate !== quote.eventDate && (
              <div className="dl-summary__block dl-compare">
                <p className="dl-kicker">Compare another date</p>
                <p className="dl-compare__line">
                  {comparison.dayOfWeek}, {formatDateShort(comparison.eventDate)}
                  {comparisonDifference !== 0 && (
                    <span className={comparisonDifference > 0 ? "saving" : "premium"}>
                      {comparisonDifference > 0
                        ? `${formatMoney(comparisonDifference)} less`
                        : `${formatMoney(Math.abs(comparisonDifference))} more`}
                    </span>
                  )}
                </p>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => update("eventDate", comparison.eventDate)}
                >
                  Use {comparison.dayOfWeek}
                </button>
              </div>
            )}

            {quote && (
              <div className="dl-summary__block">
                <p className="dl-kicker">{quote.paymentPlan.label}</p>
                {quote.paymentPlan.installments.length > 0 ? (
                  <ol className="dl-pay">
                    {quote.paymentPlan.installments.map((installment) => (
                      <li key={`${installment.label}-${installment.due}`}>
                        <span>
                          {installment.label}
                          <small>{installment.due}</small>
                        </span>
                        <strong>{formatMoney(installment.amountCents)}</strong>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="dl-summary__small">
                    The estate confirms the payment rhythm with this package.
                  </p>
                )}
                {quote.paymentPlan.note && (
                  <p className="dl-summary__small">{quote.paymentPlan.note}</p>
                )}
              </div>
            )}

            {quote && (
              <details className="terms dl-terms">
                <summary>Terms and disclosures</summary>
                <ul>
                  {quote.disclosures.map((item) => (
                    <li key={item.code}>{item.message}</li>
                  ))}
                </ul>
                <p className="terms__version">Pricing version · {quote.pricingVersion}</p>
              </details>
            )}

            <div className="dl-summary__actions">
              <Link
                className="button button--dark"
                to={tourHref(form.packageId, { date: form.eventDate, guests: form.guestCount })}
              >
                Plan a private visit
                <ArrowIcon />
              </Link>
              <button
                type="button"
                className="text-button"
                onClick={copyEstimate}
                disabled={!quote}
              >
                {copied ? "Estimate copied" : "Copy estimate"}
              </button>
            </div>
          </aside>
        </div>

        <div className="handoff dl-handoff">
          <div>
            <p className="eyebrow">The next step</p>
            <h2>A private tour, when the estimate feels right.</h2>
          </div>
          <div className="handoff__body">
            <p>
              Prepare the questions and the visit brief now. Live availability, tour confirmation
              and booking consent remain with the estate — the proposal above is ready to carry
              into that conversation without recalculating a figure.
            </p>
            <div className="handoff__actions">
              <Link
                className="button button--dark"
                to={tourHref(form.packageId, {
                  date: form.eventDate,
                  guests: form.guestCount,
                })}
              >
                Prepare a private visit
                <ArrowIcon />
              </Link>
              <Link className="text-link" to="/packages">
                Compare all six packages
              </Link>
              <Link className="text-link" to="/">
                Return to the estate
              </Link>
            </div>
          </div>
        </div>
      </main>

      {quote && (
        <div className="mobile-summary">
          <div>
            <span>Estimate</span>
            <strong>{formatMoneyRange(quote.totalLowCents, quote.totalHighCents)}</strong>
          </div>
          <button type="button" className="button button--dark" onClick={scrollToLedger}>
            View proposal
          </button>
        </div>
      )}

      <SiteFooter />
    </>
  );
}
