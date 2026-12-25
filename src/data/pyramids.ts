import type { ExternalLink, LatLon } from '../types/earth';
export interface Pyramid extends LatLon { id: string; name: string; country: string; cc: string; heightM: number | null; built: string; facts: string[]; links: ExternalLink[] }
const p = (id: string, name: string, country: string, cc: string, lat: number, lon: number, heightM: number | null, built: string, slug: string, ...facts: string[]): Pyramid =>
  ({ id, name, country, cc, lat, lon, heightM, built, facts, links: [{ label: 'Wikipedia', url: `https://en.wikipedia.org/wiki/${encodeURIComponent(slug.replace(/ /g, '_'))}`, kind: 'info' }] });
/** heightM is the present or commonly quoted height, null when not given. */
export const PYRAMIDS: Pyramid[] = [
  p('giza', 'Great Pyramid of Giza', 'Egypt', 'EG', 29.9792, 31.1342, 138.5, 'About 2560 BC, for Khufu', 'Great Pyramid of Giza', 'Originally about 146.6 m high and the tallest human-made structure for some 3,800 years.', 'Its sides line up with true north to within a small fraction of a degree.'),
  p('djoser', 'Step Pyramid of Djoser', 'Egypt', 'EG', 29.8713, 31.2164, 62, 'About 2670–2650 BC', 'Pyramid of Djoser', 'The oldest of Egypt’s large stone pyramids, credited to Imhotep.'),
  p('bent', 'Bent Pyramid', 'Egypt', 'EG', 29.7903, 31.2094, 104.7, 'About 2600 BC, for Sneferu', 'Bent Pyramid', 'Its slope changes from about 54° to 43° partway up.'),
  p('red', 'Red Pyramid', 'Egypt', 'EG', 29.8086, 31.2061, 105, 'About 2590 BC, for Sneferu', 'Red Pyramid', 'Egypt’s first successful smooth-sided pyramid.'),
  p('meroe', 'Pyramids of Meroë', 'Sudan', 'SD', 16.9383, 33.7492, 30, 'About 300 BC – AD 350', 'Meroë', 'Steep royal tombs of the Kingdom of Kush. Sudan has more pyramids than Egypt.'),
  p('teotihuacan', 'Pyramid of the Sun', 'Mexico', 'MX', 19.6925, -98.8438, 65.5, 'About AD 200', 'Pyramid of the Sun', 'The largest building of Teotihuacan.'),
  p('cholula', 'Great Pyramid of Cholula', 'Mexico', 'MX', 19.0575, -98.3019, 55, '3rd century BC – 9th century AD', 'Great Pyramid of Cholula', 'The largest pyramid by volume; it now looks like a hill with a church on top.'),
  p('chichen-itza', 'El Castillo, Chichén Itzá', 'Mexico', 'MX', 20.6829, -88.5686, 30, '8th–12th century', 'El Castillo, Chichen Itza', 'Near the equinoxes, shadows form a serpent on the northern stairway.'),
  p('uxmal', 'Pyramid of the Magician', 'Mexico', 'MX', 20.3598, -89.7714, 35, '6th–10th century', 'Pyramid of the Magician', 'Unusual for its rounded, nearly oval base.'),
  p('tikal-iv', 'Tikal Temple IV', 'Guatemala', 'GT', 17.2217, -89.6317, 65, 'About AD 741', 'Tikal Temple IV', 'One of the tallest surviving buildings of the ancient Americas.'),
  p('la-danta', 'La Danta, El Mirador', 'Guatemala', 'GT', 17.755, -89.9204, 72, 'About 300 BC', 'El Mirador', 'One of the most voluminous ancient structures on Earth.'),
  p('caral', 'Caral', 'Peru', 'PE', -10.8932, -77.5204, 18, 'About 2600 BC', 'Caral', 'About as old as the pyramids of Egypt; often called the oldest city centre in the Americas.'),
  p('huaca-del-sol', 'Huaca del Sol', 'Peru', 'PE', -8.1322, -78.9947, 41, 'By about AD 450', 'Huaca del Sol', 'Moche monument of well over 100 million adobe bricks.'),
  p('chogha-zanbil', 'Chogha Zanbil', 'Iran', 'IR', 32.0083, 48.5208, 24.5, 'About 1250 BC', 'Chogha Zanbil', 'Best preserved ziggurat outside Mesopotamia.'),
  p('ur', 'Ziggurat of Ur', 'Iraq', 'IQ', 30.9627, 46.1031, null, '21st century BC', 'Ziggurat of Ur', 'Dedicated to the moon god Nanna; partly restored.'),
  p('cestius', 'Pyramid of Cestius', 'Italy', 'IT', 41.8764, 12.4808, 36.4, 'About 18–12 BC', 'Pyramid of Cestius', 'A Roman magistrate’s tomb, later built into the Aurelian Walls.'),
  p('hellinikon', 'Pyramid of Hellinikon', 'Greece', 'GR', 37.587, 22.671, 3.5, 'Usually dated to the 4th century BC', 'Greek pyramids', 'Small limestone building; its purpose and date are debated.'),
  p('borobudur', 'Borobudur', 'Indonesia', 'ID', -7.6079, 110.2038, 35, 'About AD 780–830', 'Borobudur', 'The largest Buddhist temple in the world, a stepped pyramid with 504 Buddha statues.'),
  p('koh-ker', 'Prasat Thom, Koh Ker', 'Cambodia', 'KH', 13.7833, 104.5372, 36, '10th century', 'Koh Ker', 'A seven-tiered Khmer pyramid from a short-lived capital.'),
  p('goguryeo', 'Tomb of the General', 'China', 'CN', 41.157, 126.227, 13, 'About the 5th century', 'Tomb of the General', 'A stepped stone tomb of the Goguryeo kingdom, near Ji’an.'),
  p('xian-qin', 'Mausoleum of Qin Shi Huang', 'China', 'CN', 34.3813, 109.2531, 76, '246–208 BC', 'Mausoleum of the First Qin Emperor', 'A truncated earth pyramid guarded by the Terracotta Army.'),
  p('gunung-padang', 'Gunung Padang', 'Indonesia', 'ID', -6.9947, 107.0564, null, 'Terraces usually dated to about 2,000 years ago', 'Gunung Padang', 'A 2023 paper claiming a far older buried pyramid was retracted in 2024.'),
  p('azores-madalena', 'Pyramids of the Azores (Madalena & Ponta Delgada)', 'Portugal', 'PT', 38.5333, -28.5167, 13, 'Pre-Portuguese megalithic / 17th century debate', 'Azores', 'Stepped volcanic basalt pyramids near Madalena on Pico Island orient directly toward the summer solstice.', 'In 2013, sonar scans between São Miguel (Ponta Delgada) and Terceira reported an underwater 60 m pyramid-like seamount atop the Azores volcanic plateau.', 'Dozens of stepped stone pyramids and megalithic rock-cut chambers have been surveyed across the Azores archipelago.'),
];
export const pyramidById = (id: string): Pyramid | undefined => PYRAMIDS.find((x) => x.id === id);
