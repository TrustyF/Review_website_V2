# How the site looks

Derived from screenshots of the running site (home, catalog, media detail, lists, list detail, stats, reviews, activity, explore; desktop 1440px and phone 390px) plus computed styles. Use it to judge whether new UI looks like it belongs. Numbers are what the browser rendered; the token or mixin that produces them is in brackets.

## Contents
- Overall feel
- Layout and rhythm
- Type
- Icons
- Posters and imagery
- Cards and boxes
- Controls
- Phone layout
- Smells: things that never appear on the site

## Overall feel

Dark and quiet, with the imagery doing the talking. The background is a warm near-black (`--background`). The chrome uses one hue, the orange brand (`--brand`). Everything else is greyscale. The only other colours come from posters, banners, the yellow rating star, and chart series on the stats page. If a new piece adds a second accent colour, a coloured background panel or a gradient that isn't an image fade, it will look foreign.

Sections are separated by **whitespace, not boxes**. Home sections have no background, border or card around them. Media detail sections use a title with a hairline rule under it, not a box.

## Layout and rhythm

- One centred column of `$content-width` (950px). At 1440px the content starts at x=245. Things align to that left edge; nothing is centred within it except deliberately centred moments (the explore mood picker, the hero dots).
- Home sections sit roughly 340-390px apart (top to top) at desktop, which leaves a lot of air between them. A new section should not be tighter than its neighbours.
- Grids are 6 posters across at desktop, with `$mini-card-gap` (1.25rem) between them.
- Page tops (Lists, Stats, Reviews, Activity) start with `PageHeader`: an optional back link, a dim icon, then the page title, with any count or action on the right. Content starts about 2.5rem below.

## Type

Three families, each with a job ([`variables.sass`] `$font-sans`, `$font-body`, `$font-mono`):

- **Geist (`$font-sans`)** for titles, navigation, labels and most UI.
- **IBM Plex Sans (`$font-body`)** for reading text (review bodies, hero excerpt, at `--body` colour, line-height 1.5) and for the primary CTA button.
- **Geist Mono (`$font-mono`)** for numbers and dates that sit in tables or feeds: stat tile figures, activity and change-log dates ("10 Dec"), and the hero year.

Hierarchy, as rendered:

| Role | Size / weight | Colour |
|---|---|---|
| Hero title | 2rem / 700 | `--foreground` |
| Home section title | 1.65rem / 600 | `--foreground` |
| Page title | 1.5rem (`PageHeader`) | `--foreground` |
| Media page section title ("Details", "More like this") | ~1.25rem / 600, hairline rule under | `--foreground` |
| Card title (list card) | 0.95rem / 600 | `--foreground` |
| Section subtitle, secondary links | 0.85rem / 400 | `--accent2` |
| Card description | 0.8rem / 400 | `--accent1` |
| Field labels ("RELEASE DATE", "OVERVIEW", "CATALOG BY TYPE") | ~0.75-0.8rem, UPPERCASE | `--accent1`/`--accent2` |
| Eyebrow ("NEW REVIEW") | small, UPPERCASE, with a small icon | `--brand` |

Titles are tight (line-height ~1). Body text is not.

## Icons

Lucide, stroke style, never filled. Placement carries meaning:

- **Page titles:** dim icon (`--accent1`) **before** the title.
- **Home section titles:** brand-orange icon **after** the title, 22px.
- **Navbar:** icon plus label, foreground colour; the active item is brand orange.
- **Controls:** icon in `--accent2` inside an outlined circle (sort and filter on the catalog) or before the label in an outlined pill (Skip, Surprise me).

Each icon is used for one meaning. Don't reuse an icon that already means something else on the same page (a heart already means "Liked" on the media page).

## Posters and imagery

