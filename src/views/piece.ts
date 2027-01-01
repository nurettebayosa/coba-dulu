import { compareFit, DIMS, HOW, type Dim, type FitResult, type Sizes } from "../lib/fit.ts";
import { formatPrice, loadPiece, mySizes, saveMySizes, SHOPPER, type Piece } from "../pieces.ts";
import { measureTool } from "../ui/measureTool.ts";
import { checkPhoto, POSE_WAIT, runTryon, shrink, poseOverlay, warmPose, isPoseReady } from "../tryon.ts";
import { esc } from "../util.ts";
import { attachMarks, marksLayer } from "../ui/marks.ts";
import { heldPanel, mirrorCard, reveal } from "../ui/mirror.ts";
import { attachKeep, keepButton, VERDICT } from "../ui/versus.ts";
import { savePicture } from "../wardrobe.ts";

const LABEL: Record<Dim, string> = { chest: "Chest", waist: "Waist", hip: "Hips", shoulder: "Shoulders", sleeve: "Sleeve", length: "Length", inseam: "Inseam" };
const KIND: Record<Piece["kind"], string> = { top: "Top", outer: "Jacket", dress: "Dress", bottom: "Trousers", skirt: "Skirt" };
const OWN: Record<Piece["kind"], string> = { top: "tops", outer: "jackets", dress: "dresses", bottom: "trousers", skirt: "skirts" };

