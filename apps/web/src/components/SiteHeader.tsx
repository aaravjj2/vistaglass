import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { ArrowIcon, Brand } from "./Brand.js";

interface SiteHeaderProps {
  overlay?: boolean;
  context?: "landing" | "proposal";
}

const navigation = [
  { to: "/estate", label: "The estate" },
  { to: "/model", label: "The model" },
  { to: "/packages", label: "Packages" },
  { to: "/proposal", label: "Proposal studio" },
  { to: "/tour", label: "Plan a visit" },
];

export function SiteHeader({ overlay = false, context = "landing" }: SiteHeaderProps) {
  const [open, setOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setOpen(false);
  }, [location.pathname, location.hash]);

  return (
    <header className={`site-header ${overlay ? "site-header--overlay" : "site-header--solid"}`}>
      <div className="site-header__inner">
        <Brand />
        <button
          type="button"
          className="nav-toggle"
          aria-expanded={open}
          aria-controls="primary-nav"
          onClick={() => setOpen((current) => !current)}
        >
          <span className={`nav-toggle__mark ${open ? "nav-toggle__mark--open" : ""}`} aria-hidden="true">
            <span />
            <span />
          </span>
          {open ? "Close" : "Menu"}
        </button>
        <nav id="primary-nav" className={`site-nav ${open ? "site-nav--open" : ""}`} aria-label="Primary">
          {navigation.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => (isActive ? "is-active" : undefined)}
            >
              {item.label}
            </NavLink>
          ))}
          {context === "proposal" ? (
            <Link className="nav-cta" to="/">
              Back to the estate
              <ArrowIcon />
            </Link>
          ) : (
            <Link className="nav-cta" to="/proposal">
              Enter proposal studio
              <ArrowIcon />
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
