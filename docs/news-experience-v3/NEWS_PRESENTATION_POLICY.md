# Stage 2 targeted recovery — local implementation

Keep all four category links and the newest approved coverage for each category.
Prefer genuinely current articles; explicitly label expired fallback as Earlier
coverage with its original publication date. This does not extend valid_until,
re-date articles, approve drafts or imply a new publication. Preserve the shared
16:9 photograph frame. Use bounded four/two/one-column homepage layouts so a
single eligible story cannot expand into a full-width hero. Browse News and card
links carry the selected language in their actual URLs, including new-tab use.

# Stage 2 owner-authorized presentation extension ? local implementation

The Stage 2 implementation instruction supersedes card restrictions below only
for the full news page: concise summaries and credible source attribution are
now shown. Homepage cards remain compact. Localized Browse News and combined
filters precede featured/latest/archive sections. Preserve immutable historical
narratives, rights evidence, canonical URLs and legacy photography exceptions.
No new article becomes public without complete reviewed languages, eligible
real photography, content-bound private approval and explicit publication
permission. Existing technical classifications are not customer-facing labels.

# Canonical News Experience V3

This is the single presentation standard for homepage, /news archive and /news/*
articles in EN/DE/FR/ES/IT. It supersedes conflicting earlier card/caption layout
instructions; photographic rights and PUBLIC_SAFE gates remain mandatory.

## Discovery cards

One shared NewsCard is used for homepage highlights and all archive categories.
Only photograph, category, region, original publication date, full headline and
Read more appear. No author, licence, processing notes, provenance/status codes,
summary, internal source classification or technical metadata belongs in cards.
Cards use a reserved16:9 media region, width100%, object-fit:cover and the image's
reviewed focal position. There are no side thumbnails, contain gutters or fixed
pixel image heights. A flex column stretches cards to the row and anchors Read
more at the bottom. Archive desktop/tablet has2columns; <=620px has1column.
Homepage uses approved category coverage with honest archived fallback as defined
above, without fabricated articles or empty cards. Category navigation remains. Missing images preserve the same media
box with localized neutral text and article navigation, never an unrelated
image. Article heroes do not upscale beyond recorded source width; the retained
640px historical photo needs editorial review before a larger reuse. Existing
archived SVG identities are preserved under the explicit immutable legacy rule;
this is not permission to add schematic images to future stories.

## Article attribution and references

Display `Photo: [original image title] — [photographer]`, with title linking to
the exact original image page. Native keyboard-accessible Photo credits details
retain licence name/link, an honest adaptation notice and an illustrative-photo
disclaimer. Keep full processing details, original dates, hashes and licence
evidence in internal registries/recovery. Never imply stock photos document an
event or field; never weaken ShareAlike, attribution or commercial-use review.

Sources & References shows organization, verified original document title/link
and verified date when available. Titles stay in their source language. Missing
URL means no invented link; unknown title/date is omitted. Never turn a URL slug
into a purported verified title. Credential-bearing or non-HTTPS references are
not linked. Ambiguous Copernicus dates are not shown as resolved; the existing
article text and internal evidence retain the discrepancy.

Internal verification codes, Checked dates, source tiers, evidence labels and
pipeline notices are not editorial UI. Full source records and eligibility
checks remain unchanged. New references require a reviewed presentation entry.
The build gate checks every prerendered article, and stops publication when an
internal pipeline term remains in public text. It must not silently rewrite
immutable narrative to pass.

## QA and release

Run image/rights validation, check_news_v3.mjs, all regressions and production
build. Check every article and category in5languages;6computed widths;portrait,
landscape,square media and missing-photo behavior;no captions in discovery;
compliant article disclosures;reference links;keyboard;overflow;unchanged other
homepage sections. Preserve article and image registries byte-for-byte.

CSS lives in one consolidated News Experience V3 block. Remove superseded news
selectors instead of appending competing overrides. Compare non-news CSS rules
and media conditions to the production baseline to protect other sections.

Actual desktop/tablet/mobile browser QA is separate from DOM/CSS tests. An
unavailable viewport is BLOCKED/SKIP, never visual PASS. Do not release with a
failing mandatory gate.

## Approved narrow public presentation exception

On 2026-10-16 the owner authorized suppressing only the exact internal Market
Signal sentence in `europe-summer-crop-heat-drought-2026`, `why_it_matters`, and
its exact DE/FR/ES/IT equivalents. `src/newsPresentation.mjs` pins all five full
original paragraphs and returns only the unchanged preceding agronomic sentence
when the complete paragraph matches. Other fields, articles, altered paragraphs
and unknown wording remain unchanged; this is not a keyword filter. English
fallback uses the same exact-match rule. Original article JSON, translations,
source records and quantitative Market Signal separation remain intact.
Internal provenance belongs in stored evidence, not reader-facing editorial
prose. Any additional narrative exception requires its own editorial review.


## Owner-authorized homepage refinement — 28 November 2026

Homepage Top News uses the shared NewsCard's homepage presentation: one native
canonical link wraps photograph, category/publication-date metadata, full headline
and Read more. Region and coverage-status labels remain in records and details;
they are omitted from compact homepage cards. Four/two/one-column layout and
shared subgrid rows align media, metadata, headline starts and actions without
clipping translated headlines. Archive presentation and article heroes are
unchanged. Reviewed responsive photo crops are homepage-only; partner and event
graphics retain their approved framing. Earlier fallback record selection and
publication gates remain unchanged; the original publication date stays visible.
