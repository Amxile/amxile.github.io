# bureauofobservation.com

The website of the Bureau of Observation, served by GitHub Pages from this user-site repository under the custom domain in
`CNAME`. Project sites of the same account appear under the same domain: `Amxile/katachi` is the KATACHI specimen page at
`/katachi/` (the address inside every KATACHI QR code; it must keep working).

## Pages

- `assets/lang.js`, `assets/lang.css`: one language at a time on `/`, `/rinko/` and the 404 page. Text in two languages is marked `lang="en"` and
  `lang="zh-Hant"`; names and catalogue codes carry neither and always show. `?lang=en` or `?lang=zh` in an address sets it.
- `index.html`: the front page: RINKŌ SCOPE is open (`/rinko/scope/`); a visitor can leave an email address for the next instruments,
  posted to the Worker at `signal.bureauofobservation.com/register` (Cloudflare Worker `bora-signal` + D1; its code is in `signal/`).
  A KATACHI specimen link (format 1, `#1…`) that reaches the root is sent on to `/katachi/` with its fragment.
- `records/index.html`: the former front page (masthead, the bureau, the station, records, the seal, sign-off strip). Unlinked
  and `noindex` since 2026-12-12, kept until the full research record is written.
- `rinko/index.html`: RINKŌ SCOPE, the introduction page behind the QR code at the station. Opens RINKŌ at `/rinko/scope/`.

- `404.html`: a monitor that has lost its sync (raster deflected by brightness, H and V HOLD on the pointer); GitHub Pages serves it
  for any missing address.
- `assets/share/`: the pictures shown when `/` and `/rinko/` are shared (1200 x 630).

## Where things are

- `Amxile/amxile.github.io` (this repo, public): the website, and in `signal/` the sign-up receiver's code.
- `Amxile/katachi` (public): KATACHI, served at `/katachi/`.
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

Pictures on `/rinko/` (`assets/rinko/`): made with the public build in `rinko/scope/`, through its own RENDER VIDEO at 1080p, menu
hidden. Every sound is synthesised for this page; none is a recording or anyone else's music. The five clips at the top (one for each
mode, `assets/modes.js`) carry their sound and start silent. `phosphors.jpg` is one moment rendered seven times, once per phosphor,
a seventh of the width from each. `assets/tube.js` draws the tube live and is a schematic, not to scale.

## Licences

Site text, marks and S-1: (C) 2026 Jeffrey Lee, all rights reserved. Cubic 11: see `licenses/Cubic-11-OFL.txt`. IBM Plex Sans TC: see `licenses/IBM-Plex-Sans-TC-OFL.txt`.
