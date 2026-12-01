# Sarbjot Singh: portfolio

Personal portfolio with two interactive labs: an identity-resolution pixel and Echo Panel. React + TypeScript + Vite, deployed to GitHub Pages.

## Run it

```bash
npm install
npm run dev        # http://localhost:5190
npm test           # engine unit tests (Vitest)
npm run build      # typecheck + production build into dist/
```

## What's here

| Route | Page |
|---|---|
| `/` | Intro, at-a-glance numbers, AI work, labs, selected work, experience, contact |
| `/?lens=data` | The full page, plus one role-specific line in the intro; matching work and skills move to the top and the matching number is highlighted. Nothing is hidden. Also `product`, `adtech`, `innovation` (shown as AI), `leadership`. Send the link that matches the job. |
| `/lab/identity` | Identity resolution: a pixel that reads this browser's signals locally and resolves them into a made-up identity graph |
| `/terms` | Terms of use and copyright notice |
| `/lab/echo-panel` | Echo Panel: full-screen synthetic audience on a 3D globe (lazy-loaded with three.js) |

Light and dark themes follow the device; the button in the header cycles match device → light → dark.

Design language comes from the Comet Solutions site: true-black canvas, the violet → periwinkle → cyan gradient,
a breathing glow, floating glyphs, hairline cards and pill buttons, set in Manrope at light weights, with Geist Mono for data.
Site styles are in `src/styles.css`; Echo Panel keeps its own look in `src/echo/echo.css`. The hero's ad-to-AI film (`src/components/AdFlow.tsx`, geometry and timing in `src/components/horizon.ts`) is the Horizon Ring: one true circle on a floor below the buttons, seen through a single perspective camera. Over an 18.6 s loop the ad travels the near half from Agency through DSP, a three-bid exchange auction, publisher and person, becomes impression data there, then runs through ETL and reporting to AI; recommendations return over the far half to the agency. Captions name each step. It pauses off screen, tilts slightly with the pointer, and shows a still frame under reduced motion (`?af=still`); `?af=<seconds>` freezes any moment for review. Motion (scroll reveals, card spotlight) lives in `src/motion.ts` and
switches off under reduced motion.

Content from the résumé lives in `src/content.ts`. The résumé PDF is `public/Sarbjot-Singh-Resume.pdf`, exported by Word from `resume/Sarbjot-Singh-Resume-web.docx`: the public copy of the Technical PM résumé, with no phone number, no city, no program length and no employer product names. Edit that .docx and re-export to update the download.

## What is simulated (everything in the labs)

- **Identity resolution** (`src/sim/pixel.ts`, `src/pages/IdentityLab.tsx`): runs only when the visitor presses
  "Fire the pixel". It reads what plain JavaScript can see (device, screen, GPU, timezone, language, connection,
  privacy settings and so on), builds a device ID from the stable signals and shows the pixel URL a real tag would
  request, pointed at a placeholder host. Nothing is sent or stored. The phone and the signed-in email in the
  identity graph are made up.

- **Echo Panel** (`src/sim/panel.ts`, `src/echo/`): 720 fictional personas generated from a fixed seed;
  typed questions are read by keyword rules; answers come from rules over each persona's traits, in two rounds.
  The 3D scene (`src/echo/AudienceScene.tsx`) is ported from the original Echo Panel. No AI model, no real
  people, no customer data, no image generation (the "Real image" preview option is shown disabled).

Nothing calls a network service. No real campaign, bid, customer, employer or client data appears anywhere.

## Tests

`src/sim/pixel.test.ts` checks the device ID uses stable signals only, user-agent parsing, the match scoring and
that a login confirms the probabilistic phone link. `src/sim/panel.test.ts` checks the rules the panel promises: names are unique, replay is identical for a seed,
shares add to 100%, no city is over-represented, a likely audience leans more positive than a random one,
typed questions are read correctly, no offer is invented, and the margin of error is right for each panel size.

## Deploy

Push to `main` on a repo named `jotvig.github.io`; `.github/workflows/deploy.yml` tests, builds and publishes.
In the repo's Settings → Pages, set Source to "GitHub Actions" once.

Custom domain: add `public/CNAME` containing the domain (e.g. `www.example.com`), then point the domain's DNS
at GitHub Pages and set the domain in Settings → Pages.

`npm run build` copies `index.html` to `404.html` so deep links like `/lab/echo-panel` work on Pages.

## Copyright

© 2026 Sarbjot Singh. All rights reserved. See `LICENSE` and the `/terms` page. No licence is granted to reuse the code, design or content.
