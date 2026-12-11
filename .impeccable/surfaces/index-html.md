---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: []
---

# Surface: Coba Dulu web app (buyer fitting room + seller listing)

Mode: operate. Audience: phone buyers of one-of-a-kind preloved clothes in Indonesia, arriving from an Instagram/WhatsApp link; secondary the small seller; reviewer the Clothsy founder (try-on quality and latency first). Job: decide if this one piece fits and suits me, then message the seller. Proof: measured centimetres with error bars, fit verdict per dimension, a coached Clothsy try-on with its real latency, labelled AI-generated. Constraints: English UI, no AI images, licensed stock for demo people and garments (model-released), WCAG AA, typed-number alternative to every tap tool.

## Direction contract

THESIS: The fitting room is a laundry-kiloan nota: a carbonless receipt set in plies. The seller's measurements are the white original, your own garment is the pink copy, and the app you hold is the canary customer copy. Comparing fit means laying one ply over another; where the carbon does not line up, that is the difference. It refuses the category default of a white shop page with rounded product cards and a pink fashion accent.

OWN-WORLD: Canary ply ground (#F3E39A family) for the buyer shell, white original ply (#FBFAF5) for the piece, pink ply (#F2C9CF) for "yours"; carbon-blue ink (#2B3990, deep #1E2766) for every measured number and primary action; stamp red (#C0262D, text-deep #A81F26) only for verdicts that stop you; ink black #1B1B1F text. Perforated tear edges between plies, a numbering-machine serial on each listing, rubber-stamp verdicts set at a slight angle, carbon numerals in mono. Encode Sans (width axis: condensed for nota headings as local printers set them, normal for body) and Geist Mono for measurements only.

STORY: The buyer opens a link and sees the piece on its white ply with its serial, price and measured sizes. They measure a garment they already love (tap tool or type), and the pink ply slides under the white one: each row shows listing, yours, difference, and a stamped verdict. They take a photo, the coach checks it, they agree, and the try-on arrives with the seconds it took and an AI-generated caption. They send the seller a WhatsApp message with the fit result. A seller makes a listing by photographing the piece flat beside A4 paper and tapping.

FIRST VIEWPORT: On a 390x844 phone: a slim canary header with the Coba Dulu wordmark (condensed) and the listing serial at right. Below, the white original ply holds the garment photo (about 45% of the viewport), title, price in rupiah and the measured sizes as a carbon-blue mono table with ± error. The primary action "Check the fit" sits full width at the bottom of the ply, carbon-blue fill, white text; the secondary "Try it on" outline beside or below it. The pink ply's top edge peeks beneath the white ply's perforation, signalling the next step.

FORM: Grounded candidate 3 of 7 (laundry kiloan nota; list: tailor pattern paper, Burda overlaid size sheet, laundry nota, fitting-room number tag, preloved caption grammar, pasar loak tarp and cardboard signs, marker swing tag). seed:c2a17f40aac1f89c. Raises: from the acetate manual board, "ply is the only rank" (hierarchy and step order are expressed only by which ply lies on top, never by shadows or card nesting); from Labanotation, "bilateral compare" (listing values left, yours right, the difference on a centre rule); from the boarding pass, "a changed value holds its highlight until seen" (a verdict that changes when you edit a number stays lit); from the monochrome product canon, "every verdict sits next to the number that proves it". Declined: Ikeda datamatics, doujin catalog (kept: hand-marked state, the selected measurement circled in carbon-blue pen).

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
