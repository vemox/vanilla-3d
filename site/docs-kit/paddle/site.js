import { createCheckout, loadPaddle, readConfig } from "./checkout.js";

export const checkout = createCheckout(readConfig(), {
  load: () => loadPaddle(),
  scheme: () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light"),
  completed: () => { location.hash = "#/checkout/success"; },
});

globalThis.addEventListener?.("hashchange", () => checkout.release());
