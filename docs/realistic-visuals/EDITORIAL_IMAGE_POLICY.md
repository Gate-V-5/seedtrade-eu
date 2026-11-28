# News Photography Standard V1

Effective 16 October 2026. This standard supersedes permission to add schematic
News visuals. Every future News article, in every category and EN/DE/FR/ES/IT,
requires a real subject-specific photograph. AI-generated imagery, icons,
cartoons, unrelated stock, watermarks, editorial-only licences and unverifiable
rights are not accepted as documentary photography. PUBLIC_SAFE and factual
source gates remain unchanged. Images do not substantiate article claims.

## Required editorial workflow

1. Read the complete article. Record crop/species (with botanical name), region,
   season, crop stage and conditions; inspect the actual candidate photograph.
   A generic historical photograph must be labelled as illustrative, with its
   real place/date if known. Never imply it shows a reported field/event or
   today’s conditions. Do not infer drought or management need from a stock image.
2. Verify the exact image’s source page, photographer and rights. Prefer
   appropriately licensed Wikimedia Commons, Unsplash or Pexels. A platform name
   or search thumbnail is not permission. Confirm commercial use, redistribution,
   local hosting, cropping and conversion; capture the exact licence terms and
   attribution/ShareAlike obligations. Unsupported licences require independent
   review and a deliberate validator update; never relabel them to pass a build.
3. Keep an unmodified original in assets/licensed-news-originals and full
   source-page/licence evidence in the recovery checkpoint. Record original and
   derivative SHA256, source page and file URL, author, title, licence and link,
   verification/retrieval date, relevance rationale and changes in news_visuals.
   Record reviewed rights in docs/news-photography-v1/LICENSE_EVIDENCE.json.
4. Host a local optimized WebP in public/editorial; 16:9, 960–1600px wide,
   under 600 KB. Never upscale a small original. Preserve natural colours; no
   invented content. Record dimensions and focal position. Responsive cards may
   crop further on mobile; verify the focal subject remains visible.
5. Supply meaningful ALT, illustrative caption, modification notice and neutral
   missing-image text in all five languages. Preserve the photographer’s name,
   source and licence links; title/author are visible on article pages and
   licence/change notices are in accessible Photo credits details (V3). Distribute CC derivatives under
   their original licence; do not impose additional reuse restrictions.
6. Run node scripts/validate_editorial_assets.mjs, the image policy/DOM tests,
   npm run build and npm test. Build fails closed for missing provenance,
   unsupported licences, malformed/local-path violations, absent translations,
   wrong image bytes or schematic/AI replacement attempts.
7. Desktop AND mobile browser QA is required before final editorial sign-off:
   verify loaded image, framing, attribution, ALT, links, absence of layout shift,
   and EN/DE/FR/ES/IT. Save screenshots/viewport measurements. A DOM/CSS test or
   HTTP 200 is not visual QA. Record unavailable checks as BLOCKED/SKIP and keep
   the release review incomplete; never mark them PASS. Verify the deployed
   frontend artifacts against the tested build after the existing release.
8. If a suitable licensed photo is unavailable, stop that image replacement or
   hold the new article for editorial review. Do not insert a schematic. If a
   V1 image fails at runtime, display only a localized neutral unavailable-image
   message; preserve the article link and reserved image area.

## Historical compatibility and protected assets

Eight pre-existing unrelated News records and their visuals are hash-pinned in
src/data/news_image_legacy_v1.json. This preserves approved archives and current
Trade/Events appearance; it does not authorize schematic imagery for future
stories. Changing a pinned article or its image requires a new image review and
removal of that explicit legacy entry. Do not add future stories to this list.

The Weather/Agronomist replacements are V1 photos. Their old SVG files remain
historical unused assets; the current mappings never select them as fallbacks.

Six owner-approved fixed assets are separate in fixed_editorial_visuals.json;
Daily News updates must not alter them. Approval is not a stock licence. Their
original PNG hashes, contextual labels and existing uses remain protected.

## Presentation supersession — News Experience V3

[Canonical News Presentation Policy](../news-experience-v3/NEWS_PRESENTATION_POLICY.md)
now governs placement: no credits in homepage/archive cards; title/photographer
and compact accessible licence disclosure on articles. Full metadata remains in
the registry. V1 commercial rights, image identity, local hashes, attribution,
ShareAlike and real-photo requirements remain unchanged. V3 is the canonical presentation policy.


## Group-specific visual policy

[Visual Asset Policy V1](../visual-policy/VISUAL_ASSET_POLICY.md) governs the four protected visual groups. News photography requirements apply to News;they do not authorize replacing owner-protected GATE category/Evidence artwork or partner assets.


## Top News photographic composition — 28 November 2026

The existing Photography Standard V1 additionally requires clear, sharp,
subject-relevant composition with sufficient original resolution, natural colour
and exposure, and a useful full-width 16:9 crop. Review the focal subject at
desktop, tablet and mobile card sizes; preserve botanically important plant
features. Do not bake grey gutters, letterboxing or decorative frames into card
derivatives. Never invent detail, upscale a small original or distort proportions.

The existing news presentation registry may hold reviewed responsive card
derivatives and source focal/crop coordinates under top_news_photographs.
Original photographs, original hashes, source/licence evidence and article hero
images remain unchanged. All derivatives inherit the exact original commercial
reuse, attribution and ShareAlike terms. The article's existing Photo credits
disclosure continues to identify the original and state that it was adapted.
The shared homepage component uses full-width cover framing and the reviewed
focal position, with a 16:9 cover fallback for future photographs. Existing
V1 editorial review and licensing checks apply; no extra approval procedure is
introduced. This applies only to Top News photographs. Preserve contain framing
for official event artwork, logos, partner branding and protected GATE imagery.
