# bureauofobservation.com

The website of the Bureau of Observation, served by GitHub Pages from this user-site repository under the custom domain in
`CNAME`. Project sites of the same account appear under the same domain: `Amxile/katachi` is KATACHI at
`/katachi/` (the address inside every KATACHI QR code; it must keep working).

## Pages

- `assets/lang.js`, `assets/lang.css`: one language at a time on `/`, `/rinko/` and the 404 page. Text in two languages is marked `lang="en"` and
  `lang="zh-Hant"`; names and catalogue codes carry neither and always show. `?lang=en` or `?lang=zh` in an address sets it.
- `index.html`: the front page: RINKŌ SCOPE and KATACHI OSCILLATOR are open; a visitor can leave an email address for the next instrument,
  posted to the Worker at `signal.bureauofobservation.com/register` (Cloudflare Worker `bora-signal` + D1; its code is in `signal/`).
  A KATACHI specimen link (format 1, `#1…`) that reaches the root is sent on to `/katachi/` with its fragment.
- `records/index.html`: the former front page (masthead, the bureau, the station, records, the seal, sign-off strip). Unlinked
  and `noindex` since 2026-12-12, kept until the full research record is written.
- `rinko/index.html`: RINKŌ SCOPE, the introduction page behind the QR code at the station. Opens RINKŌ at `/rinko/scope/`.

- `404.html`: a monitor that has lost its sync (raster deflected by brightness, H and V HOLD on the pointer); GitHub Pages serves it
  for any missing address.
- `assets/share/`: the pictures shown when `/`, `/rinko/` and `/katachi/` are shared (1200 x 630).

## Where things are

- `Amxile/amxile.github.io` (this repo, public): the website, and in `signal/` the sign-up receiver's code.
- `Amxile/katachi` (public): KATACHI, served at `/katachi/`: the page about it, the specimen page (`specimen/`, where every
  `/katachi/#1…` link goes) and the instrument (`oscillator/`). It uses this repo's `assets/` and `fonts/`; the characters of its
  page are in `tools/katachi-text.txt`, so that the fonts hold them. Built in the private source repository.
- `Amxile/bureau-of-observation` (private): the identity system (seal, station patch, rules).
- The sign-up list itself: only in Cloudflare D1 `bora-signal`, never in git.

This repo must keep its name: it is the account's user site, and `/katachi/` depends on it.

## Rules (from the bureau's identity decisions, `Amxile/bureau-of-observation`)

- Pages speak inside the bureau's world; real names appear only in the legal line at the foot (W-1).
- No city, country or local time zone; the address is EARTH · SOL · 51R; times are UTC date-time groups (W-2).
- Latin text in S-1 (the house lettering, V1), Chinese text in IBM Plex Sans TC (subset named BORA TEXT TC); the instruments' own names in Cubic 11. No system faces. Citations use spaces, not slashes.

## Build

`python3 tools/build_fonts.py` (needs `fonttools`, `skia-pathops`, `brotli`) writes `fonts/s1-v1.woff2` from
`tools/s1_master_5x7.txt` and subsets `tools/Cubic_11.ttf` to the characters the pages use, into `fonts/cubic11-site.woff2`, and `tools/IBMPlexSansTC-Regular.woff2` into `fonts/text-tc.woff2`.
Run it again after changing any Chinese text. The site has no other build step.

## Assets

`assets/seal.svg` (bureau seal, line mark), `assets/patch.png` (station patch, sand, rendered from the SVG at 160 px),
`assets/coord.svg` (station coordinate glyph, recoloured for the dark page): from `Amxile/bureau-of-observation/marks/`.

`/rinko/` is one live screen (`assets/scope.js`, WebGL2 and Web Audio, no dependencies; layout in `assets/scope.css`) that stays in place
while the text beside it works it: each `[data-set]` section holds the state it puts on the screen. The page makes its own sound and
draws those very samples; it is a small relative of RINKŌ SCOPE, not the instrument. The phosphors use RINKŌ's figures; the build-up
of the slow layers and the 30 ms of the eye are settings. A microphone or a file stays in the browser. Without WebGL2 every
step shows a still. The stills and the one recording (`assets/rinko/`) were made with the public build in `rinko/scope/`, through its
own RENDER VIDEO, from synthesised test sounds.

## Licences

Site text, marks and S-1: (C) 2026 Jeffrey Lee, all rights reserved. Cubic 11: see `licenses/Cubic-11-OFL.txt`. IBM Plex Sans TC: see `licenses/IBM-Plex-Sans-TC-OFL.txt`.
