// Checks the site against the rules in README.md.
// Run from the repository root: node tests/check.mjs [--private-terms <file>]
// The optional file lists more words that must never appear, one per line;
// it is kept outside this repository.
// No dependencies. Exits 1 if any check fails.

import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pages = ["index.html", "thanks/index.html", "thanks/done/index.html", "404.html"];
let failures = 0;

function check(name, ok, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok || !detail ? "" : `: ${detail}`}`);
  if (!ok) failures++;
}

function read(p) {
  return readFileSync(join(root, p), "utf8");
}

// Every served text file (the tests folder and README are not served).
function servedTextFiles(dir = "") {
  const out = [];
  for (const name of readdirSync(join(root, dir))) {
    const rel = dir ? `${dir}/${name}` : name;
    if ([".git", "tests", "README.md", "node_modules"].includes(rel)) continue;
    if (statSync(join(root, rel)).isDirectory()) out.push(...servedTextFiles(rel));
    else if (/\.(html|css|svg|txt|webmanifest|toml)$/.test(name)) out.push(rel);
  }
  return out;
}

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
for (const term of privateTerms) {
  const words = term.split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  // Whole words only; the words of a phrase may be joined by spaces or nothing.
  forbidden.push([new RegExp(`(?<![\\w])${words.join("\\s*")}(?![\\w])`, "i"), "phrase from the private list", true]);
}
for (const file of servedTextFiles()) {
  if (file === "fonts/OFL.txt") continue; // the font licence, kept verbatim
  const text = read(file);
  for (const [re, what, secret] of forbidden) {
    // A private phrase is never printed, so a public log can't leak the list.
    check(`${file} has no ${what}`, !re.test(text), secret ? "matched a private phrase" : (text.match(re) || [])[0]);
  }
}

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

// 3. Footer links: Instagram, Bluesky and GitHub, and nothing else outside the site.
const expectedLinks = [
  "https://www.instagram.com/digisafariapp",
  "https://bsky.app/profile/digisafariapp.bsky.social",
  "https://github.com/digitalsafari-apps",
];
const externalLinks = Object.values(html).flatMap((text) =>
  [...text.matchAll(/<a\b[^>]*\bhref=["']((?:https?:)?\/\/[^"']+)["']/g)].map((m) => m[1]));
check("external links are exactly the three social links",
  JSON.stringify(externalLinks.sort()) === JSON.stringify([...expectedLinks].sort()),
  externalLinks.join(", "));

// 4. Nothing is loaded from another host (no fonts, scripts or trackers).
for (const [p, text] of Object.entries(html)) {
  const loads = [...text.matchAll(/<(?:script|img|link|source|iframe)\b[^>]*\b(?:src|href|srcset)=["']((?:https?:)?\/\/[^"']+)["']/g)]
    .map((m) => m[1])
    .filter((u) => !/^https:\/\/digitalsafari\.app\/$/.test(u)); // the canonical link
  check(`${p} loads nothing from another host`, loads.length === 0, loads.join(", "));
  // Only JSON-LD data blocks are allowed: browsers never run them.
  const scripts = text.match(/<script\b[^>]*>/gi) || [];
  check(`${p} has no scripts (JSON-LD data blocks only)`,
    scripts.every((t) => /\stype="application\/ld\+json"/.test(t) && !/\ssrc\s*=/i.test(t)), scripts.join(" "));
  for (const m of text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
    let ok = true; try { JSON.parse(m[1]); } catch { ok = false; }
    check(`${p} JSON-LD block parses`, ok);
  }
  const csp = (text.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/) || [])[1] || "";
  check(`${p} sets a Content-Security-Policy that allows only the site's own files and no scripts`,
    /default-src 'self'/.test(csp) && /script-src 'none'/.test(csp) && /form-action 'self'/.test(csp) && !/https?:|\*|unsafe/.test(csp), csp);
}
const css = read("css/site.css");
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
    const footerLogo = p === "index.html" && /\bwidth="137"/.test(img);
    check(`${p}: image has alt text, width and height`,
      (footerLogo ? /\salt=""/ : /\salt="[^"]+"/).test(img) && /\bwidth="\d+"/.test(img) && /\bheight="\d+"/.test(img), img);
  }
}

// 7. Reduced motion: the animated logo has the still logo for people who turned motion off.
check("animated logo falls back to the still logo under reduced motion",
  /<picture\b[^>]*>\s*<source\b(?=[^>]*\bsrcset="\/img\/logo-dark-small\.svg")(?=[^>]*\bmedia="\(prefers-reduced-motion: reduce\)")[^>]*>\s*<img\b[^>]*\bsrc="\/img\/footsteps-dark-small\.svg"/.test(index));

console.log(failures ? `\n${failures} check(s) failed.` : "\nAll checks passed.");
process.exit(failures ? 1 : 0);
