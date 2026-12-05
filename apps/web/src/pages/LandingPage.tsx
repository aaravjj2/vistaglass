import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowIcon } from "../components/Brand.js";
import { Concierge } from "../components/Concierge.js";
import { IntroFilm, motionAllowed, shouldPlayIntro } from "../components/IntroFilm.js";
import { SiteFooter } from "../components/SiteFooter.js";
import { SiteHeader } from "../components/SiteHeader.js";

const spaces = [
  {
    number: "01",
    title: "The Glass Pavilion",
    caption: "A ceremony room held by glass, timber and the lake beyond.",
    image: "glass-chapel",
    alt: "Glass chapel interior with floor-to-ceiling glass walls, wooden pews and warm ambient light.",
    size: "wide",
    width: 1672,
    height: 941,
  },
  {
    number: "02",
    title: "Lakeside Hall",
    caption: "Long tables, crystal and golden-hour light for the reception.",
    image: "lakeside-reception",
    alt: "Lakeside reception hall with long wooden tables, crystal glassware and lake-facing windows at golden hour.",
    size: "standard",
    width: 1536,
    height: 1024,
  },
  {
    number: "03",
    title: "The evening chapel",
    caption: "After dark, the architecture becomes the light source.",
    image: "glass-chapel-evening",
    alt: "Glass chapel at evening, illuminated by warm uplighting beneath a twilight sky.",
    size: "standard",
    width: 1672,
    height: 941,
  },
  {
    number: "04",
    title: "Canopy Village",
    caption: "Elevated treehouses for a weekend that does not need to end.",
    image: "woodland-treehouse",
    alt: "Elevated woodland treehouse of glass and wood among pine trees with a distant lake view.",
    size: "standard",
    width: 1672,
    height: 941,
  },
  {
    number: "05",
    title: "Lakeside bungalow",
    caption: "Low, quiet architecture at the water's edge.",
    image: "lakeside-bungalow",
    alt: "Lakeside bungalow with glass walls, a stone foundation and a deck overlooking the lake at dusk.",
    size: "standard",
    width: 1672,
    height: 941,
  },
  {
    number: "06",
    title: "The table",
    caption: "The smallest details carry the largest sense of occasion.",
    image: "wedding-table",
    alt: "Editorial wedding table setting with linen, crystal glassware, silver cutlery and white roses.",
    size: "wide",
    width: 1536,
    height: 1024,
  },
];

