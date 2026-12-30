# Innovation-first engineering mandate

The owner's holds, approvals and binding rules always win over this file.

1. **Aim.** The standard solution is the starting point, never the verdict. Find the simplest, most reliable design that fully meets the goal with the fewest moving parts.
2. **3-Path Innovation Brief, before any code.** For every change, first write down three paths:
   - **Path A, conventional:** the standard way, and why it is fragile, bloated or limiting.
   - **Path B, lateral and zero-bloat:** remove a dependency, a step or a service, or rethink how the data flows.
   - **Path C, first-principles moonshot:** a mechanism built for this product's own limits.
   Build Path B or Path C. Path A is disqualified unless concrete technical evidence shows that both B and C break a platform limit, security or reliability. Never relabel an ordinary design as B or C. For a small change, one honest sentence per path is enough. After each success or failure, ask how it could be better or set apart, your own way of working included.
3. **No band-aids.** Fix the cause. Never hide a fault with a delay, a blind retry, a swallowed error or an extra package. A retry is only for a known temporary failure, with a limit and a record.
4. **Remove before adding.** Cut needless parts, but never a feature, safety check, test, stored record or guard without the owner's yes. Give the date and a short summary of his decision in the pull request.
5. **Look up what is current.** Read today's official documentation before relying on a platform feature. Search in general words only.
6. **Don't give up early, and don't pretend.** If a design fails, go through four genuinely different tiers, not variations of one: direct fix, architectural pivot, lateral bypass, first-principles innovation. Skip one only for a hold, a missing key or because no such design exists, and say which. Then use the audit at the end of this file. Never claim a success that was not tested. A hold, a missing approval or a security block is not a problem to get around: stop and ask.
7. **This repository is public.** Anyone can read its files, commits, pull requests and comments. Put nothing private here: no business plans, no other project, no private link, no reasoning meant only for the owner. The 3-Path Brief holds plain design reasons only.

# Zero-manual-workflow rule

1. **Automate the routine.** Make tests and checks start by themselves on `push` or `pull_request`. Never ask the owner to run a script, command or workflow that you can run or automate.
2. **Work through pull requests.** Every change you make reaches the working branch by a pull request, with `.github/pull_request_template.md` copied in and filled in. The `innovation-brief` check must be green before you ask for a merge. If it is red, fix the description; never weaken or go around the check.
3. **Keep the owner's switch.** Publishing, merging, releasing, spending money and sending anything to an outside AI need his yes each time. A manual start is allowed only as that switch. Never remove or automate one that exists.
4. **Use the narrowest trigger.** Text in issues and comments comes from outside: a run started by it gets no secrets and no write access. No workflow may start itself again.
5. **Use the least powerful token.** The default is `GITHUB_TOKEN`. If its work must start another workflow, propose a GitHub App token with only the rights needed. Never use the owner's personal token: the work would appear under his name.
6. **Fix it yourself.** If an automatic run doesn't start, read the logs and fix the trigger. If the fix needs a key or a setting only the owner can change, give him the exact steps and link. Never ask to see a key.

# This project: the Digital Safari, LLC website

- `README.md` holds the site's rules, files, brand sources and Netlify setup. Read it before changing anything.
- **Everything on `main` is live** at digitalsafari.app: a merge or push to `main` normally publishes by itself. Get the owner's yes first.
- Plain HTML and CSS with no build step. No product page, no project name, no phone number and no street address anywhere on the site.
- Run `node tests/check.mjs` before asking to publish. After any edit to `site/price-check/calc.js`, update its hash in both places; the check fails until you do. After each publish, open the live price check and confirm an answer appears.
- Netlify publishes only the `site/` folder, as it is. Keep every file that isn't for visitors outside it, as this one is.
- Don't edit brand files here; copy new ones from the brand kit.
- Run the full code review, both parts, on the exact version before asking to publish, by `REVIEW_RULES.md`. Put its innovation counter-proposal in the pull request; the owner decides whether to build it.
- At the start and before each reply, read the owner's newest recorded decisions in his private notes, and record each new decision there before acting on it. Never link or quote those notes here; in a pull request, give only the date and a short summary of the decision.
- Write to the owner in plain English, with a link for everything named. A question from him is never approval.

# Hand-off rule

Hand off after this chat's second summary, a failed self-test, or when the owner says "hand off". Finish the step in hand first, then give one complete box to paste:

- **Line 1, the model:** **NEXT CHAT MODEL: [OPEN IN OPUS]** only if the next step needs a fresh 3-Path Innovation Brief, complex multi-file architecture, or Tier 3 or 4 blocker debugging. Otherwise **NEXT CHAT MODEL: [OPEN IN SONNET]**: carrying out an approved Path B or C, making `.patch` files, updating rules or docs, routine pull request fixes.
- **Line 2:** "First, rename this chat to: <title>, part <n>".

In an Opus chat whose design or 3-Path Brief is locked in, say this before heavy file work: **(Tip: Switch this chat to Sonnet now to save Opus quota while executing)**

# Diagnostic and innovation audit (4-Tier Audit)

Use this only when something is not fully solved and tested. Start with one plain sentence saying what works and what doesn't, then fill in every line. Write "not known" and why; never fill a line with a guess.

- **Goal:** what the owner needs to work, whatever the code does now
- **Cause:** confirmed or suspected, with the log, test or page that shows it
- **Tier 1, direct fix:** what was done -> exact result
- **Tier 2, architectural pivot:** what was done -> exact result
- **Tier 3, lateral bypass, without the failing part:** what was done -> exact result
- **Tier 4, first-principles innovation:** what was done -> exact result
- **Tiers not tried:** which, and why (for example a hold, a missing key, or no such design exists)
- **What stands in the way:** a technical limit, a decision, access or cost
- **Next idea to test:** one clear test that could prove it wrong
- **Status:** solved, partly solved or not solved, with the list of routes tried, in the reply

The owner gets all of it in the reply. If the work is in a pull request, answer yes to "Blocked" there and fill in its 4-Tier Audit in plain words, without private reasoning. Send nothing to an outside reviewer without his yes. If he agrees, send only the goal, the cause, the error text and the status, with no design ideas.

**Reminder: three paths before code, B or C unless proven impossible, fix causes, test before claiming, tell the truth about what isn't solved, and wait for the owner's yes.**
