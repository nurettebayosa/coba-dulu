# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack
delegated: Vite + vanilla TypeScript, serverless functions on Vercel (the account already used for the team's other entries). Plain and fast on a phone, with no framework weight, and the Clothsy key stays in a server function.

## Users
Primary: someone in Indonesia about to buy a one-of-a-kind second-hand ("preloved") garment from a small seller they found on Instagram, WhatsApp or a marketplace. They are on their phone, usually from a link in a post or a chat, deciding whether this single piece will fit and suit them before they transfer money. There is no other size to swap to and returns are rare or impossible.
Secondary: the small preloved seller, who lists many single pieces a week, measures each one by hand with a tape and answers the same "will it fit me?" questions in chat.
Also reading it: the hackathon judge (Clothsy AI's founder), who looks first at try-on quality and latency, then at technical depth, design, impact and idea.

## Product Purpose
Coba Dulu ("try it first") is a fitting room for one piece of second-hand clothing. The buyer sees the actual piece on their own photo through Clothsy's virtual try-on, and checks the seller's measurements against a garment they already own and like the fit of. Success: the buyer decides with confidence, the right piece reaches someone who keeps and wears it, and the seller answers fewer fit questions.

## Positioning
Try-on tools are built for retail catalogues with size runs and studio photos. Coba Dulu is built for the single listing of a second-hand piece: measurements are taken from the seller's own photo against a known reference, the buyer compares against their own favourite garment rather than a size chart, and a photo coach protects the try-on from bad input before a credit is spent.

## Operating Context
Buyers arrive from an Instagram post or a WhatsApp chat on a phone, often outdoors or in a bedroom, in mixed light. Sellers work from home: clothes laid flat on a bed or floor, photographed with a phone, posted with "LD" (chest width) and "PB" (length) numbers measured with a tailor's tape. Deals close in WhatsApp chat.

## Capabilities and Constraints
- Clothsy API (required by the hackathon): server-side key only, JPEG/PNG up to 4 MB, `consent: true` with an adult's own photo, Clothsy's docs say most results arrive in under 30 s (ours is logged per run and shown only once measured), 12 starts a minute, 100 try-ons for the team. Results carry an invisible AI label; the UI says "AI-generated try-on" next to every result.
- Built (7eda2f3): A4/F4 homography measuring with error bars and a paper mix-up check, tap tool with loupe and seam-point snapping, per-size fit comparison, in-browser photo check with pose overlay, Clothsy service (upload reuse, idempotency, retries, cache, limits, latency log), seller listings API, two-column laptop layout, garment-only crop for the try-on, Vercel Blob storage; 35 unit tests and a browser measuring test.
- Interface language is English (hackathon rule); the name stays Indonesian.
- No images of minors; consent from every person whose image is processed or shown.
- Open: production storage for listings (Vercel Blob proposed, waiting for the user's OK); the Clothsy key (form sent 11 Dec, up to 96 h).

## Brand Commitments
Name: Coba Dulu. Free to use. No AI-generated images anywhere (user rule).

## Evidence on Hand
- Coresight Research, March 2023 survey of apparel brands and retailers: size/fit is the top reason for online apparel returns (53% of respondents); 80% of those with a size-recommender say it increases conversion. https://coresight.com/research/the-true-cost-of-apparel-returns/
- GoodStats survey, 5–16 Aug 2022, 261 young Indonesians: 49.4% have bought second-hand fashion through thrifting. https://data.goodstats.id/statistic/ada-494-masyarakat-indonesia-pernah-melakukan-thrifting-sP7wi
- Demo imagery: garment photos are Pexels stock (credited in public/samples/CREDITS.md). Person photos for the demo must come with consent or a model release; Pexels gives no model release, so stock people photos are used only for local testing of the photo check and never sent to Clothsy. No real sellers, buyers, testimonials or usage numbers exist: do not invent them.

## Product Principles
1. The piece is the hero: one garment, one buyer, one decision.
2. Measure, then compare to something the buyer already knows; never ask them to trust a size label.
3. Spend a try-on only on a photo that will work; say why in plain words when it won't.
4. Be honest about uncertainty: show the error bar, say "too close to call" instead of guessing, label AI output.
5. The deal finishes where these sellers already work: WhatsApp.

## Accessibility & Inclusion
WCAG AA contrast, keyboard and screen-reader paths for every step including the tap-to-measure tool (typed numbers as an equal alternative), alt text that states the image is an AI-generated try-on, works on small Android phones on slow connections.
