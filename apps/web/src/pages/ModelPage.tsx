import { Link } from "react-router-dom";
import { ArrowIcon } from "../components/Brand.js";
import { ModelStage } from "../components/ModelStage.js";
import { SiteFooter } from "../components/SiteFooter.js";
import { SiteHeader } from "../components/SiteHeader.js";
import { CONCEPT_NOTE } from "../content.js";
import "../model.css";

const NOTES = [
  {
    label: "Structure",
    detail:
      "A bronze grid at 2.25 metre bays carries the glazed nave, its rafters, purlins and ridge. Every post, transom and pane in the model is the geometry the renderer used.",
  },
  {
    label: "Glazing",
    detail:
      "Architectural glass with a low-iron tint. In the browser it is simplified to a single transparent surface so the interior stays legible while you orbit.",
  },
  {
    label: "Landscape",
    detail:
      "Terrain, shoreline, terrace, reeds and the nearest firs are kept; the far forest is thinned and decimated so the whole estate arrives in about two megabytes.",
  },
  {
    label: "Presentation",
    detail:
      "Two lighting states — the dusk the film is graded in, and a flat daylight for reading the plan. Wireframe shows the triangle structure of the same mesh.",
  },
];

export function ModelPage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="subpage model-page">
        <div className="model-hero page-shell">
        <section className="model-intro" aria-labelledby="model-title">
          <p className="eyebrow">The model room</p>
          <h1 id="model-title">
            The whole estate,
            <br />
            <em>in your hands.</em>
          </h1>
          <p className="model-lede">
            Not a photograph, and not a walkthrough video. This is the pavilion itself — the same
            Blender geometry that lights the estate film — streamed into the page as a model you can
            turn, tilt and inspect.
          </p>
        </section>

        <section className="model-room" aria-labelledby="model-stage-title">
          <h2 id="model-stage-title" className="sr-only">
            Interactive model of the Glass Pavilion and its lakeside terrace
          </h2>
          <ModelStage />
          <div className="model-caption">
            <span>251,719 triangles · 661 objects · 3.2 MB</span>
            <span>Built in Blender 5.2 · drawn with three.js</span>
          </div>
        </section>
        </div>

        <section className="model-notes page-shell" aria-labelledby="model-notes-title">
          <div className="model-notes__head">
            <p className="eyebrow">What you are looking at</p>
            <h2 id="model-notes-title">
              An architectural model,
              <br />
              <em>not an illustration.</em>
            </h2>
          </div>
          <div className="model-notes__body">
            <p className="standfirst">
              The estate was built once, in code, at full scale. The film, the stills and this model
              are three views of that single scene.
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