- Posters have small corners (4px), a soft drop shadow (`0 2px 6px var(--overlay-backdrop)`, built into `MediaPoster`), no border, no frame.
- Grids show posters only. Titles are hidden on catalog, list and home rows. Below a poster there is at most a rating: a number in the foreground colour, a yellow star, and a small "has review" lines icon.
- A small orange dot in a poster's top-left means "recently reviewed".
- The poster ratio comes from the grid (2:3 in catalogs, 3:4 in home rows). Don't set your own.
- Banners and hero images **fade into the background** with gradients at the bottom and sides. They never stop at a hard edge.
- List thumbnails are wide (about 16:9) with 8px corners, and a dark scrim pill holding the item count at bottom-right.

## Cards and boxes

- **Media and list cards have no background or border.** The image carries the card, and the text sits below it on the page background.
- **Boxes are for data.** Stat tiles, chart panels and the media page's info box use `--surface`, a 1px `--surface-border`, about 8px corners and an UPPERCASE label. If what you're building isn't a set of figures, it probably shouldn't be in a box.
- The featured list row shows the stacked-poster look: the first posters are flat, then the rest fan behind each other, smaller and darker.

## Controls

- **Choice pills** (type tabs, year filters, Titles / Avg rating toggles): the `toggle-pill` mixin. That's a 2px `--surface-border` outline, 10px corners, transparent background and 0.8rem text in `--accent1`. When active (`data-active="true"` or `aria-pressed="true"`), the border turns `--brand` and the text turns foreground. They are **never filled**.
- **Primary CTA** (`cta-button`): solid `--brand` pill with **dark text** (`--on-brand`, the background colour), `$font-body` 600, often an arrow icon after the label ("Find a movie →"). Use about one per screen. Form submit buttons (Save, Next, Sign in) use the same pill.
- **Secondary action:** outlined pill with an icon before the label (explore's Skip and Surprise me).
- **Compact tinted button** (`compact-button`): `--brand-muted` background, `--brand` text, 0.4rem corners. For minor actions in admin rows (Add, Remove, Create list).
- **Icon button:** about 32px outlined circle, icon in `--accent2` (catalog sort and filter).
- **Inline link CTA:** brand-coloured text with a trailing arrow ("Read full review →", "See all →"). Plain unstyled text links don't appear as calls to action.
- **Back link** (`back-link`): small `--accent1` text with a left chevron above the page title ("← Account"), brightening to foreground on hover.
- **Text field** (`text-input`): transparent, 1px `--surface-border` outline, 0.4rem corners, `--accent1` placeholder; the outline turns `--brand` on focus. Search bars (`search-input`) are rounder (1rem) with a `--brand-muted` outline.
- **Dropdown** (`Select`): looks like a text field with a chevron; it opens a `--surface` panel like the catalog's sort popover.
- **Checkbox / radio** (`Checkbox`): a 1rem square (or circle) with a 2px `--accent1` outline beside its label, filled `--brand` with a dark check when on. The whole row is the click target.
- **Dialogs:** a centred `--modal-bg` panel with a 1px `--accent1` border and 0.5rem corners over a dimmed backdrop (`modal-backdrop` + `modal-panel`). A yes/no question is `confirmDialog()`: message, Cancel, and a CTA (red when destructive).
- **Loading:** the grey ring `Spinner`, never text or skeletons.

## Phone layout (390px)

- The navbar collapses to the logo mark plus icon-only links and a menu button.
- About 20px side padding. Home rows show 4 posters with a tighter gap (`$mini-card-gap-mobile`).
- The hero stacks: the poster sits beside the title, and the excerpt runs under both.
- Wide-card rows (anticipated releases, featured list) scroll sideways and clip at the screen edge.
- Hover-only affordances don't exist on phones. Anything an admin does is desktop-only.

## Smells: things that never appear on the site

- A second accent colour, or a coloured background panel.
- A box or border around a whole home section.
- Titles under posters in a grid, or captions over posters.
- Filled choice pills, or native `<select>`, checkboxes or buttons with browser chrome.
- Browser `alert()` / `confirm()` dialogs, or "Loading…" text where a spinner belongs.
- Light text on a solid orange fill.
- A plain, unstyled text link as a call to action.
- Hard-edged banners.
- Centred text in a left-aligned column, except the deliberate centred moments.
- Shadows heavier than the poster shadow, and literal colours.
