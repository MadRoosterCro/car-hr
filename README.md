# car.hr

Static site served at [car.hr](https://car.hr) via GitHub Pages (`main` branch, root).

Forked from the `MadRoosterCro.github.io` source, which serves
[www.kotei.hr](https://www.kotei.hr). The two sites currently share layout and
content; they are expected to diverge.

## Local

```bash
npm install
npm run format
```

Open `index.html` directly, or serve it:

```bash
python3 -m http.server 8000
```

## Deploy

Push to `main`. GitHub Pages rebuilds automatically. The custom domain is pinned
by the `CNAME` file at the repo root.
