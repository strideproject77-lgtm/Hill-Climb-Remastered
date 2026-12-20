# Hill Rocket

An original browser-first side-view hill-climb driving game. The project uses a custom fixed-step rigid-body and wheel-suspension simulation, procedural terrain, mobile touch controls, keyboard input, five environments, vehicle unlocks and persistent upgrades.

## Run locally

Serve this directory with any static HTTP server. For example:

\`\`\`bash
python3 -m http.server 8080
\`\`\`

Then open \`http://localhost:8080\`. ES modules and the service worker require HTTP(S), not a \`file://\` URL.

## Controls

- **Right / D:** accelerate
- **Left / A:** brake / reverse
- **Space / Up:** rocket boost
- **P / Escape:** pause
- Touch controls are available on mobile.

## Project layout

- \`index.html\` — app shell and screens
- \`styles.css\` — responsive interface
- \`src/physics.js\` — terrain and fixed-step vehicle physics
- \`src/main.js\` — rendering, garage, progression, input and game loop
- \`sw.js\` — update-aware offline app shell
- \`.github/workflows/pages.yml\` — automatic deployment from \`main\`

## Deployment

The Pages workflow validates both JavaScript modules and deploys the repository root after every push to \`main\`. Enable GitHub Pages for this repository with **GitHub Actions** as the build and deployment source. The published URL remains stable across updates.

This project is an independent original game and is not affiliated with or endorsed by any existing racing-game publisher.
