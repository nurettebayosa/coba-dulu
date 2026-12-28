// The rail on the home page: the sample pieces hang edge-on, as on a stall's rail. The one you point at turns
// to face you; opening it brings it forward for a closer look without leaving the page.
// Every piece is drawn at the same scale (centimetres on the rail), so a long one really hangs longer.

import { DIMS } from "../lib/fit.ts";
import { formatPrice, mySizes, SAMPLES, type Piece } from "../pieces.ts";
import { esc } from "../util.ts";
import { LABEL } from "./marks.ts";
import { attachKeep, keepButton, vsYours } from "./versus.ts";

const ORDER = ["sample-gingham", "sample-mockneck", "sample-knit", "sample-blazer", "sample-trousers"];
const PIECES = ORDER.map(id => SAMPLES.find(p => p.id === id)!);
const START = 2;

const HOOK = `<path d="M50 40V27c0-5 9-6 9-14a9 9 0 0 0-18 0" />`;
const hanger = (clips: boolean) => `<svg class="hanger" viewBox="0 0 100 60" aria-hidden="true">${HOOK}${clips ? `<path d="M8 40H92" /><path class="clip" d="M10 37v17M90 37v17" />` : `<path d="M50 40L20 56M50 40L80 56" />`}</svg>`;

const garment = (p: Piece) => {
  const c = p.cut!;
  return `<span class="garment" style="--cm:${c.cm};--hx:${c.hook[0]};--hy:${c.hook[1]};--ar:${(c.size[0] / c.size[1]).toFixed(4)}">${p.kind === "bottom" ? "" : hanger(false)}<img src="${c.src}" width="${c.size[0]}" height="${c.size[1]}" alt="" loading="lazy" draggable="false" />${p.kind === "bottom" ? hanger(true) : ""}</span>`;
};

export const railMarkup = () => `
  <div class="rail-stage" style="--n:${PIECES.length};--on:${START}">
    <ul class="rail-bar">${PIECES.map((p, i) => `<li class="rail-item${i === START ? " on" : ""}" style="--i:${i}"><button type="button" aria-pressed="${i === START}" aria-label="${esc(p.title)}, ${formatPrice(p.price)}">${garment(p)}</button></li>`).join("")}</ul>
  </div>
  <div class="rail-card" aria-live="polite"></div>`;

export function attachRail(root: HTMLElement) {
  const stage = root.querySelector<HTMLElement>(".rail-stage")!, card = root.querySelector<HTMLElement>(".rail-card")!;
  const items = [...stage.querySelectorAll<HTMLElement>(".rail-item")];
  const buttons = items.map(i => i.querySelector("button")!);
  let on = -1;

  const face = (i: number) => {
    if (i === on || i < 0 || i >= PIECES.length) return;
    on = i;
    stage.style.setProperty("--on", String(i));
    items.forEach((el, k) => { el.classList.toggle("on", k === i); buttons[k].setAttribute("aria-pressed", String(k === i)); });
    const p = PIECES[i];
    card.innerHTML = `
      <span class="hangtag swing"><span class="tag-no">No. ${p.serial}</span><span class="tag-price">${formatPrice(p.price)}</span></span>
      <div class="rail-words"><h3>${esc(p.title)}</h3><p class="rack-vs">${vsYours(p)}</p></div>
      <div class="actions"><button class="btn" type="button" id="closer">Look closer</button><a class="btn ghost" href="/p/${p.id}#try" data-link>Try on</a></div>`;
    card.querySelector("#closer")!.addEventListener("click", () => look(root, p, items[i]));
  };

  // A mouse turns a piece by pointing and opens it with a click. A finger has no pointing, so the first tap turns.
  let turned = -1; // the piece this very press turned to face
  buttons.forEach((b, i) => {
    b.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") face(i); });
    b.addEventListener("pointerdown", () => { turned = i === on ? -1 : i; });
    b.addEventListener("click", () => {
      if (i !== on) return face(i);
      if (turned === i) { turned = -1; return; }
      look(root, PIECES[i], items[i]);
    });
    b.addEventListener("keydown", e => {
      const to = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : -1;
      if (to < 0 || to >= buttons.length) return;
      e.preventDefault(); face(to); buttons[to].focus({ preventScroll: true });
    });
  });
  // A sideways swipe moves along the rail; up and down still scrolls the page (touch-action: pan-y).
  let x0 = 0;
  stage.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; }, { passive: true });
  stage.addEventListener("touchend", e => { const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) face(on + (dx < 0 ? 1 : -1)); }, { passive: true });
  face(START);
}

/** Runs a change as a view transition where the browser has them, so the piece itself grows into place. */
function morph(change: () => void) {
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return change();
  document.startViewTransition(change);
}

function look(root: HTMLElement, p: Piece, item: HTMLElement) {
  const from = item.querySelector<HTMLElement>("img")!;
  const d = document.createElement("dialog");
  d.className = "look"; d.setAttribute("aria-labelledby", "look-h");
  d.innerHTML = `
    <button class="look-x" type="button" aria-label="Close">×</button>
    <div class="look-pic"><img src="${p.cut!.src}" width="${p.cut!.size[0]}" height="${p.cut!.size[1]}" alt="${esc(p.title)}, laid flat" /></div>
    <div class="look-facts">
      <h2 id="look-h">${esc(p.title)}</h2>
      <p class="look-price">${formatPrice(p.price)}</p>
      <p>${esc(p.condition)}</p>
      <table class="sizes"><caption class="sr">Measurements of this piece, laid flat</caption><tbody>${DIMS[p.kind].filter(k => p.sizes[k]).map(k => `<tr><th scope="row">${LABEL[k]}</th><td>${p.sizes[k]!.cm.toFixed(1)} cm</td></tr>`).join("")}</tbody></table>
      ${Object.keys(mySizes(p.kind)).length ? `<p class="look-vs">${vsYours(p)}</p>` : ""}
      <div class="actions"><a class="btn" href="/p/${p.id}#try" data-link>Try it on</a><a class="btn ghost" href="/p/${p.id}#fit" data-link>Compare with yours</a>${keepButton(p.id)}</div>
      <p class="how">Sample listing. ${esc(p.credit ?? "")}.</p>
    </div>`;
  const pic = d.querySelector<HTMLElement>(".look-pic img")!;
  attachKeep(d, p);
  const close = () => {
    pic.style.viewTransitionName = "piece";
    const shut = () => { d.close(); d.remove(); from.style.viewTransitionName = "piece"; };
    // WebKit's page process crashes when a modal dialog closes inside a view transition, so Safari closes it at once.
    if (navigator.vendor.startsWith("Apple")) shut(); else morph(shut);
    setTimeout(() => { from.style.viewTransitionName = ""; }, 700);
  };
  d.addEventListener("cancel", e => { e.preventDefault(); close(); });
  d.addEventListener("click", e => { if (e.target === d) close(); });
  d.querySelector(".look-x")!.addEventListener("click", close);
  from.style.viewTransitionName = "piece";
  morph(() => { from.style.viewTransitionName = ""; pic.style.viewTransitionName = "piece"; root.append(d); d.showModal(); });
}
