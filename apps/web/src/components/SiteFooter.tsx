import { Link } from "react-router-dom";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <div className="site-footer__brand">
          <span className="footer-mark" aria-hidden="true">
            V
          </span>
          <div>
            <p className="footer-name">Vistaglass Lakeside Estates</p>
            <p className="footer-place">Table Rock Lake · Ozarks, Missouri</p>
          </div>
        </div>
        <div className="site-footer__links">
          <Link to="/estate">The estate</Link>
          <Link to="/model">The model</Link>
          <Link to="/packages">Packages</Link>
          <Link to="/proposal">Proposal studio</Link>
          <Link to="/tour">Plan a visit</Link>
        </div>
        <div className="site-footer__legal">
          <p>
            Planning estimates are nonbinding. Rates and terms lock on the date the contract is
            written, not the tour date. Required $1,000,000 event insurance is purchased separately.
          </p>
          <p>Conceptual architectural visualization · A fictional estate concept.</p>
          <p>© 2026 Vistaglass Lakeside Estates</p>
        </div>
      </div>
    </footer>
  );
}
