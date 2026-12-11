export function privacyView(main: HTMLElement) {
  document.title = "How photos are used: Coba Dulu";
  main.innerHTML = `
  <div class="stack"><section class="ply torn" aria-labelledby="pv-title">
    <h1 id="pv-title">How your photo is used</h1>
    <p class="lede">Your photo is checked on your phone first. It only leaves your phone when you tick the box and ask for a try-on.</p>
    <table class="sizes"><tbody>
      <tr><th scope="row">Checked on your phone</th><td>never uploaded</td></tr>
      <tr><th scope="row">Sent for a try-on</th><td>to Clothsy AI</td></tr>
      <tr><th scope="row">Kept by Clothsy</th><td>up to 35 days</td></tr>
      <tr><th scope="row">Try-on image link</th><td>24 hours</td></tr>
      <tr><th scope="row">Kept by Coba Dulu</th><td>nothing</td></tr>
    </tbody></table>
    <p class="how">Before upload, the photo is shrunk and re-saved, which removes hidden camera data such as location. Clothsy AI deletes uploaded photos automatically within 35 days. Every try-on image carries a label inside the file saying it was made with AI. Only use a photo of yourself, and only if you are 18 or over. Your own garment measurements stay in this browser.</p>
  </section></div>`;
}
