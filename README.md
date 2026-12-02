# Subba Cecchetto — Portfolio 3D

Static English-language portfolio. Open `index.html` to enter the tunnel, or `cases.html` for the six case studies. The scene uses native vertical scrolling. From the last pose, choose Replay visit or make a fresh downward scroll gesture to return to the entrance.

## Local preview

Serve this directory over HTTP for the WebGL curved monitors. For example, run `python -m http.server 8000 --bind 127.0.0.1` from this directory and open `http://127.0.0.1:8000/`. The double-click file version uses an HTML image when a browser restricts local textures. With reduced motion or JavaScript disabled, the project index, profile, contact details and PDF are available as ordinary HTML.

## Site files

- `index.html` contains the home, chapter metadata and recruiter information. Each chapter’s HTML summary supplies the projected monitor and its case link.
- `cases.html` contains the project evidence, scope, limitations and external demo links.
- `site.js` ties the six project monitors to native scrolling. Links to the chapters jump directly to their reading positions.
- `preload.js` renders the accelerating approach to the black hole and opens its horizon onto the tunnel. It runs once at the entrance, with a CSS version available when WebGL is unavailable. Shortcuts and the reduced-motion reading path open directly.
- `travel.js` handles the camera journey on desktop. The original source is Full HD at 25 fps. The first 3.88 seconds of the optional high-frame-rate approach use motion-compensated interpolation. The last 1.08 seconds preserve the photographed hand poses at their original cadence. The order is reversed on departure.
- `touch-travel.js` draws the camera journey on touch devices from a small startup set and upgrades to higher-resolution images as they arrive. The desktop and touch approaches both end on the first pose of the swipe. The first monitor enters as that gesture begins.
- `playback.js` selects a clip based on display resolution and refresh rate, browser decoding capabilities and connection information when available. It supports Full HD and upscaled UHD at 25, 60 or 120 fps. The gallery uses a locked background in Full HD, QHD or UHD.
- `gesture.js` draws a registered crop of the moving arm from the original shot. The compact sheets in `assets/film/gesture/` contain 37 poses, including the 13 original positions. The measured horizontal position of the fingertip drives each monitor reveal. The same timeline runs in reverse when scrolling up.
- `monitor.js` renders the curved surfaces with WebGL on desktop. Touch layouts use composited HTML images. Campo Visivo plays the disassembly of the original Caldera model, with a smaller movie for phones.
- `assets/film/locked/` holds the camera clips and the two still photographs. Each project uses its own artwork from `assets/work/` and higher-density illustrations from `assets/work/retina/`. The earlier sequence assets remain accessible for existing links.
- `Subba_Cecchetto_Portfolio.pdf` is the seven-page professional dossier in English, with six cases, research figures and a linked bibliography of project evidence. The font distributions and licences used by the site are in `assets/fonts/`.

## Public research demos

- [Reduced ABM liquidity and hedging experiment](https://github.com/subbace/abm-liquidity-hedging-demo)
- [Synthetic constrained portfolio construction](https://github.com/subbace/portfolio-construction-demo)
- [Offline order-book and account recovery](https://github.com/subbace/real-options-infrastructure-demo)

Each demo documents its own setup, checks and limitations. The linked synthetic examples use public fixtures. The profile and PDF retain the context for the original research and internship.
