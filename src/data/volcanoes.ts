/**
 * Curated global volcanoes dataset & Pacific Ring of Fire volcanic belt polylines.
 * Pure TypeScript (zero DOM / Three.js dependencies) for fast unit testing.
 */
import type { ExternalLink, LatLon } from '../types/earth';

export type VolcanoType = 'stratovolcano' | 'shield' | 'caldera' | 'submarine';
export type VolcanoStatus = 'active' | 'dormant' | 'supervolcano';

export interface Volcano extends LatLon {
  id: string;
  name: string;
  country: string;
  cc: string;
  elevationM: number;
  type: VolcanoType;
  status: VolcanoStatus;
  ringOfFire: boolean;
  lastEruption: string;
  veiMax: string;
  facts: string[];
  links: ExternalLink[];
}

const gvp = (vn: number): ExternalLink => ({
  label: 'Smithsonian GVP',
  url: `https://volcano.si.edu/volcano.cfm?vn=${vn}`,
  kind: 'data',
});
const wiki = (slug: string): ExternalLink => ({
  label: 'Wikipedia',
  url: `https://en.wikipedia.org/wiki/${encodeURIComponent(slug.replace(/ /g, '_'))}`,
  kind: 'info',
});

const v = (
  id: string,
  name: string,
  country: string,
  cc: string,
  lat: number,
  lon: number,
  elevationM: number,
  type: VolcanoType,
  status: VolcanoStatus,
  ringOfFire: boolean,
  lastEruption: string,
  veiMax: string,
  slug: string,
  vn: number | null,
  ...facts: string[]
): Volcano => ({
  id,
  name,
  country,
  cc,
  lat,
  lon,
  elevationM,
  type,
  status,
  ringOfFire,
  lastEruption,
  veiMax,
  facts,
  links: [...(vn ? [gvp(vn)] : []), wiki(slug)],
});

