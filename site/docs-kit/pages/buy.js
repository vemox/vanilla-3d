import { h } from "../dom.js";
import { checkout } from "../paddle/site.js";
import { TIERS, priceLine } from "./plans.js";

export const SAID = {
  canceled: "Checkout closed before it was completed.",
  declined: "The payment did not go through. You can try again.",
  error: "The checkout could not open.",
  unavailable: "The checkout could not load. The connection or a content blocker may be stopping Paddle.",
};

export function buyAction(one, { primary, ask }) {
  const label = `Buy ${TIERS[one.tier]}`;
  const button = h("button", { type: "button", class: "dk-btn", "data-primary": primary, "aria-label": `${label}: ${one.title}, ${priceLine(one)}` }, label);
  const note = h("p", { class: "dk-buy__note", role: "status" });
  const other = h("button", { type: "button", "aria-haspopup": "dialog", onclick: ask }, "Request a license by email");
  const draw = (state) => {
    const busy = state === "loading";
    button.textContent = busy ? "Opening checkout…" : label;
    if (busy) button.setAttribute("aria-disabled", "true");
    else button.removeAttribute("aria-disabled");
    note.replaceChildren(...(SAID[state] ? [SAID[state], ...(state === "canceled" ? [] : [" ", other])] : []));
  };
  button.addEventListener("click", () => checkout.buy(one.tier, draw));
  return h("div", { class: "dk-buy" }, button, note);
}
