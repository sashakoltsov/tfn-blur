# Raster Smart Blur

A browser-based tool for applying **directional, progressive blur** and **Photoshop-style radial filter masks** to SVG artwork, then exporting high-resolution PNGs. All rendering happens client-side on an HTML canvas — nothing is uploaded anywhere.

## Features

- **Paste any SVG** — shapes and compound sub-paths (e.g. the hole in an "O") are automatically extracted into individually editable layers.
- **Per-layer directional blur** — independent start (A) and end (B) blur radii along an adjustable angle, so blur can ramp across a shape in any direction.
- **Global master controls** — drive blur, gradient slice count (transition smoothness), and artwork scale across every layer at once.
- **Circular filter mask** — a smart-filter-style radial mask with adjustable position, radius, inner/outer feather, and opacity that keeps the shape sharp where the mask is solid.
- **Transparent alpha-cutout mode** — punch holes through to transparency, plus custom background and primary fill colors.
- **Film-grain dither** — adjustable noise amount and pixel grain size.
- **On-canvas guides** — visualize blur vectors and the mask while you tune; guides are automatically stripped from exports.
- **High-resolution PNG export** — 2000–5000 px output.

## Getting started

```bash
npm install
npm run dev
```

Then open the localhost URL that Vite prints.

## Production build

```bash
npm run build      # outputs to dist/
npm run preview    # serve the built bundle locally
```

## Tech stack

- React + Vite + TypeScript
- Tailwind CSS v3
- [lucide-react](https://lucide.dev/) icons
- HTML Canvas 2D for the entire render pipeline

## How it works

Each extracted shape is rasterized to an offscreen canvas. For blurred layers, the pipeline accumulates a series of progressively-blurred "slices" masked by linear gradients along the blur axis (an additive partition of unity), which produces a smooth one-directional blur ramp without banding. The optional circular mask composites a sharp copy of the shape back on top through a radial gradient, and an optional dither pass adds grain. Exports re-run the same pipeline at the target resolution with guides disabled.
