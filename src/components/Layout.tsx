import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { PROFILE } from "../content";
import { ThemeToggle } from "./ThemeToggle";

function useScrollToHash() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1));
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
}

/** Transparent over the hero, solid once the page scrolls (as on the Comet site). */
function useScrolled(threshold = 20) {
  const [scrolled, setScrolled] = useState(() => window.scrollY > threshold);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > threshold);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, [threshold]);
  return scrolled;
}

/** Wordmark: the name, then a small gradient dot. No icon. */
export function Wordmark() {
  return (
    <>
      {PROFILE.name}
      <span className="brand-dot" aria-hidden="true" />
    </>
  );
}

export function Layout() {
  useScrollToHash();
  const { pathname } = useLocation();
  const scrolled = useScrolled();

  // Echo Panel is a full-screen app with its own top bar, like the original.
  if (pathname.startsWith("/lab/echo-panel")) return <Outlet />;

  const isHome = pathname === "/";
  const inLab = pathname.startsWith("/lab");
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className={`site-header${scrolled || !isHome ? " is-solid" : ""}`}>
        <div className="wrap header-row">
          <Link to="/" className="brand" aria-label={`${PROFILE.name}, ${PROFILE.title}, home`}>
            <span className="brand-name">
              <Wordmark />
            </span>
            <span className="brand-role">{PROFILE.title}</span>
          </Link>
          <nav aria-label="Main" className="nav-wrap">
            <ul className="nav">
              <li>
                <NavLink to="/#work">Work</NavLink>
              </li>
              <li>
                <NavLink to="/#labs">Lab</NavLink>
              </li>
              <li className="hide-sm">
                <NavLink to="/#experience">Experience</NavLink>
              </li>
              <li>
                <NavLink to="/#contact">Contact</NavLink>
              </li>
            </ul>
            <ThemeToggle />
          </nav>
        </div>
      </header>
      <main id="main">
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="wrap footer-row">
          <div>
            <p>
              {inLab
                ? "Independent educational simulations. Nothing you do on a lab page is sent anywhere or saved."
                : "Every interactive demo here is a simulation with synthetic data. The work history is mine; no employer or client data appears on this site."}
            </p>
            <p className="footer-note">
              © {new Date().getFullYear()} {PROFILE.name}. All rights reserved. ·{" "}
              <Link to="/terms">Terms and copyright</Link>
            </p>
          </div>
          <ul className="footer-links">
            <li>
              <Link to="/lab/identity">Identity lab</Link>
            </li>
            <li>
              <Link to="/lab/echo-panel">Echo Panel</Link>
            </li>
            <li>
              <a href={PROFILE.linkedin} target="_blank" rel="noreferrer">
                LinkedIn
              </a>
            </li>
            <li>
              <a href={PROFILE.github} target="_blank" rel="noreferrer">
                GitHub
              </a>
            </li>
          </ul>
        </div>
      </footer>
    </>
  );
}
