import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import type { PackageId, QuoteRequest, QuoteResult } from "@vistaglass/domain";
import { fetchCatalog, fetchQuote, type CatalogResponse } from "../api.js";
import { answerQuestion, SUGGESTED_QUESTIONS, type Reply } from "../concierge-answers.js";
import { ArrowIcon } from "./Brand.js";
import { formatDate, formatMoney, formatMoneyRange } from "../format.js";
import { proposalHref } from "../query.js";
import { EstateImage } from "./EstateImage.js";

type Occasion = "single" | "weekend" | "intimate" | "winter";
type Style = "all_inclusive" | "venue_only";
type Stage = "occasion" | "guests" | "style" | "date" | "result";

type ChatEntry =
  | { id: number; role: "user"; text: string }
  | {
      id: number;
      role: "assistant";
      reply: Reply;
      pricing?: boolean;
      quote?: QuoteResult;
      error?: string;
    };

interface ChatMemory {
  packageId?: PackageId;
  guestCount?: number;
  eventDate?: string;
}

const OCCASIONS: Array<{ value: Occasion; label: string; note: string }> = [
  { value: "single", label: "A single-day wedding", note: "Ceremony and reception in one day" },
  { value: "weekend", label: "A weekend in residence", note: "Three days, fifteen treehouses" },
  { value: "intimate", label: "An intimate ceremony", note: "A smaller gathering by the lake" },
  { value: "winter", label: "A winter celebration", note: "January–March promotional dates" },
];

const OCCASION_LABELS: Record<Occasion, string> = {
  single: "A single-day wedding",
  weekend: "A weekend in residence",
  intimate: "An intimate ceremony",
  winter: "A winter celebration",
};

const STYLE_LABELS: Record<Style, string> = {
  all_inclusive: "All-inclusive",
  venue_only: "Venue only",
};

const DATE_CHOICES = [
  { value: "2027-10-16", label: "Peak Saturday", detail: "16 October 2027" },
  { value: "2028-02-12", label: "Off-peak Saturday", detail: "12 February 2028" },
  { value: "2028-01-15", label: "Winter Saturday", detail: "15 January 2028" },
];

function recommendPackage(
  occasion: Occasion | null,
  style: Style | null,
  guestCount: number,
): PackageId {
  if (occasion === "weekend") return "three_day_signature";
  if (occasion === "winter") return "winter_promo_venue_only";
  if (occasion === "intimate") return guestCount <= 50 ? "micro_wedding" : "venue_only";
  if (style === "venue_only") return "venue_only";
  return guestCount <= 50 ? "micro_wedding" : "momentum";
}

function clampGuests(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.max(1, Math.min(225, Math.round(value)));
}

function quoteRequestFor(
  packageId: PackageId,
  eventDate: string,
  guestCount: number,
): QuoteRequest {
  return {
    packageId,
    eventDate,
    guestCount,
    ...(packageId === "three_day_signature" ? { lodgingUnits: 12 } : {}),
  };
}

