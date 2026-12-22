# stationbreak.tv

Pass-1 marketing site for [StationBreak](https://github.com/StationBreak/stationbreaktv). The landing page is a static HTML/CSS/JS recreation of the Fire TV app, using the Phil-approved v2 visual direction. Existing guide, privacy, support, and other live URLs from the previous Pages site are copied here so a domain cutover does not 404.

This repository does **not** include a `CNAME` file. Phil adds `CNAME` when moving `stationbreak.tv`.

## Local preview

From the repository root:

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

Then open [http://127.0.0.1:8000/](http://127.0.0.1:8000/). Use a local server rather than opening `index.html` as a file, because the sample TV and guide load `data/demo-lineup.json`.

Useful paths:

- `/` landing page
- `/guide/`, `/privacy/`, `/support/`
- `/guide/install.html` and the other guide subpages
- `/404.html`

## Deployment

The site is a plain static root. GitHub Pages can serve it from the `main` branch with no Jekyll build:

1. Settings → Pages
2. Source: Deploy from a branch
3. Branch: `main`, folder: `/` (root)
4. Leave the custom domain empty until Phil adds `CNAME`

`.nojekyll` is present so Pages serves the copied HTML as-is.

Do not commit a `CNAME` until the domain move.
