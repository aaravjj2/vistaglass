import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import type { PackageId, PackageDefinition } from "@vistaglass/domain";
import { fetchCatalog, type CatalogResponse } from "../api.js";
import { ArrowIcon } from "../components/Brand.js";
import { EstateImage } from "../components/EstateImage.js";
import { SiteFooter } from "../components/SiteFooter.js";
import { SiteHeader } from "../components/SiteHeader.js";
import { formatDate } from "../format.js";
import { isPackageId, proposalHref } from "../query.js";

type TourType = "in-person" | "virtual" | "discovery";

interface TourForm {
  name: string;
  email: string;
  phone: string;
  date: string;
  window: string;
  type: TourType;
  partySize: number;
  focus: string;
  notes: string;
}

const TOUR_TYPES: Array<{ value: TourType; label: string; note: string }> = [
  { value: "in-person", label: "In-person tour", note: "Walk the estate with the events team" },
  { value: "virtual", label: "Virtual tour", note: "A guided walk-through from wherever you are" },
  { value: "discovery", label: "Discovery call", note: "A focused conversation before you travel" },
];

const FOCUS_OPTIONS = [
  "The estate and its spaces",
  "Culinary, bar and the table",
  "Lodging and Canopy Village",
  "The full planning detail",
];

const WINDOWS = ["Morning · 9am–12pm", "Afternoon · 12pm–4pm", "Golden hour · 4pm–7pm"];

function checklistFor(focus: string, pkg?: PackageDefinition): string[] {
  const base = [
    "Walk the ceremony and reception spaces, including the Glass Pavilion rain backup.",
    "Confirm the curfew, the one-hour breakdown buffer and the vendor access window.",
    "Review the decor vault, tables, chairs and what the estate sets up versus installs.",
  ];
  if (focus === "Culinary, bar and the table") {
    base.push(
      "Taste the Culinary & Bar direction and ask about the Level Up mocktail list.",
      "Clarify the cash versus consumption bar, staffing and the 20% service charge.",
    );
  } else if (focus === "Lodging and Canopy Village") {
    base.push(
      "See a Canopy Village residence and confirm the 12-unit minimum for the full weekend.",
      "Ask about check-in, check-out and the digital registration cadence.",
    );
  } else if (focus === "The full planning detail") {
    base.push(
      "Review the payment rhythm, rate-lock policy and the separate $1M insurance requirement.",
      "Confirm what is included and what remains with your photographer, florist and stylist.",
    );
  } else {
    base.push(
      "Ask how the room changes between ceremony, dinner and dancing.",
      "Confirm the guest flow from arrival to the lake-facing reception.",
    );
  }
  if (pkg?.id === "three_day_signature") {
    base.push("Walk the welcome, rehearsal dinner and farewell brunch spaces across the three days.");
  }
  if (pkg?.id === "winter_promo_venue_only") {
    base.push("Confirm future-year Winter Promo eligibility and the published bar and decor credits.");
  }
  return base;
}

function buildBrief(form: TourForm, pkg: PackageDefinition | undefined): string {
  return [
    "VISTAGLASS LAKESIDE ESTATES — TOUR PREPARATION BRIEF",
    "",
    `Prepared for: ${form.name}`,
    `Contact: ${form.email}${form.phone ? ` · ${form.phone}` : ""}`,
    `Visit format: ${TOUR_TYPES.find((type) => type.value === form.type)?.label ?? form.type}`,
    `Preferred date: ${formatDate(form.date)} · ${form.window}`,
    `Party: ${form.partySize} ${form.partySize === 1 ? "guest" : "guests"}`,
    `Focus: ${form.focus}`,
    pkg ? `Package to explore: ${pkg.name} (${pkg.tier})` : "Package to explore: open",
    "",
    "WHAT TO SEE",
    ...checklistFor(form.focus, pkg).map((item) => `- ${item}`),
    "",
    "NOTES",
    form.notes.trim() || "No additional notes.",
    "",
    "This preparation brief is not a booking request and does not reserve a date.",
    "Availability, promotional eligibility and final pricing are confirmed by the estate.",
    "Rates and terms lock on the date the contract is written, not the tour date.",
    "$1,000,000 event insurance is required and purchased separately.",
    "Conceptual architectural visualization · fictional estate.",
  ].join("\n");
}

const EMPTY_FORM: TourForm = {
  name: "",
  email: "",
  phone: "",
  date: "2027-04-10",
  window: WINDOWS[1] ?? WINDOWS[0]!,
  type: "in-person",
  partySize: 2,
  focus: FOCUS_OPTIONS[0]!,
  notes: "",
};

