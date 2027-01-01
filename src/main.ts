import "./style.css";
import { homeView } from "./views/home.ts";
import { pieceView } from "./views/piece.ts";
import { sellView } from "./views/sell.ts";
import { privacyView } from "./views/privacy.ts";
import { wardrobeView } from "./views/wardrobe.ts";

const main = document.getElementById("main")!;

async function route() {
  const path = location.pathname;
  document.getElementById("serial")!.textContent = "";
  const m = path.match(/^\/p\/([\w-]{3,64})$/);
  if (m) return pieceView(main, m[1]);
  if (path === "/sell") return sellView(main);
  if (path === "/privacy") return privacyView(main);
  if (path === "/wardrobe") return wardrobeView(main);
  return homeView(main);
}

document.addEventListener("click", e => {
  const a = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[data-link]");
  if (!a || e.metaKey || e.ctrlKey || a.target) return;
  e.preventDefault();
  history.pushState(null, "", a.getAttribute("href")!);
  route().then(() => {
    const target = location.hash ? document.querySelector(location.hash === "#sample" ? "#tryon-out" : location.hash) : null;
    if (target) target.scrollIntoView(); else window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
  });
});
addEventListener("popstate", () => void route());
void route();
