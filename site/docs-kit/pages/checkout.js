import { copyButton, h } from "../dom.js";
import { checkout } from "../paddle/site.js";
import { SAID } from "./buy.js";
import { TIERS, mailto } from "./plans.js";

const PRICING = "#/pricing";

const part = (title, ...body) => h("section", { class: "dk-pay__part" }, h("h2", { class: "dk-h2" }, title), ...body);

const portal = () => (checkout.portal ? h("a", { class: "dk-btn", href: checkout.portal, rel: "noreferrer" }, "Manage subscription") : null);

const ways = (pricing) => h("div", { class: "dk-pay__actions" },
  h("a", { class: "dk-btn", "data-primary": true, href: "#/" }, "Back to the docs"),
  h("a", { class: "dk-btn", href: PRICING }, "Pricing"),
  h("a", { class: "dk-btn", "data-quiet": true, href: mailto(pricing.contact, `License purchase: ${pricing.name}`) }, pricing.contact));

const view = (title, ...body) => {
  const heading = h("h1", { class: "dk-title", tabindex: "-1" }, title);
  const node = h("article", { class: "dk-pay" }, heading, ...body);
  return { node, title: "Checkout", side: false, outline: [], heading };
};

function successPage(pricing) {
  const receipt = checkout.receipt;
  const name = receipt?.tier ? pricing.name : receipt?.product;
  const facts = [
    name ? ["Product", name] : null,
    receipt?.tier ? ["License", `${TIERS[receipt.tier]}, ${receipt.tier === "team" ? `up to ${pricing.teamSize} developers` : "one developer"}, billed by the year`] : null,
    receipt?.transaction ? ["Transaction", h("span", {}, h("code", {}, receipt.transaction), copyButton(() => receipt.transaction, { name: "transaction number", quiet: true }))] : null,
  ].filter(Boolean);
  return view(receipt ? "Thank you" : "After your purchase",
    h("p", { class: "dk-lead" }, receipt ? "Paddle reports your checkout as complete." : "The details of a checkout show here only right after it, in the same tab."),
    facts.length ? h("dl", { class: "dk-pay__facts" }, facts.map(([term, value]) => [h("dt", {}, term), h("dd", {}, value)])) : null,
    part("Your receipt", h("p", {}, "Paddle, the merchant of record, emails a receipt to the address entered in the checkout. The receipt and Paddle's records confirm a payment. This page does not.")),
    part("Your license", h("p", {}, `${pricing.vendor.name} checks the purchase in Paddle and provides the commercial license by hand. It is not sent automatically. If you do not hear from ${pricing.vendor.name}, write to ${pricing.contact} and name the transaction.`)),
    part("Your subscription", h("p", {}, checkout.portal ? "It renews every year until you cancel. Cancel it or change the payment method in the customer portal, or through the link in your receipt." : "It renews every year until you cancel. Cancel it or change the payment method through the link in your Paddle receipt."), portal()),
    ways(pricing));
}

function payPage(pricing) {
  const transaction = new URLSearchParams(location.search).get("_ptxn");
  const said = h("p", { class: "dk-lead", role: "status" });
  const again = h("button", { type: "button", class: "dk-btn", "data-primary": true, hidden: true }, "Open checkout");
  const write = h("p", {}, "Questions: ", h("a", { href: mailto(pricing.contact, `Checkout: ${pricing.name}`) }, pricing.contact));
  const links = h("div", { class: "dk-pay__actions" }, again, h("a", { class: "dk-btn", href: PRICING }, "Pricing"), portal());
  const states = { ...SAID, loading: "Opening the checkout…", opened: "The checkout is open.", idle: "Your checkout is ready to open.", completed: "Paddle reports your checkout as complete." };
  const draw = (state) => {
    said.textContent = states[state];
    again.hidden = state === "loading" || state === "opened" || state === "completed";
  };
  again.addEventListener("click", () => checkout.follow(draw) ?? checkout.pay(transaction, draw));
  if (!transaction) said.textContent = "There is nothing to pay here. Paddle links to this page to finish a payment, such as a change of payment method.";
  else if (!checkout.ready) said.textContent = "Online checkout is not switched on here, so this payment cannot be opened.";
  else if (!checkout.follow(draw)) {
    draw("idle");
  }
  return view("Checkout", said, links, write);
}

export const checkoutPage = ({ config }, id) => (id === "success" ? successPage(config.pricing) : payPage(config.pricing));
