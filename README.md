# Subba Cecchetto — Portfolio 3D

Static English-language portfolio. Open `index.html` to enter the tunnel, or `cases.html` for the six case studies. The scene uses native vertical scrolling. From the last pose, choose Replay visit or make a fresh downward scroll gesture to return to the entrance.

## Local preview

Serve this directory over HTTP for the WebGL curved monitors. For example, run `python -m http.server 8000 --bind 127.0.0.1` from this directory and open `http://127.0.0.1:8000/`. The double-click file version uses an HTML image when a browser restricts local textures. With reduced motion or JavaScript disabled, the project index, profile, contact details and PDF are available as ordinary HTML.

## Site files

- `index.html` contains the home, chapter metadata and recruiter information. Each chapter’s HTML summary supplies the projected monitor and its case link.
- `cases.html` contains the project evidence, scope, limitations and external demo links.
- `site.js` ties the scroll position to the silent film, monitor transitions, project reads and the return to the entrance. Each of the six gestures has a four-second slot following the four-second descent.
- `monitor.js` renders the curved surfaces with WebGL. Each has an HTML image fallback.
- `assets/film/` contains the desktop and mobile video plates and two still images. The website composites the six project images from `assets/work/` over the video during the gallery.
- `Subba_Cecchetto_Portfolio.pdf` is the established professional portfolio in English. Local font distributions and SIL Open Font License texts are in `assets/fonts/`.

## Public research demos

- [Reduced ABM liquidity and hedging experiment](https://github.com/subbace/abm-liquidity-hedging-demo)
- [Synthetic constrained portfolio construction](https://github.com/subbace/portfolio-construction-demo)
- [Offline order-book and account recovery](https://github.com/subbace/real-options-infrastructure-demo)

Each demo documents its own setup, checks and limitations. The linked synthetic examples use public fixtures. The profile and PDF retain the context for the original research and internship.
