import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { PackageDefinition, PackageId } from "@vistaglass/domain";
import { fetchCatalog, type CatalogResponse } from "../api.js";
import { ArrowIcon } from "../components/Brand.js";
import { EstateImage } from "../components/EstateImage.js";
import { SiteFooter } from "../components/SiteFooter.js";
import { SiteHeader } from "../components/SiteHeader.js";
import { proposalHref } from "../query.js";

const PACKAGE_IMAGES: Record<PackageId, { image: string; alt: string }> = {
  elopement: {
    image: "glass-chapel-evening",
    alt: "Glass chapel at evening, illuminated by warm uplighting beneath a twilight sky.",
  },
  micro_wedding: {
    image: "glass-chapel",
    alt: "Glass chapel interior with floor-to-ceiling glass walls, wooden pews and warm ambient light.",
  },
  venue_only: {
    image: "lakeside-reception",
    alt: "Lakeside reception hall with long wooden tables, crystal glassware and lake-facing windows at golden hour.",
  },
  winter_promo_venue_only: {
    image: "glass-chapel-evening",
    alt: "Glass chapel at evening, illuminated by warm uplighting beneath a twilight sky.",
  },
  momentum: {
    image: "estate-hero",
    alt: "Vistaglass estate at dusk with a glowing glass pavilion, landscaped path and lake.",
  },
  three_day_signature: {
    image: "woodland-treehouse",
    alt: "Elevated woodland treehouse of glass and wood among pine trees with a distant lake view.",
  },
};

type MomentId = "before" | "morning" | "ceremony" | "evening" | "stay";
type MomentState = "included" | "optional" | "none";

const DAY_MOMENTS: { id: MomentId; label: string; hint: string }[] = [
  { id: "before", label: "Before", hint: "Planning & setup" },
  { id: "morning", label: "Morning", hint: "Getting ready" },
  { id: "ceremony", label: "Ceremony", hint: "The vows" },
  { id: "evening", label: "Evening", hint: "Reception" },
  { id: "stay", label: "Stay", hint: "Overnight & extra days" },
];

const STATE_TEXT: Record<MomentState, string> = {
  included: "included",
  optional: "optional add-on",
  none: "not in this package",
};

/** Places a published inclusion on the day. Presentation only: the text itself is unchanged. */
function momentsFor(item: string): MomentId[] {
  const t = item.toLowerCase();
  if (t.includes("everything in venue-only")) return ["morning", "ceremony", "evening"];
  if (t.includes("estate buyout")) return ["morning", "ceremony", "evening", "stay"];
  if (/welcome|rehearsal|brunch/.test(t)) return ["before", "stay"];
  if (/planning meeting|setup/.test(t)) return ["before"];
  if (/suites|coffee/.test(t)) return ["morning"];
  if (/ceremony and reception|access windows|events team|micro-event window/.test(t)) return ["ceremony", "evening"];
  if (/cake and officiant/.test(t)) return ["ceremony", "evening"];
  if (/lodging|canopy village|treehouse|bonus day/.test(t)) return ["stay"];
  if (/ceremony|officiant|bouquet|rain backup/.test(t)) return ["ceremony"];
  return ["evening"];
}

function isOptional(item: string): boolean {
  return /^optional\b|\bavailable$/i.test(item.trim());
}

function shapeOfDay(pkg: PackageDefinition) {
  return DAY_MOMENTS.map((moment) => {
    let state: MomentState = "none";
    let continuesFrom: string | null = null;
    const items: string[] = [];
    for (const item of pkg.inclusions) {
      const placed = momentsFor(item);
      if (!placed.includes(moment.id)) continue;
      if (isOptional(item)) {
        if (state === "none") state = "optional";
      } else {
        state = "included";
      }
      // List each inclusion once, under the first part of the day it touches.
      if (placed[0] === moment.id) items.push(item);
      else continuesFrom ??= DAY_MOMENTS.find((m) => m.id === placed[0])?.label ?? null;
    }
    return { ...moment, state, items, continuesFrom };
  });
}

function DayStrip({ pkg }: { pkg: PackageDefinition }) {
  const day = shapeOfDay(pkg);
  return (
    <span className="pk-strip" role="img" aria-label={day.map((m) => `${m.label}: ${STATE_TEXT[m.state]}`).join(", ")}>
      {day.map((m) => (
        <span className={`pk-strip__seg pk-strip__seg--${m.state}`} key={m.id} title={`${m.label}: ${STATE_TEXT[m.state]}`} />
      ))}
    </span>
  );
}

const COMPARE_ROWS = [
  ["tier", "Tier"],
  ["purpose", "Best for"],
  ["capacity", "Capacity"],
  ["pricing", "Published pricing"],
  ["dayRates", "Day rates"],
  ["incentives", "Incentives"],
  ["lodging", "Lodging"],
  ["included", "Included"],
  ["separate", "Separate or confirm"],
] as const;

