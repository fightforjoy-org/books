# God Is Good — Fight For Joy

A self-hosted flipbook reader for the 11-page booklet **God Is Good**. The site is static HTML, CSS, JavaScript, and page images. It is meant to be served by GitHub Pages at [https://books.fightforjoy.org](https://books.fightforjoy.org).

## What this repository contains

- `index.html` — the reader
- `CNAME` — custom domain `books.fightforjoy.org`
- `.nojekyll` — tells GitHub Pages to publish the files as-is
- `assets/pages/` — retina-ready WebP renders of all 11 booklet pages
- `assets/thumbs/` — thumbnail images for the page drawer
- `assets/js/page-flip.browser.js` — local copy of [StPageFlip](https://github.com/Nodlik/StPageFlip) (MIT), with a slightly longer swipe window so slower phone swipes still turn the page
- `assets/js/reader.js` and `assets/css/reader.css` — reader controls and styling

The reader loads a cookie-free [GoatCounter](https://www.goatcounter.com) script from `gc.zgo.at` so visits, referrers, campaigns, devices, and locations can be counted without cookies. Page turns also send virtual paths `/page-2` through `/page-11` once per page per session, so the dashboard can show how far readers flip into the booklet. If GoatCounter is blocked or unavailable, the flipbook still works normally.

There are no runtime font requests. After the files are published, the reader keeps working even if the analytics host disappears.

## Booklet layout

The PDF is a 5.5 × 8.5 inch booklet. The reader follows real booklet pairing:

| View | Pages |
| --- | --- |
| Closed cover | Page 1 alone |
| Desktop / tablet two-page spreads | 2–3, 4–5, 6–7, 8–9, 10–11 |
| Single-page view | One centered page at a time |
| Narrow / mobile | One page at a time, with swipe |

Page 11 is the back cover and sits with page 10 on the final spread.

## Reader controls

- First / Previous / Next / Last
- Page indicator (`Cover`, `2–3 / 11`, `10–11 / 11`, and single-page labels such as `4 / 11`)
- Zoom in and out in 10% steps, type an exact zoom from 50% to 300%, pinch to zoom on touchscreens, and reset with Fit, double-tap, or by typing `100`. Drag to pan while zoomed above 100%.
- Single-page / two-page spread toggle on tablet and desktop. Single-page view centers one page in the stage so zooming does not require panning across a spread. The toggle is hidden on narrow phones, which already use a single-page layout.
- Thumbnail drawer
- Fullscreen
- Copy link (includes the current page hash, such as `#cover` or `#page-10`)
- Mouse click and drag, keyboard arrows, Home, End, Escape, and touch swipe

## Local preview

From the repository root:

```bash
python3 -m http.server 8080
```

Then open [http://localhost:8080](http://localhost:8080).

## GitHub Pages

1. Publish this repository from the `main` branch, root folder.
2. Keep the `CNAME` file so GitHub Pages serves `books.fightforjoy.org`.
3. Point the `books.fightforjoy.org` DNS record at GitHub Pages.

The custom domain file contains exactly:

```
books.fightforjoy.org
```

## Regenerating page images

The committed WebP files were rendered from the source booklet at 240 DPI (1320 × 2040 pixels). If the booklet PDF is updated, re-render each page to `assets/pages/page-01.webp` through `page-11.webp` and refresh the matching thumbnails.

## License notes

The reader code in this repository is provided for Fight For Joy. StPageFlip is bundled under the MIT license; see `assets/js/page-flip.LICENSE.txt`.
