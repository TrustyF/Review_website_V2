---
name: site-ui-style
description: House style for this review site's UI. Use this whenever you add or change anything visible: a new component, home section, page, card, modal, admin control, button, link, icon, badge, form field or Sass module, or restyle an existing one. Also use it for "make it look like X", "this looks off / out of place / bad", "work it in", "use the same look as", and for picking an icon. It maps which existing components to reuse, the design tokens and mixins, and the admin, i18n and motion conventions, so new UI looks native instead of improvised.
---

# Site UI style

New UI on this site goes wrong in a predictable way: it gets built from scratch (a hand-rolled poster, a bare `<select>`, a plain-text link, a fresh card) when the site already has a component with the right look. The result works but looks foreign, and the user has to ask for it to be redone. Most of this guide is about **finding and reusing what already exists**, then filling the gaps with the site's tokens.

## The look in one paragraph

Dark and quiet, with the imagery doing the talking. There's a warm near-black background, one accent colour (the orange `--brand`) and greyscale for everything else. Content sits in a single 950px column and aligns to its left edge. Sections are separated by generous whitespace, not boxes. Posters are bare (small corners, a soft shadow, no titles in grids), and banners fade into the background. Boxes with a border are only for data (stat tiles, info panels). Choice pills are outlined, never filled. There's one solid orange CTA per screen at most.

`references/visual-look.md` has the full guide derived from screenshots: type scale, icon placement, every control style, the phone layout, and a list of things that never appear on the site. **Read it before building or restyling anything visual.** It's the quickest way to judge whether a new piece looks native.

## Workflow

1. **Find the nearest existing equivalent first.** Before writing markup, look for something on the site that already does a similar job: grep `src/components` for the concept (card, row, stack, modal, badge, pill...) and look at how a sibling page or section does it. If the user names something ("the same as the lists page", "like the featured review gear"), open that exact component.
2. **Prefer reuse, then extension, then new.** Use the existing component as-is if you can. If it's almost right, add a small opt-in prop (default unchanged, so other callers are unaffected) rather than copying it. Write something new only when nothing fits, and then build it from the tokens and mixins below.
3. **Change only what was asked.** An absence can be deliberate: a header without an icon, a section without a box, a row without titles. Before adding an icon, extra controls or a new feature to an existing piece, check `git log -p` on that file. If the thing was removed on purpose, leave it out; if it's just a good idea, offer it instead of building it.
4. **Match the page around it.** A new home section should read like its neighbours: same header, spacing and poster treatment. Check what icons and labels are already on the same page so nothing is duplicated.
5. **Picture it on the page.** Compare your piece against the "Smells" list in `references/visual-look.md`: a second colour, a box around a section, a filled pill, a plain-text CTA.
6. **Check the gaps:** mobile (`$mobile-breakpoint`, 830px), reduced motion, the French strings, and the admin-only path.
7. **Keep shared pieces shared.** If you're about to write a second copy of something (a button block, a modal shell, a dropdown), make it a component in `components/ui/` or a mixin in `variables.sass` instead, move the first copy onto it, and add it to the tables below in the same change. A shared piece missing from this guide gets rebuilt next time. `npm run check:dupes -- <files>` lists near-copies of the files you touched.

## What to reuse

