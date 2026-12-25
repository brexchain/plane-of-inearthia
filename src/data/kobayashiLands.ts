/**
 * Folklore layer. Flat-earth forums circulate a map "attributed to Kobayashi, 1907" with lands beyond Antarctica. No survey, satellite or
 * expedition supports any of them. Names, positions and stories below were written for this app: they are not transcribed from any map.
 */
export interface KobayashiLand { id: string; name: string; /** anchor on the ice edge next to it, for navigation */ lat: number; lon: number; /** distance from the pole, disk units (>100 = beyond Antarctica) */ radius: number; story: string }
const L: readonly (readonly [string, string])[] = [
  ['Amber Shore', 'a warm coast where the ice wall is said to glow at dusk'], ['Whispering Isles', 'islands that answer sailors in their own voices'], ['Outer Thule', 'the old “farthest place” moved one ocean further out'], ['Lantern Coast', 'a shore lit by lamps nobody tends'], ['Second Atlantis', 'the classic sunken land, given a second address'], ['Copper Steppe', 'a red plain under a low second sun'], ['The Long Meadow', 'grassland that takes a year to cross'], ['Mirror Lakes', 'lakes that show the sky of another season'],
  ['Hollow Range', 'mountains that ring like bells'], ['Giants’ Causeway End', 'where the giants’ road was meant to finish'], ['Saffron Bay', 'a harbour of yellow sand'], ['Winterless Land', 'an Antarctic neighbour without snow'], ['Isle of Compasses', 'where every needle points somewhere else'], ['Fern Kingdom', 'forests older than flowers'], ['Obsidian Reach', 'black glass cliffs above a quiet sea'], ['The Quiet Provinces', 'towns that send no letters'],
  ['Cinnabar Delta', 'red rivers meeting a green ocean'], ['Northless Land', 'a country whose maps have no top'], ['Tidewall', 'a wall of standing water'], ['Moonrise Peninsula', 'said to see the Moon first'], ['Silver Barrens', 'a desert of bright ash'], ['Old Hyperborea', 'the Greek land beyond the north wind, displaced south'], ['Kite Islands', 'islands that drift on their tethers'], ['Saltglass Flats', 'salt plains clear as windows'],
  ['The Orchard Ring', 'orchards planted in a perfect circle'], ['Echo Highlands', 'where a shout returns the next day'], ['Blue Ember', 'a volcano with cold fire'], ['Farther Antillia', 'the phantom island of medieval charts, one ring out'], ['Drowned Terraces', 'rice steps running into the sea'], ['Pale Forest', 'white trees on black soil'], ['Last Harbour', 'the final port of every such story'], ['Rim of the World', 'the edge beyond the edge'],
];
export const KOBAYASHI_LANDS: KobayashiLand[] = L.map(([name, s], i) => {
  const outer = i % 2 === 1, lon = -180 + ((i + 0.5) / 32) * 360;
  return { id: `kobayashi-${i + 1}`, name, lat: -85, lon, radius: (outer ? 158 : 128) + ((i * 37) % 11) - 5, story: `Invented for this app: ${s}. No such land has ever been observed.` };
});
