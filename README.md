# Digital Safari, LLC website

The one-page company website for digitalsafari.app: who we are, what we do, one early-access sign-up form, and a privacy note, plus a free price check at `/price-check/`. Plain HTML and CSS, no build step. The price check runs one small script of our own; every other page has none (the only other `<script>` is a JSON-LD data block, which browsers never run).

## What the site must do

- One main page; no product pages. No project is named on the site.
- One early-access sign-up form (email required; an optional note, where people also ask for deletion). Submissions are stored in Netlify Forms and read in the Netlify dashboard.
- Five optional questions on the thank-you page, after sign-up. None is required, no product is named, and the page says nothing is on sale.
- A free price check, "Does your price cover your costs?". The numbers people type are never sent or stored. It says it is arithmetic, not financial advice, and that a tool for all products would cost money. Its optional form sends only an email and one answer.
- No phone number and no street address anywhere.
- Footer links: Instagram, Bluesky, GitHub.
- Hosting: Netlify's free plan, first on a netlify.app address, then on digitalsafari.app.

`tests/check.mjs` checks the site against these rules.

## Files

| Path | What it is |
|---|---|
| `index.html` | The page |
| `thanks/index.html` | Where the form sends people after they press Notify me; holds the five optional questions (Netlify form `first-build`) |
| `thanks/done/index.html` | Shown after the questions are sent |
| `price-check/` | The price check: page, its styles (`page.css`), its script (`calc.js`) and its own thank-you page (Netlify form `price-check`) |
| `404.html` | Shown for any address that doesn't exist |
| `css/site.css` | Styles for every page. Colours come from the brand kit |
| `fonts/syne-bold.woff2` | Syne Bold, for headings only, cut down to Latin characters. Licence: `fonts/OFL.txt` (SIL Open Font License 1.1) |
| `img/` | Logo, favicon, app icons and the night-sky background, copied unchanged from the brand kit (see below) |
| `share-image-1200x630.png` | The picture a link to the site shows when it is shared |
| `site.webmanifest`, `robots.txt` | For browsers and search engines |
| `netlify.toml` | Netlify settings: no build, security headers, and keeps `tests/`, this README and `netlify.toml` off the public site |
| `tests/check.mjs` | The checks; run `node tests/check.mjs` (Node 18 or later, no installs). Extra phrases that must never appear can be listed, one per line (lines starting with `#` are skipped), in a file kept outside the repository: `node tests/check.mjs --private-terms <file>`. Without that file those phrases are not checked. |

The price check's policy lets only `calc.js` run, so the badge script that Netlify adds to pages can't run beside people's numbers. It names `calc.js` two ways: by its full address on the site's three addresses, and by its SHA-256 hash, which the `<script>` tag repeats as `integrity`. Browsers that accept a hash for a script file (Chromium does) then run the sums on any address, such as a deploy preview; others run them only on the three named addresses. After any edit to `calc.js`, update the hash in both places; `tests/check.mjs` fails until you do. Because of `integrity`, the sums stop running everywhere if the served `calc.js` differs by even one byte from the file the hash was made from, so after each publish open the live price check and confirm an answer appears (and leave any Netlify setting that rewrites or minifies files off).

The Content-Security-Policy is set in each page's `<meta>` tag, not in `netlify.toml`, so that it doesn't stop the logo SVGs' own styles (the Footsteps animation and the favicon's dark-mode switch).

## Where the brand files come from

Copied unchanged from the Digital Safari brand kit (17 Dec 2026):

- Final logo set: `footsteps-dark-small.svg`, `logo-dark-small.svg`, `favicon.svg`, `favicon.ico`, `app-icon-dark-180.png`, `-192.png`, `-512.png`
- Night-sky background: `background-16x9-1920x1080.jpg`, `background-16x9-3840x2160.jpg`, and `background-phone-9x16-1620x2880.jpg` for screens up to 600 px wide (added 19 Dec 2026)
- Brand kit: `share-image-1200x630.png`

Don't edit these here. If the brand changes, copy the new files across from the brand kit.

The Syne font came from `github.com/google/fonts`, `ofl/syne/Syne[wght].ttf`, set to weight 700 and cut to Latin characters with fontTools (`instancer`, then `pyftsubset --flavor=woff2`).

## Netlify setup (done in the Netlify dashboard)

1. Add new project, import from GitHub, pick this repository. No build command; publish directory `.`.
2. Project configuration, Forms: Enable form detection, then redeploy.
3. Read submissions in the Netlify dashboard: Forms > contact, Forms > first-build for the five questions, and Forms > price-check for the price check. After deploying, send one test through each. (In December 2026 Netlify showed email notifications as a Pro-plan feature, so they are not set up.)
4. Domain management: add digitalsafari.app, then follow Netlify's DNS steps at the domain registrar.
5. If a push does not appear on the site, look at the Deploys page in Netlify. Netlify may not build a push it skipped while builds were stopped; the next push to `main` publishes everything on `main`.
