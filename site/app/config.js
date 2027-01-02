import meta from "./meta.js";
import { guides } from "./guides.js";
import { items, content } from "./content.js";
import { pricing } from "./pricing.js";

const REPO = "https://github.com/vemox/vanilla-3d";
const guideLinks = guides.map((guide) => ({ label: guide.title, href: `#/guides/${guide.id}` }));
const groups = [...new Set(items.map((item) => item.group))].map((group) => ({ group, items: items.filter((item) => item.group === group).map((item) => ({ label: item.title, href: item.href })) }));
const search = [
  ...items.map((item) => ({ title: item.title, group: item.group, href: item.href, keywords: item.keywords, note: item.summary, item })),
  ...guides.map((guide) => ({ title: guide.title, group: "Guide", href: `#/guides/${guide.id}`, note: guide.lead })),
  { title: "Theme studio", group: "Tool", href: "#/studio", note: "Make a light and a dark theme for your plots.", keywords: ["colour", "color", "css", "tokens"] },
  { title: "Pricing", group: "Page", href: "#/pricing", note: "Free for noncommercial use, and the plans for commercial use.", keywords: ["license", "licence", "commercial", "price", "buy", "bundle"] },
  { title: "Changelog", group: "Page", href: "#/changelog", note: "What changed in every version." },
];

export default {
  product: "3D",
  noun: "plot",
  mark: "./logo.svg",
  lead: "Rows in. A scene out. Every colour is a CSS variable.",
  version: meta.version,
  repo: REPO,
  pricing,
  sibling: { label: "Vanilla Charts", href: "../vanilla-charts/" },
  nav: [
    { id: "items", label: "Plots", href: "#/plots/scatter3D" },
    { id: "docs", label: "Docs", href: "#/guides/start" },
    { id: "studio", label: "Theme studio", href: "#/studio" },
    { id: "changelog", label: "Changelog", href: "#/changelog" },
    { id: "pricing", label: "Pricing", href: "#/pricing" },
  ],
  sidebar: [{ group: "Guides", items: [...guideLinks, { label: "Pricing", href: "#/pricing" }] }, ...groups],
  search,
  suggested: search.slice(0, 6),
  preview: (entry, host) => (entry.item ? content.mount(entry.item, host, { compact: true }) : null),
  footer: [
    { title: "Vanilla 3D", links: [{ label: "Plots", href: "#/plots/scatter3D" }, { label: "Theme studio", href: "#/studio" }, { label: "Changelog", href: "#/changelog" }] },
    { title: "Guides", links: guideLinks },
    { title: "Source", links: [{ label: "GitHub", href: REPO }] },
  ],
};
