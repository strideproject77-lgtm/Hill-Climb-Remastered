# Hill Rocket

Hill Rocket is an original browser-first 2D off-road physics racer. It combines a custom fixed-step vehicle and wheel-suspension simulation with procedural terrain, five environments, five unlockable vehicles, persistent upgrades, touch controls and keyboard support.

## Visual direction

The game stays deliberately 2D. The interface uses a premium off-road arcade direction: layered landscape artwork, glass-style HUD panels, stronger type hierarchy, responsive garage and world-selection screens, clearer vehicle stats, and touch-friendly controls. The visual refresh is presentation-only and does not replace the underlying physics simulation.

## Run locally

Serve this directory with any static HTTP server. For example:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080`. ES modules and the service worker require HTTP(S), not a `file://` URL.

## Controls

- **Right / D:** accelerate
- **Left / A:** brake / reverse
- **Space / Up:** rocket boost
- **P / Escape:** pause
- Touch controls are available on mobile.

## Project layout

- `index.html` — app shell and screens
- `styles.css` and `polish.css` — responsive interface and visual system
- `src/physics.js` — terrain and fixed-step vehicle physics
- `src/main.js` — rendering, garage, progression, input and game loop
- `sw.js` — update-aware offline app shell
- `.github/workflows/pages.yml` — automatic deployment from `main`

## Deployment

The Pages workflow validates JavaScript modules and deploys the repository root after every push to `main`. Enable GitHub Pages for this repository with **GitHub Actions** as the build and deployment source.

This project is an independent original game and is not affiliated with or endorsed by any existing racing-game publisher.
