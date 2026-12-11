# Hawkeye Hunt

[Play Hawkeye Hunt](https://dbbaskette.github.io/hawkeye-hunt/)

An unofficial fan game built with HTML and Three.js. No affiliation with either university.

Open **dist/Hawkeye-Hunt.html** directly in a browser to play offline. To play on a phone over a trusted local network, run `npm run dev -- --host` and open the network address Vite prints. Only do this on a network where you want to share the dev server.

Click or tap the flying hawks. Hits earn 100 to 200 points. Five consecutive hits trigger a six-second Smokey Rush with double points and faster spawns. A miss resets the streak. The highest completed score is saved locally when browser storage is available. Use the pause button, P or Escape to pause. Sound starts after user interaction.

## Development

Use Node 22.12+ and install dependencies with `npm ci`.

- `npm run dev` starts a local development server.
- `npm test` runs the game logic tests.
- `npm run build` creates the web build and the self-contained offline HTML file.
- `npm run test:browser` plays through the built file using installed Google Chrome in a temporary profile. It saves screenshots in test-results.
- `node tests/preview.js` captures layouts from a running dev server on port 5173.

The Three.js renderer uses an orthographic scene with layered textured planes. A Canvas 2D fallback supports devices without WebGL 2. Artwork and generation prompts are documented in [ART.md](ART.md). Audio is synthesized with Web Audio. Fonts are bundled through Fontsource.

The optional macOS guest script runs the logic tests and build with local dependencies using the shared macos-test-suite runner. Browser tests run separately on the host.

## GitHub Pages

The public site serves the static build from the root of the `gh-pages` branch. Source lives on `main`. Third-party licenses are in [THIRD-PARTY-NOTICES.txt](public/THIRD-PARTY-NOTICES.txt).
