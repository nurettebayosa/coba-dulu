import type { Kind } from "./fit.ts";

// Clothsy reads the title to place the garment ("improves the fit and placement").
// Seller titles often skip the garment type ("Vintage 90s, 9/10"), so add it when it's missing.
const WORDS: Record<Kind, RegExp> = {
  top: /\b(top|shirt|t-?shirt|tee|blouse|sweater|jumper|knit|polo|tank|camisole|kemeja|kaos|atasan)\b/i,
  outer: /\b(jacket|blazer|coat|cardigan|hoodie|parka|vest|overshirt|bomber|jaket|mantel)\b/i,
  dress: /\b(dress|gown|frock|gamis|terusan)\b/i,
  bottom: /\b(trousers|pants|jeans|shorts|chinos|slacks|joggers|celana)\b/i,
  skirt: /\b(skirt|rok)\b/i,
};
const NOUN: Record<Kind, string> = { top: "top", outer: "jacket", dress: "dress", bottom: "trousers", skirt: "skirt" };

export function tryonTitle(title: string, kind: Kind): string {
  const t = title.replace(/\s+/g, " ").trim();
  if (WORDS[kind].test(t)) return t.slice(0, 120);
  const add = ` (${NOUN[kind]})`;
  return (t ? t.slice(0, 120 - add.length) + add : NOUN[kind]).trim();
}
