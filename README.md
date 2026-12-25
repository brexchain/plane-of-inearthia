# Plane of Inertia — Drained 3D Relief Earth & Sky Atlas

> **Drain the oceans. Sculpt the Earth. Morph the map.**

An interactive 3D Earth atlas in the browser where you peel away every ocean and inland lake, render the planet like a hand-engraved Swiss relief map up to **500×** vertical exaggeration, morph smoothly between a **globe** and a **flat azimuthal-equidistant disk**, inspect the live **UTC Sun, Moon & analemma**, watch **1,400 daily flights** arc across the North Pole at true relative altitude, and fly or race straight over the sculpted terrain.

## Key Features

- **Dry Earth 3D Topography (`1×`–`500×` live exaggeration):** Drain oceans, inland seas, and lakes to expose continental shelves, abyssal plains, mid-ocean ridges, and volcanic trenches (−10,935 m Mariana Trench, Tonga Trench, Lake Baikal, Great Lakes) on a high-density dynamic mesh scaling up to ~1M triangles with vehicle-aware LOD.
- **Museum-Grade Shaded Relief Styles:** Instant switching between **Eduard Warm** *(default archival sepia-and-ivory plate)*, **Swiss Imhof** *(warm sunlit ridges vs. cool indigo shadows)*, **Patterson Atlas** *(cross-blended physical tints)*, and **Natural 3D**—powered by 3×3 Sobel heightfield normals, 4-direction tangent-space oblique lighting, aerial perspective, valley AO, hand-engraved rock-cliff hachures, and anti-aliased major/minor contours.
- **Globe ↔ Flat Disk Morph:** Smoothly unfold the 3D globe into a flat azimuthal-equidistant disk (and flip it over) to compare projections, distances, and great-circle paths side by side.
- **Current UTC Sun, Moon & Analemma:** Opens paused in Globe mode over the Mid-Atlantic Ridge (`21.4°N, 36.6°W`) at the current UTC Sun & Moon instant with the golden figure-8 **Sun analemma** (plus switchable **Lunar analemma**, daylight terminator, twilight zones, and UTC scrubber).
- **Themed Guided Tour & Instant Compare:** 17 curated stops organized into 4 playlists (**Cartographer’s Plates**, **Extreme Earth**, **Hidden Seabed**, and **Sky & History**), with one-click **Dry Earth / Water On**, **Globe / Plane**, **Explore details** (Ultra 1M), **Fly around**, and **Auto** playback.
- **Shareable View Links:** One-click **Share** copies a compact URL hash encoding exact camera framing, projection, relief shading style, exaggeration, water drain, contours, hachures, analemma, overlays, and UTC clock time.
- **Flight Radar (24h Wave + Live ADS-B):** 1,400 deterministic daily flights on exact spherical great-circle routes over the Arctic (plus optional live OpenSky ADS-B feed), hub scanner, callsign search, follow camera, and vertical height stems relative to exaggerated terrain and drained trenches.
- **Playable Simulators & Historical Layers:** Free Flight (5 aircraft: Cessna, Airliner, Fighter, Helicopter, Shuttle), 13 themed Race circuits (including Eclipse Chase, Subsea Trenches, Telecom Cables, Pyramid Circuit), Distance Ruler, Eye View (ground to Moon/Sun), Historical Maps (Piri Reis 1513, Gleason 1892, Mercator 1569, Fra Mauro 1459, Al-Idrisi 1154, Ptolemy c. 150), LiDAR archaeology, pyramids, Antarctic stations, weather clouds, and aurora.

## Local Development

```bash
npm install
npm run dev          # development server (port 3000)
npm run build        # production build into dist/
npm run lint         # TypeScript typecheck (tsc --noEmit)
npx --yes tsx --test tests/unit/*.test.ts
```

Key files: `src/types/earth.ts` (engine/UI contract), `src/engine/earthSurface.ts` (3D relief mesh & Imhof/Eduard/Patterson shaders), `src/engine/projection.ts` (globe/disk math), `src/engine/shareLink.ts` (URL-hash view sharing), `src/data/tourStops.ts` (themed tour playlists).

## What Is Real, Modelled, or Fictional

- **Real:** Natural Earth borders, elevation & seabed relief, computed Sun/Moon/planet positions, eclipse dates, major cities, peaks, and rivers.
- **Live when online:** OpenSky ADS-B flight radar (optional toggle), Open-Meteo weather, USGS earthquakes, close-up terrain tiles.
- **Modelled or schematic (labelled):** 24h wave aircraft positions, ISS orbit model, yacht/cable/current paths, clouds, aurora, magnetic field presets, historical map reconstructions.
- **Fictional:** Names, positions, and stories of the 32 “Kobayashi” outer lands.
- The flat disk is an azimuthal-equidistant map projection used for visual exploration. Eye View uses observed sky geometry, including the 24-hour Antarctic summer sun.

## Credits

NASA Blue Marble and Black Marble (via `three-globe`), AWS Terrain Tiles (Mapzen/Tilezen; ETOPO1, SRTM, GMTED2010 and others), Natural Earth (`world-atlas`), moon and cloud textures from the three.js examples, star data from d3-celestial (BSD-3-Clause), Open-Meteo (CC BY 4.0), OpenSky Network, USGS. Shading techniques inspired by Eduard Imhof, Swisstopo, and Tom Patterson’s Shaded Relief Archive.
