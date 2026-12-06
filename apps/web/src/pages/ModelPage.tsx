import { Link } from "react-router-dom";
import { ArrowIcon } from "../components/Brand.js";
import { SiteFooter } from "../components/SiteFooter.js";
import { SiteHeader } from "../components/SiteHeader.js";
import { CONCEPT_NOTE } from "../content.js";
import { PavilionExhibit } from "../atelier/PavilionExhibit.js";
import "../model.css";

const NOTES = [
  {
    label: "Structure",
    detail:
      "Bronze ribs repeat at 2.25-metre intervals and leave the ceremony aisle open from entrance to gable.",
  },
  {
    label: "Glazing",
    detail:
      "The lightly tinted roof admits a broad wash of daylight, while the glazed gables frame the trees at either end of the nave.",
  },
  {
    label: "Terrace",
    detail:
      "The paved terrace is a threshold between the enclosed ceremony room and the open lakeside grounds.",
  },
];

export function ModelPage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="subpage model-page">
        <div className="model-hero page-shell">
        <section className="model-intro" aria-labelledby="model-title">
          <div className="model-intro__head">
            <p className="eyebrow">The model room</p>
            <h1 id="model-title">
              The whole estate
              <br />
              <em>begins here.</em>
            </h1>
          </div>
          <div className="model-intro__aside">
            <p className="model-lede">
              Start at the lakeside terrace, trace the bronze ridge, then step down the candlelit
              aisle toward the altar gable. Choose a viewpoint or orbit the pavilion freely.
            </p>
            <Link className="text-link" to="/proposal">
              Open the proposal studio <ArrowIcon />
            </Link>
          </div>
        </section>

        <section className="model-room" aria-labelledby="model-stage-title">
          <h2 id="model-stage-title" className="sr-only">
            Interactive model of the Glass Pavilion and its lakeside terrace
          </h2>
          <PavilionExhibit />
          <div className="model-caption">
            <span>The Glass Pavilion · Architectural study</span>
            <span>Table Rock Lake, Missouri</span>
          </div>
        </section>
        </div>

        <section className="model-notes page-shell" aria-labelledby="model-notes-title">
          <div className="model-notes__head">
            <p className="eyebrow">The Glass Pavilion</p>
            <h2 id="model-notes-title">
              A room made
              <br />
              <em>of light.</em>
            </h2>
          </div>
          <div className="model-notes__body">
            <p className="standfirst">
              The pavilion is the ceremony room and the estate’s indoor rain plan. The same view
              down the aisle carries through to the grounds beyond the glass.
            </p>
            <dl className="model-notes__list">
              {NOTES.map((note) => (
                <div key={note.label}>
                  <dt>{note.label}</dt>
                  <dd>{note.detail}</dd>
                </div>
              ))}
            </dl>
            <p className="model-notes__aside">{CONCEPT_NOTE}</p>
          </div>
        </section>

        <section className="model-cta page-shell" aria-labelledby="model-cta-title">
          <div>
            <p className="eyebrow">From the model to the day</p>
            <h2 id="model-cta-title">
              Turn the building.
              <br />
              <em>Then turn it into a proposal.</em>
            </h2>
          </div>
          <div className="model-cta__actions">
            <Link className="button button--dark" to="/proposal">
              Open the proposal studio
              <ArrowIcon />
            </Link>
            <Link className="text-link" to="/tour">
              Prepare a private visit
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
