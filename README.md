# Subba Cecchetto — Portfolio 3D

Static English-language portfolio. Open `index.html` to enter the tunnel, or `cases.html` for the six case studies. The scene uses native vertical scrolling. From the last pose, choose Replay visit or make a fresh downward scroll gesture to return to the entrance.

## Local preview

Serve this directory over HTTP for the WebGL curved monitors. For example, run `python -m http.server 8000 --bind 127.0.0.1` from this directory and open `http://127.0.0.1:8000/`. The double-click file version uses an HTML image when a browser restricts local textures. With reduced motion or JavaScript disabled, the project index, profile, contact details and PDF are available as ordinary HTML.

## Site files

- `index.html` contains the home, chapter metadata and recruiter information. Each chapter’s HTML summary supplies the projected monitor and its case link.
- `cases.html` contains the project evidence, scope, limitations and external demo links.
- `site.js` maps native scroll to the displayed frame. After the four-second descent each gesture occupies a four-second slot. The monitor enters during poses 17–26 of the gesture, alongside the sideways motion of the hand. Links to chapters jump directly to their reading pose.
- `frames.js` draws the scene from the image sheets under `assets/film/scroll/`. The manifest maps 800 positions to 158 distinct images. A small preview covers the complete sequence while the nearby mobile or desktop sheets load. Direction changes and the return trip reuse the same images.
- `monitor.js` renders the curved surfaces with WebGL. Each has an HTML image fallback.
- `assets/film/` also contains the desktop and mobile MP4s for browsers that cannot draw the image sequence, and two stills. The gallery uses the six project images in `assets/work/`.
- `Subba_Cecchetto_Portfolio.pdf` is the established professional portfolio in English. Local font distributions and SIL Open Font License texts are in `assets/fonts/`.

## Public research demos

- [Reduced ABM liquidity and hedging experiment](https://github.com/subbace/abm-liquidity-hedging-demo)
- [Synthetic constrained portfolio construction](https://github.com/subbace/portfolio-construction-demo)
- [Offline order-book and account recovery](https://github.com/subbace/real-options-infrastructure-demo)

Each demo documents its own setup, checks and limitations. The linked synthetic examples use public fixtures. The profile and PDF retain the context for the original research and internship.
