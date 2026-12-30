// Checks the site against the rules in README.md.
// Run from the repository root: node tests/check.mjs [--private-terms <file>]
// The optional file lists more words that must never appear, one per line;
// it is kept outside this repository.
// No dependencies. Exits 1 if any check fails.

import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const root = join(repo, "site"); // the only folder Netlify publishes
const pages = ["index.html", "thanks/index.html", "thanks/done/index.html", "price-check/index.html", "price-check/thanks/index.html", "404.html"];
let failures = 0;

function check(name, ok, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok || !detail ? "" : `: ${detail}`}`);
  if (!ok) failures++;
}

function read(p) {
  return readFileSync(join(root, p), "utf8");
}

// Every file under a folder, as paths relative to it.
function filesIn(base, dir = "") {
  return readdirSync(join(base, dir)).flatMap((name) => {
    const rel = dir ? `${dir}/${name}` : name;
    if ([".git", "node_modules", ".netlify"].includes(rel)) return [];
    return statSync(join(base, rel)).isDirectory() ? filesIn(base, rel) : [rel];
  });
}
const isText = (file) => /\.(html|css|m?js|svg|txt|webmanifest|toml|md|ya?ml)$/.test(file);
const servedFiles = filesIn(root);

const html = Object.fromEntries(pages.map((p) => [p, read(p)]));
const index = html["index.html"];

// Optional private phrase list, kept outside the repository:
//   --private-terms <file>   or   --private-terms=<file>
function privateTermsPath() {
  const args = process.argv.slice(2);
  const i = args.findIndex((a) => a === "--private-terms" || a.startsWith("--private-terms="));
  if (i < 0) return null;
  const path = args[i].includes("=") ? args[i].split("=").slice(1).join("=") : args[i + 1];
  if (!path || path.startsWith("--")) {
    console.error("Usage: node tests/check.mjs [--private-terms <file>]");
    process.exit(2);
  }
  return path;
}
const termsPath = privateTermsPath();
const privateTerms = termsPath
  ? readFileSync(termsPath, "utf8").split(/\r?\n/).map((t) => t.trim()).filter((t) => t && !t.startsWith("#"))
  : [];
console.log(termsPath ? `Private phrase list: ${privateTerms.length} phrase(s)` : "Private phrase list: not given, so those phrases are not checked");

// 1. Words that must not appear on the public site.
const forbidden = [
  [/\b(?:twitter|x)\.com\b/i, "X link"],
  [/tel:/i, "phone link"],
  [/\(?\b\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/, "text shaped like a phone number"],
  [/\b(street|avenue|suite|p\.?\s?o\.? box)\b/i, "street address word"],
  [/\b(allerg\w*|food(?:\s|&nbsp;|-)*safety|tax(es|ed|ation|able|ing)?)\b/i, "food-safety, allergy or tax wording"],
];
const privatePhrases = privateTerms.map((term) => {
  const words = term.split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  // Whole words only; the words of a phrase may be joined by spaces or nothing.
  return new RegExp(`(?<![\\w])${words.join("\\s*")}(?![\\w])`, "i");
});
// The repository is public, so private phrases are banned from every text file in
// it, served or not. A phrase is never printed, so a public log can't leak the list.
for (const file of filesIn(repo).filter(isText)) {
  if (file === "site/fonts/OFL.txt") continue; // the font licence, kept verbatim
  const text = readFileSync(join(repo, file), "utf8");
  for (const re of privatePhrases) check(`${file} has no phrase from the private list`, !re.test(text), "matched a private phrase");
}
for (const file of servedFiles.filter(isText)) {
  if (file === "fonts/OFL.txt") continue; // the font licence, kept verbatim
  const text = read(file);
  for (const [re, what] of forbidden) check(`${file} has no ${what}`, !re.test(text), (text.match(re) || [])[0]);
}
// Only site/ is published, and only visitor files are in it. Blocking the other
// files by address is not enough: Netlify also serves them under other
// capitals (/readme.md), which a redirect for /README.md doesn't match.
check("Netlify publishes only the site folder", /^\s*publish = "site"\s*$/m.test(readFileSync(join(repo, "netlify.toml"), "utf8")));
const notForVisitors = servedFiles.filter((f) => !/\.(html|css|js|svg|ico|png|jpg|woff2|webmanifest)$/.test(f) && !["robots.txt", "fonts/OFL.txt"].includes(f));
check("the site folder holds only files for visitors", notForVisitors.length === 0, notForVisitors.join(", "));

// 2. One form, with its two choices, handled by Netlify Forms.
const forms = index.match(/<form\b[^>]*>/g) || [];
check("index.html has exactly one form", forms.length === 1, `found ${forms.length}`);
const form = forms[0] || "";
check("the form is a Netlify form", /\bdata-netlify="true"/.test(form));
check('the form is named "contact"', /\bname="contact"/.test(form));
check("the form posts", /\bmethod="POST"/i.test(form));
check("the form sends people to /thanks/", /\baction="\/thanks\/"/.test(form) && existsSync(join(root, "thanks/index.html")));
const honeypot = (form.match(/netlify-honeypot="([^"]+)"/) || [])[1];
const formBody = (index.match(/<form\b[\s\S]*?<\/form>/) || [""])[0];
check("the honeypot field is inside the form, in a hidden box",
  !!honeypot && new RegExp(`<p class="honeypot"[^>]*>\\s*<label>[^<]*<input name="${honeypot}"`).test(formBody));
check("the form is early access only (no choices)", !/type="radio"/.test(formBody) && /<h2 id="contact-title">Get early access<\/h2>/.test(index));
check("the form asks for no name", !/name="name"/.test(formBody));
check("the deletion route is stated", /delete my details/.test(index) && /name="message"/.test(formBody));
const emailInput = (index.match(/<input\b[^>]*\bname="email"[^>]*>/) || [""])[0];
check("email is required", /\srequired(\s|>|=)/.test(emailInput) && /\btype="email"/.test(emailInput), emailInput);
check("no file upload field", !/type="file"/.test(index));

// 2b. The five optional questions, on the thank-you page only.
const thanks = html["thanks/index.html"];
const qForm = (thanks.match(/<form\b[\s\S]*?<\/form>/) || [""])[0];
check("the thank-you page has exactly one form, called first-build", (thanks.match(/<form\b/g) || []).length === 1 && /<form\b[^>]*\bname="first-build"/.test(qForm));
check("the questions form is a Netlify form that goes to /thanks/done/", /\bdata-netlify="true"/.test(qForm) && /\baction="\/thanks\/done\/"/.test(qForm) && /\bmethod="POST"/i.test(qForm));
check("the questions form has its hidden honeypot", /netlify-honeypot="company-website"/.test(qForm) && /<p class="honeypot"[^>]*>\s*<label>[^<]*<input name="company-website"/.test(qForm));
check("there are four choice questions and one open one", (qForm.match(/<fieldset>/g) || []).length === 4 && (qForm.match(/<textarea\b/g) || []).length === 1);
check("no question is required", !/\srequired(\s|>|=)/.test(qForm));
check("no answer is ticked beforehand", !/\schecked(\s|>|=)/.test(qForm));
check("the page says nothing is on sale", /Nothing is on sale yet/.test(thanks));
check("every choice question can be declined", (qForm.match(/value="rather-not-say"/g) || []).length === 4);
check("the privacy note says IP addresses are stored", /stores your IP address with each form/.test(index));
check("the privacy note covers the questions", /five optional questions/.test(index) && /answers that were sent without an email/.test(index));
check("the questions form has no file upload field", !/type="file"/.test(qForm));

// 2c. The price check: the one page with a script of our own.
const PRICE = "price-check/index.html";
const price = html[PRICE];
const priceScript = read("price-check/calc.js");
const pForm = (price.match(/<form\b[\s\S]*?<\/form>/) || [""])[0];
check("the price check has exactly one form, called price-check", (price.match(/<form\b/g) || []).length === 1 && /<form\b[^>]*\bname="price-check"/.test(pForm));
check("the price check form is a Netlify form that goes to its own thank-you page", /\bdata-netlify="true"/.test(pForm) && /\baction="\/price-check\/thanks\/"/.test(pForm) && /\bmethod="POST"/i.test(pForm));
check("the price check form has its hidden honeypot", /netlify-honeypot="company-website"/.test(pForm) && /<p class="honeypot"[^>]*>\s*<label>[^<]*<input name="company-website"/.test(pForm));
check("the price check form sends only the email and the question",
  JSON.stringify([...pForm.matchAll(/\sname="([^"]+)"/g)].map((m) => m[1])) === JSON.stringify(["price-check", "subject", "company-website", "email", "prices-now"]));
const outsideForm = price.replace(pForm, "");
check("the seven number boxes sit outside the form and have no name, so they can't be sent",
  (outsideForm.match(/<input\b/g) || []).length === 7 && !/<input\b[^>]*\s(name|form)=/.test(outsideForm));
check("nothing in the price check form is required", !/\srequired(\s|>|=)/.test(pForm));
check("the price check script can't send or save anything",
  !/fetch|XMLHttpRequest|sendBeacon|WebSocket|EventSource|Storage|indexedDB|cookie|Image|location|history|\.src|\.href|\.action|createElement|innerHTML|outerHTML|insertAdjacent|document\.write|postMessage|navigator|\bopen\(|Function\(|setTimeout\(\s*["'`]|setAttribute\(\s*["'`](?!aria-)|[\w)\]]\s*\[\s*["'`]|import|eval|console/.test(priceScript));
check("the price check says it is free, and that the other tool is not",
  /This check is free, with nothing to pay later\./.test(price) && /It would cost money; the price isn't set yet\./.test(price));
check("the price check says it is arithmetic, not financial advice", /arithmetic on the numbers you typed, not financial advice/.test(price));
check("the price check says the fixed fee assumes one item per order", /This assumes one item per order\./.test(price));

const { parse, work, money, fine, CENT } = createRequire(import.meta.url)(join(root, "price-check/calc.js"));
const sums = (materials, packaging, minutes, hourly, percentFee, fixedFee, now) => {
  const r = work(Object.fromEntries(Object.entries({ materials, packaging, minutes, hourly, percentFee, fixedFee, price: now }).map(([k, v]) => [k, parse(v)])));
  return [r.cost, r.keep, r.lowest].map((c) => (c === null ? "none" : c < 0n ? `-${money(-c)}` : money(c))).join(" ");
};
for (const [name, args, want] of [
  ["the candle in the plan", ["4.20", "0.80", "15", "20", "10", "0.30", "12"], "$11.50 $0.50 $11.45"],
  ["a price that is too low", ["4.20", "0.80", "15", "20", "10", "0.30", "10"], "$11.30 -$1.30 $11.45"],
  ["no selling fees", ["4.20", "0.80", "15", "20", "0", "0", "10"], "$10.00 $0.00 $10.00"],
  ["a fee of exactly 100%", ["1", "0", "0", "0", "100", "0", "5"], "$6.00 -$1.00 none"],
  ["a fee just under 100%", ["1", "0", "0", "0", "99.99", "0", "5"], "$6.00 -$1.00 $10,000.00"],
  ["all zeros", ["0", "0", "0", "0", "0", "0", "0"], "$0.00 $0.00 $0.00"],
  ["parts of a cent are added first and rounded up once", ["0.125", "0", "10", "20", "0", "0", "3.46"], "$3.46 $0.00 $3.46"],
  ["a loss of part of a cent is still a loss", ["1", "0", "0", "0", "6.5", "0.45", "1.55"], "$1.56 -$0.01 $1.56"],
  ["a batch cost pasted from a calculator", ["3.3333333333", "0", "1.66666667", "20", "0", "0", "5"], "$3.89 $1.11 $3.89"],
  ["calculator dust doesn't turn break-even into a loss", ["1.50", "0.25", "6.6666666667", "18", "0", "0", "3.75"], "$3.75 $0.00 $3.75"],
]) check(`sums: ${name}`, sums(...args) === want, `${sums(...args)}, expected ${want}`);
check("parts of a cent are shown in the arithmetic", fine(CENT * 25n / 2n) === "$0.125" && fine(CENT * 420n) === "$4.20", fine(CENT * 25n / 2n));
for (const [text, ok] of [["$4.20", true], [" 10 % ", true], ["1,200", true], [".5", true], ["", false], [".", false], ["-1", false], ["4,20", false], ["1e3", false], ["abc", false], ["5.", true], ["3.3333333333333333", true], ["1.2.3", false]])
  check(`the number "${text}" is ${ok ? "accepted" : "refused"}`, (parse(text) !== null) === ok);
{ // The lowest price, checked a second way: it covers everything and one cent less does not.
  // The second way uses its own fractions: x covers when x*(100% - fee) >= all the rest,
  // give or take $0.00005, which is 30,000 here.
  let seed = 1, bad = 0;
  const next = (max) => (seed = (seed * 48271) % 2147483647) % max;
  for (let i = 0; i < 20000; i++) {
    const [materials, packaging, fixedFee] = [next(500000), next(50000), next(20000)]; // ten-thousandths of a dollar
    const [minutes, hourly, percent, now] = [next(1200), next(8000), next(9990), next(9000)]; // tenths, cents, hundredths of a percent, cents
    const r = work({ materials: parse((materials / 1e4).toFixed(4)), packaging: parse((packaging / 1e4).toFixed(4)), fixedFee: parse((fixedFee / 1e4).toFixed(4)),
      minutes: parse((minutes / 10).toFixed(1)), hourly: parse((hourly / 100).toFixed(2)), percentFee: parse((percent / 100).toFixed(2)), price: parse((now / 100).toFixed(2)) });
    const rest = BigInt(materials + packaging + fixedFee) * 6n + BigInt(minutes) * BigInt(hourly); // dollars x 60,000, exact
    const spare = (cents) => cents * 600n * BigInt(10000 - percent) - rest * 10000n;
    const keepsRight = r.keep >= 0n ? spare(BigInt(now)) >= -30000n : spare(BigInt(now)) < -30000n;
    if (spare(r.lowest) < -30000n || (r.lowest > 0n && spare(r.lowest - 1n) >= 0n) || !keepsRight) bad++;
  }
  check("sums: the lowest price, and profit or loss, are right on 20,000 made-up products", bad === 0, `${bad} wrong`);
}

// 3. Footer links: Instagram, Bluesky and GitHub, and nothing else outside the site.
const expectedLinks = [
  "https://www.instagram.com/digisafariapp",
  "https://bsky.app/profile/digisafariapp.bsky.social",
  "https://github.com/digitalsafari-apps",
];
const externalLinks = Object.values(html).flatMap((text) =>
  [...text.matchAll(/<a\b[^>]*\bhref=["']((?:https?:)?\/\/[^"']+)["']/g)].map((m) => m[1]));
check("the only external links are the three social links",
  externalLinks.every((u) => expectedLinks.includes(u)), externalLinks.join(", "));
for (const p of ["index.html", PRICE]) {
  const own = [...html[p].matchAll(/<a\b[^>]*\bhref=["']((?:https?:)?\/\/[^"']+)["']/g)].map((m) => m[1]);
  check(`${p} links to all three social profiles, once each`, JSON.stringify(own.sort()) === JSON.stringify([...expectedLinks].sort()), own.join(", "));
}

// 4. Nothing is loaded from another host (no fonts, scripts or trackers).
for (const [p, text] of Object.entries(html)) {
  const loads = [...text.matchAll(/<(?:script|img|link|source|iframe)\b[^>]*\b(?:src|href|srcset)=["']((?:https?:)?\/\/[^"']+)["']/g)]
    .map((m) => m[1])
    .filter((u) => !/^https:\/\/digitalsafari\.app\/(price-check\/)?$/.test(u)); // the canonical links
  check(`${p} loads nothing from another host`, loads.length === 0, loads.join(", "));
  const scripts = text.match(/<script\b[^>]*>/gi) || [];
  const csp = (text.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/) || [])[1] || "";
  if (p === PRICE) {
    // calc.js is named by its hash (with a matching integrity attribute) and by
    // its full address: 'self' would also let in the badge script that Netlify
    // adds to every page (/.netlify/scripts/hud).
    const hash = "sha256-" + createHash("sha256").update(readFileSync(join(root, "price-check/calc.js"))).digest("base64");
    check(`${p} has one script, our own, with calc.js's current hash`, scripts.join() === `<script src="/price-check/calc.js" integrity="${hash}" defer>`, scripts.join(" "));
    const hosts = ["https://digitalsafari.app", "https://www.digitalsafari.app", "https://digitalsafari-app.netlify.app"];
    check(`${p} sets a Content-Security-Policy that lets only calc.js run and blocks background sending`,
      csp === `default-src 'none'; script-src '${hash}' ${hosts.map((h) => `${h}/price-check/calc.js`).join(" ")}; connect-src 'none'; style-src 'self'; img-src 'self'; font-src 'self'; manifest-src 'self'; form-action 'self'; base-uri 'none'; object-src 'none'`, csp);
    continue;
  }
  // Only JSON-LD data blocks are allowed: browsers never run them.
  check(`${p} has no scripts (JSON-LD data blocks only)`,
    scripts.every((t) => /\stype="application\/ld\+json"/.test(t) && !/\ssrc\s*=/i.test(t)), scripts.join(" "));
  for (const m of text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
    let ok = true; try { JSON.parse(m[1]); } catch { ok = false; }
    check(`${p} JSON-LD block parses`, ok);
  }
  check(`${p} sets a Content-Security-Policy that allows only the site's own files and no scripts`,
    /default-src 'self'/.test(csp) && /script-src 'none'/.test(csp) && /form-action 'self'/.test(csp) && !/https?:|\*|unsafe/.test(csp), csp);
}
const css = read("css/site.css") + read("price-check/page.css");
check("the stylesheet loads nothing from another host", !/url\(\s*["']?(https?:)?\/\//.test(css) && !/@import/.test(css));

// 5. Every local file a page or the stylesheet points to exists.
const refs = new Set();
for (const text of [...Object.values(html), read("site.webmanifest")]) {
  for (const m of text.matchAll(/\s(?:src|href|srcset)="(\/[^"#?\s]*)/g)) refs.add(m[1]);
  for (const m of text.matchAll(/"src":\s*"(\/[^"]+)"/g)) refs.add(m[1]);
}
for (const m of css.matchAll(/url\("(\/[^"]+)"\)/g)) refs.add(m[1]);
for (const ref of refs) {
  const path = ref.endsWith("/") ? `${ref}index.html` : ref;
  check(`file exists: ${ref}`, existsSync(join(root, path.slice(1))));
}

// 6. Images have text alternatives and sizes (no layout jump).
for (const [p, text] of Object.entries(html)) {
  for (const img of text.match(/<img\b[^>]*>/g) || []) {
    // alt="" only for the footer logo, which repeats the header logo's name.
    const footerLogo = (p === "index.html" || p === PRICE) && /\bwidth="137"/.test(img);
    check(`${p}: image has alt text, width and height`,
      (footerLogo ? /\salt=""/ : /\salt="[^"]+"/).test(img) && /\bwidth="\d+"/.test(img) && /\bheight="\d+"/.test(img), img);
  }
}

// 7. Reduced motion: the animated logo has the still logo for people who turned motion off.
check("animated logo falls back to the still logo under reduced motion",
  /<picture\b[^>]*>\s*<source\b(?=[^>]*\bsrcset="\/img\/logo-dark-small\.svg")(?=[^>]*\bmedia="\(prefers-reduced-motion: reduce\)")[^>]*>\s*<img\b[^>]*\bsrc="\/img\/footsteps-dark-small\.svg"/.test(index));

console.log(failures ? `\n${failures} check(s) failed.` : "\nAll checks passed.");
process.exit(failures ? 1 : 0);
