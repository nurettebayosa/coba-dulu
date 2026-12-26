import { DIMS, HOW, type Dim, type Kind, type Sizes } from "../lib/fit.ts";
import { garmentCrop } from "../lib/crop.ts";
import type { Pt } from "../lib/measure.ts";
import { measureTool } from "../ui/measureTool.ts";
import { shrink } from "../tryon.ts";
import { esc, toast } from "../util.ts";

const LABEL: Record<Dim, string> = { chest: "Chest", waist: "Waist", hip: "Hips", shoulder: "Shoulders", sleeve: "Sleeve", length: "Length", inseam: "Inseam" };
const KINDS: [Kind, string][] = [["top", "Top"], ["outer", "Jacket"], ["dress", "Dress"], ["bottom", "Trousers"], ["skirt", "Skirt"]];

export function sellView(main: HTMLElement) {
  document.title = "List a piece: Coba Dulu";
  let kind: Kind = "top";
  let photo: Blob | null = null;
  let sizes: Sizes = {};
  let measured = false;

  main.innerHTML = `
  <div class="stack">
    <section class="room" aria-labelledby="s-title">
      <h1 id="s-title">List a piece</h1>
      <p class="lede">Lay the piece flat with a sheet of A4 or F4 paper beside it, take one photo from straight above, and tap to measure. Buyers get a link to check the fit and try it on.</p>
      <div class="field section-gap"><span class="legend" id="k-l">What is it?</span>
        <div class="seg" role="group" aria-labelledby="k-l">${KINDS.map(([k, l]) => `<button type="button" data-kind="${k}" aria-pressed="${k === kind}">${l}</button>`).join("")}</div></div>
      <div class="actions"><label class="btn" for="s-photo">Choose the photo</label><input class="sr" id="s-photo" type="file" accept="image/*" /></div>
      <div id="s-tool"></div>
      <p class="how"><button class="linkish" type="button" id="s-typed">No paper? Type the measurements instead</button></p>
      <div id="s-typed-form"></div>
    </section>
    <section class="room" aria-labelledby="d-title">
      <h2 id="d-title">About the piece</h2>
      <form id="s-form" class="section-gap" novalidate style="display:grid;gap:var(--s4)">
        <div class="field"><label for="f-title">Name</label><input class="input text" id="f-title" required maxlength="80" placeholder="Washed denim trucker jacket" /><span class="hint">Say what it is: it helps the try-on place it right.</span></div>
        <div class="grid2">
          <div class="field"><label for="f-price">Price (Rp)</label><input class="input" id="f-price" inputmode="numeric" required placeholder="145000" /></div>
          <div class="field"><label for="f-wa">Your WhatsApp</label><input class="input" id="f-wa" inputmode="tel" placeholder="62812…" /></div>
        </div>
        <div class="field"><label for="f-name">Shop or seller name</label><input class="input text" id="f-name" required maxlength="40" /></div>
        <div class="field"><label for="f-cond">Condition</label><textarea class="input text" id="f-cond" rows="2" maxlength="200" placeholder="Light fading on the cuffs, all buttons work."></textarea></div>
        <label class="check"><input type="checkbox" id="f-stretch" /> <span>The fabric stretches</span></label>
        <label class="check"><input type="checkbox" id="f-rights" required /> <span>This is my own photo of the piece I'm selling.</span></label>
        <div class="actions"><button class="btn" type="submit" id="f-go">Make the link</button></div>
        <p class="how" id="f-say" aria-live="polite"></p>
      </form>
    </section>
    <div id="s-done"></div>
  </div>`;

  const tool = main.querySelector<HTMLElement>("#s-tool")!;
  const typedHost = main.querySelector<HTMLElement>("#s-typed-form")!;
  main.querySelectorAll<HTMLButtonElement>("[data-kind]").forEach(b => b.addEventListener("click", () => {
    kind = b.dataset.kind as Kind; sizes = {}; measured = false;
    main.querySelectorAll("[data-kind]").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    startTool(); typedForm();
  }));

  let img: HTMLImageElement | null = null;
  // How the sizes were taken. Only "a4" lets the listing say it was measured against paper.
  let mode: "a4" | "typed" = "a4";
  let paperUsed: "a4" | "f4" = "a4";
  let where: { garment: Pt[]; paper: Pt[]; width: number; height: number; lines: Partial<Record<Dim, [Pt, Pt]>> } | undefined;
  const toggle = main.querySelector<HTMLButtonElement>("#s-typed")!;
  function startTool() {
    if (mode === "typed") {
      tool.innerHTML = img ? `<figure class="shot section-gap"><img src="${img.src}" alt="Your photo of the piece" /></figure>` : "";
      return;
    }
    if (!img) return;
    measureTool({ host: tool, image: img, kind, onChange: (s, ready, paper, w) => { sizes = s; measured = ready; paperUsed = paper; where = w; } });
  }
  main.querySelector<HTMLInputElement>("#s-photo")!.addEventListener("click", e => { (e.target as HTMLInputElement).value = ""; });
  main.querySelector<HTMLInputElement>("#s-photo")!.addEventListener("change", async e => {
    const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return;
    tool.innerHTML = `<p class="progress" role="status">Opening your photo…</p>`;
    try {
      const s = await shrink(f, 1600), next = new Image();
      next.src = URL.createObjectURL(s.blob); await next.decode();
      photo = s.blob; img = next;
    } catch { photo = img = null; tool.innerHTML = `<ul class="issues"><li class="stop">This file isn't a photo we can read. Use a JPEG or PNG.</li></ul>`; return; }
    startTool();
  });
  function typedForm() {
    typedHost.innerHTML = mode === "typed"
      ? `<div class="grid2 section-gap">${DIMS[kind].map(d => `<div class="field"><label for="t-${d}">${LABEL[d]} (cm)</label><input class="input" id="t-${d}" name="${d}" inputmode="decimal" autocomplete="off" /><span class="hint">${HOW[d]}</span></div>`).join("")}</div>`
      : "";
  }
  typedHost.addEventListener("input", ev => {
    const el = ev.target as HTMLInputElement; const v = parseFloat(el.value.replace(",", "."));
    const next = { ...sizes }; if (Number.isFinite(v) && v > 5 && v < 200) next[el.name as keyof Sizes] = { cm: v }; else delete next[el.name as keyof Sizes];
    sizes = next; measured = DIMS[kind].filter(d => sizes[d]).length >= 2;
  });
  toggle.addEventListener("click", () => {
    mode = mode === "a4" ? "typed" : "a4"; sizes = {}; measured = false;
    toggle.textContent = mode === "typed" ? "Measure on the photo with paper instead" : "No paper? Type the measurements instead";
    startTool(); typedForm();
  });

  const form = main.querySelector<HTMLFormElement>("#s-form")!;
  const say = main.querySelector<HTMLElement>("#f-say")!;
  form.addEventListener("submit", async e => {
    e.preventDefault();
    const v = (id: string) => (main.querySelector<HTMLInputElement>(id)!.value || "").trim();
    const price = parseInt(v("#f-price").replace(/\D/g, ""), 10);
    const problems = [
      !photo && "Choose a photo of the piece.",
      !measured && "Finish the measurements (or type them).",
      !v("#f-title") && "Give the piece a name.",
      !(price > 0) && "Add a price.",
      !v("#f-name") && "Add your shop or seller name.",
      !main.querySelector<HTMLInputElement>("#f-rights")!.checked && "Confirm the photo is yours.",
    ].filter(Boolean) as string[];
    if (problems.length) { say.textContent = problems.join(" "); return; }
    const go = main.querySelector<HTMLButtonElement>("#f-go")!; go.disabled = true; go.textContent = "Making the link…";
    const body = new FormData();
    body.append("photo", photo!, "piece.jpg");
    const cropped = mode === "a4" && img && where ? await tryonCrop(img, where) : null;
    if (cropped) body.append("tryonPhoto", cropped, "garment.jpg");
    body.append("piece", JSON.stringify({
      title: v("#f-title"), kind, price, stretch: main.querySelector<HTMLInputElement>("#f-stretch")!.checked,
      condition: v("#f-cond"), sizes, measuredWith: mode === "typed" ? "typed" : paperUsed,
      // Where each size was taken, so buyers see the lines on the photo.
      marks: mode === "a4" && where ? Object.fromEntries(Object.entries(where.lines).map(([d, l]) => [d, [l![0].x / where!.width * 100, l![0].y / where!.height * 100, l![1].x / where!.width * 100, l![1].y / where!.height * 100]])) : undefined,
      seller: { name: v("#f-name"), wa: v("#f-wa") || undefined },
    }));
    const r = await fetch("/api/pieces", { method: "POST", body });
    const res = await r.json().catch(() => ({}));
    go.disabled = false; go.textContent = "Make the link";
    if (!r.ok) { say.textContent = res.message || "Couldn't make the link. Try again."; return; }
    const url = `${location.origin}/p/${res.id}`;
    const caption = [v("#f-title"), ...DIMS[kind].filter(d => sizes[d]).map(d => `${LABEL[d]} ${sizes[d]!.cm.toFixed(0)} cm`), `Check the fit and try it on: ${url}`].join("\n");
    main.querySelector("#s-done")!.innerHTML = `<section class="room" aria-labelledby="ok-title"><span class="hangtag swing">On the rail</span>
      <h2 id="ok-title" class="section-gap">Your link is ready</h2><p class="lede"><a href="/p/${esc(res.id)}" data-link>${esc(url)}</a></p>
      <div class="actions two"><button class="btn" type="button" id="cp-link">Copy the link</button><button class="btn ghost" type="button" id="cp-cap">Copy a caption</button></div></section>`;
    main.querySelector("#cp-link")!.addEventListener("click", () => navigator.clipboard.writeText(url).then(() => toast("Link copied")));
    main.querySelector("#cp-cap")!.addEventListener("click", () => navigator.clipboard.writeText(caption).then(() => toast("Caption copied")));
    main.querySelector("#s-done")!.scrollIntoView({ behavior: "smooth" });
  });
}

/** The listing photo cut down to the measured garment, paper left out: what the try-on reads. */
async function tryonCrop(img: HTMLImageElement, w: { garment: Pt[]; paper: Pt[]; width: number; height: number }): Promise<Blob | null> {
  const r = garmentCrop(w.garment, w.paper, w.width, w.height);
  if (!r) return null;
  const c = document.createElement("canvas");
  c.width = r.w; c.height = r.h;
  c.getContext("2d")!.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
  return new Promise(res => c.toBlob(b => res(b), "image/jpeg", 0.9));
}