| Need | Use | Not |
|---|---|---|
| A media poster (any size) | `MediaPoster` (`components/media/primitives/poster.tsx`): frame, shadow, link, "new" dot, difficulty notch, load fade | a hand-made `<Image>` + border-radius |
| A poster with rating/title below | `MediaMiniCardResolver`, configured with `MediaCardDisplayProvider` (`showTitle`, `showRating`, `showReviewIcon`, `fade`) | conditionally hiding parts by CSS |
| A row/grid of posters | `OneRowMediaGrid` (fixed rows, columns by container width), `LazyMediaGrid`, `RatedTierGrid`, `MediaFilterGrid` | a custom flex row of posters |
| A page's title row | `PageHeader` (`components/ui/page-header/page-header.tsx`): back link, dim icon, h1, subtitle, and a right-hand count or action. The title-row styles live only inside it | a hand-built `<h1>` + header div |
| A home section | `HomeSectionHeader` (title, icon, subtitle, `seeAll`, `action`) inside `home-section.module.sass`'s `.wrapper`; `HomeMediaRow` for header + one poster row | a custom `<h2>` row |
| A list (the collection kind) | `ListPreviewCard`: thumbnail, count badge, title, description, already linked. A page of them is `ListPreviewGrid` (`components/lists/list-preview-grid/`) | a new thumbnail tile or grid |
| A catalog page filtered by one thing (country, genre) | `FilteredMediaPage` (`media-pages/filtered-media-page/`): pass a title and a Prisma `where` | a copied query + header + grid |
| A same-day group card in a feed | `GroupedAdditionsCard` (`components/notifications/grouped-additions-card.tsx`) with `AdditionsPoster` / `AdditionsListThumb` | another header + connector + grid card |
| Any click target that isn't a link | `Clickable` (`components/ui/clickable.tsx`, a `div role=button` with keyboard support). Use `Hitbox` for small icons that need a bigger hit area | `<button>`: only form `type="submit"` buttons stay native (Enter-to-submit, password managers), styled with `cta-button` |
| Navigation | `Link` from `@/components/ui/link` (prefetch off by default) | `next/link` directly |
| A dropdown (one option from a list) | `Select` (`components/ui/select/select.tsx`): text-field trigger, panel like the sort popover | a native `<select>`: browser chrome |
| One of a few visible options | `toggle-pill` mixin on `Clickable`s (`data-active` or `aria-pressed`), or the `SortPopover` pattern (`media-grids/media-sort/media-sort-popover.tsx`) | filled pills, tabs styled by hand |
| A checkbox or radio | `Checkbox` (`components/ui/checkbox/checkbox.tsx`, `variant="radio"` for radios): the whole row toggles | `<input type="checkbox">` / `"radio"` |
| Confirming an action | `await confirmDialog(message, { confirmLabel, danger })` from `components/ui/confirm-dialog/confirm-store.ts` (the dialog is mounted in the root layout) | `window.confirm()` |
| Tooltip | `Tooltip` (`components/ui/tooltip.tsx`) | the `title` attribute for anything important |
| Error / suggestion toast | `showError()` / `showSuggestion()` from `components/ui/notice/notice-store.ts` | `alert()` or inline red text |
| Loading | `Spinner` for a page or panel; `<Spinner inline />` inside a list, modal or field; a route's `loading.tsx` just returns `<Spinner />` | skeletons, "Loading…" text, another spin keyframe |
| A modal or overlay | `modal-sheet` (full-screen editor) or `modal-backdrop` + `modal-panel` (centred dialog) mixins, plus `useScrollLock(isOpen)` from `lib/use-scroll-lock.ts`. One image or video on a dark scrim is `media-overlay` | a copied fixed shell, setting `body` overflow by hand |
| A popover, dropdown or menu panel | `popover-panel` mixin, then set position and width | a copied surface + border + shadow block |
| Search as you type | `useDebouncedSearch(query, search)` from `lib/use-debounced-search.ts`: debounce, stale-result guard, `isSearching` | a hand-written timeout effect |
| An admin search-and-pick of a media title or artwork | `PickerModal` + `PickerSearch` (`components/media/picker-modal/`), as `MediaBrowser` and `AssetBrowser` use | another backdrop + search + results list |
| A text field | `text-input` mixin; `search-input` for search bars | a hand-written border/focus block |
| Back navigation | `BackButton` (browser history). A link up to the parent page ("← Account") is `PageHeader`'s `back` prop | a hardcoded link styled by hand |
| A round icon toggle beside a media title | `MediaActionButton` (`components/media/media-action-button/`), as the watchlist and seen toggles use | another 1.6rem circle |
| A round icon over imagery (close ×, admin gear) | `round-icon-button` mixin, then position it | another 2rem translucent circle |
| A remove × on a grid item | `CornerRemoveButton` (`media-grids/corner-remove-button/`), revealed on hover by `LazyMediaGrid` | a copied corner badge |
| An empty state | `empty-text` mixin; `empty-overlay` centred over a chart | new grey text styles |
| Media metadata | `MediaTitle`, `MediaReleaseDate`, `MediaRuntime`, `MediaPlatform`, etc. in `components/media/primitives/` | re-formatting dates/runtimes |

A call to action should look like one. A link that matters goes into a component's existing slot (`seeAll`, a card's own link, a section's `action`) or is styled as a CTA (see Buttons below). Text dropped loosely under a row looks like a bug.

**Lint enforces part of this.** `no-restricted-syntax` in `eslint.config.mjs` rejects a native `<button>` (except `type="submit"`), `<select>`, a checkbox or radio `<input>`, `alert()` / `confirm()`, setting `body` / `documentElement` overflow by hand, and a hand-written admin gate (`isAdmin && !isMobileViewport`), everywhere outside `src/app/dev/`. Don't silence it: use the shared piece. When a new shared component replaces a native element, add a selector there too.