function compareValue(pkg: PackageDefinition, key: string): string {
  switch (key) {
    case "tier":
      return pkg.tier;
    case "purpose":
      return pkg.eyebrow;
    case "capacity":
      return pkg.capacityNote;
    case "pricing":
      return pkg.pricingSummary;
    case "dayRates":
      return pkg.capabilities.dayRates ? "Published day bands" : "Confirmed with the estate";
    case "incentives":
      return pkg.capabilities.incentives ? "Conditional incentives available" : "Not applicable";
    case "lodging":
      return pkg.capabilities.lodgingUnits ? "12–15 Canopy Village units" : "Optional or separate";
    case "included":
      return pkg.inclusions.slice(0, 3).join(" · ");
    case "separate":
      return pkg.boundaries[0] ?? "Confirmed with the estate";
    default:
      return "";
  }
}

export function PackagesPage() {
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<PackageId[]>(["momentum", "venue_only"]);

  useEffect(() => {
    const controller = new AbortController();
    fetchCatalog(controller.signal)
      .then(setCatalog)
      .catch((reason: unknown) => {
        if (reason instanceof DOMException && reason.name === "AbortError") return;
        setError("The package catalogue could not be loaded.");
      });
    return () => controller.abort();
  }, []);

  const packages = catalog?.packages ?? [];
  const compared = packages.filter((pkg) => selected.includes(pkg.id));

  function toggleCompare(packageId: PackageId) {
    setSelected((current) => {
      if (current.includes(packageId)) return current.filter((id) => id !== packageId);
      if (current.length >= 3) return current;
      return [...current, packageId];
    });
  }

  return (
    <>
      <SiteHeader />
      <main id="main" className="subpage">
        <section className="page-hero page-hero--packages" aria-labelledby="packages-title">
          <div className="page-hero__media" aria-hidden="true">
            <EstateImage
              name="wedding-table"
              alt=""
              width={1536}
              height={1024}
              priority
              sizes="100vw"
            />
            <div className="page-hero__shade" />
          </div>
          <div className="page-hero__content">
            <p className="eyebrow eyebrow--light">Six published ways to gather</p>
            <h1 id="packages-title">
              The right package
              <br />
              <em>is a point of view.</em>
            </h1>
            <p className="page-hero__lede">
              From a two-person lakefront ceremony to a full weekend buyout. Every package below is
              priced by the same deterministic core, with the same visible exclusions.
            </p>
          </div>
          <div className="page-hero__foot">
            <span>225 guest maximum</span>
            <span>Micro cap: 50</span>
            <span>Canopy Village: 15 residences</span>
          </div>
        </section>

        <section className="packages-intro" aria-labelledby="packages-intro-title">
          <div>
            <p className="eyebrow">Start with the shape of the day</p>
            <h2 id="packages-intro-title">
              Compare what is included.
              <br />
              <em>Then compare what is not.</em>
            </h2>
          </div>
          <p>
            Select up to three packages to compare side by side. Published prices are starting points
            for the named day band; the proposal studio resolves your date, guest count and add-ons
            against the live pricing core.
          </p>
        </section>

        {error && (
          <div className="page-shell">
            <div className="notice notice--error" role="alert">
              <strong>The catalogue is unavailable.</strong>
              <p>{error}</p>
            </div>
          </div>
        )}

        <section className="pk-list page-shell" aria-label="Published wedding packages">
          <div className="pk-legend">
            <p>
              Each package laid against the same day, from its published inclusions.
            </p>
            <ul aria-label="Legend">
              <li><span className="pk-swatch pk-swatch--included" aria-hidden="true" />Included</li>
              <li><span className="pk-swatch pk-swatch--optional" aria-hidden="true" />Optional add-on</li>
              <li><span className="pk-swatch" aria-hidden="true" />Not in this package</li>
            </ul>
            <a className="pk-legend__jump" href="#compare-title">
              Compare{selected.length > 0 ? ` (${selected.length})` : ""}
              <span aria-hidden="true"> ↓</span>
            </a>
          </div>

          {packages.map((pkg) => {
            const image = PACKAGE_IMAGES[pkg.id];
            const isSelected = selected.includes(pkg.id);
            const atLimit = selected.length >= 3 && !isSelected;
            const day = shapeOfDay(pkg);
            return (
              <article
                className={`pk-band ${isSelected ? "pk-band--selected" : ""}`}
                key={pkg.id}
                aria-labelledby={`pk-${pkg.id}`}
              >
                <div className="pk-band__media">
                  <EstateImage
                    name={image.image}
                    alt={image.alt}
                    width={pkg.id === "venue_only" || pkg.id === "momentum" ? 1536 : 1672}
                    height={pkg.id === "venue_only" || pkg.id === "momentum" ? 1024 : 941}
                    sizes="(max-width: 1080px) 100vw, 280px"
                  />
                  <span className="pk-band__tier">{pkg.tier}</span>
                </div>

                <div className="pk-band__head">
                  <div>
                    <p className="pk-band__eyebrow">{pkg.eyebrow}</p>
                    <h2 id={`pk-${pkg.id}`}>{pkg.name}</h2>
                    <p className="pk-band__description">{pkg.description}</p>
                  </div>
                  <dl className="pk-band__terms">
                    <dt className="sr-only">Published pricing</dt>
                    <dd className="pk-band__price">{pkg.pricingSummary}</dd>
                    <dt className="sr-only">Capacity</dt>
                    <dd>{pkg.capacityNote}</dd>
                  </dl>
                </div>

                <ol className="pk-day" aria-label={`${pkg.name} across the day`}>
                  {day.map((moment) => (
                    <li className={`pk-day__moment pk-day__moment--${moment.state}`} key={moment.id}>
                      <span className="pk-day__bar" aria-hidden="true" />
                      <p className="pk-day__label">
                        {moment.label}
                        <span className="pk-day__hint">{moment.hint}</span>
                        <span className="sr-only">: {STATE_TEXT[moment.state]}</span>
                      </p>
                      {moment.items.length > 0 ? (
                        <ul>
                          {moment.items.map((item) => (
                            <li key={item}>{item}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="pk-day__none">
                          {moment.state === "none"
                            ? "Not in this package"
                            : `Continues from ${moment.continuesFrom ?? "earlier"}`}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>

                <div className="pk-band__foot">
                  <p className="pk-band__separate">
                    <span>Separately</span>
                    {pkg.boundaries[0]}
                  </p>
                  <label className={`compare-toggle ${atLimit ? "compare-toggle--disabled" : ""}`}>
                    <input
                      type="checkbox"
                      checked={isSelected}
                      disabled={atLimit}
                      onChange={() => toggleCompare(pkg.id)}
                    />
                    <span>{isSelected ? "Selected to compare" : atLimit ? "Compare is full (3)" : "Add to compare"}</span>
                  </label>
                  <div className="pk-band__actions">
                    <Link className="button button--dark" to={proposalHref(pkg.id)}>
                      Build this proposal
                      <ArrowIcon />
                    </Link>
                    <Link className="text-link" to="/tour">
                      Plan a visit
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
          {!catalog && !error && (
            <div className="pk-band pk-band--skeleton" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
          )}
        </section>

        <section className="compare-section" aria-labelledby="compare-title">
          <div className="page-shell">
            <div className="compare-heading">
              <div>
                <p className="eyebrow">Side by side</p>
                <h2 id="compare-title">The differences, plainly.</h2>
              </div>
              <p>
                {compared.length === 0
                  ? "Choose up to three packages above to build a comparison."
                  : `${compared.length} of 3 selected. Published summaries, not a final quote.`}
              </p>
            </div>

            {compared.length > 0 ? (
              <div className="compare-table-wrap" tabIndex={0} role="region" aria-label="Package comparison table">
                <table className="compare-table">
                  <caption className="sr-only">Comparison of selected Vistaglass packages</caption>
                  <thead>
                    <tr>
                      <th scope="col">Detail</th>
                      {compared.map((pkg) => (
                        <th scope="col" key={pkg.id}>
                          <span>{pkg.tier}</span>
                          {pkg.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <th scope="row">Shape of the day</th>
                      {compared.map((pkg) => (
                        <td key={pkg.id}>
                          <DayStrip pkg={pkg} />
                        </td>
                      ))}
                    </tr>
                    {COMPARE_ROWS.map(([key, label]) => (
                      <tr key={key}>
                        <th scope="row">{label}</th>
                        {compared.map((pkg) => (
                          <td key={pkg.id}>{compareValue(pkg, key)}</td>
                        ))}
                      </tr>
                    ))}
                    <tr>
                      <th scope="row">Proposal</th>
                      {compared.map((pkg) => (
                        <td key={pkg.id}>
                          <Link className="text-link" to={proposalHref(pkg.id)}>
                            Open
                          </Link>
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="compare-empty">No packages selected yet.</p>
            )}

            <div className="compare-actions">
              <Link className="button button--dark" to="/proposal">
                Open the proposal studio
                <ArrowIcon />
              </Link>
              <Link className="text-link" to="/#concierge">
                Ask the concierge for a recommendation
              </Link>
            </div>
          </div>
        </section>

        <section className="packages-closing page-shell" aria-labelledby="packages-closing-title">
          <p className="eyebrow">A note on numbers</p>
          <h2 id="packages-closing-title">
            The package is the beginning.
            <br />
            <em>The date makes it real.</em>
          </h2>
          <p>
            Published pricing is deliberately transparent. A Saturday in peak season is not priced
            like a Friday in February, and a venue-only contract does not pretend to include
            catering. The proposal studio resolves the difference.
          </p>
          <Link className="button button--light" to="/proposal">
            Build a dated proposal
            <ArrowIcon />
          </Link>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
