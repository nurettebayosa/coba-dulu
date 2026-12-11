import { SAMPLES, formatPrice } from "../pieces.ts";
import { esc } from "../util.ts";

export function homeView(main: HTMLElement) {
  document.title = "Coba Dulu: try second-hand clothes on before you buy";
  main.innerHTML = `
  <div class="stack spread home">
    <section class="ply torn lead" aria-labelledby="h-title">
      <h1 id="h-title">Try the <span class="nowrap">one-of-a-kind</span> piece on before you pay for it</h1>
      <p class="lede">Second-hand clothes come in one size: the one in the photo. Coba Dulu shows the piece on your own photo and checks its measurements against a garment you already love.</p>
      <div class="actions"><a class="btn" href="/p/sample-blazer" data-link>Open a sample piece</a><a class="btn ghost" href="/sell" data-link>List a piece you're selling</a></div>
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
  // Real numbers only: the median shows once there are enough measured try-ons to mean something.
  fetch("/api/health").then(r => r.json()).then((h: { latency?: { runs: number; medianSeconds: number | null } }) => {
    const l = h.latency;
    if (l && l.runs >= 5 && l.medianSeconds) main.querySelector("#h-lat")!.textContent = `Clothsy AI, median ${l.medianSeconds.toFixed(0)} s over the last ${l.runs}`;
  }).catch(() => {});
}