## Design tokens

**Colors are CSS variables only.** `scripts/check-color-literals.mjs` fails on hex/rgb/hsl literals outside `globals.sass`, so use the `:root` tokens:

- Text: `--foreground` (primary), `--body` (long-form review text), `--accent2` (subtitles, "See all", secondary labels), `--accent1` (dimmest: section labels in admin UI, empty states, counts), `--accent3` (resting nav icons).
- Brand: `--brand` (accents, icons in headers, active states), `--brand-hover`, `--brand-active`, `--brand-muted` (tinted chip/button backgrounds), `--on-brand` (dark text on a solid brand fill: light text only reaches ~2:1 there).
- Surfaces: `--background`, `--surface` + `--surface-border` (raised boxes), `--modal-bg`, `--overlay-backdrop` (shadows, translucent circles), `--overlay-scrim` (badges over images), `--accent1-tint` (placeholders, subtle borders).
- Status: `--danger`, `--success`, `--warning` (+ `-tint` variants). Charts: `--chart-1..7`. Tier lists: `--tier-s..d`.

**Sass variables and mixins** live in `src/app/styles/variables.sass` (`@use "@/app/styles/variables" as *` at the top of each module). Check the mixins before writing a block by hand; each exists because a pattern was copied and drifted:

- Layout: `content-wrapper`, `card-section`, `sticky-group-header`, `visually-hidden`. (A page's title row is the `PageHeader` component, not a mixin.)
- Buttons: `cta-button` (primary pill; `cta-button(small)` in forms and panels), `compact-button` (small tinted action), `toggle-pill` (choice pill).
- Fields: `text-input`, `search-input`.
- Overlays: `modal-sheet($z)`, `modal-backdrop($z)`, `modal-panel($width)`, `media-overlay`, `popover-panel`, `round-icon-button`.
- Stats charts: `@include chart-parts` from `components/stats/chart-parts.sass` (wrapper, legend, axes, ticks, gridlines, empty state); add only what the chart does differently.
- Text: `empty-text`, `empty-overlay`, `back-link`.
- Nav and feeds: `nav-item-look`, `nav-icon-brighten`, the `feed-entry-*` family.

Add your own overrides after the `@include` (width, margin, a smaller padding); don't copy the mixin's body to change one line. Sizes: `$content-width` 950px, `$mobile-breakpoint` 830px, `$mini-card-min-width` / `$mini-card-gap` (and `-mobile`). Fonts: `$font-sans` (Geist) for titles and UI, `$font-body` (IBM Plex Sans) for review text and the primary CTA, `$font-mono` for figures and dates in feeds and tiles.

**Recurring values** (copy these, don't invent new ones):

- Corners: posters `0.25rem`; cards, panels and thumbnails `0.5rem`; small buttons, inputs and tooltips `0.4rem`; pills `2rem` or `999px`; round icon buttons `50%`.
- Shadows: posters `0 2px 6px var(--overlay-backdrop)` (built into `MediaPoster`); stacked posters `0 0 12px var(--overlay-backdrop)`. Never a literal rgba.
- Type: home section title 1.65rem/600 (via `HomeSectionHeader`); card titles ~0.95rem/600; subtitles and secondary links 0.85rem in `--accent2`; descriptions 0.8rem in `--accent1`, clamped to 2 lines.
- Motion: 150-250ms `ease` transitions. A global rule at the end of `globals.sass` cuts every transition and animation to near zero under `prefers-reduced-motion`, so components don't add their own override. Something that has to keep moving (the `Spinner`) opts back in with `!important`. JS-driven motion (scroll-into-view, autoplay timers) still checks the media query itself.

## Patterns

**Home sections.** Header first (`HomeSectionHeader`), then content in `.body` (or the grid's own padding). The header reserves an empty subtitle line so headers align; pass `hideSubtitle` only when a section deliberately has none. Section icons are lucide (or `components/icons`) at the header's size. Before choosing one, grep the home page's sections for icons already in use (`grep -rn "icon={" src/components/home`) and pick one that isn't taken.

**Stacked posters.** Several places overlap posters: `finder-panel.tsx` (hover-focus carousel), `featured-lists-section.tsx`, `featured-list-row.tsx` (measured fan). They share a recipe: first poster on top, each further one smaller (`--scale`) and dimmer (`brightness`, not opacity, so nothing shows through), and `z-index` decreasing with distance. Reuse that recipe rather than inventing a new look.

**Buttons.** Primary CTA: `@include cta-button`, a solid `--brand` pill with dark `--on-brand` text in `$font-body` 600 (explore promo, "Ask for a recommendation"); forms, panels and modals use `cta-button(small)`. Compact action: `@include compact-button`, `--brand-muted` background with `--brand` text and `0.4rem` corners (featured-manager and digest rows). Round icon button: `@include round-icon-button`, a `2rem` circle on `--overlay-backdrop`, opacity 0.7 → 1 on hover (featured-review's gear, the lightbox and trailer close). Build all of these on `Clickable` or `Link`; a form's submit button is the one native `<button>`, and it takes the same mixin.

**Admin-only controls.** Match how the page you're on already does admin. There are two shapes:
- **Inline control:** for a quick action on one thing, on a page that already has inline admin controls (the media detail page has "Edit body", the edit pen, and the poster/banner triggers). Sit it beside those, in the same compact style.
- **Gear (`Settings`, 16px) plus modal:** for choosing or managing a set of things that the public UI only displays (the home page's featured reviews and highlight). The gear goes in the section's header `action` slot.

Either way:
- Gate on the client with `useIsDesktopAdmin()` (`lib/use-is-desktop-admin.ts`), because mobile admin editing is intentionally unsupported. A small admin text link ("New list", "Edit") is `AdminListLink`.
- A modal is a zustand open/close store plus a component mounted once in `app/layout.tsx`.
- Build the shell from `AdminSheet` (`components/admin/admin-sheet/`: title, intro, sections, close), or `modal-backdrop` + `modal-panel` for a small dialog, and call `useScrollLock(isOpen)`. For a yes/no question use `confirmDialog()`, not a new modal.
- A search-and-pick list inside it is `AdminPickerSearch`, `AdminPickerList`, `AdminPickerRow` and `AdminPickerStatus` (`components/admin/admin-picker/`), fed by `useDebouncedSearch`.
- Data comes from `"use server"` actions that start with `await requireAdmin()` and end with `revalidatePath(...)`.
- Admin-only copy is plain English, not i18n.
- Reference implementations: inline, `media-detail-inline-editor/`; gear and modal, `featured-review/featured-manager/` and `finder-section/home-highlight-*`.

**Images.** Media posters and banners go through `/api/poster` and `/api/banner` via `MediaPoster` / `MediaBanner`. Admin-pasted URLs (list thumbnails) use a plain `<img>` with the existing eslint-disable comment, as `ListPreviewCard` does.

## Text and i18n

Every visitor-facing string goes in `src/lib/i18n/dictionaries/en.ts`, read with `useDictionary()` (client) or `getDictionary()` (server); localized fields fall back to English (`locale === "fr" ? (x.titleFr ?? x.title) : x.title`). After editing `en.ts`, run `npm run i18n:fr`. Never edit `fr.ts` or `fr.lock.json` by hand (see CLAUDE.md). When you remove a key from `en.ts`, rerun the script so French drops it too.

## Code conventions

- One `.module.sass` per component, indented Sass syntax, snake_case class names, `@use` the variables file.
- Comments are a line or two: say why, not what.
- New files use LF line endings (Python's text mode on Windows writes CRLF, which biome rejects).
- Reuse via opt-in props keeps other callers pixel-identical. If you change a shared component, say so and keep the default behavior.

## Before calling it done

Run `npx tsc --noEmit -p .`, `npx eslint <changed paths>`, `npx biome check <changed paths>`, `node scripts/check-color-literals.mjs`, and `npm run i18n:check` if strings changed, and `npm run check:dupes -- <changed files>`. Run `npx next build` for anything non-trivial. Then reread the diff against this list:

- Did I rebuild something that exists (poster, card, header, link, select, checkbox, modal shell, button, input, spinner)?
- Any literal color, new radius/shadow value, or a hand-written block where a mixin exists?
- Did I add a shared piece without listing it in this guide? Does `check:dupes` show a near-copy of something that exists?
- Does the section's icon or label duplicate another one on the same page?
- Is every link or CTA styled as one, inside an existing slot?
- Visitor-facing text in `en.ts` + French generated; admin text in English?
- Does it hold up below 830px?
- Does anything on the "Smells" list in `references/visual-look.md` show up?
