import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowIcon } from "../components/Brand.js";
import { Concierge } from "../components/Concierge.js";
import { EstateImage } from "../components/EstateImage.js";
import { IntroFilm, motionAllowed, shouldPlayIntro } from "../components/IntroFilm.js";
import { SiteFooter } from "../components/SiteFooter.js";
import { SiteHeader } from "../components/SiteHeader.js";
import { CONCEPT_NOTE } from "../content.js";
import { PavilionExhibit } from "../atelier/PavilionExhibit.js";

export function LandingPage() {
  const [intro, setIntro] = useState(shouldPlayIntro);
  const [plateFilm, setPlateFilm] = useState(false);

  return (
    <>
      <SiteHeader />
      <main id="main" className="journal-home">
        <section id="pavilion" className="atelier-home atelier-home--hero" aria-labelledby="hero-title">
          <div className="page-shell atelier-home__intro">
            <div className="atelier-home__index">
              <span>The Glass Pavilion</span>
              <span>Table Rock Lake, Missouri</span>
            </div>
            <div className="atelier-home__head">
              <div>
                <p className="eyebrow">Vistaglass Lakeside Estates</p>
                <h1 id="hero-title">A lakeside estate <em>for weddings.</em></h1>
              </div>
              <div className="atelier-home__copy">
                <p>Vows in the Glass Pavilion, dinner at the water, and a weekend beneath the trees.</p>
                <div className="atelier-home__actions">
                  <a className="button button--light" href="#estate">Explore the estate <ArrowIcon /></a>
                  <Link className="text-link text-link--light" to="/proposal">Begin your proposal <ArrowIcon /></Link>
                </div>
              </div>
            </div>
          </div>
          <div className="atelier-home__stage">
            <PavilionExhibit />
            {intro && <IntroFilm onDone={() => setIntro(false)} />}
          </div>
          <div className="page-shell atelier-home__foot">
            <dl>
              <div><dt>Setting</dt><dd>20 lakeside acres</dd></div>
              <div><dt>Capacity</dt><dd>225 guests</dd></div>
              <div><dt>Overnight</dt><dd>15 residences</dd></div>
            </dl>
            <p className="concept-note">{CONCEPT_NOTE}</p>
          </div>
        </section>

        <section className="journal-cover page-shell" aria-labelledby="journal-plate-title">
          <div className="journal-cover__index">
            <span>The Glasshouse Journal</span>
            <span>Architectural Film &amp; Plate</span>
          </div>
          <div className="journal-cover__grid">
            <div className="journal-cover__copy">
              <p className="eyebrow">The Glass Pavilion · Model Room</p>
              <h2 id="journal-plate-title">Walk the pavilion <em>in full view.</em></h2>
              <p>
                A glazed gable, a bronze-roofed nave, and 140 seats overlooking Table Rock Lake.
                Preview the architectural arrival film or open the standalone model room.
              </p>
              <div className="journal-cover__links">
                <Link className="button button--dark" to="/model">Open the full model room <ArrowIcon /></Link>
                <a className="text-link" href="#pavilion">Return to the 3D stage <ArrowIcon /></a>
              </div>
            </div>
            <figure className="journal-cover__plate">
              <div className="hero__media journal-cover__media">
                <EstateImage name="estate-hero" alt="A glowing glass pavilion beside the lake at dusk." width={1672} height={941} priority />
                {plateFilm && <IntroFilm onDone={() => setPlateFilm(false)} />}
              </div>
              <figcaption>
                <span>Arrival court <i>·</i> Dusk</span>
                {motionAllowed() && !plateFilm && (
                  <button type="button" className="journal-film-trigger" onClick={() => setPlateFilm(true)}>
                    <span aria-hidden="true">▶</span> Play estate film
                  </button>
                )}
              </figcaption>
            </figure>
          </div>
        </section>

        <section id="estate" className="journal-journey page-shell" aria-labelledby="estate-title">
          <div className="journal-journey__intro">
            <p className="eyebrow">The estate</p>
            <h2 id="estate-title">From the pavilion <em>to the water.</em></h2>
            <p>Begin beneath the bronze roof of the Glass Pavilion. Follow the shore to dinner in the Lakeside Hall, then retire to a bungalow or a treehouse in Canopy Village.</p>
            <Link className="text-link" to="/estate">Walk through the estate <ArrowIcon /></Link>
          </div>
          <figure className="journal-journey__chapel">
            <EstateImage name="glass-chapel" alt="The pavilion aisle and its glass roof looking toward the lake." width={1672} height={941} />
            <figcaption>The Glass Pavilion</figcaption>
          </figure>
          <figure className="journal-journey__hall">
            <EstateImage name="lakeside-reception" alt="Tables set for dinner in the Lakeside Hall." width={1536} height={1024} />
            <figcaption>Lakeside Hall</figcaption>
          </figure>
        </section>

        <section className="cinema journal-exhibit" aria-labelledby="cinema-title">
          <div className="journal-exhibit__inner page-shell">
            <figure>
              <img src="/cinema/journal-maquette.webp" alt="Architectural model of the glass pavilion on a limestone plinth." width={768} height={432} loading="lazy" />
              <figcaption>Architectural study <i>·</i> Bronze and glass</figcaption>
            </figure>
            <div>
              <p className="eyebrow">The model room</p>
              <h2 id="cinema-title">Under the <em>glass roof.</em></h2>
              <p>Turn the pavilion to see how the bronze roof spans the ceremony room and how the terrace meets the shoreline.</p>
              <Link className="button button--light" to="/model">Open the pavilion in the model room <ArrowIcon /></Link>
            </div>
          </div>
        </section>

        <Concierge />

        <section className="journal-planning page-shell" aria-labelledby="planning-title">
          <EstateImage name="wedding-table" alt="Linen, crystal glassware and roses at a wedding table." width={1536} height={1024} />
          <div>
            <p className="eyebrow">The wedding</p>
            <h2 id="planning-title">Set the table. <em>Make it yours.</em></h2>
            <p>Explore six collections, from a ceremony for two to an estate weekend. Then put your date, guest count and choices into a private proposal.</p>
            <Link className="button button--dark" to="/packages">View the collections <ArrowIcon /></Link>
            <Link className="text-link" to="/tour">Prepare a private visit <ArrowIcon /></Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