export function TourPage() {
  const [searchParams] = useSearchParams();
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [form, setForm] = useState<TourForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<string[]>([]);
  const [prepared, setPrepared] = useState(false);
  const [copied, setCopied] = useState(false);
  const briefRef = useRef<HTMLDivElement>(null);

  const seededPackageId = searchParams.get("package");
  const packageId: PackageId | undefined = isPackageId(seededPackageId) ? seededPackageId : undefined;

  useEffect(() => {
    const controller = new AbortController();
    fetchCatalog(controller.signal)
      .then(setCatalog)
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const date = searchParams.get("date");
    const guests = Number(searchParams.get("guests"));
    setForm((current) => ({
      ...current,
      date: date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : current.date,
      partySize: Number.isInteger(guests) && guests > 0 && guests <= 10 ? guests : current.partySize,
    }));
  }, [searchParams]);

  const pkg = catalog?.packages.find((item) => item.id === packageId);
  const checklist = useMemo(() => checklistFor(form.focus, pkg), [form.focus, pkg]);
  const brief = useMemo(() => buildBrief(form, pkg), [form, pkg]);

  function update<Key extends keyof TourForm>(key: Key, value: TourForm[Key]) {
    setForm((current) => ({ ...current, [key]: value }));
    if (prepared) setPrepared(false);
  }

  function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: string[] = [];
    if (form.name.trim().length < 2) nextErrors.push("Add the name the estate should welcome.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) nextErrors.push("Add a valid email address.");
    if (!form.date) nextErrors.push("Choose a preferred visit date.");
    if (form.date && form.date < "2026-01-01") nextErrors.push("Choose a date from 2026 onward.");
    setErrors(nextErrors);
    if (nextErrors.length > 0) return;

    setPrepared(true);
    setCopied(false);
    window.setTimeout(() => {
      briefRef.current?.scrollIntoView({ block: "start" });
    }, 60);
  }

  async function copyBrief() {
    try {
      await navigator.clipboard.writeText(brief);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  }

  function downloadBrief() {
    const blob = new Blob([brief], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "vistaglass-tour-preparation.txt";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <SiteHeader />
      <main id="main" className="subpage tour-page">
        <section className="tour-hero" aria-labelledby="tour-title">
          <div className="tour-hero__copy">
            <p className="eyebrow">Plan a visit</p>
            <h1 id="tour-title">
              Prepare for the visit
              <br />
              <em>before you arrive.</em>
            </h1>
            <p>
              Choose an estate walk, a virtual tour or a discovery call. Gather your questions and
              preferences in a private brief to keep for the visit.
            </p>
            <div className="tour-hero__note">
              <strong>Private preparation draft</strong>
              <span>Your details stay on this page. The estate confirms availability separately.</span>
            </div>
          </div>
          <div className="tour-hero__media">
            <EstateImage
              name="glass-chapel"
              alt="Glass chapel interior with floor-to-ceiling glass walls, wooden pews and warm ambient light."
              width={1672}
              height={941}
              priority
              sizes="(max-width: 980px) 100vw, 46vw"
            />
            <span className="tour-hero__caption">The Glass Pavilion · a room for the first look</span>
          </div>
        </section>

        <div className="tour-layout page-shell" id="visit-brief">
          <form className="tour-form" onSubmit={prepare} noValidate>
            <div className="tour-form__heading">
              <span>01</span>
              <div>
                <p className="eyebrow">The visit</p>
                <h2>Tell us how you would like to see it.</h2>
              </div>
            </div>

            <fieldset className="tour-types">
              <legend>Visit format</legend>
              {TOUR_TYPES.map((type) => (
                <label
                  key={type.value}
                  className={`tour-type ${form.type === type.value ? "tour-type--active" : ""}`}
                >
                  <input
                    type="radio"
                    name="tour-type"
                    value={type.value}
                    checked={form.type === type.value}
                    onChange={() => update("type", type.value)}
                  />
                  <span>
                    <strong>{type.label}</strong>
                    <em>{type.note}</em>
                  </span>
                </label>
              ))}
            </fieldset>

            <div className="field-pair">
              <label className="field">
                <span>Preferred date</span>
                <input
                  type="date"
                  min="2026-01-01"
                  max="2028-12-31"
                  value={form.date}
                  onChange={(event) => update("date", event.target.value)}
                />
              </label>
              <label className="field">
                <span>Preferred window</span>
                <select value={form.window} onChange={(event) => update("window", event.target.value)}>
                  {WINDOWS.map((window) => (
                    <option value={window} key={window}>
                      {window}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="field-pair field-pair--three">
              <label className="field">
                <span>Your name</span>
                <input
                  type="text"
                  autoComplete="name"
                  value={form.name}
                  onChange={(event) => update("name", event.target.value)}
                  placeholder="Alex and Jordan"
                />
              </label>
              <label className="field">
                <span>Email</span>
                <input
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={(event) => update("email", event.target.value)}
                  placeholder="you@example.com"
                />
              </label>
              <label className="field">
                <span>Phone · optional</span>
                <input
                  type="tel"
                  autoComplete="tel"
                  value={form.phone}
                  onChange={(event) => update("phone", event.target.value)}
                  placeholder="(417) 000-0000"
                />
              </label>
            </div>

            <div className="field-pair">
              <label className="field">
                <span>Party size</span>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={form.partySize}
                  onChange={(event) =>
                    update("partySize", Math.max(1, Math.min(10, Number(event.target.value) || 1)))
                  }
                />
              </label>
              <label className="field">
                <span>What should the visit focus on?</span>
                <select value={form.focus} onChange={(event) => update("focus", event.target.value)}>
                  {FOCUS_OPTIONS.map((focus) => (
                    <option value={focus} key={focus}>
                      {focus}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="field">
              <span>Anything the estate should know?</span>
              <textarea
                rows={4}
                value={form.notes}
                onChange={(event) => update("notes", event.target.value)}
                placeholder="A rain plan, an accessibility need, a question you want to ask in person…"
              />
            </label>

            {packageId && (
              <p className="tour-form__package">
                Exploring <strong>{pkg?.name ?? packageId}</strong> from your proposal.{" "}
                <Link className="text-link" to={proposalHref(packageId)}>
                  Return to the estimate
                </Link>
              </p>
            )}

            {errors.length > 0 && (
              <div className="notice notice--error" role="alert">
                <strong>One more detail before the brief.</strong>
                <ul>
                  {errors.map((error) => (
                    <li key={error}>{error}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="tour-form__actions">
              <button type="submit" className="button button--dark">
                Prepare my visit
                <ArrowIcon />
              </button>
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setForm(EMPTY_FORM);
                  setErrors([]);
                  setPrepared(false);
                }}
              >
                Reset the form
              </button>
            </div>
            <p className="tour-form__privacy">
              Preparation only. This page does not send, store or confirm a tour request.
            </p>
          </form>

          <aside className="tour-aside" aria-label="Visit preparation">
            <div className="tour-aside__card">
              <p className="eyebrow">Before you arrive</p>
              <h2>What a good visit covers.</h2>
              <ul className="check-list">
                {checklist.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="tour-aside__facts">
              <div>
                <span>Arrival</span>
                <strong>Table Rock Lake</strong>
              </div>
              <div>
                <span>Bring</span>
                <strong>Questions, not a deposit</strong>
              </div>
              <div>
                <span>Remember</span>
                <strong>Rates lock at contract, not tour</strong>
              </div>
            </div>
            <Link className="tour-aside__link" to="/estate">
              Explore the estate before you visit
              <ArrowIcon />
            </Link>
          </aside>
        </div>

        {prepared && (
          <section className="tour-brief-section" ref={briefRef} aria-labelledby="tour-brief-title">
            <div className="page-shell">
              <div className="tour-brief__head">
                <div>
                  <p className="eyebrow">Your preparation brief</p>
                  <h2 id="tour-brief-title">
                    Ready for the visit,
                    <br />
                    <em>{form.name.split(" ")[0] || "thoughtfully"}.</em>
                  </h2>
                </div>
                <div className="tour-brief__actions">
                  <button type="button" className="button button--dark" onClick={copyBrief}>
                    {copied ? "Brief copied" : "Copy brief"}
                  </button>
                  <button type="button" className="text-button" onClick={downloadBrief}>
                    Download .txt
                  </button>
                </div>
              </div>

              <div className="tour-brief" aria-live="polite">
                <div className="tour-brief__summary">
                  <div>
                    <span>Visit</span>
                    <strong>{TOUR_TYPES.find((type) => type.value === form.type)?.label}</strong>
                  </div>
                  <div>
                    <span>Date</span>
                    <strong>{formatDate(form.date)}</strong>
                  </div>
                  <div>
                    <span>Window</span>
                    <strong>{form.window}</strong>
                  </div>
                  <div>
                    <span>Party</span>
                    <strong>{form.partySize}</strong>
                  </div>
                  <div>
                    <span>Focus</span>
                    <strong>{form.focus}</strong>
                  </div>
                  <div>
                    <span>Package</span>
                    <strong>{pkg?.name ?? "Open exploration"}</strong>
                  </div>
                </div>
                <div className="tour-brief__checklist">
                  <h3>Ask on the day</h3>
                  <ol>
                    {checklist.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ol>
                </div>
                <div className="tour-brief__note">
                  <strong>Not a booking.</strong>
                  <p>
                    This brief is for your preparation. The estate confirms availability and final
                    pricing separately. Bring it to the visit, or keep it beside the proposal.
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
