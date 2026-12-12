import { SAMPLES, formatPrice } from "../pieces.ts";
import { esc } from "../util.ts";
import { compareFit, type Sizes } from "../lib/fit.ts";
import { attachMarks, LABEL, marksLayer } from "../ui/marks.ts";

// The opening demo is the product working, not a description of it: the sample blazer with its measuring
// lines, an example of the visitor's own jacket on the pink copy, and the stamp our fit rules give them.
const DEMO = SAMPLES[0];
const EXAMPLE_YOURS: Sizes = { chest: { cm: 52.5 }, shoulder: { cm: 43.5 }, length: { cm: 53 }, sleeve: { cm: 58.5 } };
const STAMP: Record<string, string> = { fits: "Fits", "fits-roomy": "Roomy fit", "fits-snug": "Snug fit", check: "Check", "too-small": "Too small", "too-big": "Too big" };

export function homeView(main: HTMLElement) {
  const fit = compareFit(DEMO.kind, DEMO.sizes, EXAMPLE_YOURS, { stretch: DEMO.stretch });
  const word = STAMP[fit.verdict];
  document.title = "Coba Dulu: try second-hand clothes on before you buy";
  main.innerHTML = `
  <div class="stack spread home">
    <section class="ply torn lead hero" aria-labelledby="h-title">
      <div class="hero-copy">
        <h1 id="h-title">Try the <span class="nowrap">one-of-a-kind</span> piece on before you pay for it</h1>
        <p class="lede">Second-hand clothes come in one size: the one in the photo. Coba Dulu measures the piece from the seller's photo, checks it against a garment you already love, and shows it on your own photo.</p>
        <div class="actions"><a class="btn" href="/p/${DEMO.id}" data-link>Try on the sample blazer</a><a class="btn ghost" href="/sell" data-link>List a piece you're selling</a></div>
      </div>
      <div class="demo" role="img" aria-label="${esc(`Example: the ${DEMO.title.toLowerCase()} measured on its photo, compared with your own jacket, stamped ${word}`)}">
        <figure class="demo-piece"><div class="marked">
          <img src="${DEMO.photo}" alt="" width="1600" height="1060" />${marksLayer(DEMO)}</div>
          <figcaption><span class="stub-no">No. ${DEMO.serial}</span> <span class="t">${esc(DEMO.title)}</span></figcaption>
        </figure>
        <div class="demo-yours" aria-hidden="true">
          <p class="demo-yours-h">Your favourite jacket</p>
          <table><tbody>${fit.dims.map(d => `<tr><th>${LABEL[d.dim]}</th><td>${d.mine.toFixed(1)}</td><td class="${d.diff > 0 ? "up" : d.diff < 0 ? "down" : ""}">${d.diff > 0 ? "+" : ""}${d.diff.toFixed(1)}</td></tr>`).join("")}</tbody></table>
        </div>
        <span class="stamp demo-stamp" aria-hidden="true">${word}</span>
      </div>
    </section>
    <section class="ply pink under" aria-labelledby="h-how">
      <h2 id="h-how">On every listing</h2>
      <table class="sizes"><tbody>
        <tr><th scope="row">Measured from the photo</th><td class="word">A4 or F4 paper as the ruler</td></tr>
        <tr><th scope="row">Compared with your own</th><td class="word">chest, length, sleeves</td></tr>
        <tr><th scope="row">Tried on you</th><td class="word" id="h-lat">Clothsy AI, timed on screen</td></tr>
        <tr><th scope="row">Sent to the seller</th><td class="word">WhatsApp</td></tr>
      </tbody></table>
      <p class="how">No account needed. Your photo is only sent for the try-on you ask for. <a href="/privacy" data-link>How photos are used</a></p>
    </section>
    <section class="samples" aria-labelledby="h-samples">
      <h2 id="h-samples">Sample pieces to try</h2>
      <ul>${SAMPLES.map(p => `<li><a class="stub" href="/p/${p.id}" data-link>
        <img src="${p.photo}" alt="" loading="lazy" />
        <span class="stub-no">No. ${p.serial}</span>
        <span class="stub-title">${esc(p.title)}</span>
        <span class="stub-meta"><span class="price">${formatPrice(p.price)}</span><span>Chest ${p.sizes.chest?.cm.toFixed(0)} cm</span></span>
      </a></li>`).join("")}</ul>
    </section>
  </div>`;
  demoTour(main.querySelector<HTMLElement>(".demo")!);
  // Real numbers only: the median shows once there are enough measured try-ons to mean something.
  fetch("/api/health").then(r => r.json()).then((h: { latency?: { runs: number; medianSeconds: number | null } }) => {
    const l = h.latency;
    if (l && l.runs >= 5 && l.medianSeconds) main.querySelector("#h-lat")!.textContent = `Clothsy AI, median ${l.medianSeconds.toFixed(0)} s over the last ${l.runs}`;
  }).catch(() => {});
}

// After the lines are drawn and the stamp lands, light one size at a time, as a seller would point at them.
// Stops when the page is hidden or the visitor prefers less motion.
function demoTour(demo: HTMLElement) {
  const marked = demo.querySelector<HTMLElement>(".marked")!;
  const light = attachMarks(marked);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const dims = Object.keys(DEMO.marks ?? {});
  let i = 0;
  const step = () => {
    if (!demo.isConnected) return clearInterval(timer);
    if (document.hidden) return;
    light(dims[i++ % dims.length]);
  };
  const timer = setInterval(step, 2200);
  setTimeout(step, 2000);
}
