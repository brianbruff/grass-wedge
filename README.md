# Grass Wedge

A web app for recording a weekly farm walk and seeing, as a grass wedge, whether the farm has too much grass, too little or
enough. The method and targets follow Teagasc's guidance; **How it works** in the app explains them and links the sources.

Use it at [briankeating.net/grass-wedge](https://briankeating.net/grass-wedge/), or run it yourself:

```sh
npm install
npm run dev
```

It opens on a made-up farm. **Paddocks**, then **Start my own farm**, clears it. Everything is stored in the browser, with a
backup file to download, so there is no server or account.

- `src/lib/wedge.ts` has all the calculations: the line, averages, growth, suggested cuts and the look ahead
- `src/lib/example.ts` makes up the example farm
- `src/WedgeChart.tsx` draws the wedge, and `src/WedgeRows.tsx` draws it on its side for phones
- `src/views/` has the four pages

`npm test` checks the calculations, some against Teagasc's worked examples. `npm run build` puts a static site in `dist/`. Every push to
`main` runs the tests and publishes the site to GitHub Pages.
