import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link } from "react-router-dom";
import { ArrowIcon } from "../components/Brand.js";
import { CinematicArrival } from "../components/CinematicArrival.js";
import { Concierge } from "../components/Concierge.js";
import { SiteFooter } from "../components/SiteFooter.js";
import { CONCEPT_NOTE } from "../content.js";
import "../through-the-glass.css";

const NAV_LAYOUT = "(min-width: 960px)";
const navigation = [
  ["/estate", "The estate"],
  ["/packages", "Collections"],
  ["/tour", "Private visits"],
  ["/model", "The pavilion model"],
] as const;

function watchWidth(change: () => void) {
  const query = window.matchMedia(NAV_LAYOUT);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
}

function isWide() {
  return window.matchMedia(NAV_LAYOUT).matches;
}

function GlassHeader() {
  const wide = useSyncExternalStore(watchWidth, isWide, () => true);
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (wide) setOpen(false);
  }, [wide]);

  return (
    <header className="glass-mast" onKeyDown={(event) => {
      if (event.key !== "Escape" || !open) return;
      event.stopPropagation();
      setOpen(false);
      menuRef.current?.focus();
    }}>
      <Link className="glass-mast__brand" to="/" aria-label="Vistaglass Lakeside Estates — home">
        <span aria-hidden="true" className="glass-mast__mark">V</span>
        <span>Vistaglass<small>Lakeside Estates</small></span>
      </Link>
      {!wide && (
        <button ref={menuRef} type="button" className="glass-mast__menu"
          aria-expanded={open} aria-controls={open ? "glass-navigation" : undefined}
          onClick={() => setOpen((current) => !current)}>
          {open ? "Close" : "Menu"}
        </button>
      )}
      {(wide || open) && (
        <nav id="glass-navigation" className="glass-mast__nav" aria-label="Primary">
          {navigation.map(([url, label]) => <Link key={url} to={url}>{label}</Link>)}
        </nav>
      )}
      <a className="glass-mast__plan" href="#concierge" onClick={() => setOpen(false)}>
        <span className="glass-mast__wide-label">Wedding concierge</span>
        <span className="glass-mast__narrow-label">Plan a wedding</span>
        <ArrowIcon />
      </a>
    </header>
  );
}

export function LandingPage() {
  return (
    <div className="glass-home">
      <GlassHeader />
      <main id="main" tabIndex={-1}>
        <div className="glass-opening">
          <CinematicArrival />
          <section className="glass-opening__deck" aria-labelledby="hero-title">
            <div>
              <p className="glass-label">Table Rock Lake, Missouri</p>
              <h1 id="hero-title">Through the glass.</h1>
            </div>
            <p>A lakeside estate for weddings, from vows beneath the glass to dinner at the water.</p>
            <Link className="glass-action" to="/proposal">Begin your proposal <ArrowIcon /></Link>
          </section>
        </div>
        <Concierge />
        <section className="glass-lakeside" aria-labelledby="glass-lakeside-title">
          <div>
            <p className="glass-label">Vistaglass Lakeside Estates</p>
            <h2 id="glass-lakeside-title">Beyond the pavilion</h2>
          </div>
          <ul>
            <li><Link to="/estate">Walk the estate <ArrowIcon /></Link></li>
            <li><Link to="/packages">Explore the collections <ArrowIcon /></Link></li>
            <li><Link to="/tour">Prepare a private visit <ArrowIcon /></Link></li>
          </ul>
        </section>
        <p className="glass-concept">{CONCEPT_NOTE}</p>
      </main>
      <SiteFooter />
    </div>
  );
}
