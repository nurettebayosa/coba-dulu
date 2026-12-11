import type { Kind, Sizes } from "./lib/fit.ts";

export type Piece = {
  id: string;
  serial: string;
  title: string;
  kind: Kind;
  price: number; // rupiah
  stretch: boolean;
  condition: string;
  photo: string; // HTTPS URL (or site path for the built-in samples)
  /** Garment-only crop the try-on reads (built-in samples; seller crops are stored server-side). */
  tryonPhoto?: string;
  sizes: Sizes;
  measuredWith: "a4" | "f4" | "typed";
  seller: { name: string; wa?: string };
  sample?: boolean;
  credit?: string;
};

// Built-in sample listings, so anyone can try the flow without a seller.
// Photos are licensed stock; the sizes are typed for the sample and labelled as such.
export const SAMPLES: Piece[] = [
  {
    id: "sample-blazer", serial: "0417", title: "Grey cropped wool blazer", kind: "outer", price: 145000, stretch: false,
    condition: "Worn a few times. No marks, lining intact, one button.", photo: "/samples/blazer.jpg", tryonPhoto: "/samples/blazer-tryon.jpg",
    sizes: { chest: { cm: 53 }, shoulder: { cm: 44 }, length: { cm: 52 }, sleeve: { cm: 58 } },
    measuredWith: "typed", seller: { name: "Sample seller" }, sample: true,
    credit: "Photo: Skylar Kang, Pexels",
  },
  {
    id: "sample-gingham", serial: "0418", title: "Gingham blouse with white collar", kind: "top", price: 85000, stretch: false,
    condition: "Like new. Cuffs and collar bright white.", photo: "/samples/gingham.jpg", tryonPhoto: "/samples/gingham-tryon.jpg",
    sizes: { chest: { cm: 47 }, shoulder: { cm: 38 }, length: { cm: 58 }, sleeve: { cm: 56 } },
    measuredWith: "typed", seller: { name: "Sample seller" }, sample: true,
    credit: "Photo: Dhanjit Sharma, Pexels",
  },
];

const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
export const formatPrice = (n: number) => rupiah.format(n);

export async function loadPiece(id: string): Promise<Piece | null> {
  const s = SAMPLES.find(p => p.id === id);
  if (s) return s;
  const r = await fetch(`/api/pieces/${encodeURIComponent(id)}`);
  if (!r.ok) return null;
  return (await r.json()) as Piece;
}

const KEY = "cobadulu.mine.v1";
/** The buyer's own favourite-garment measurements, kept on this phone only, one set per kind. */
export function mySizes(kind: Kind): Sizes {
  try { return (JSON.parse(localStorage.getItem(KEY) || "{}")[kind] as Sizes) || {}; } catch { return {}; }
}
export function saveMySizes(kind: Kind, sizes: Sizes) {
  let all: Record<string, Sizes> = {};
  try { all = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { /* start fresh */ }
  all[kind] = sizes;
  localStorage.setItem(KEY, JSON.stringify(all));
}
