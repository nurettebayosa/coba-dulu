# Coba Dulu

**Try the one-of-a-kind piece on before you pay for it.**

Second-hand clothes come in one size: the one in the photo. Coba Dulu ("try it first" in Indonesian) is a fitting room for a single preloved garment sold by a small seller on Instagram or WhatsApp. The buyer checks the piece's real measurements against a garment they already own and love, then sees the piece on their own photo with Clothsy AI's virtual try-on, and sends the result to the seller on WhatsApp.

Built for HackTheFashion Global '26 with the Clothsy AI API. **Track: Fashion for Everyone** (resale). Coba Dulu is built for the second-hand market, where a piece comes in one size and can't be exchanged. It also answers Try-On Commerce: fit guidance from real centimetres that prevents a return the seller can't take.

**Try it:** https://coba-dulu-iota.vercel.app (no account; free until judging ends on 29 Jan 2027) · **Video:** https://youtu.be/c06xXzbwcC0

![A real saved Clothsy try-on in the mirror, with what it kept from the seller's photo and the one thing it got wrong](docs/mirror.png)

## For judges: where each criterion lives

| Criterion | Where to look |
|---|---|
| Technological Implementation | [How it uses Clothsy AI](#how-it-uses-clothsy-ai) (key on the server, idempotent starts, upload reuse, cache, retries by error code), [How measuring works](#how-measuring-works) (homography, tested to 0.3 cm through the real page), 48 unit tests |
| Design | The mirror (curtain and before/after slider), the tap-to-measure tool with a loupe, and the photo check drawn on the buyer's own photo, all built for a phone first |
| Potential Impact | A second-hand piece comes in one size and can't be exchanged; Coba Dulu answers "will it fit?" from real centimetres before the buyer pays |
| Quality of the Idea | Try-on brought to the single preloved piece: the seller's measuring taps also crop the garment Clothsy reads, and a credit is only spent on a photo that passes the check |
| Try-on result: latency and accuracy | [Try-on results](#try-on-results-latency-and-accuracy): every real run timed, and what each saved try-on got right and wrong |

**Try it in one minute, without spending a credit:** open https://coba-dulu-iota.vercel.app/p/sample-blazer. The saved Clothsy run on a stock-photo shopper is there, marked as saved, with its time and the accuracy notes. Then type your own jacket's sizes to see the fit verdict.

## What it does

**Seller**

1. Lays the piece flat with a sheet of A4 or F4 (Folio) paper beside it and takes one photo from above.
2. Taps the paper's four corners, then both ends of each measurement (chest, shoulders, length, sleeve; waist, hips, inseam for bottoms).
3. Gets real centimetres with an error bar, adds name, price and WhatsApp number, and gets one link for that one piece.

**Buyer**

1. Opens the link and sees the piece with its measured sizes.
2. Measures a garment they already own the same way (or types the numbers). Coba Dulu compares each size and says, in words, where the piece is snugger, roomier, shorter or longer, and when a difference is too close to call.
3. Picks a photo of themselves. A photo check runs in the browser (MediaPipe Pose; 88 to 170 ms per photo in desktop Chrome once the model has loaded) and draws what it found on the photo: more than one person, cut-off shoulders or hips, turned sideways, too dark. A try-on credit is only spent on a photo that passes.
4. Ticks that they are 18 or over and the photo is of them, and gets the Clothsy try-on in a mirror: a curtain opens on it, a slider moves between their own photo and the try-on, it is labelled "AI-generated try-on by Clothsy AI" and timed from tap to finished picture.
5. Messages the seller on WhatsApp with the fit summary prefilled, or sends a 9:16 picture of the result (try-on, title, price, fit verdict, time, AI label, link).

6. Browses the rail on the home page: pieces hang edge-on at one scale, turn to face you when touched, and open for a closer look. **My wardrobe** keeps the ones they like, their own sizes and the try-ons they choose to save, in their browser only.

![On a phone: the rail with the fit against your saved jacket, the closer look, and My wardrobe](docs/wardrobe.png)

The sample jacket and blouse also have a real saved Clothsy run on a stock-photo shopper, marked as a saved run, with what the try-on kept from the seller's photo and what it got wrong.

## How it uses Clothsy AI

- The key stays on the server (`server/clothsy.ts`). The browser talks only to our own `/api/tryon`.
- Photos are uploaded once with `POST /images` (free), and the image id is reused for 23 hours, so the same buyer trying a second piece costs no second upload.
- `POST /tryons` with an `Idempotency-Key` per tap: a retried request never starts or charges twice.
- Polling every 2 s, as the docs advise for storefronts (2–3 s, at most 30 a minute per try-on).
- Retries only on 429, 500, 502, 503 and network errors, with backoff and `Retry-After`. Branches on the error `code`, never the message, and shows our own wording for each code.
- A cache keyed by a hash of the photo and the piece returns an earlier result for the same pair without a new credit, and the page shows that run's own time rather than the lookup's.
- A passing network error on one poll doesn't end the run.
- Limits per visitor and per day protect the team's credits.
- The `title` Clothsy reads names the garment type: when a seller's title doesn't ("Vintage 90s, 9/10"), the server adds it from the piece's kind ("… (jacket)"), since Clothsy uses the title for fit and placement (`src/lib/title.ts`).
- Every result is captioned "AI-generated try-on by Clothsy AI", matching the label Clothsy embeds in the file.
- The garment image Clothsy reads is not the listing photo: it is cut down to the garment using the seller's own measuring taps (seams, hem, cuffs) with a margin, and trimmed so the sheet of paper stays out (`src/lib/crop.ts`). The buyer still sees the full photo with the paper, as proof of the measuring.

## Try-on results: latency and accuracy

Real runs only:

| Date | Piece | Measured | Time |
|---|---|---|---|
| 16 Dec 2026 | Jacket (photo before the label retouch), sample shopper | upload to finished picture | 19.7 s |
| 16 Dec 2026 | Blouse, sample shopper | upload to finished picture | 27.7 s |
| 16 Dec 2026 | Live site, own photo | buyer's tap to finished picture | 23.5 s (15 s of it inside Clothsy) |
| 17 Dec 2026 | Jacket, sample shopper | upload to finished picture | 38.7 s |
| 17 Dec 2026 | Live site on a phone-size browser, jacket, sample shopper | buyer's tap to finished picture | 108.5 s |

All five finished first time. Because the same jacket took 19.7 s one day and 108.5 s the next, the page always shows the time it just measured, never a fixed promise.

What we checked by eye against the seller's photo: the jacket kept its collarless V neck, stepped uneven hem, chest pocket and hip-length crop, and got one thing wrong (a second button appears; the jacket has one). The blouse kept its rounded white collar, deep white cuffs, dark gingham check and straight hem.

![The photo check on a phone: one person, shoulders and hips in frame, before any credit is spent](docs/photo-check.png)

## How measuring works

The four corners of a sheet of known size give a homography (a projective transform) from photo pixels to millimetres on the table, solved with Gaussian elimination in `src/lib/measure.ts`. A photo taken at an angle still measures true. The tool reports an error bar from the paper's size in the photo, rejects a steep angle or a paper that is too small, and, on a near-overhead photo, notices when the sheet's shape fits F4 better than the A4 that was chosen.

`e2e/measure_e2e.py` checks the whole tool through the real page: it draws an A4 sheet and four lines of known length on one plane seen at an angle, taps them like a seller would, and requires every result within 0.3 cm of the truth. Current result: chest 53.0 (truth 53.00), shoulders 44.0 (44.00), length 52.0 (52.00), sleeve 57.9 (57.87). Changing the paper to US Letter in the code makes it fail by 1.3 to 3.2 cm.

<img src="docs/measure-phone.png" alt="A seller measuring on a phone: the four paper corners with the loupe, then each size in real centimetres with an error bar" width="720">

## Limits

- **Clothsy paused its try-on service on 25 Dec 2026** (organisers' update to participants). On 26 Dec a new live try-on on our site was refused after 12.8 s, with nothing charged, and a direct API test on 28 Dec still got a 503. Until it returns, the page says so and offers a saved real run; the listing, measuring and fit check don't use Clothsy and work as normal.
- Try-on time depends on Clothsy's queue: 19.7 s to 108.5 s in our runs.
- A try-on shows the look, not the fit. It can add details the piece doesn't have (a second button on the jacket), which is why the fit verdict comes from the measurements.
- Measuring needs the garment laid flat next to a sheet of A4 or F4 (Folio) paper, photographed from near overhead; a steep angle or a small sheet is refused rather than guessed.
- Free try-ons are capped at 4 per visitor and 20 per day to keep credits for judging.
- The interface is English only for the judged version.

## Run it

```sh
npm install
npm run dev          # http://localhost:5173, API routes included
npm test             # 48 unit tests (Node 22+)
npm run e2e          # with the dev server on port 5191: python e2e/a4_fixture.py && python e2e/measure_e2e.py
python e2e/rail_wardrobe_e2e.py   # same dev server: the rail, the closer look and the wardrobe on a laptop and two phones
python e2e/photo_e2e.py             # choosing a photo always answers: stalled connection, the same photo twice, an unreadable file
```

Environment variables for the server (copy `.env.example` to `.env.local`):

| Name | What for |
| --- | --- |
| `CLOTHSY_API_KEY` | Clothsy AI API key. Without it the app runs and says try-on isn't switched on. |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob store (private) for listings, photos, cache and limits. Set by Vercel when a Blob store is connected. |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Optional Upstash Redis instead of Blob. With neither, an in-memory store is used (fine for local development). |

## Layout

| Path | What |
| --- | --- |
| `src/lib/measure.ts` | Homography, corner ordering, paper sizes, error bars, photo checks |
| `src/lib/fit.ts` | Per-size comparison and the verdict |
| `src/lib/coach.ts` | Photo check rules over pose landmarks and light |
| `src/ui/measureTool.ts` | Tap-to-measure canvas with loupe, drag to adjust, snap to a shared seam point |
| `src/ui/mirror.ts` | The try-on mirror (curtain, before/after slider), the accuracy panel and the 9:16 share picture |
| `src/ui/rail.ts` | The rail on the home page: pieces hang edge-on at one scale, turn to face you, and open for a closer look |
| `src/wardrobe.ts` | "My wardrobe": kept pieces and saved try-ons, in this browser only |
| `src/views/` | Home, piece (fit and try-on), wardrobe, sell, privacy |
| `server/` | Clothsy client, try-on service (cache, limits, latency log), listings, routes |
| `api/` | Vercel function entry points |
| `tests/`, `e2e/` | Unit tests and the browser measuring test |

## Privacy

Photos are shrunk and re-saved in the browser before upload, which removes hidden camera data such as location. Coba Dulu keeps no buyer photos: only the photo's hash and a link to the try-on for 23 hours, and a hashed network address for one day to count the free try-ons. Clothsy AI deletes uploaded photos within 35 days, and the try-on image link expires after 24 hours. The buyer's wardrobe (garment sizes, pieces they keep, try-on pictures they choose to save) stays in their browser, with a button that deletes all of it.

## Security

The site sends a Content-Security-Policy (scripts only from itself, plus WebAssembly for the pose model), refuses to be framed, and sets nosniff, Referrer-Policy and a Permissions-Policy that allows only the camera. Nothing secret is sent to the browser.

## Credits

Sample garment photos: Skylar Kang and Dhanjit Sharma on Pexels (Pexels License); the jacket, knit and trousers photos are retouched to remove their makers' labels. Sample shopper: MART PRODUCTION on Pexels (Pexels License). Saved try-ons are kept exactly as Clothsy returned them, with its AI label in the file. See `public/samples/CREDITS.md`. Pose detection: MediaPipe Tasks Vision (Apache-2.0). Fonts: Bodoni Moda and Hanken Grotesk (SIL Open Font License).

## Licence

MIT
