import type { Dim, Kind, Sizes } from "./lib/fit.ts";

/** Where each size was measured on the photo: x1, y1, x2, y2 as percentages of its width and height. */
export type Marks = Partial<Record<Dim, [number, number, number, number]>>;

export type Piece = {
  id: string;
  serial: string;
  title: string;
  kind: Kind;
  price: number; // rupiah
  stretch: boolean;
  condition: string;
  photo: string; // HTTPS URL (or site path for the built-in samples)
  /** Pixel size of `photo` when known (the samples), so the page reserves its space before it loads. */
  photoSize?: [number, number];
  /** Garment-only crop the try-on reads (built-in samples; seller crops are stored server-side). */
  tryonPhoto?: string;
  /** The photo without its background, for the rail: its pixel size, its real width in cm, and where the
   *  hanger meets it (percent of its width and height). Samples only. */
  cut?: { src: string; size: [number, number]; cm: number; hook: [number, number] };
  sizes: Sizes;
  marks?: Marks;
  measuredWith: "a4" | "f4" | "typed";
  seller: { name: string; wa?: string };
  sample?: boolean;
  credit?: string;
  /** A real Clothsy try-on of this piece on the sample shopper, saved so visitors can see one without a photo. */
  /** A real Clothsy run on the sample shopper, with what we checked by eye against the seller's photo:
   *  the details the try-on kept, and any it got wrong. */
  shopperRun?: { result: string; seconds: number; date: string; held: string[]; differs: string[] };
};

/** The sample shopper: a licensed stock photo, used only for the saved runs below. */
export const SHOPPER = { photo: "/samples/shopper.jpg", credit: "MART PRODUCTION, Pexels" };

// Built-in sample listings, so anyone can try the flow without a seller.
// Photos are licensed stock; the sizes are typed for the sample and labelled as such. The marks show
// where each size is taken on these photos, placed by hand for the samples.
export const SAMPLES: Piece[] = [
  {
    id: "sample-blazer", serial: "0417", title: "Grey cropped denim jacket", kind: "outer", price: 145000, stretch: false,
    condition: "Worn a few times. No marks, lining intact, one button.", photo: "/samples/blazer.jpg", photoSize: [1600, 1060], tryonPhoto: "/samples/blazer-tryon.jpg",
    cut: { src: "/samples/blazer-cut.webp", size: [910, 484], cm: 130, hook: [49.5, 1] },
    sizes: { chest: { cm: 53 }, shoulder: { cm: 44 }, length: { cm: 52 }, sleeve: { cm: 58 } },
    marks: { chest: [30.5, 42, 66.5, 42], shoulder: [33, 18, 65, 17], length: [38, 14, 38, 72], sleeve: [65, 18, 91.5, 76] },
    measuredWith: "typed", seller: { name: "Sample seller" }, sample: true,
    credit: "Photo: Skylar Kang, Pexels",
    shopperRun: { result: "/samples/shopper-blazer.jpg", seconds: 38.7, date: "17 Dec 2026",
      held: ["Collarless V neck", "Stepped, uneven hem", "Chest pocket", "Cropped at the hip"],
      differs: ["A second button appears; the jacket has one"] },
  },
  {
    id: "sample-gingham", serial: "0418", title: "Gingham blouse with white collar", kind: "top", price: 85000, stretch: false,
    condition: "Like new. Cuffs and collar bright white.", photo: "/samples/gingham.jpg", photoSize: [1600, 1067], tryonPhoto: "/samples/gingham-tryon.jpg",
    cut: { src: "/samples/gingham-cut.webp", size: [651, 468], cm: 93, hook: [39, 8] },
    sizes: { chest: { cm: 47 }, shoulder: { cm: 38 }, length: { cm: 58 }, sleeve: { cm: 56 } },
    marks: { chest: [29, 38, 70, 38], shoulder: [28, 21, 69, 19], length: [36, 16, 36, 89], sleeve: [69, 19, 96, 66] },
    measuredWith: "typed", seller: { name: "Sample seller" }, sample: true,
    credit: "Photo: Dhanjit Sharma, Pexels",
    shopperRun: { result: "/samples/shopper-gingham.jpg", seconds: 27.7, date: "16 Dec 2026",
      held: ["Rounded white collar", "Deep white cuffs, a button on one", "Dark gingham check", "Straight, stitched hem"],
      differs: [] },
  },
  {
    id: "sample-mockneck", serial: "0419", title: "Brown funnel-neck top", kind: "top", price: 95000, stretch: false,
    condition: "Good. Soft from washing, the seams are sound.", photo: "/samples/mockneck.jpg", photoSize: [1200, 1452],
    cut: { src: "/samples/mockneck-cut.webp", size: [581, 686], cm: 83, hook: [58, 3] },
    sizes: { chest: { cm: 48 }, length: { cm: 65 } },
    marks: { chest: [20.5, 38, 72.5, 38], length: [32, 16.5, 32, 74.5] },
    measuredWith: "typed", seller: { name: "Sample seller" }, sample: true, credit: "Photo: Skylar Kang, Pexels",
    shopperRun: { result: "/samples/shopper-mockneck.jpg", seconds: 9.4, date: "1 Jan 2027",
      held: ["Funnel neck", "Square stitched panels", "Seams across the sleeves"],
      differs: ["Longer than the real top", "Almost black; the top is dark brown"] },
  },
  {
    id: "sample-knit", serial: "0420", title: "Cream knit with a draped front", kind: "top", price: 120000, stretch: true,
    condition: "Like new. Fine knit, no pulls.", photo: "/samples/knit.jpg", photoSize: [1200, 1260],
    cut: { src: "/samples/knit-cut.webp", size: [490, 500], cm: 70, hook: [54, 3] },
    sizes: { chest: { cm: 38 }, shoulder: { cm: 37.5 }, length: { cm: 69 }, sleeve: { cm: 28 } },
    marks: { chest: [22.5, 41, 73, 41], shoulder: [27, 10, 77, 12], length: [36, 7, 36, 94], sleeve: [77, 12, 89, 47] },
    measuredWith: "typed", seller: { name: "Sample seller" }, sample: true, credit: "Photo: Skylar Kang, Pexels",
    shopperRun: { result: "/samples/shopper-knit.jpg", seconds: 7.0, date: "1 Jan 2027",
      held: ["Rounded inset on the front", "Gathered short sleeves", "Deep waistband"],
      differs: ["The draped front lies flat", "A yellower cream than the photo"] },
  },
  {
    id: "sample-trousers", serial: "0421", title: "Two-tone trousers with cord ties", kind: "bottom", price: 135000, stretch: false,
    condition: "Good. Cords all there, hems clean.", photo: "/samples/trousers.jpg", photoSize: [1200, 1814],
    cut: { src: "/samples/trousers-cut.webp", size: [476, 791], cm: 68, hook: [58, 3] },
    sizes: { waist: { cm: 38 }, hip: { cm: 48 }, inseam: { cm: 49 } },
    marks: { waist: [33.5, 5.5, 79.5, 8.5], hip: [27, 23, 85.4, 23], inseam: [53, 32.5, 57.7, 71] },
    measuredWith: "typed", seller: { name: "Sample seller" }, sample: true, credit: "Photo: Skylar Kang, Pexels",
    shopperRun: { result: "/samples/shopper-trousers.jpg", seconds: 11.4, date: "1 Jan 2027",
      held: ["Tan hem bands", "Butterfly ties with long cords", "Slits at the hem"],
      differs: ["A strip of her own jeans shows at each hip"] },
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