export async function pieceView(main: HTMLElement, id: string) {
  main.innerHTML = `<div class="stack"><section class="room"><p class="lede">Opening the piece…</p></section></div>`;
  const piece = await loadPiece(id);
  if (!piece) {
    main.innerHTML = `<div class="stack"><section class="room"><h1>This piece isn't here</h1><p class="lede">The link may be mistyped, or the listing has expired (listings are kept for 90 days). Ask the seller for the link again.</p><div class="actions"><a class="btn" href="/" data-link>Go to Coba Dulu</a></div></section></div>`;
    return;
  }
  document.getElementById("serial")!.textContent = `No. ${piece.serial}`;
  document.title = `${piece.title}: try it on with Coba Dulu`;
  const dims = DIMS[piece.kind];

  main.innerHTML = `
  <div class="stack spread">
    <section class="room lead" aria-labelledby="pc-title">
      <figure class="shot"><div class="marked"${piece.photoSize ? ` style="--ar:${(piece.photoSize[0] / piece.photoSize[1]).toFixed(4)}"` : ""}><img src="${esc(piece.photo)}" alt="${esc(piece.title)}, laid flat"${piece.photoSize ? ` width="${piece.photoSize[0]}" height="${piece.photoSize[1]}"` : ""} />${marksLayer(piece)}</div></figure>
      <h1 id="pc-title">${esc(piece.title)}</h1>
      <div class="meta"><span class="price">${formatPrice(piece.price)}</span><span>${KIND[piece.kind]}</span>${piece.stretch ? "<span>Stretchy fabric</span>" : ""}<span>Sold by ${esc(piece.seller.name)}</span></div>
      ${piece.condition ? `<p class="lede">${esc(piece.condition)}</p>` : ""}
      <table class="sizes"><caption class="sr">Measurements of this piece, laid flat</caption><tbody>
        ${dims.map(d => piece.sizes[d] ? `<tr data-dim="${d}"><th scope="row">${piece.marks?.[d] ? `<button type="button" class="dimbtn" data-dim="${d}" aria-pressed="false">${LABEL[d]}</button>` : LABEL[d]}</th><td>${piece.sizes[d]!.cm.toFixed(1)}${piece.sizes[d]!.err ? `<span class="pm">±${piece.sizes[d]!.err}</span>` : ""} cm</td></tr>` : "").join("")}
      </tbody></table>
      <p class="how">${piece.measuredWith === "typed" ? "Measured flat by the seller and typed in." : `Measured flat from the seller's photo, against a sheet of ${piece.measuredWith === "f4" ? "F4" : "A4"} paper.`}${piece.sample ? ` This is a sample listing. ${piece.credit ? esc(piece.credit) + "." : ""}` : ""}</p>
      <div class="actions two"><a class="btn" href="#fit">Check the fit</a><a class="btn ghost" href="#try">Try it on</a></div>
      <div class="actions">${keepButton(piece.id)}</div>
    </section>

    <section class="room" id="fit" aria-labelledby="fit-title">
      <h2 id="fit-title">Compare with a piece you love</h2>
      <p class="lede">Lay one of your own ${OWN[piece.kind]} flat, one that fits you the way you like, and measure it the same way. Your numbers stay on this phone.</p>
      <div class="seg two section-gap" role="group" aria-label="How to enter your measurements">
        <button type="button" aria-pressed="true" data-mode="type">Type them</button>
        <button type="button" aria-pressed="false" data-mode="photo">Measure a photo</button>
      </div>
      <div id="mine" class="section-gap"></div>
      <div id="fit-out" aria-live="polite"></div>
    </section>

    <section class="room" id="try" aria-labelledby="try-title">
      <h2 id="try-title">See it on you</h2>
      <p class="lede">Use a photo of yourself standing, facing the camera, ${piece.kind === "bottom" || piece.kind === "skirt" ? "from head to feet" : piece.kind === "dress" ? "head to toe if you can, at least down to the knees" : "head to toe if you can, at least to below the hips"}. We check it before the try-on starts.</p>
      <div class="actions"><label class="btn ghost" for="photo">Choose or take a photo</label><input id="photo" class="sr" type="file" accept="image/jpeg,image/png,image/heic,image/webp" />${piece.shopperRun ? `<button class="btn ghost" type="button" id="sample-shopper">See it on our sample shopper</button>` : ""}</div>
      <div id="coach"></div>
      <div id="tryon-out" aria-live="polite"></div>
    </section>
  </div>`;

  attachKeep(main, piece);

  // ---------- marks: a size row and its line on the photo light up together ----------
  const marked = main.querySelector<HTMLElement>(".marked");
  if (marked && piece.marks) {
    const light = attachMarks(marked);
    const show = (d: string | null) => {
      light(d);
      main.querySelectorAll<HTMLButtonElement>(".dimbtn").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.dim === d)));
      main.querySelectorAll<HTMLElement>(".sizes tr[data-dim]").forEach(r => r.classList.toggle("on", r.dataset.dim === d));
    };
    main.querySelectorAll<HTMLButtonElement>(".dimbtn").forEach(b => {
      b.addEventListener("click", () => show(b.dataset.dim!));
      b.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") show(b.dataset.dim!); });
      b.addEventListener("focus", () => show(b.dataset.dim!));
    });
  }

  // ---------- fit ----------
  const mine = main.querySelector<HTMLElement>("#mine")!;
  const out = main.querySelector<HTMLElement>("#fit-out")!;
  let last: FitResult | null = null;
  let sizes: Sizes = mySizes(piece.kind);

  const showFit = () => {
    const r = compareFit(piece.kind, piece.sizes, sizes, { stretch: piece.stretch });
    if (!r.dims.length) { out.innerHTML = ""; last = r; return; }
    const changed = new Set(r.dims.filter(d => last?.dims.find(x => x.dim === d.dim)?.feel !== d.feel).map(d => d.dim));
    const stop = r.verdict === "too-small" || r.verdict === "too-big";
    const span = Math.max(6, ...r.dims.map(d => Math.abs(d.diff)));
    out.innerHTML = `
      <div class="verdict"><span class="hangtag ${stop ? "stop" : ""} ${last?.verdict !== r.verdict ? "swing" : ""}">${VERDICT[r.verdict]}</span><p>${esc(r.headline)}</p></div>
      <div class="compare" role="table" aria-label="This piece compared with yours">
        <div class="head" role="row"><span role="columnheader">This piece</span><span role="columnheader">Difference</span><span role="columnheader">Yours</span></div>
        ${r.dims.map(d => {
          const w = Math.min(50, (Math.abs(d.diff) / span) * 50);
          const tone = d.feel === "same" || d.feel === "unclear" ? "same" : /snug/.test(d.feel) ? "tight" : "loose";
          const bar = d.diff === 0 ? "" : `<i class="${tone}" style="${d.diff < 0 ? `right:50%;width:${w}%` : `left:50%;width:${w}%`}"></i>`;
          return `<div class="row ${changed.has(d.dim) && last ? "lit" : ""}" role="row">
            <span class="dimname" role="cell">${LABEL[d.dim]}<span class="val">${d.diff > 0 ? "+" : ""}${d.diff.toFixed(1)} cm</span></span>
            <span class="val" role="cell">${d.listing.toFixed(1)}</span><span class="rule" aria-hidden="true">${bar}</span><span class="val mine" role="cell">${d.mine.toFixed(1)}</span>
            <span class="note" role="cell">${esc(d.note)}</span></div>`;
        }).join("")}
      </div>
      ${r.missing.length ? `<p class="how">Not compared: ${r.missing.map(m => LABEL[m].toLowerCase()).join(", ")} (missing on ${r.missing.every(m => piece.sizes[m]) ? "yours" : "one side"}).</p>` : ""}`;
    last = r;
  };

  const typeForm = () => {
    mine.innerHTML = `<form class="grid2" id="mine-form" novalidate>
      ${dims.map(d => `<div class="field"><label for="m-${d}">${LABEL[d]} (cm)</label><input class="input" id="m-${d}" name="${d}" inputmode="decimal" autocomplete="off" value="${sizes[d]?.cm ?? ""}" aria-describedby="h-${d}" /><span class="hint" id="h-${d}">${HOW[d]}</span></div>`).join("")}
    </form>${piece.sample && !Object.keys(sizes).length ? `<div class="actions"><button class="btn ghost" type="button" id="example">Fill in example numbers</button></div>` : ""}`;
    // Made-up numbers, so a visitor without a tape measure can see the comparison. They aren't saved.
    mine.querySelector<HTMLButtonElement>("#example")?.addEventListener("click", () => {
      dims.forEach((d, i) => { const s = piece.sizes[d]; if (s) sizes = { ...sizes, [d]: { cm: s.cm + [-0.5, -1, 1, 0.5][i % 4]! } }; });
      typeForm(); showFit(); out.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest" });
    });
    mine.querySelector("form")!.addEventListener("input", e => {
      const el = e.target as HTMLInputElement;
      const v = parseFloat(el.value.replace(",", "."));
      const d = el.name as Dim;
      if (Number.isFinite(v) && v > 5 && v < 200) sizes = { ...sizes, [d]: { cm: v } };
      else { const { [d]: _, ...rest } = sizes; sizes = rest; }
      saveMySizes(piece.kind, sizes); showFit();
    });
  };
  const photoForm = () => {
    mine.innerHTML = `<p class="how">Put a sheet of A4 or F4 paper on the same flat surface as your garment and take the photo from straight above, with both fully in the picture.</p>
      <div class="actions"><label class="btn ghost" for="mine-photo">Choose the photo</label><input class="sr" id="mine-photo" type="file" accept="image/*" /></div><div id="mine-tool"></div>`;
    mine.querySelector<HTMLInputElement>("#mine-photo")!.addEventListener("change", async e => {
      const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return;
      const host = mine.querySelector<HTMLElement>("#mine-tool")!, img = new Image(); img.src = URL.createObjectURL(f);
      try { await img.decode(); } catch { host.innerHTML = `<ul class="issues"><li class="stop">This file isn't a photo we can read. Use a JPEG or PNG.</li></ul>`; return; }
      measureTool({ host, image: img, kind: piece.kind, onChange: (s) => {
        sizes = { ...sizes, ...s }; saveMySizes(piece.kind, sizes); showFit();
      } });
    });
  };
  main.querySelectorAll<HTMLButtonElement>(".seg button").forEach(b => b.addEventListener("click", () => {
    main.querySelectorAll(".seg button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    b.dataset.mode === "photo" ? photoForm() : typeForm();
  }));
  typeForm(); showFit();

  // ---------- try-on ----------
  // Start loading the body check (about 9 MB the first time) while the buyer reads the piece and
  // checks the fit, so their photo is checked at once. Sooner if they head straight for the try-on.
  const warmTimer = setTimeout(warmPose, 3000);
  const trySection = main.querySelector("#try");
  if (trySection && "IntersectionObserver" in window) {
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { clearTimeout(warmTimer); warmPose(); io.disconnect(); } }, { rootMargin: "300px" });
    io.observe(trySection);
  }
  const coachEl = main.querySelector<HTMLElement>("#coach")!;
  const tryOut = main.querySelector<HTMLElement>("#tryon-out")!;
  let photoTurn = 0;
  // Choosing the same photo again must count as a choice too.
  main.querySelector<HTMLInputElement>("#photo")!.addEventListener("click", e => { (e.target as HTMLInputElement).value = ""; });
  main.querySelector<HTMLInputElement>("#photo")!.addEventListener("change", async e => {
    const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return;
    const turn = ++photoTurn; // a newer photo replaces a check still running
    tryOut.innerHTML = "";
    coachEl.innerHTML = `<p class="progress" role="status">Opening your photo…</p>`;
    let shrunk: Awaited<ReturnType<typeof shrink>>;
    try { shrunk = await shrink(f); } catch { coachEl.innerHTML = `<ul class="issues"><li class="stop">This file isn't a photo we can read. Use a JPEG or PNG.</li></ul>`; return; }
    if (turn !== photoTurn) return;
    const preview = URL.createObjectURL(shrunk.blob);
    const pair = (overlay = "") => `<div class="pair section-gap"><div class="me" style="aspect-ratio:${shrunk.bitmap.width} / ${shrunk.bitmap.height}"><img src="${preview}" alt="Your photo${overlay ? ", with each person the check found outlined" : ""}" />${overlay}</div><img src="${esc(piece.photo)}" alt="${esc(piece.title)}" /></div>`;
    // The photo shows at once: the body check can take seconds to load on a slow connection.
    coachEl.innerHTML = `${pair()}<p class="progress" role="status">${isPoseReady() ? "Checking your photo on this phone" : `Got your photo. Loading the body check, ${POSE_WAIT / 1000} seconds at most`}</p>`;
    coachEl.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest" });
    const { issues, modelRan, ms, loadMs, poses } = await checkPhoto(shrunk.bitmap, piece.kind);
    if (turn !== photoTurn) return;
    const stops = issues.filter(i => i.level === "stop");
    coachEl.innerHTML = `
      ${pair(modelRan ? poseOverlay(poses, shrunk.bitmap.width / shrunk.bitmap.height, stops.length > 0) : "")}
      <ul class="issues">
        ${issues.length ? issues.map(i => `<li class="${i.level}">${esc(i.text)}</li>`).join("") : `<li class="ok">${modelRan ? "Good photo: one person, facing the camera, in frame and well lit." : `Size and light are good. Check for yourself that it's only you, facing the camera, ${piece.kind === "bottom" || piece.kind === "skirt" ? "from head to feet" : "with shoulders and hips in frame"}.`}</li>`}
      </ul>
      <p class="how">Checked on your phone in ${ms} ms${modelRan ? (loadMs > 400 ? `, after loading the body check once (${(loadMs / 1000).toFixed(1)} s)` : "") : " (size and light only: the body check didn't load in time)"}. Your photo hasn't left this phone.</p>
      ${stops.length ? `<div class="actions"><label class="btn" for="photo">Choose another photo</label></div>` : `
      <form id="consent-form" class="section-gap">
        <label class="check"><input type="checkbox" id="consent" required /> <span>I'm 18 or over, this is a photo of me, and I agree to it being sent to Clothsy AI to make a virtual try-on. <a href="/privacy" data-link>How the photo is used</a></span></label>
        <div class="actions"><button class="btn" id="go" type="submit" disabled>See it on me</button></div>
      </form>`}`;
    const form = coachEl.querySelector<HTMLFormElement>("#consent-form");
    if (!form) return;
    const box = form.querySelector<HTMLInputElement>("#consent")!, go = form.querySelector<HTMLButtonElement>("#go")!;
    box.addEventListener("change", () => { go.disabled = !box.checked; });
    form.addEventListener("submit", async ev => {
      ev.preventDefault(); if (!box.checked) return;
      go.disabled = true; go.textContent = "Making your try-on…";
      tryOut.innerHTML = `<div class="progress" role="status"><span>Clothsy is placing the ${esc(piece.title.toLowerCase())} on your photo</span><span id="secs">0.0 s</span></div><p class="how">The timer is the real time, from your tap to the finished picture.</p>`;
      const secs = tryOut.querySelector<HTMLElement>("#secs")!;
      const res = await runTryon(shrunk.blob, piece.id, s => { secs.textContent = `${s.toFixed(1)} s`; });
      if (res.status === "success") {
        const verdict = last && last.dims.length ? VERDICT[last.verdict] : null;
        tryOut.innerHTML = `<div class="result section-gap">
          <figure class="mirror"><div class="reveal-host"></div><figcaption class="plate">AI-generated try-on by Clothsy AI. The real fit, colour and drape may differ.</figcaption></figure>
          <div class="mirror-foot">${verdict ? `<span class="hangtag swing ${last!.verdict === "too-small" || last!.verdict === "too-big" ? "stop" : ""}">${verdict}</span>` : ""}
            <p class="took">${res.cached ? `Already made for this photo: shown again from a saved run that took <span class="secs">${res.seconds.toFixed(1)} s</span>` : `<span class="secs">${res.seconds.toFixed(1)} s</span> from your tap to this picture`}</p></div>
          <div class="actions">${waLink(piece, last)}<button class="btn ghost" type="button" id="send-card">Send this as a picture</button><button class="btn ghost" type="button" id="keep-pic">Save to my wardrobe</button></div>
          <p class="how">The try-on link works for 24 hours. Saving to your wardrobe keeps the picture in this browser, on this device, until you delete it.</p></div>`;
        reveal(tryOut.querySelector<HTMLElement>(".reveal-host")!, preview, res.resultUrl, `AI-generated preview of you wearing the ${piece.title}`);
        const keepPic = tryOut.querySelector<HTMLButtonElement>("#keep-pic")!;
        keepPic.addEventListener("click", async () => {
          keepPic.disabled = true;
          try {
            const r = await fetch(`/api/result/${encodeURIComponent(res.id ?? "")}`);
            if (!r.ok) throw new Error("result");
            await savePicture({ id: res.id ?? String(Date.now()), pieceId: piece.id, title: piece.title, made: Date.now(), blob: await r.blob() });
            keepPic.textContent = "Saved to my wardrobe";
          } catch { keepPic.textContent = "Couldn't save it. Try again"; keepPic.disabled = false; }
        });
        const send = tryOut.querySelector<HTMLButtonElement>("#send-card")!;
        send.addEventListener("click", async () => {
          send.disabled = true; send.textContent = "Making the picture…";
          try {
            const r = await fetch(`/api/result/${encodeURIComponent(res.id ?? "")}`);
            if (!r.ok) throw new Error("result");
            const blob = await mirrorCard(await r.blob(), { piece, fit: last && last.dims.length ? last : null, verdict, seconds: res.seconds, link: `${location.origin}/p/${piece.id}` });
            const file = new File([blob], `coba-dulu-${piece.serial}.jpg`, { type: "image/jpeg" });
            if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text: `${piece.title}: ${location.origin}/p/${piece.id}` }).catch(() => {});
            else { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); }
            send.textContent = "Send this as a picture";
          } catch { send.textContent = "Couldn't make the picture. Try again"; }
          send.disabled = false;
        });
        // A second tap would send the same photo again; offer a new photo instead.
        go.textContent = "Choose another photo"; go.type = "button"; go.disabled = false;
        go.onclick = () => { const input = main.querySelector<HTMLInputElement>("#photo")!; input.value = ""; input.click(); };
      } else {
        tryOut.innerHTML = `<ul class="issues"><li class="stop">${esc(res.message)}</li></ul>${piece.shopperRun ? `<div class="actions"><button class="btn ghost" type="button" id="saved-run">See a saved try-on instead</button></div>` : `<div class="actions"><a class="btn ghost" href="/p/sample-blazer#sample" data-link>See a saved try-on of the jacket</a></div>`}`;
        tryOut.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest" });
        // Clothsy can be down for days (it was from 25 Dec 2026): offer the real run we saved, not a dead end.
        tryOut.querySelector<HTMLButtonElement>("#saved-run")?.addEventListener("click", () => main.querySelector<HTMLButtonElement>("#sample-shopper")!.click());
        go.textContent = "See it on me"; go.disabled = false;
      }
    });
  });

  // No photo to hand: show a real try-on we ran on a stock-photo shopper, clearly marked as a saved run.
  const run = piece.shopperRun;
  main.querySelector<HTMLButtonElement>("#sample-shopper")?.addEventListener("click", () => {
    if (!run) return;
    coachEl.innerHTML = "";
    const verdict = last && last.dims.length ? VERDICT[last.verdict] : null;
    tryOut.innerHTML = `<div class="result section-gap">
      <figure class="mirror"><div class="reveal-host"></div><figcaption class="plate">AI-generated try-on by Clothsy AI, on a sample shopper (stock photo: ${esc(SHOPPER.credit)}). The real fit, colour and drape may differ.</figcaption></figure>
      <div class="mirror-foot">${verdict ? `<span class="hangtag swing ${last!.verdict === "too-small" || last!.verdict === "too-big" ? "stop" : ""}">${verdict}</span>` : ""}
        <p class="took"><span class="secs">${run.seconds.toFixed(1)} s</span> for Clothsy to make this picture, in a run we saved on ${esc(run.date)}</p></div>
      ${heldPanel(run)}
      <p class="how">This one is saved, so it costs no try-on credit. Choose your own photo above to run a new one live.</p></div>`;
    reveal(tryOut.querySelector<HTMLElement>(".reveal-host")!, SHOPPER.photo, run.result, `AI-generated preview of the sample shopper wearing the ${piece.title}`, "Sample shopper");
    tryOut.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  });

  // The home page's button promises a try-on, so it opens on one.
  if (location.hash === "#sample" && run) main.querySelector<HTMLButtonElement>("#sample-shopper")!.click();
  else if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
}

function waLink(piece: Piece, fit: FitResult | null) {
  const lines = [`Hi ${piece.seller.name}, I tried on your ${piece.title} (No. ${piece.serial}) with Coba Dulu.`];
  if (fit && fit.dims.length) lines.push(`Fit check: ${fit.headline}.`, ...fit.dims.map(d => `- ${d.note}`));
  lines.push(`Is it still available? ${location.origin}/p/${piece.id}`);
  const text = encodeURIComponent(lines.join("\n"));
  const href = piece.seller.wa ? `https://wa.me/${piece.seller.wa.replace(/\D/g, "")}?text=${text}` : `https://wa.me/?text=${text}`;
  return `<a class="btn" href="${href}" target="_blank" rel="noopener">Message the seller on WhatsApp</a>`;
}
