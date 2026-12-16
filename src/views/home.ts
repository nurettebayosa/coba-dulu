import { SAMPLES, SHOPPER, formatPrice, mySizes, type Piece } from "../pieces.ts";
import { esc } from "../util.ts";
import { compareFit, type Sizes } from "../lib/fit.ts";
import { attachMarks, LABEL, marksLayer } from "../ui/marks.ts";
import { heldPanel, reveal } from "../ui/mirror.ts";

// The opening demo is the product working, not a description of it: the sample jacket in the fitting-room
// mirror with tailor's tape along each size, its hangtag, and a tape of the visitor's own jacket against it.
const DEMO = SAMPLES[0];
const RUN = DEMO.shopperRun;
const EXAMPLE_YOURS: Sizes = { chest: { cm: 52.5 }, shoulder: { cm: 43.5 }, length: { cm: 53 }, sleeve: { cm: 58.5 } };
const VERDICT: Record<string, string> = { fits: "Fits", "fits-roomy": "Roomy fit", "fits-snug": "Snug fit", check: "Check", "too-small": "Too small", "too-big": "Too big" };

export function homeView(main: HTMLElement) {
  const fit = compareFit(DEMO.kind, DEMO.sizes, EXAMPLE_YOURS, { stretch: DEMO.stretch });
  const word = VERDICT[fit.verdict];
  document.title = "Coba Dulu: try second-hand clothes on before you buy";
  main.innerHTML = `
  <div class="stack spread home">
    <section class="lead hero" aria-labelledby="h-title">
      <div class="hero-copy">
        <h1 id="h-title"><span class="wordmark">Coba Dulu</span><span class="rule-tape" aria-hidden="true"></span><span class="promise">Try the <span class="nowrap">one-of-a-kind</span> piece on <em>before you pay</em></span></h1>
        <p class="lede">Second-hand clothes come in one size: the one in the photo. Coba Dulu (Indonesian for “try it first”) measures the piece from the seller's photo, holds it against a garment you already love, and shows it on your own photo.</p>
        <div class="actions"><a class="btn" href="/p/${DEMO.id}" data-link>Try on the sample jacket</a><a class="btn ghost" href="/sell" data-link>List a piece you're selling</a></div>
      </div>
      <div class="demo" role="img" aria-label="${esc(`Example: the ${DEMO.title.toLowerCase()} measured on its photo and held against your own jacket: ${word}`)}">
        <figure class="mirror demo-mirror"><div class="glass"><div class="marked"${DEMO.photoSize ? ` style="--ar:${(DEMO.photoSize[0] / DEMO.photoSize[1]).toFixed(4)}"` : ""}>
          <img src="${DEMO.photo}" alt="" width="1600" height="1060" />${marksLayer(DEMO)}</div>
          <span class="curtain l" aria-hidden="true"></span><span class="curtain r" aria-hidden="true"></span></div>
        </figure>
        <div class="hangtag demo-tag" aria-hidden="true"><span class="tag-no">No. ${DEMO.serial}</span><span class="tag-title">${esc(DEMO.title)}</span><span class="tag-price">${formatPrice(DEMO.price)}</span><span class="tag-verdict">${word}</span></div>
        <div class="tape-strip" aria-hidden="true"><span class="tape-h">vs your favourite jacket</span>${fit.dims.map(d => `<span class="reading"><b>${LABEL[d.dim]}</b> ${d.diff > 0 ? "+" : d.diff < 0 ? "−" : "±"}${Math.abs(d.diff).toFixed(1)}</span>`).join("")}</div>
      </div>
    </section>
    ${RUN ? `<section class="room fitting" aria-labelledby="h-mirror">
      <figure class="mirror home-mirror"><div class="reveal-host" style="aspect-ratio:1000 / 2080"></div><figcaption class="plate">AI-generated try-on by Clothsy AI, on a sample shopper (stock photo: ${esc(SHOPPER.credit)})</figcaption></figure>
      <div class="fitting-copy">
        <h2 id="h-mirror">In the mirror</h2>
        <p class="fitting-time"><span class="secs">${RUN.seconds.toFixed(1)} s</span> for Clothsy to put the jacket on her, from upload to finished picture. A real run, saved on ${esc(RUN.date)}.</p>
        ${heldPanel(RUN)}
        <div class="actions"><a class="btn" href="/p/${DEMO.id}#try" data-link>Try it on your own photo</a></div>
      </div>
    </section>` : ""}
    <section class="room ways" aria-labelledby="h-how">
      <h2 id="h-how">In every fitting room</h2>
      <ol class="ways-list">
        <li><span class="n">1</span><b>Measured from the photo</b><span>A4 or F4 paper beside the piece is the ruler.</span></li>
        <li><span class="n">2</span><b>Held against your own</b><span>Chest, length and sleeves, against a garment that already fits you.</span></li>
        <li><span class="n">3</span><b>Tried on you</b><span id="h-lat">By Clothsy AI, timed on screen.</span></li>
        <li><span class="n">4</span><b>Sent to the seller</b><span>One tap to WhatsApp, with the numbers.</span></li>
      </ol>
      <p class="how">No account needed. Your photo is only sent for the try-on you ask for. <a href="/privacy" data-link>How photos are used</a></p>
    </section>
    <section class="rail" aria-labelledby="h-samples">
      <h2 id="h-samples">On the rail</h2>
      <p class="rail-note">${SAMPLES.some(p => Object.keys(mySizes(p.kind)).length) ? "Each piece against the garment you saved on this phone." : "Save a garment you love on any piece, and every card here shows how it compares."}</p>
      <ul>${SAMPLES.map(p => `<li class="rack-card">
        <a class="rack-link" href="/p/${p.id}" data-link>
          <span class="rack-photo"><img src="${p.photo}" alt="" loading="lazy" /></span>
          <span class="rack-title">${esc(p.title)}</span>
        </a>
        <span class="hangtag mini" aria-hidden="true"><span class="tag-price">${formatPrice(p.price)}</span><span class="tag-no">No. ${p.serial}</span></span>
        <span class="rack-vs">${vsYours(p)}</span>
        <a class="rack-try" href="/p/${p.id}#try" data-link aria-label="Try on the ${esc(p.title.toLowerCase())}">Try on</a>
      </li>`).join("")}</ul>
    </section>
  </div>`;
  demoTour(main.querySelector<HTMLElement>(".demo")!);
  // The saved try-on opens its curtain when it comes into view, not while the visitor is still reading the hero.
  const host = main.querySelector<HTMLElement>(".fitting .reveal-host");
  if (host && RUN) {
    const show = () => reveal(host, SHOPPER.photo, RUN.result, `AI-generated preview of the sample shopper wearing the ${DEMO.title}`, "Sample shopper");
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); show(); } }, { rootMargin: "0px 0px -20% 0px" });
      io.observe(host);
    } else show();
  }
  // Real numbers only: the median shows once there are enough measured try-ons to mean something.
  fetch("/api/health").then(r => r.json()).then((h: { latency?: { runs: number; medianSeconds: number | null } }) => {
    const l = h.latency;
    if (l && l.runs >= 5 && l.medianSeconds) main.querySelector("#h-lat")!.textContent = `By Clothsy AI: median ${l.medianSeconds.toFixed(0)} s over the last ${l.runs} try-ons.`;
  }).catch(() => {});
}

