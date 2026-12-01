import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { PROFILE } from "../content";

// Plain-language terms of use and copyright notice. Not legal advice; written to be read.

const UPDATED = "November 26, 2026";

export function Terms() {
  useEffect(() => {
    document.title = `Terms and copyright · ${PROFILE.name}`;
    return () => {
      document.title = "Sarbjot Singh · Technical product manager, AI and data products";
    };
  }, []);

  return (
    <article className="wrap legal">
      <Link to="/" className="back-link">
        <ArrowLeft size={16} aria-hidden="true" /> Back
      </Link>

      <h1 className="legal-title">Terms and copyright</h1>
      <p className="legal-updated">Last updated {UPDATED}</p>

      <section>
        <h2>Copyright</h2>
        <p>
          © {new Date().getFullYear()} {PROFILE.name}. All rights reserved.
        </p>
        <p>
          The writing, design, illustrations, animations, source code and interactive labs on this site are my original
          work and are protected by copyright.
        </p>
      </section>

      <section>
        <h2>What you’re welcome to do</h2>
        <ul>
          <li>Read the site, try the labs and share links to any page.</li>
          <li>Quote short passages, with credit to me and a link back.</li>
        </ul>
      </section>

      <section>
        <h2>What needs my written permission</h2>
        <ul>
          <li>Copying, republishing or adapting the design, code, labs, animations or text.</li>
          <li>Using any of it in a product, service, course or client work.</li>
          <li>Scraping the site or using its content to train AI models.</li>
          <li>Presenting any of this work as your own.</li>
        </ul>
      </section>

      <section>
        <h2>Employers and trademarks</h2>
        <p>
          The work history describes what I did at RallyAd Media and Netweb Software in my own words. It doesn’t speak for
          those companies, and it shares no confidential, client or customer information.
        </p>
        <p>
          Product and company names such as LinkedIn, Claude, ChatGPT, Basis and PubMatic belong to their owners. Mentioning
          them doesn’t mean they endorse this site.
        </p>
      </section>

      <section>
        <h2>The labs are simulations</h2>
        <p>
          Every person, brand, campaign and number in the labs is made up. The identity-resolution lab reads your
          browser’s settings only when you press the button, runs entirely in your browser, and sends and stores nothing.
        </p>
      </section>

      <section>
        <h2>Privacy</h2>
        <ul>
          <li>No analytics, no tracking and no cookies.</li>
          <li>Your light or dark choice is saved in your own browser, nowhere else.</li>
          <li>Fonts load from Google Fonts, so Google can see that your browser requested them.</li>
        </ul>
      </section>

      <section>
        <h2>No warranty</h2>
        <p>
          This site is provided as it is, to show my work. Nothing here is professional, legal or financial advice, and I’m
          not responsible for sites I link to.
        </p>
      </section>

      <section>
        <h2>Permissions and questions</h2>
        <p>
          Email <a href={`mailto:${PROFILE.email}`}>{PROFILE.email}</a>.
        </p>
      </section>
    </article>
  );
}
