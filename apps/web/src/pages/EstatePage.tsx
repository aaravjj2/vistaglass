import { Link } from "react-router-dom";
import { ArrowIcon } from "../components/Brand.js";
import { EstateImage } from "../components/EstateImage.js";
import { SiteFooter } from "../components/SiteFooter.js";
import { SiteHeader } from "../components/SiteHeader.js";
import { SpatialRotunda } from "../components/SpatialRotunda.js";
import { ESTATE_FACTS, STAYS, CONCEPT_NOTE } from "../content.js";

export function EstatePage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="subpage">
        <section className="page-hero page-hero--estate" aria-labelledby="estate-title">
          <div className="page-hero__media" aria-hidden="true">
            <EstateImage
              name="lakeside-bungalow"
              alt=""
              width={1672}
              height={941}
              priority
              sizes="100vw"
            />
            <div className="page-hero__shade" />
          </div>
          <div className="page-hero__content">
            <p className="eyebrow eyebrow--light">Table Rock Lake · Ozarks, Missouri</p>
            <h1 id="estate-title">
              Twenty acres,
              <br />
              <em>one continuous view.</em>
            </h1>
            <p className="page-hero__lede">
              A glass pavilion in the trees, a hall at the water, and residences close enough that
              the last guest never has to leave early.
            </p>
          </div>
          <div className="page-hero__foot">
            <span>20 lakeside acres</span>
            <span>225 guest maximum</span>
            <span>15 Canopy Village residences</span>
          </div>
        </section>

        <section className="estate-lead page-shell" aria-labelledby="estate-lead-title">
          <div>
            <p className="eyebrow">The estate</p>
            <h2 id="estate-lead-title">
              Architecture that holds
              <br />
              <em>the light and the occasion.</em>
            </h2>
          </div>
          <div className="estate-lead__body">
            <p className="standfirst">
              Vistaglass is conceived as a place of quiet arrival: a glass pavilion in the trees, a
              hall at the water, and a village of treehouses for the people who matter most.
            </p>
            <p>See the estate from the arrival court to the late table, then look inside the pavilion model.</p>
            <a className="text-link" href="#spatial-title">Explore the spaces <ArrowIcon /></a>
          </div>
        </section>

        <section className="estate-facts page-shell" aria-label="Estate facts">
          {ESTATE_FACTS.map((fact) => (
            <article key={fact.label}>
              <span>{fact.label}</span>
              <strong>{fact.value}</strong>
              <p>{fact.detail}</p>
            </article>
          ))}
        </section>

        <section className="spatial-section" aria-labelledby="spatial-title">
          <div className="page-shell">
            <div className="section-heading">
              <div>
                <p className="eyebrow">The spatial sequence</p>
                <h2 id="spatial-title">
                  Move through the estate,
                  <br />
                  <em>room by room.</em>
                </h2>
              </div>
              <p>
                A spatial index of the estate, room by room: ceremony in the pavilion, reception at
                the water, and the village waiting in the trees. To turn the building itself, open
                the model room below.
              </p>
            </div>

            <SpatialRotunda />
            <p className="section-note">{CONCEPT_NOTE}</p>
          </div>
        </section>

        <section className="estate-study page-shell" aria-labelledby="estate-study-title">
          <figure>
            <img src="/cinema/journal-aisle.webp" width={768} height={432} loading="lazy"
              alt="Rendered view along the Glass Pavilion aisle toward the far glazed gable." />
            <figcaption>The Glass Pavilion · Interior study</figcaption>
          </figure>
          <div>
            <p className="eyebrow">The ceremony room</p>
            <h2 id="estate-study-title">From terrace <em>to aisle.</em></h2>
            <p>See how the roof frames the approach, then look along the nave in the interactive pavilion model.</p>
            <Link className="button button--dark" to="/model">Open the model room <ArrowIcon /></Link>
          </div>
        </section>

        <section className="stay-section" aria-labelledby="stay-title">
          <div className="page-shell">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Overnight</p>
                <h2 id="stay-title">
                  The last guest
                  <br />
                  <em>never has to leave early.</em>
                </h2>
              </div>
              <p>
                Canopy Village holds fifteen elevated residences. The 3-Day Signature Estate includes
                a twelve-unit minimum block; individual stays are confirmed with the estate.
              </p>
            </div>

            <div className="stay-grid">
              {STAYS.map((stay) => (
                <article className="stay-card" key={stay.name}>
                  <div className="stay-card__media">
                    <EstateImage
                      name={stay.image}
                      alt={stay.alt}
                      width={1672}
                      height={941}
                      sizes="(max-width: 760px) 100vw, 50vw"
                    />
                  </div>
                  <div className="stay-card__copy">
                    <p className="eyebrow">{stay.name}</p>
                    <h3>{stay.caption}</h3>
                    <p>{stay.detail}</p>
                  </div>
                </article>
              ))}
            </div>

            <div className="stay-note">
              <span>15</span>
              <div>
                <strong>Canopy Village residences</strong>
                <p>
                  A twelve-unit minimum applies to the full-weekend buyout. Lodging tax and
                  housekeeping are quoted separately from the venue fee.
                </p>
              </div>
              <Link className="text-link" to="/packages">
                See the 3-Day Estate
              </Link>
            </div>
          </div>
        </section>

        <section className="practical page-shell" aria-labelledby="estate-practical-title">
          <div className="section-heading section-heading--tight">
            <div>
              <p className="eyebrow">The fine print, in plain sight</p>
              <h2 id="estate-practical-title">What the estate asks of the day.</h2>
            </div>
            <p>
              A proposal should make the decision clearer, not more difficult. These are the
              constraints that stay visible from the first estimate to the final contract.
            </p>
          </div>
          <div className="practical__grid">
            <article>
              <span className="practical__number">225</span>
              <h3>Maximum event capacity</h3>
              <p>
                Lakeside Hall holds up to 225 guests. Micro-Weddings are capped at 50, and the
                Mezzanine Lounge is held to 50.
              </p>
            </article>
            <article>
              <span className="practical__number">1 hr</span>
              <h3>Breakdown buffer</h3>
              <p>
                Closing time means breakdown is complete. A one-hour vendor buffer is required after
                the event, and the music and bar curfew arrives earlier.
              </p>
            </article>
            <article>
              <span className="practical__number">In-house</span>
              <h3>Bar service</h3>
              <p>
                All alcohol in the venue and parking area is supplied by Vistaglass Culinary &amp;
                Bar. Personal drinks are permitted only on the lodging campus.
              </p>
            </article>
            <article>
              <span className="practical__number">$1M</span>
              <h3>Event insurance</h3>
              <p>
                A $1,000,000 policy listing the estate as additional insured is required and
                purchased separately. Rates lock when a contract is written.
              </p>
            </article>
          </div>
        </section>

        <section className="estate-cta" aria-labelledby="estate-cta-title">
          <div className="estate-cta__media" aria-hidden="true">
            <EstateImage
              name="glass-chapel-evening"
              alt=""
              width={1672}
              height={941}
              sizes="100vw"
            />
          </div>
          <div className="estate-cta__content">
            <p className="eyebrow eyebrow--light">A considered beginning</p>
            <h2 id="estate-cta-title">
              See the estate.
              <br />
              <em>Then see the numbers.</em>
            </h2>
            <div className="estate-cta__actions">
              <Link className="button button--light" to="/tour">
                Prepare a private visit
                <ArrowIcon />
              </Link>
              <Link className="text-link text-link--light" to="/proposal">
                Open the proposal studio
              </Link>
            </div>
            <p className="concept-note">{CONCEPT_NOTE}</p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