export const VOLCANOES: readonly Volcano[] = [
  // ── Pacific Ring of Fire: South America (Andes)
  v('ojos-del-salado', 'Ojos del Salado', 'Chile / Argentina', 'CL', -27.109, -68.541, 6893, 'stratovolcano', 'dormant', true, '~AD 750', 'VEI 2?', 'Ojos del Salado', 355130, 'Highest volcano on Earth above sea level.', 'Hosts the highest known lake on Earth at ~6,390 m inside a crater rim.'),
  v('villarrica', 'Villarrica', 'Chile', 'CL', -39.42, -71.93, 2847, 'stratovolcano', 'active', true, '2024', 'VEI 3', 'Villarrica (volcano)', 357120, 'One of South America’s most active volcanoes, famous for a persistent lava lake inside its summit crater.'),
  v('calbuco', 'Calbuco', 'Chile', 'CL', -41.33, -72.618, 2003, 'stratovolcano', 'active', true, '2015', 'VEI 4', 'Calbuco (volcano)', 358020, 'Erupted explosively in April 2015 after 43 years of quiet, sending ash 15 km into the sky.'),
  v('cotopaxi', 'Cotopaxi', 'Ecuador', 'EC', -0.684, -78.436, 5897, 'stratovolcano', 'active', true, '2023', 'VEI 4', 'Cotopaxi', 352050, 'Nearly symmetric glacier-clad cone rising over the Andes just south of Quito.'),
  v('nevado-del-ruiz', 'Nevado del Ruiz', 'Colombia', 'CO', 4.892, -75.322, 5321, 'stratovolcano', 'active', true, '2024', 'VEI 4', 'Nevado del Ruiz', 351020, 'Summit glacier melts during eruptions, triggering devastating lahars like the 1985 Armero tragedy.'),

  // ── Central America & Mexico
  v('fuego', 'Volcán de Fuego', 'Guatemala', 'GT', 14.473, -90.88, 3763, 'stratovolcano', 'active', true, 'Ongoing', 'VEI 4', 'Volcán de Fuego', 342090, 'In near-continuous strombolian activity since the Spanish conquest in 1524.'),
  v('popocatepetl', 'Popocatépetl', 'Mexico', 'MX', 19.023, -98.622, 5426, 'stratovolcano', 'active', true, 'Ongoing', 'VEI 4', 'Popocatépetl', 341090, 'Towering peak visible from Mexico City; its name means “Smoking Mountain” in Nahuatl.'),

  // ── North America (Cascades, Alaska, Aleutians)
  v('st-helens', 'Mount St. Helens', 'United States', 'US', 46.2, -122.18, 2549, 'stratovolcano', 'active', true, '2008', 'VEI 5', 'Mount St. Helens', 321050, 'The 1980 lateral blast stripped 400 m off its summit and triggered the largest recorded landslide.'),
  v('rainier', 'Mount Rainier', 'United States', 'US', 46.853, -121.76, 4392, 'stratovolcano', 'dormant', true, '1894', 'VEI 4', 'Mount Rainier', 321030, 'Crowned by more glacier ice than all other Cascade volcanoes combined, overlooking Seattle.'),
  v('shasta', 'Mount Shasta', 'United States', 'US', 41.409, -122.195, 4322, 'stratovolcano', 'dormant', true, '1250', 'VEI 3', 'Mount Shasta', 323010, 'The largest stratovolcano by volume in the Cascade Range.'),
  v('novarupta', 'Novarupta (Katmai)', 'United States', 'US', 58.265, -155.159, 841, 'caldera', 'dormant', true, '1912', 'VEI 6', 'Novarupta', 312180, 'Site of the largest volcanic eruption of the 20th century, forming the Valley of Ten Thousand Smokes.'),
  v('pavlof', 'Pavlof Volcano', 'United States', 'US', 55.417, -161.894, 2518, 'stratovolcano', 'active', true, '2022', 'VEI 3', 'Pavlof Volcano', 311240, 'One of the most consistently active volcanoes in the Aleutian Arc.'),

  // ── Kamchatka & Kurils
  v('klyuchevskaya', 'Klyuchevskaya Sopka', 'Russia', 'RU', 56.056, 160.642, 4754, 'stratovolcano', 'active', true, '2023', 'VEI 4', 'Klyuchevskaya Sopka', 300260, 'Highest active volcano in Eurasia, erupting frequently along the Kamchatka subduction zone.'),
  v('shiveluch', 'Shiveluch', 'Russia', 'RU', 56.653, 161.36, 3283, 'stratovolcano', 'active', true, '2024', 'VEI 5', 'Shiveluch', 300270, 'Produced one of the biggest ash plumes in Kamchatka in April 2023 (over 20 km high).'),

  // ── Japan
  v('fuji', 'Mount Fuji', 'Japan', 'JP', 35.3606, 138.7274, 3776, 'stratovolcano', 'dormant', true, '1707', 'VEI 5', 'Mount Fuji', 283030, 'Japan’s highest mountain, formed above a rare triple junction of three tectonic plates.'),
  v('sakurajima', 'Sakurajima', 'Japan', 'JP', 31.593, 130.657, 1117, 'stratovolcano', 'active', true, 'Ongoing', 'VEI 5', 'Sakurajima', 282080, 'Erupts hundreds of times a year across the bay from Kagoshima.'),
  v('aso', 'Mount Aso', 'Japan', 'JP', 32.884, 131.104, 1592, 'caldera', 'active', true, '2021', 'VEI 7', 'Mount Aso', 282110, 'Sits inside one of the world’s largest volcanic calderas (25 × 18 km).'),

  // ── Philippines & Mariana Arc
  v('pinatubo', 'Mount Pinatubo', 'Philippines', 'PH', 15.13, 120.35, 1486, 'stratovolcano', 'dormant', true, '1993', 'VEI 6', 'Mount Pinatubo', 273083, 'Its June 1991 eruption injected 20 million tonnes of SO₂ into the stratosphere, cooling Earth by ~0.5 °C.'),
  v('mayon', 'Mayon', 'Philippines', 'PH', 13.257, 123.685, 2463, 'stratovolcano', 'active', true, '2023', 'VEI 4', 'Mayon', 273030, 'Renowned as one of the most symmetric volcanic cones on Earth.'),
  v('taal', 'Taal Volcano', 'Philippines', 'PH', 14.002, 120.993, 311, 'caldera', 'active', true, '2022', 'VEI 6', 'Taal Volcano', 273070, 'A complex caldera lake inside a volcano that holds its own island and crater lake.'),

  // ── Indonesia (Sunda Arc)
  v('krakatoa', 'Krakatoa (Anak Krakatau)', 'Indonesia', 'ID', -6.102, 105.423, 813, 'caldera', 'active', true, '2023', 'VEI 6', 'Krakatoa', 262000, 'The 1883 cataclysm was heard 4,800 km away and lowered global temperatures.'),
  v('merapi', 'Mount Merapi', 'Indonesia', 'ID', -7.54, 110.446, 2930, 'stratovolcano', 'active', true, 'Ongoing', 'VEI 4', 'Mount Merapi', 263250, 'Most active volcano in Indonesia, producing glowing pyroclastic flows near Yogyakarta.'),
  v('tambora', 'Mount Tambora', 'Indonesia', 'ID', -8.25, 118.0, 2850, 'stratovolcano', 'dormant', true, '1967', 'VEI 7', 'Mount Tambora', 264040, 'The 1815 VEI 7 blast is the largest eruption in recorded history, causing 1816’s “Year Without a Summer”.'),
  v('toba', 'Lake Toba', 'Indonesia', 'ID', 2.68, 98.875, 2157, 'caldera', 'supervolcano', true, '~74,000 BP', 'VEI 8', 'Lake Toba', 261090, 'Site of Earth’s largest known Quaternary eruption (~74,000 years ago), forming a 100 km caldera lake.'),

  // ── SW Pacific, Tonga, New Zealand
  v('rabaul', 'Rabaul Caldera', 'Papua New Guinea', 'PG', -4.271, 152.203, 688, 'caldera', 'active', true, '2014', 'VEI 6', 'Rabaul', 252140, 'Dramatic harbour caldera encircled by Tavurvur and Vulcan cones.'),
  v('hunga-tonga', 'Hunga Tonga–Hunga Haʻapai', 'Tonga', 'TO', -20.55, -175.385, -150, 'submarine', 'active', true, '2022', 'VEI 5–6', 'Hunga Tonga–Hunga Haʻapai', 243040, 'Submarine volcano whose January 2022 blast shot a plume 57 km high — the tallest ever observed.'),
  v('ruapehu', 'Mount Ruapehu', 'New Zealand', 'NZ', -39.281, 175.564, 2797, 'stratovolcano', 'active', true, '2007', 'VEI 3', 'Mount Ruapehu', 241100, 'Highest peak on New Zealand’s North Island, holding an acidic crater lake.'),
  v('taupo', 'Taupō Caldera', 'New Zealand', 'NZ', -38.806, 175.908, 760, 'caldera', 'supervolcano', true, '~AD 232', 'VEI 8', 'Taupō Volcano', 241070, 'Produced the Oruanui supereruption (~26,500 BP) and the enormous AD 232 Hatepe eruption.'),

  // ── Mid-Plate Hotspots & Other Great Volcanic Belts
  v('kilauea', 'Kīlauea', 'United States (Hawaii)', 'US', 19.421, -155.287, 1222, 'shield', 'active', false, 'Ongoing', 'VEI 4', 'Kīlauea', 332010, 'One of the world’s most active shield volcanoes, fed by the Pacific mantle hotspot.'),
  v('mauna-loa', 'Mauna Loa', 'United States (Hawaii)', 'US', 19.475, -155.608, 4169, 'shield', 'active', false, '2022', 'VEI 2', 'Mauna Loa', 332020, 'Largest active volcano on Earth by volume (~75,000 km³); rises ~10 km from the Pacific seabed.'),
  v('yellowstone', 'Yellowstone Caldera', 'United States', 'US', 44.43, -110.67, 2805, 'caldera', 'supervolcano', false, '~70,000 BP', 'VEI 8', 'Yellowstone Caldera', 325010, 'Huge continental hotspot caldera (~55 × 72 km) powering over half of the world’s geysers.'),
  v('eyjafjallajokull', 'Eyjafjallajökull', 'Iceland', 'IS', 63.633, -19.622, 1651, 'stratovolcano', 'dormant', false, '2010', 'VEI 4', 'Eyjafjallajökull', 372020, 'Ice-capped rift volcano whose 2010 ash cloud halted European aviation for days.'),
  v('etna', 'Mount Etna', 'Italy', 'IT', 37.751, 14.993, 3357, 'stratovolcano', 'active', false, 'Ongoing', 'VEI 5', 'Mount Etna', 211060, 'Europe’s highest and most active volcano, documented for over 2,700 years.'),
  v('vesuvius', 'Mount Vesuvius', 'Italy', 'IT', 40.821, 14.426, 1281, 'stratovolcano', 'dormant', false, '1944', 'VEI 5', 'Mount Vesuvius', 211020, 'Buried Pompeii and Herculaneum in AD 79 beneath ash and pyroclastic flows.'),
  v('stromboli', 'Stromboli', 'Italy', 'IT', 38.789, 15.213, 924, 'stratovolcano', 'active', false, 'Ongoing', 'VEI 3', 'Stromboli', 211040, 'Known as the “Lighthouse of the Mediterranean” for its continuous glowing night bursts.'),
  v('santorini', 'Santorini (Thera)', 'Greece', 'GR', 36.404, 25.396, 367, 'caldera', 'dormant', false, '1950', 'VEI 7', 'Santorini', 212040, 'Its Bronze Age Minoan eruption collapsed the island into a sea-filled caldera.'),
  v('teide', 'Mount Teide', 'Spain (Canary Is.)', 'ES', 28.272, -16.642, 3715, 'stratovolcano', 'dormant', false, '1909', 'VEI 4', 'Teide', 383030, 'Highest point in Spain; measured from the Atlantic floor it stands ~7,500 m tall.'),
  v('erta-ale', 'Erta Ale', 'Ethiopia', 'ET', 13.6, 40.67, 613, 'shield', 'active', false, 'Ongoing', 'VEI 1', 'Erta Ale', 221080, 'Sits in the Afar Depression along the East African Rift with a rarely seen lava lake.'),
  v('nyiragongo', 'Mount Nyiragongo', 'DR Congo', 'CD', -1.52, 29.25, 3470, 'stratovolcano', 'active', false, '2021', 'VEI 3', 'Mount Nyiragongo', 223030, 'Famous for extremely fluid lava streams that race downhill faster than 60 km/h.'),
  v('kilimanjaro', 'Mount Kilimanjaro', 'Tanzania', 'TZ', -3.0674, 37.3556, 5895, 'stratovolcano', 'dormant', false, '~360,000 BP', 'VEI 3?', 'Mount Kilimanjaro', 222150, 'Highest mountain in Africa — a massive triple-coned stratovolcano off the East African Rift.'),
  v('piton-fournaise', 'Piton de la Fournaise', 'France (Réunion)', 'RE', -21.244, 55.708, 2632, 'shield', 'active', false, '2023', 'VEI 2', 'Piton de la Fournaise', 233020, 'Indian Ocean hotspot shield volcano that erupts almost every year.'),
  v('pelee', 'Mount Pelée', 'Martinique', 'MQ', 14.809, -61.165, 1397, 'stratovolcano', 'dormant', false, '1932', 'VEI 4', 'Mount Pelée', 360120, 'Destroyed Saint-Pierre in minutes during the 1902 pyroclastic surge.'),
  v('erebus', 'Mount Erebus', 'Antarctica', 'AQ', -77.53, 167.17, 3794, 'stratovolcano', 'active', true, 'Ongoing', 'VEI 3?', 'Mount Erebus', 390020, 'The southernmost active volcano on Earth, holding a glowing lava lake amid Antarctic ice.'),
];