// After the curtain opens and the tapes are laid, light one size at a time, as a seller would point at them.
// Stops when the page is hidden or the visitor prefers less motion.
function demoTour(demo: HTMLElement) {
  const marked = demo.querySelector<HTMLElement>(".marked")!;
  const light = attachMarks(marked);
  // The curtain parts once the jacket's photo is there to be seen.
  const img = marked.querySelector("img")!;
  const open = () => requestAnimationFrame(() => demo.classList.add("open"));
  if (img.complete && img.naturalWidth) open(); else { img.addEventListener("load", open, { once: true }); img.addEventListener("error", open, { once: true }); }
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

// The card's line under the photo: against the buyer's saved garment when there is one, else the chest size.
function vsYours(p: Piece) {
  const mine = mySizes(p.kind);
  if (!Object.keys(mine).length) return `Chest ${p.sizes.chest?.cm.toFixed(0) ?? "?"} cm`;
  const r = compareFit(p.kind, p.sizes, mine, { stretch: p.stretch });
  const d = [...r.dims].sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))[0];
  if (!d) return `Chest ${p.sizes.chest?.cm.toFixed(0) ?? "?"} cm`;
  return `<b>${VERDICT[r.verdict]}</b> · ${LABEL[d.dim].toLowerCase()} ${d.diff > 0 ? "+" : d.diff < 0 ? "−" : "±"}${Math.abs(d.diff).toFixed(1)} cm vs yours`;
}
