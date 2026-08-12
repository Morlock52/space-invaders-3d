# Space Invaders 3D

A browser-based **3D Space Invaders** built with [Three.js](https://threejs.org/). No build step — open `index.html` via a local static server (ES modules need HTTP).

![Controls](https://img.shields.io/badge/controls-arrows%20%2F%20WASD%20%2B%20space-blue)

## Play

```bash
# from this folder — any static server works
npx --yes serve .
# or: python3 -m http.server 8080
```

Then open the URL shown (usually `http://localhost:3000` or `:8080`).

Or enable **GitHub Pages** on this repo (Settings → Pages → Deploy from branch `main` / root) and play at `https://<you>.github.io/space-invaders-3d/`.

## Controls

| Key | Action |
|-----|--------|
| ← → / A D | Move |
| Space | Fire |
| P | Pause / resume |

## Features

- 3D player ship, layered invaders, destructible shields
- Waves (1–5), score, lives
- Enemy fire + edge-drop formation movement
- Starfield arena with soft camera follow

## Stack

- Vanilla JS (ES modules)
- Three.js r170 (CDN via import map)

## License

MIT
