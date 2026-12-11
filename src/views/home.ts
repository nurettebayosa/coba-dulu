export function homeView(main: HTMLElement) {
  document.title = "Coba Dulu: try second-hand clothes on before you buy";
  main.innerHTML = `
  <div class="stack">
    <section class="ply torn" aria-labelledby="h-title">
      <h1 id="h-title">Try the one-of-a-kind piece on before you pay for it</h1>
      <p class="lede">Second-hand clothes come in one size: the one in the photo. Coba Dulu shows the piece on your own photo and checks its measurements against a garment you already love.</p>
      <div class="actions"><a class="btn" href="/p/sample-blazer" data-link>Open a sample piece</a><a class="btn ghost" href="/sell" data-link>List a piece you're selling</a></div>
    </section>
    <section class="ply pink under" aria-labelledby="h-how">
      <h2 id="h-how">On every listing</h2>
      <table class="sizes"><tbody>
        <tr><th scope="row">Measured from the photo</th><td class="word">A4 or F4 paper as the ruler</td></tr>
        <tr><th scope="row">Compared with your own</th><td class="word">chest, length, sleeves</td></tr>
        <tr><th scope="row">Tried on you</th><td class="word">Clothsy AI, about 30 s</td></tr>
        <tr><th scope="row">Sent to the seller</th><td class="word">WhatsApp</td></tr>
      </tbody></table>
      <p class="how">No account needed. Your photo is only sent for the try-on you ask for. <a href="/privacy" data-link>How photos are used</a></p>
    </section>
  </div>`;
}