export function Concierge() {
  const [stage, setStage] = useState<Stage>("occasion");
  const [occasion, setOccasion] = useState<Occasion | null>(null);
  const [style, setStyle] = useState<Style | null>(null);
  const [guestCount, setGuestCount] = useState(140);
  const [eventDate, setEventDate] = useState("2027-10-16");
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [quote, setQuote] = useState<QuoteResult | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [chat, setChat] = useState<ChatEntry[]>([]);
  const [memory, setMemory] = useState<ChatMemory>({});
  const [draft, setDraft] = useState("");
  const threadRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);

  // Keep the newest message in view inside the thread, without moving the page.
  useEffect(() => {
    const thread = threadRef.current;
    if (thread && chat.length > 0) thread.scrollTop = thread.scrollHeight;
  }, [chat]);

  useEffect(() => {
    const controller = new AbortController();
    fetchCatalog(controller.signal)
      .then(setCatalog)
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setCatalogError("The estate catalogue is unavailable. Please try again.");
      });
    return () => controller.abort();
  }, []);

  const recommendedId = useMemo(
    () => recommendPackage(occasion, style, guestCount),
    [occasion, style, guestCount],
  );
  const recommendedPackage = catalog?.packages.find((pkg) => pkg.id === recommendedId);

  useEffect(() => {
    if (stage !== "result") return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setQuoteLoading(true);
      setQuoteError(null);
      fetchQuote(quoteRequestFor(recommendedId, eventDate, guestCount), controller.signal)
        .then((result) => {
          if (!controller.signal.aborted) setQuote(result);
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          if (error instanceof DOMException && error.name === "AbortError") return;
          setQuote(null);
          setQuoteError(
            error instanceof Error ? error.message : "A quote could not be prepared for those details.",
          );
        })
        .finally(() => {
          if (!controller.signal.aborted) setQuoteLoading(false);
        });
    }, 140);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [stage, recommendedId, eventDate, guestCount]);

  function chooseOccasion(value: Occasion) {
    setOccasion(value);
    setStyle(value === "single" ? null : value === "winter" ? "venue_only" : null);
    setEventDate(value === "winter" ? "2028-02-12" : "2027-10-16");
    setGuestCount(value === "intimate" ? 20 : 140);
    setStage("guests");
  }

  function chooseGuests(value: number) {
    setGuestCount(clampGuests(value));
    setStage(occasion === "single" ? "style" : "date");
  }

  function chooseStyle(value: Style) {
    setStyle(value);
    setStage("date");
  }

  function chooseDate(value: string) {
    setEventDate(value);
    setStage("result");
  }

  function ask(question: string) {
    const text = question.trim();
    if (!text) return;
    const pastGuests = stage !== "occasion" && stage !== "guests";
    const reply = answerQuestion(text, {
      catalog,
      packageId: memory.packageId ?? (stage === "result" ? recommendedId : undefined),
      guestCount: memory.guestCount ?? (pastGuests ? guestCount : undefined),
      eventDate: memory.eventDate ?? (stage === "result" ? eventDate : undefined),
      today: new Date().toISOString().slice(0, 10),
    });
    setMemory((current) => ({
      packageId: reply.packageId ?? current.packageId,
      guestCount: reply.guestCount ?? current.guestCount,
      eventDate: reply.eventDate ?? current.eventDate,
    }));

    const userId = nextId.current++;
    const answerId = nextId.current++;
    setChat((current) => [
      ...current,
      { id: userId, role: "user", text },
      { id: answerId, role: "assistant", reply, pricing: Boolean(reply.quote) },
    ]);
    setDraft("");

    if (reply.quote) {
      const update = (patch: Partial<Extract<ChatEntry, { role: "assistant" }>>) =>
        setChat((current) =>
          current.map((entry) => (entry.id === answerId && entry.role === "assistant" ? { ...entry, ...patch } : entry)),
        );
      fetchQuote(reply.quote)
        .then((result) => update({ pricing: false, quote: result }))
        .catch((error: unknown) =>
          update({
            pricing: false,
            error: error instanceof Error ? error.message : "The pricing core could not price that request.",
          }),
        );
    }
  }

  function submitQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    ask(draft);
  }

  function reset() {
    setChat([]);
    setMemory({});
    setDraft("");
    setStage("occasion");
    setOccasion(null);
    setStyle(null);
    setGuestCount(140);
    setEventDate("2027-10-16");
    setQuote(null);
    setQuoteError(null);
  }

  const guestOptions =
    occasion === "intimate" ? [2, 20, 50] : occasion === "winter" ? [100, 140, 200] : [50, 140, 225];

  const dateChoices =
    occasion === "winter" ? DATE_CHOICES.filter((choice) => choice.value === "2028-01-15") : DATE_CHOICES;

  return (
    <section className="concierge-section" id="concierge" aria-labelledby="concierge-title">
      <div className="concierge-section__intro">
        <p className="eyebrow">The concierge</p>
        <h2 id="concierge-title">
          A considered beginning,
          <br />
          <em>one question at a time.</em>
        </h2>
        <p className="concierge-section__lede">
          Tell us what you are imagining. The concierge narrows the six published packages, then asks
          the pricing core for a real planning estimate — never a made-up number.
        </p>
        <div className="concierge-section__image">
          <EstateImage
            name="glass-chapel"
            alt="Glass chapel interior with floor-to-ceiling glass walls, wooden pews and warm ambient light."
            width={1672}
            height={941}
            sizes="(max-width: 980px) 100vw, 42vw"
          />
          <span>Rain backup, The Glass Pavilion</span>
        </div>
        <dl className="concierge-section__facts">
          <div>
            <dt>No account</dt>
            <dd>Begin without a form</dd>
          </div>
          <div>
            <dt>No pressure</dt>
            <dd>Planning estimate only</dd>
          </div>
        </dl>
      </div>

      <div className="concierge" aria-label="Guided proposal concierge">
        <div className="concierge__head">
          <div>
            <span className="concierge__status">
              <span aria-hidden="true" /> Guided concierge
            </span>
            <p>Guided questions, or ask your own · live pricing</p>
          </div>
          <button type="button" className="text-button" onClick={reset}>
            Start over
          </button>
        </div>

        <div
          className="concierge__thread"
          ref={threadRef}
          role="log"
          aria-live="polite"
          aria-label="Concierge conversation"
        >
          <div className="message message--assistant">
            <span className="message__role">Concierge</span>
            <p>
              Good evening. What kind of celebration are you imagining at Vistaglass?
            </p>
          </div>

          {occasion && (
            <div className="message message--user">
              <span className="message__role">You</span>
              <p>{OCCASION_LABELS[occasion]}</p>
            </div>
          )}

          {occasion && stage !== "occasion" && (
            <div className="message message--assistant">
              <span className="message__role">Concierge</span>
              <p>
                {occasion === "weekend"
                  ? "A full weekend in residence. How many guests would you like us to plan for?"
                  : occasion === "winter"
                    ? "A winter celebration. How many guests should we hold the room for?"
                    : "Lovely. How many guests are you expecting?"}
              </p>
            </div>
          )}

          {stage !== "occasion" && stage !== "guests" && (
            <div className="message message--user">
              <span className="message__role">You</span>
              <p>{guestCount} guests</p>
            </div>
          )}

          {stage === "style" && (
            <div className="message message--assistant">
              <span className="message__role">Concierge</span>
              <p>How would you like the estate to hold the day?</p>
            </div>
          )}

          {style && stage !== "occasion" && stage !== "guests" && stage !== "style" && (
            <div className="message message--user">
              <span className="message__role">You</span>
              <p>{STYLE_LABELS[style]}</p>
            </div>
          )}

          {stage === "date" && (
            <div className="message message--assistant">
              <span className="message__role">Concierge</span>
              <p>When are you thinking? A published date keeps the estimate honest.</p>
            </div>
          )}

          {stage === "result" && (
            <div className="message message--user">
              <span className="message__role">You</span>
              <p>{formatDate(eventDate)}</p>
            </div>
          )}

          {stage === "result" && (
            <div className="message message--assistant message--recommendation">
              <span className="message__role">Concierge</span>
              <p>
                For {guestCount} guests on {formatDate(eventDate)}, I would begin with{" "}
                <strong>{recommendedPackage?.name ?? "this package"}</strong>.
              </p>
              <p className="message__small">
                {recommendedPackage?.description ??
                  "The estate will confirm the details that make this proposal yours."}
              </p>
            </div>
          )}
          {chat.map((entry) =>
            entry.role === "user" ? (
              <div className="message message--user" key={entry.id}>
                <span className="message__role">You</span>
                <p>{entry.text}</p>
              </div>
            ) : (
              <div className="message message--assistant message--answer" key={entry.id}>
                <span className="message__role">Concierge</span>
                {entry.reply.lines.map((line) => (
                  <p key={line}>{line}</p>
                ))}
                {entry.reply.bullets && (
                  <ul className="message__list">
                    {entry.reply.bullets.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                )}
                {entry.pricing && <p className="message__small">Asking the pricing core…</p>}
                {entry.quote && (
                  <p className="message__price">
                    <strong>{formatMoneyRange(entry.quote.totalLowCents, entry.quote.totalHighCents)}</strong>
                    <span>
                      {formatMoney(entry.quote.perGuestLowCents)}–{formatMoney(entry.quote.perGuestHighCents)} per guest ·
                      live planning estimate
                    </span>
                  </p>
                )}
                {entry.error && (
                  <p className="message__error">
                    The pricing core couldn't price that: {entry.error}
                  </p>
                )}
                {entry.reply.links && (
                  <p className="message__links">
                    {entry.reply.links.map((link) => (
                      <Link className="text-link" to={link.to} key={link.to}>
                        {link.label}
                      </Link>
                    ))}
                  </p>
                )}
                {entry.reply.suggestions && (
                  <div className="concierge__chips message__suggestions" role="group" aria-label="Example questions">
                    {entry.reply.suggestions.map((question) => (
                      <button type="button" className="chip" key={question} onClick={() => ask(question)}>
                        {question}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ),
          )}
        </div>

        <div className="concierge__controls">
          {stage === "occasion" && (
            <div className="concierge__choices" role="group" aria-label="Choose an occasion">
              {OCCASIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className="choice-card"
                  onClick={() => chooseOccasion(option.value)}
                >
                  <strong>{option.label}</strong>
                  <span>{option.note}</span>
                </button>
              ))}
            </div>
          )}

          {stage === "guests" && (
            <div className="concierge__guests">
              <div className="concierge__chips" role="group" aria-label="Suggested guest counts">
                {guestOptions.map((count) => (
                  <button
                    key={count}
                    type="button"
                    className={`chip ${guestCount === count ? "chip--active" : ""}`}
                    onClick={() => chooseGuests(count)}
                  >
                    {count} guests
                  </button>
                ))}
              </div>
              <label className="concierge__number">
                <span>Or enter a guest count</span>
                <input
                  type="number"
                  min={1}
                  max={225}
                  value={guestCount}
                  onChange={(event) => setGuestCount(clampGuests(Number(event.target.value)))}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") chooseGuests(guestCount);
                  }}
                />
              </label>
              <button type="button" className="button button--dark" onClick={() => chooseGuests(guestCount)}>
                Continue
                <ArrowIcon />
              </button>
            </div>
          )}

          {stage === "style" && (
            <div className="concierge__choices concierge__choices--two" role="group" aria-label="Choose a level of service">
              <button type="button" className="choice-card" onClick={() => chooseStyle("all_inclusive")}>
                <strong>All-inclusive</strong>
                <span>Venue, coordination, DJ, cake, officiant and Culinary &amp; Bar.</span>
              </button>
              <button type="button" className="choice-card" onClick={() => chooseStyle("venue_only")}>
                <strong>Venue only</strong>
                <span>The estate, the decor vault and the day — your team fills the rest.</span>
              </button>
            </div>
          )}

          {stage === "date" && (
            <div className="concierge__date">
              <div className="concierge__chips" role="group" aria-label="Suggested dates">
                {dateChoices.map((choice) => (
                  <button
                    key={choice.value}
                    type="button"
                    className="chip"
                    onClick={() => chooseDate(choice.value)}
                  >
                    {choice.label} · {choice.detail}
                  </button>
                ))}
              </div>
              <label className="concierge__number">
                <span>Or choose a date</span>
                <input
                  type="date"
                  min="2026-01-01"
                  max="2028-12-31"
                  value={eventDate}
                  onChange={(event) => setEventDate(event.target.value)}
                />
              </label>
              <button type="button" className="button button--dark" onClick={() => chooseDate(eventDate)}>
                See the estimate
                <ArrowIcon />
              </button>
              {occasion === "winter" && (
                <p className="concierge__hint">
                  Winter Promo is published for January–March dates. Eligibility is confirmed at tour.
                </p>
              )}
            </div>
          )}

          {stage === "result" && (
            <div className="concierge__result" aria-live="polite">
              {quoteLoading && <p className="concierge__loading">Calculating the estate estimate…</p>}
              {quoteError && (
                <div className="notice notice--error" role="alert">
                  <strong>That date needs a different input.</strong>
                  <p>{quoteError}</p>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => {
                      setEventDate("2028-01-15");
                      setStage("result");
                    }}
                  >
                    Try a published winter date
                  </button>
                </div>
              )}
              {quote && (
                <div className="concierge__quote">
                  <div>
                    <span className="eyebrow">Live planning estimate</span>
                    <strong>{formatMoneyRange(quote.totalLowCents, quote.totalHighCents)}</strong>
                    <p>
                      {formatMoney(quote.perGuestLowCents)}–{formatMoney(quote.perGuestHighCents)} per
                      guest · {quote.packageName}
                    </p>
                  </div>
                  <div className="concierge__quote-actions">
                    <Link
                      className="button button--dark"
                      to={proposalHref(quote.packageId, {
                        eventDate,
                        guestCount,
                        ...(quote.packageId === "three_day_signature" ? { lodgingUnits: 12 } : {}),
                      })}
                    >
                      Open this proposal
                      <ArrowIcon />
                    </Link>
                    <Link className="text-link" to="/packages">
                      Compare all six packages
                    </Link>
                  </div>
                </div>
              )}
              {!quote && !quoteError && !quoteLoading && (
                <button type="button" className="button button--dark" onClick={() => setStage("date")}>
                  Revise the date
                  <ArrowIcon />
                </button>
              )}
              {catalogError && <p className="field-error">{catalogError}</p>}
            </div>
          )}
        </div>

        <form className="concierge__ask" onSubmit={submitQuestion}>
          {chat.length === 0 && (
            <div className="concierge__ask-ideas" role="group" aria-label="Example questions">
              {SUGGESTED_QUESTIONS.slice(0, 3).map((question) => (
                <button type="button" className="chip" key={question} onClick={() => ask(question)}>
                  {question}
                </button>
              ))}
            </div>
          )}
          <div className="concierge__ask-row">
            <label className="sr-only" htmlFor="concierge-question">
              Ask the concierge a question
            </label>
            <input
              id="concierge-question"
              type="text"
              autoComplete="off"
              maxLength={240}
              placeholder="Ask your own question…"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
            <button type="submit" className="button button--dark" disabled={!draft.trim()}>
              Ask
            </button>
          </div>
          <p className="concierge__ask-note">
            Answers come from the published packages; prices come from the live pricing core.
          </p>
        </form>
      </div>
    </section>
  );
}