export function LandingPage() {
  const [intro, setIntro] = useState(shouldPlayIntro);
  const [takes, setTakes] = useState(0);

  const endIntro = () => {
    setIntro(false);
    setTakes((n) => n + 1);
  };

  return (
    <>
      {intro && <IntroFilm onDone={endIntro} />}
      <SiteHeader overlay />
      <main id="main">
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero__media" aria-hidden="true">
            <picture>
              <source srcSet="/estate/estate-hero.avif" type="image/avif" />
              <img
                src="/estate/estate-hero.webp"
                alt=""
                width="1672"
                height="941"
                fetchPriority="high"
              />
            </picture>
            <div className="hero__shade" />
          </div>

          <div className="hero__content" key={takes}>
            <p className="eyebrow eyebrow--light">The Glasshouse Journal · Table Rock Lake</p>
            <h1 id="hero-title">
              A lakeside estate,
              <br />
              <em>composed for celebration.</em>
            </h1>
            <p className="hero__lede">
              Twenty acres of glass, timber and water — an editorial wedding estate where the
              proposal is as considered as the day itself.
            </p>
            <div className="hero__actions">
              <Link className="button button--light" to="/proposal">
                Begin your proposal
                <ArrowIcon />
              </Link>
              <a className="text-link text-link--light" href="#concierge">
                Meet the concierge
              </a>
              <a className="text-link text-link--light" href="#estate">
                Explore the estate
              </a>
            </div>
          </div>

          <div className="hero__foot">
            <dl className="hero__facts">
              <div>
                <dt>Setting</dt>
                <dd>20 lakeside acres</dd>
              </div>
              <div>
                <dt>Capacity</dt>
                <dd>225 guests</dd>
              </div>
              <div>
                <dt>Stay</dt>
                <dd>15 village residences</dd>
              </div>
            </dl>
            <div className="hero__foot-end">
              {motionAllowed() && (
                <button type="button" className="replay-intro" onClick={() => setIntro(true)}>
                  Replay intro <span aria-hidden="true">↺</span>
                </button>
              )}
              <p className="concept-note">Conceptual architectural visualization · fictional estate</p>
            </div>
          </div>

          <a className="hero__cue" href="#concierge" aria-label="Scroll to the concierge">
            <span>Scroll</span>
            <i aria-hidden="true" />
          </a>
        </section>

        <Concierge />

        <section className="estate-intro" id="estate" aria-labelledby="estate-title">
          <div className="estate-intro__lead">
            <p className="eyebrow">The estate</p>
            <h2 id="estate-title">
              Architecture that holds
              <br />
              <em>the light and the occasion.</em>
            </h2>
          </div>
          <div className="estate-intro__body">
            <p className="standfirst">
              Vistaglass is conceived as a place of quiet arrival: a glass pavilion in the trees,
              a hall at the water, and residences close enough that the last guest never has to
              leave early.
            </p>
            <p>
              The Glasshouse Journal is our editorial language — real materials, controlled light,
              and a rhythm that moves from landscape to architecture to the table. Nothing is
              decorative for its own sake. Everything is here to help you picture the day.
            </p>
            <div className="estate-intro__signature">
              <span className="hairline" aria-hidden="true" />
              <span>Lakeside luxury, plainly explained</span>
            </div>
          </div>
        </section>

        <section className="spaces" id="spaces" aria-labelledby="spaces-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">The spaces</p>
              <h2 id="spaces-title">A sequence of rooms, each with its own weather.</h2>
            </div>
            <p>
              Ceremony, reception and lodging are composed as one continuous landscape rather than
              separate venue rooms.
            </p>
          </div>

          <div className="spaces__grid">
            {spaces.map((space) => (
              <figure className={`space-card space-card--${space.size}`} key={space.number}>
                <div className="space-card__image">
                  <picture>
                    <source srcSet={`/estate/${space.image}.avif`} type="image/avif" />
                    <img
                      src={`/estate/${space.image}.webp`}
                      alt={space.alt}
                      loading="lazy"
                      width={space.width}
                      height={space.height}
                    />
                  </picture>
                </div>
                <figcaption>
                  <span className="space-card__number">{space.number}</span>
                  <div>
                    <h3>{space.title}</h3>
                    <p>{space.caption}</p>
                  </div>
                </figcaption>
              </figure>
            ))}
          </div>
          <p className="section-note">Conceptual architectural visualization · fictional estate</p>
        </section>

        <section className="cinema" aria-labelledby="cinema-title">
          <div className="cinema__media" aria-hidden="true">
            <picture>
              <source srcSet="/estate/lakeside-bungalow.avif" type="image/avif" />
              <img
                src="/estate/lakeside-bungalow.webp"
                alt=""
                loading="lazy"
                width="1672"
                height="941"
              />
            </picture>
            <div className="cinema__grade" />
          </div>
          <div className="cinema__content">
            <p className="eyebrow eyebrow--light">Dusk · the second chapter</p>
            <h2 id="cinema-title">
              Then the light
              <br />
              <em>changes the room.</em>
            </h2>
            <p>
              The same glass, the same trees. After sunset the estate becomes a lantern, the lake
              turns to ink, and the evening has somewhere to go.
            </p>
            <Link className="text-link text-link--light" to="/model">
              Turn the estate in three dimensions
            </Link>
          </div>
          <div className="cinema__meta">
            <span>36.6° N · Table Rock Lake</span>
            <span>Golden hour → dusk</span>
            <span>Twenty acres, one continuous view</span>
          </div>
        </section>

        <section className="proposal-band" id="proposal" aria-labelledby="proposal-title">
          <div className="proposal-band__copy">
            <p className="eyebrow eyebrow--light">The proposal studio</p>
            <h2 id="proposal-title">
              Watch the estate
              <br />
              <em>proposal take shape.</em>
            </h2>
            <p>
              Choose a package, a date and a guest count. The studio assembles an itemised
              estimate in real time — venue, culinary, service, Missouri tax range and payment
              schedule.
            </p>
            <ul className="proposal-band__list">
              <li>Six published packages, including Venue-Only, Momentum and the 3-Day Estate.</li>
              <li>Every figure computed by a deterministic pricing core — never improvised.</li>
              <li>Tax and service-charge treatment shown as an explicit range, not hidden.</li>
            </ul>
            <Link className="button button--light" to="/proposal">
              Enter the proposal studio
              <ArrowIcon />
            </Link>
          </div>
          <div className="proposal-band__image">
            <picture>
              <source srcSet="/estate/wedding-table.avif" type="image/avif" />
              <img
                src="/estate/wedding-table.webp"
                alt="Wedding table detail with crystal, linen and a centrepiece of white roses."
                loading="lazy"
                width="1536"
                height="1024"
              />
            </picture>
            <span className="proposal-band__caption">The table · a study in occasion</span>
          </div>
        </section>

        <section className="practical" aria-labelledby="practical-title">
          <div className="section-heading section-heading--tight">
            <div>
              <p className="eyebrow">Before you begin</p>
              <h2 id="practical-title">The details that shape a proposal.</h2>
            </div>
            <p>
              A planning estimate should make the decision clearer, not more difficult. These are
              the facts the studio keeps visible throughout.
            </p>
          </div>
          <div className="practical__grid">
            <article>
              <span className="practical__number">225</span>
              <h3>Maximum event capacity</h3>
              <p>The Lakeside Hall accommodates up to 225 guests. Micro-Weddings are capped at 50.</p>
            </article>
            <article>
              <span className="practical__number">7.475%</span>
              <h3>Missouri F&amp;B tax</h3>
              <p>
                Applied transparently. Because service-charge taxability is unresolved, the studio
                shows both calculated bounds.
              </p>
            </article>
            <article>
              <span className="practical__number">1/3</span>
              <h3>Venue payment rhythm</h3>
              <p>
                Standard venue terms split into three equal instalments: signing, twelve months
                prior and sixty days prior.
              </p>
            </article>
            <article>
              <span className="practical__number">$1M</span>
              <h3>Event insurance</h3>
              <p>
                A $1,000,000 policy listing the estate as additional insured is required and
                purchased separately.
              </p>
            </article>
          </div>
        </section>

        <section className="closing" aria-labelledby="closing-title">
          <div className="closing__media" aria-hidden="true">
            <picture>
              <source srcSet="/estate/glass-chapel.avif" type="image/avif" />
              <img
                src="/estate/glass-chapel.webp"
                alt=""
                loading="lazy"
                width="1672"
                height="941"
              />
            </picture>
          </div>
          <div className="closing__content">
            <p className="eyebrow eyebrow--light">A considered beginning</p>
            <h2 id="closing-title">
              Start with the numbers.
              <br />
              <em>Then imagine the evening.</em>
            </h2>
            <Link className="button button--light" to="/proposal">
              Build your proposal
              <ArrowIcon />
            </Link>
            <p className="concept-note">Conceptual architectural visualization · fictional estate</p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
