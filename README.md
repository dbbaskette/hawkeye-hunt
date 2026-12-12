# Hawkeye Hunt

[Play Hawkeye Hunt](https://dbbaskette.github.io/hawkeye-hunt/)

An unofficial fan game built with HTML and Three.js. No affiliation with either university.

Open **dist/Hawkeye-Hunt.html** directly in a browser to play offline. To play on a phone over a trusted local network, run `npm run dev -- --host` and open the network address Vite prints. Only do this on a network where you want to share the dev server.

Choose singles or pairs on the title screen. Each flight gives you three shots. Catch at least six of ten hawks in round one. The goal goes up by one every two rounds until you need all ten. Later rounds fly faster and give you less time.

One oversized hawk appears at random after the opening flight of each round. Hit it twice for 250 extra points and a fetch from Smokey. Both shots count toward accuracy, but the big hawk counts once toward the goal. A perfect round adds 1,000 points.

Clear a flight to earn 25 points per unused shot. Every five consecutive hits earn 100 points. On even rounds Smokey also fetches the last hawk of the first ordinary flight you clear without missing. Two barks announce an upcoming big hawk. Gold bars show how many hits it still needs.

Singles and pairs have separate local high scores. The previous shared best carries over to pairs. Pause with the pause button, P or Escape. Music and effects controls are on the title and pause screens.

## Soundtrack

“Rocky Top” on banjo by Adam Lee Marcus, supplied for the game. The audio is bundled locally and loops during play. Use the music note to toggle the soundtrack and the speaker to toggle game effects. The offline build includes the track.

## Development

Use Node 22.12+ and install dependencies with `npm ci`.

- `npm run dev` starts a local development server.
- `npm test` runs the game logic tests.
- `npm run build` creates the web build and the self-contained offline HTML file.
- `npm run test:browser` plays through the built file using installed Google Chrome in a temporary profile. It saves screenshots in test-results.
- `node tests/preview.js` captures layouts from a running dev server on port 5173.

The Three.js renderer uses an orthographic scene with layered textured planes. A Canvas 2D fallback supports devices without WebGL 2. Artwork and generation prompts are documented in [ART.md](ART.md). Game effects are synthesized with Web Audio. Fonts are bundled through Fontsource.

The optional macOS guest script runs the logic tests and build with local dependencies using the shared macos-test-suite runner. Browser tests run separately on the host.

## GitHub Pages

The public site serves the static build from the root of the `gh-pages` branch. Source lives on `main`. Third-party licenses are in [THIRD-PARTY-NOTICES.txt](public/THIRD-PARTY-NOTICES.txt).
