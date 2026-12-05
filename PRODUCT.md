# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Static zero-build web bundle consisting of `index.html` (semantic markup shell), `styles/main.css`, `styles/print.css` (`media="print"`), `js/app.js` (core flow, SnowEngine, Web Audio & media lifecycle), lazy-loaded `js/keepsake-export.js` (`toBlob` PNG & QR export), and the local video asset `papa-noel-anaju.mp4`. No framework, bundler, or backend server is required for static hosting (e.g., Vercel) or local `file://` opening.

## Users

- **Primary recipient:** Anaju (3 years old, living in Chimbote), experiencing the surprise alongside her parents/family.
- **Co-viewer / facilitator:** Anaju's parents or family members opening the link on a smartphone, tablet, or computer, guiding the pacing and saving or printing the keepsakes.

## Product Purpose

Deliver a magical, intimate, one-of-a-kind Christmas 2026 keepsake created exclusively for Anaju ("Mensaje del Polo Norte 2026"): an interactive digital arrival from Santa Claus that builds excitement step by step and ends with tangible family keepsakes (a downloadable HD certificate and a printable QR ornament for the Christmas tree).

## Positioning

Unlike generic multi-child templates or cluttered all-in-one holiday cards, this is a bespoke, single-recipient keepsake crafted solely for Anaju, paced one screen at a time so a 3-year-old and her family focus on one magical moment before revealing the next.

## Operating Context

The experience unfolds sequentially across **5 distinct steps**, showing only one section at a time:
1. **Sobre Lacrado 3D (Sealed North Pole Envelope):** Anaju taps the wax seal to open her personal express mail from the North Pole.
2. **Mensaje de Papá Noel (Video / Audio / Interactive Call):** Santa addresses Anaju directly (supports an AI video or audio URL when provided, falling back to an interactive incoming call with synthesized Spanish voice and live subtitles).
3. **Lista Oficial de Niños Buenos 2026 (Official Nice List):** Confirms Anaju's verified status ("NIÑA SÚPER BUENA") and highlights her 2026 achievement.
4. **Carta del Taller y Deseo Registrado (Workshop Letter & Gift Wish):** A warm letter from Santa mentioning Chimbote, her 3 years, and her registered wish in the workshop.
5. **Certificado Oficial HD y Tarjetita QR (Keepsake Certificate & Tree Ornament):** A high-resolution downloadable PNG certificate, an A4 print-ready view, and a cut-out QR ornament card for the Christmas tree.

## Capabilities and Constraints

- **Single-recipient focus:** Built exclusively for Anaju (`nombre: "Anaju"`, `edad: "3"`, `ciudad: "Chimbote"`, `genero: "f"`). Recipient-facing screens must stay free of template-builder or admin clutter.
- **Sequential presentation:** Strictly one section/step is visible on screen at any given time, with clear progression (and ability to navigate back or replay).
- **Audio & motion controls:** Includes optional toggleable snowfall and synthesized Web Audio music box (Jingle Bells) that automatically ducks volume whenever Santa speaks or plays media, plus full `prefers-reduced-motion` support.
- **Keepsake generation:** Lazy-loads `js/keepsake-export.js` and `qrcodejs` only on Step 4 idle / Step 5, encoding Certificate (`1754×1240`, or `1240×877` on `≤2 GB` RAM devices) and QR ornament PNGs via `canvas.toBlob()` + `URL.createObjectURL()` (with immediate canvas disposal `width = 0`), plus isolated `styles/print.css` (`media="print"`) A4 formatting.
- **Static deployment friendly & low-RAM resilient:** Slim semantic `index.html` (`~30 KB`) + modular static assets paired with `./papa-noel-anaju.mp4` (releasing video decoder buffers when leaving Step 2, pausing snowfall during playback, and activating `.low-end-device` lightweight rendering when `deviceMemory <= 2` / `saveData`).

## Evidence on Hand

- `index.html`: Incumbent implementation for Anaju (currently single-scroll layout with all sections stacked, plus creator modal).
- `Mensaje del Polo Norte 2026.html`: Reference step-by-step full-viewport flow (`.screen.on`), parchment approval stamp, vertical 9:16 phone/call presentation, and certificate screen.
- `mensaje_del_polo_norte_2026.html`: Earlier multi-section scroll prototype with airmail envelope, parchment rods, and letter card.
- `code.html`: Reference design-token structure, header folio bar, waveform audio timer, structured achievement/gift cards, and dashed cut-out QR ornament card.
- **Santa video asset (`papa-noel-anaju.mp4`):** A 10-second `1280×720` (`16:9`) MP4 video of Santa speaking directly to Anaju, referenced via `./papa-noel-anaju.mp4`, with `#mode-demo` (synthesized Spanish voice + subtitles) retained as automatic fallback if playback fails.

## Product Principles

1. **One moment at a time:** Show only the active step so a 3-year-old is never overwhelmed by scrolling past spoilers.
2. **Made for Anaju, not a generic form:** Every greeting, badge, letter line, and certificate speaks naturally to a 3-year-old girl in Chimbote without placeholder clutter.
3. **Graceful media fallback:** Whether opened with a real AI Santa video/audio or without external media files, Santa's message plays reliably with clear subtitles and audio ducking.
4. **Tangible keepsakes:** Digital magic culminates in crisp, shareable PNG and printable A4 keepsakes (certificate + tree QR ornament) ready for parents to save.

## Accessibility & Inclusion

- High-contrast text across both dark polar-night surfaces and warm parchment cards.
- Full keyboard accessibility (`focus-visible` states, reachable buttons) and `prefers-reduced-motion` support disabling heavy snowfall/3D animations.
- Mobile-first viewport sizing (`100dvh`, safe-area insets) so it fits comfortably on smartphones without accidental clipping or horizontal overflow.
