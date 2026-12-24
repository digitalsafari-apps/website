// The sums for "Does your price cover your costs?", and the code that shows them.
// The numbers stay in the page: nothing here sends, saves or logs them.
(function () {
  "use strict";

  // Everything is worked out exactly in whole numbers (BigInt) and rounded once,
  // at the end, so rounding can't tip an answer the wrong way.
  const SCALE = 10n ** 12n;            // a typed number, as whole trillionths
  const HUNDRED = 100n * SCALE;        // 100%
  const UNIT = 60n * SCALE * HUNDRED;  // one dollar, in the exact unit the sums use
  const CENT = UNIT / 100n;
  // Too small to show ($0.00005). A batch divided on a calculator, such as
  // 6.6666666667 minutes, leaves dust like this; it must not add a whole cent.
  const DUST = CENT / 200n;
  const divUp = (a, b) => (a > 0n ? (a + b - 1n) / b : 0n);

  const strip = (text) => String(text).trim().replace(/^\$\s*/, "").replace(/\s*%$/, "");

  // "4.20", "$4.20", "10%", "1,200" and "3.3333333333" are fine; anything else gives null.
  function parse(text) {
    const t = strip(text);
    if (!/^(\d{1,7}|\d{1,3}(,\d{3}){1,2})?(\.\d*)?$/.test(t) || !/\d/.test(t)) return null;
    const [whole, part = ""] = t.replace(/,/g, "").split(".");
    return BigInt(whole || "0") * SCALE + BigInt(part.slice(0, 12).padEnd(12, "0"));
  }

  // Takes parsed numbers. Gives the parts in exact units, and the answers in whole cents.
  function work(typed) {
    const exact = (dollars) => dollars * 60n * HUNDRED;
    const materials = exact(typed.materials);
    const packaging = exact(typed.packaging);
    const time = typed.minutes * typed.hourly * 100n; // minutes / 60 x hourly
    const fixedFee = exact(typed.fixedFee);
    const price = typed.price * 100n / SCALE; // parts of a cent in a price are dropped
    const percentFeeAt = (cents) => cents * CENT * typed.percentFee / HUNDRED;
    const beforePercent = materials + packaging + time + fixedFee;
    const exactCost = beforePercent + percentFeeAt(price);
    const cost = divUp(exactCost - DUST, CENT);
    // The smallest price that still covers everything after its own percentage fee.
    // At a fee of 100% or more no price can do it.
    const lowest = typed.percentFee >= HUNDRED ? null
      : divUp(beforePercent * HUNDRED - DUST * (HUNDRED - typed.percentFee), (HUNDRED - typed.percentFee) * CENT);
    return { materials, packaging, time, fixedFee, percentFee: percentFeeAt(price), beforePercent, exactCost,
      cost, price, keep: price - cost, lowest, percentFeeAtLowest: lowest === null ? null : percentFeeAt(lowest) };
  }

  // Whole cents as "$1,234.50".
  function money(cents) {
    const s = String(cents).padStart(3, "0");
    return "$" + s.slice(0, -2).replace(/\B(?=(\d{3})+$)/g, ",") + "." + s.slice(-2);
  }

  // Exact units as money, with up to two more decimals when there are parts of a cent.
  function fine(units) {
    const tiny = CENT / 100n;
    const n = (units + tiny / 2n) / tiny;
    return money(n / 100n) + String(n % 100n).padStart(2, "0").replace(/0+$/, "");
  }

  if (typeof module !== "undefined") {
    module.exports = { parse, work, money, fine, CENT };
    return;
  }

  const FIELDS = ["materials", "packaging", "minutes", "hourly", "percentFee", "fixedFee", "price"];
  const $ = (id) => document.getElementById(id);
  const plain = (id) => strip($(id).value).replace(/\.$/, "");
  const put = (id, text) => { $(id).textContent = text; };
  let speakLater;

  function show() {
    const typed = {};
    let ready = true;
    let mistake = "";
    for (const id of FIELDS) {
      const box = $(id);
      const error = $(id + "-error");
      typed[id] = parse(box.value);
      if (typed[id] === null) ready = false;
      // Point out a mistake once the person has left the box, not while they type.
      const bad = typed[id] === null && box.value.trim() !== "" && box !== document.activeElement;
      if (bad && !mistake) mistake = `${box.labels[0].textContent}: ${error.textContent}`;
      error.hidden = !bad;
      box.setAttribute("aria-invalid", String(bad));
      const ids = [$(id + "-hint") && id + "-hint", bad && id + "-error"].filter(Boolean).join(" ");
      if (ids) box.setAttribute("aria-describedby", ids);
      else box.removeAttribute("aria-describedby");
    }
    $("answer").hidden = !ready;
    $("waiting").hidden = ready;
    clearTimeout(speakLater);
    if (!ready) {
      put("waiting", mistake ? "Check the number marked above to see your answer."
        : "Your answer appears here once every box is filled in. Type 0 for anything that costs nothing.");
      put("spoken", mistake);
      return;
    }

    const r = work(typed);
    const none = r.lowest === null;
    const percent = plain("percentFee") + "%";
    put("lowest-label", none ? "No price can cover this" : "Lowest price that covers everything");
    put("lowest", none ? "" : money(r.lowest));
    $("lowest").hidden = none;
    put("verdict", none ? "The percentage fee takes the whole price, or more. Check that number."
      : r.keep > 0n ? `Your price of ${money(r.price)} covers your costs. You keep ${money(r.keep)} a sale.`
      : r.keep === 0n ? `Your price of ${money(r.price)} just covers your costs. You keep $0.00 a sale.`
      : `Your price of ${money(r.price)} does not cover your costs. You lose ${money(-r.keep)} a sale.`);

    put("s-materials", fine(r.materials));
    put("s-packaging", fine(r.packaging));
    put("s-time-how", `${plain("minutes")} min ÷ 60 × $${plain("hourly")}`);
    put("s-time", fine(r.time));
    put("s-fixed", fine(r.fixedFee));
    put("s-percent-how", `${percent} of ${money(r.price)}`);
    put("s-percent", fine(r.percentFee));
    const roundedUp = ", rounded up to the next cent";
    put("s-cost-how", fine(r.exactCost) === money(r.cost) ? "" : fine(r.exactCost) + roundedUp);
    put("s-cost", money(r.cost));
    put("s-keep-label", r.keep < 0n ? "You lose per sale" : "You keep per sale");
    put("s-keep-how", r.keep < 0n ? `${money(r.cost)} − ${money(r.price)}` : `${money(r.price)} − ${money(r.cost)}`);
    put("s-keep", money(r.keep < 0n ? -r.keep : r.keep));
    $("s-lowest-row").hidden = none;
    $("paid-in-full").hidden = none;
    $("why").hidden = none || r.lowest === r.cost;
    if (!none) {
      put("s-lowest-how", `${fine(r.beforePercent)} (everything except the percentage fee) ÷ (100% − ${percent})`
        + (fine(r.lowest * CENT - r.percentFeeAtLowest) === fine(r.beforePercent) ? "" : roundedUp));
      put("s-lowest", money(r.lowest));
      // Without this, a lowest price that differs from the cost looks like a mistake.
      put("why", r.lowest === r.cost ? "" : `Why isn't that the same as your cost of ${money(r.cost)}? The percentage fee changes with the price: `
        + `it is ${fine(r.percentFee)} at ${money(r.price)}, but ${fine(r.percentFeeAtLowest)} at ${money(r.lowest)}.`);
    }
    // Screen readers hear the answer once typing pauses, not at every key.
    speakLater = setTimeout(() => put("spoken",
      `${$("lowest-label").textContent}${none ? "" : ": " + money(r.lowest)}. ${$("verdict").textContent}`), 900);
  }

  for (const id of FIELDS) {
    $(id).addEventListener("input", show);
    $(id).addEventListener("blur", show);
  }

  // Neither box is required, but sending both empty would tell us nothing.
  const email = $("f-email");
  const now = $("f-now");
  const checkForm = () => email.setCustomValidity(
    email.value.trim() || now.value.trim() ? "" : "Add your email or answer the question first.");
  email.addEventListener("input", checkForm);
  now.addEventListener("input", checkForm);
  email.form.querySelector("button").addEventListener("click", checkForm);
  // After Back, browsers can refill boxes without an input event.
  addEventListener("pageshow", () => { show(); checkForm(); });
})();