export const volcanoById = (id: string): Volcano | undefined => VOLCANOES.find((x) => x.id === id);

const p = (...coords: number[]): LatLon[] => {
  const out: LatLon[] = [];
  for (let i = 0; i < coords.length; i += 2) out.push({ lat: coords[i]!, lon: coords[i + 1]! });
  return out;
};

/** The ~40,000 km Pacific Ring of Fire horseshoe, plus secondary volcanic arcs. */
export interface VolcanicBelt {
  id: string;
  name: string;
  primary: boolean;
  color: [number, number, number];
  points: LatLon[];
}

export const VOLCANIC_BELTS: readonly VolcanicBelt[] = [
  {
    id: 'ring-of-fire',
    name: 'Pacific Ring of Fire',
    primary: true,
    color: [1.0, 0.16, 0.04],
    // Southern Chile -> Andes -> Central America -> Mexico -> Cascades -> Alaska -> Aleutians -> Kamchatka -> Japan -> Philippines -> Indonesia -> PNG -> Tonga -> New Zealand
    points: p(
      -54.5, -69.5,
      -46.0, -73.0,
      -39.4, -71.9,
      -33.0, -70.5,
      -26.0, -68.8,
      -18.0, -69.5,
      -12.0, -76.0,
      -1.0, -78.4,
      5.0, -75.4,
      10.0, -84.0,
      14.5, -90.9,
      19.0, -98.6,
      21.5, -104.8,
      32.5, -116.5,
      40.5, -122.0,
      46.2, -122.2,
      50.5, -125.0,
      57.0, -135.5,
      60.5, -148.0,
      58.3, -155.2,
      55.0, -162.5,
      52.8, -170.0,
      51.8, 179.0,
      53.2, 169.0,
      56.1, 160.6,
      51.0, 156.5,
      45.0, 148.0,
      39.0, 141.0,
      35.4, 138.7,
      31.6, 130.7,
      25.0, 121.8,
      15.1, 120.4,
      10.0, 125.0,
      4.5, 126.0,
      -1.0, 127.0,
      -7.8, 118.0,
      -7.5, 110.4,
      -6.1, 105.4,
      -1.5, 100.5,
      4.0, 96.5,
    ),
  },
  {
    id: 'melanesia-nz',
    name: 'Southwest Pacific Arc (Indonesia → New Zealand)',
    primary: true,
    color: [1.0, 0.42, 0.12],
    points: p(
      -7.8, 118.0,
      -6.5, 129.0,
      -4.3, 152.2,
      -8.0, 159.0,
      -15.5, 167.2,
      -19.5, 178.0,
      -20.6, -175.4,
      -28.5, -177.2,
      -37.5, 177.2,
      -39.3, 175.6,
      -45.5, 168.0,
    ),
  },
  {
    id: 'mediterranean-alpide',
    name: 'Mediterranean–Alpide Volcanic Belt',
    primary: false,
    color: [1.0, 0.62, 0.18],
    points: p(
      36.5, -8.5,
      38.5, 14.8,
      37.7, 15.0,
      36.4, 25.4,
      38.5, 34.5,
      39.7, 44.3,
      35.9, 52.1,
      28.5, 65.0,
      16.0, 94.0,
      4.0, 96.5,
    ),
  },
  {
    id: 'east-african-rift',
    name: 'East African Rift Zone',
    primary: false,
    color: [0.98, 0.52, 0.25],
    points: p(
      14.5, 40.0,
      9.0, 39.5,
      -1.0, 36.5,
      -3.1, 37.3,
      -8.5, 33.8,
      -14.5, 35.2,
    ),
  },
  {
    id: 'mid-atlantic-ridge',
    name: 'Mid-Atlantic Ridge',
    primary: false,
    color: [0.95, 0.35, 0.25],
    points: p(
      66.5, -17.0,
      63.6, -19.6,
      53.0, -35.0,
      38.5, -28.5,
      24.0, -45.0,
      8.0, -39.0,
      -8.0, -14.0,
      -26.0, -14.0,
      -42.0, -16.0,
    ),
  },
];

const toRad = Math.PI / 180;
function gcKm(a: LatLon, b: LatLon): number {
  const dLat = (b.lat - a.lat) * toRad;
  const dLon = (b.lon - a.lon) * toRad;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * toRad) * Math.cos(b.lat * toRad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(s)));
}

export function ringOfFireLengthKm(): number {
  let total = 0;
  for (const belt of VOLCANIC_BELTS) {
    if (!belt.primary) continue;
    for (let i = 1; i < belt.points.length; i++) total += gcKm(belt.points[i - 1]!, belt.points[i]!);
  }
  return Math.round(total);
}

export function volcanoesInRingOfFire(): Volcano[] {
  return VOLCANOES.filter((x) => x.ringOfFire);
}
