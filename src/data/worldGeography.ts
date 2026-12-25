import type { ExternalLink, GeoFeature, LatLon } from '../types/earth';
import { PLACES } from './places.ts';

const wiki = (slug: string): ExternalLink => ({ label: 'Wikipedia', url: `https://en.wikipedia.org/wiki/${encodeURIComponent(slug.replace(/ /g, '_'))}`, kind: 'info' });
const cam = (label: string, url: string): ExternalLink => ({ label, url, kind: 'webcam' });
type Extra = Partial<Pick<GeoFeature, 'wildlife' | 'food' | 'links' | 'elevationM'>>;

const pk = (id: string, name: string, country: string, cc: string, lat: number, lon: number, elevationM: number, facts: string[], x: Extra = {}, slug = name): GeoFeature =>
  ({ id, kind: 'peak', name, country, cc, lat, lon, elevationM, facts, ...x, links: [...(x.links ?? []), wiki(slug)] });
export const PEAKS: GeoFeature[] = [
  pk('everest', 'Mount Everest', 'Nepal / China', 'NP', 27.9881, 86.925, 8849, ['Highest point above sea level: 8,848.86 m in the 2020 Nepal–China survey.', 'First confirmed ascent by Edmund Hillary and Tenzing Norgay on 29 May 1953.', 'Air pressure at the summit is about a third of that at sea level.'],
    { wildlife: ['Himalayan jumping spider', 'Bar-headed goose overhead', 'Snow leopard on lower slopes'], food: ['Dal bhat', 'Sherpa stew', 'Tsampa'], links: [cam('360° Panomax — Himalayas', 'https://himalayas.panomax.com')] }),
  pk('k2', 'K2', 'Pakistan / China', 'PK', 35.8808, 76.5155, 8611, ['Second-highest mountain on Earth.', 'First climbed in winter in January 2021, by a Nepali team.']),
  pk('mont-blanc', 'Mont Blanc', 'France / Italy', 'FR', 45.8326, 6.8652, 4806, ['Highest summit of the Alps; its ice cap makes the exact height vary.', 'First climbed on 8 August 1786 by Jacques Balmat and Michel Paccard.'],
    { wildlife: ['Alpine ibex', 'Chamois', 'Bearded vulture'], food: ['Fondue savoyarde', 'Tartiflette', 'Polenta concia'], links: [cam('360° Panomax — Courmayeur / Youla', 'https://courmayeur-youla.panomax.com')] }),
  pk('matterhorn', 'Matterhorn', 'Switzerland / Italy', 'CH', 45.9763, 7.6586, 4478, ['First climbed on 14 July 1865 by Edward Whymper’s party.']),
  pk('dachstein', 'Hoher Dachstein', 'Austria', 'AT', 47.4753, 13.6064, 2995, ['Highest peak of Styria and Upper Austria.', 'Part of a World Heritage landscape with Hallstatt.'],
    { wildlife: ['Chamois', 'Alpine marmot', 'Golden eagle'], food: ['Kaiserschmarrn', 'Steirerkas'], links: [cam('360° Panomax — Gosau am Dachstein (valley, 740 m)', 'https://www.salzkammergut.at/en/oesterreich-webcam/detail/430026581/dachstein-mountain-appartements-webcam.html?type=2026')] }),
  pk('zugspitze', 'Zugspitze', 'Germany / Austria', 'DE', 47.4211, 10.9853, 2962, ['Highest mountain in Germany.', 'Reached by cog railway and cable cars.'],
    { wildlife: ['Alpine chough', 'Chamois', 'Rock ptarmigan'], food: ['Käsespätzle', 'Weißwurst'], links: [cam('360° summit panorama (Zugspitze webcams)', 'https://zugspitze.de/en/live-info/zugspitze/webcams-zugspitze')] }),
  pk('grossglockner', 'Großglockner', 'Austria', 'AT', 47.0742, 12.6942, 3798, ['Highest mountain in Austria.', 'The Pasterze glacier below it is shrinking quickly.'], {}, 'Grossglockner'),
  pk('elbrus', 'Mount Elbrus', 'Russia', 'RU', 43.3499, 42.4453, 5642, ['A dormant volcano, usually counted as the highest peak of Europe.']),
  pk('olympus', 'Mount Olympus', 'Greece', 'GR', 40.0859, 22.3583, 2918, ['Home of the gods in Greek mythology.']),
  pk('etna', 'Mount Etna', 'Italy', 'IT', 37.751, 14.9934, 3350, ['One of the world’s most active volcanoes; its height changes with eruptions.']),
  pk('kilimanjaro', 'Kilimanjaro', 'Tanzania', 'TZ', -3.0674, 37.3556, 5895, ['Highest mountain in Africa and the tallest free-standing volcano above its base on land.'], { wildlife: ['Blue monkeys', 'Colobus monkeys', 'Elephants near the foothills'], food: ['Ugali', 'Mtori'] }, 'Mount Kilimanjaro'),
  pk('mount-kenya', 'Mount Kenya', 'Kenya', 'KE', -0.1521, 37.3084, 5199, ['An ancient volcano with small glaciers almost on the equator.']),
  pk('table-mountain', 'Table Mountain', 'South Africa', 'ZA', -33.9628, 18.4098, 1085, ['Its cloud “tablecloth” forms when the south-easter blows.'], { wildlife: ['Rock hyrax', 'Table Mountain ghost frog'] }),
  pk('denali', 'Denali', 'United States', 'US', 63.0692, -151.007, 6190, ['Highest mountain in North America.', 'Rises about 5,500 m from its base.'], { wildlife: ['Dall sheep', 'Grizzly bear', 'Caribou'] }),
  pk('mount-rainier', 'Mount Rainier', 'United States', 'US', 46.8523, -121.7603, 4392, ['The most glaciated peak in the contiguous United States.']),
  pk('mauna-kea', 'Mauna Kea', 'United States', 'US', 19.8207, -155.4681, 4207, ['More than 10,000 m tall measured from its base on the sea floor.', 'Its summit hosts major astronomical observatories.']),
  pk('popocatepetl', 'Popocatépetl', 'Mexico', 'MX', 19.0225, -98.6278, 5400, ['Active volcano visible from Mexico City; its name means “smoking mountain” in Nahuatl.']),
  pk('chimborazo', 'Chimborazo', 'Ecuador', 'EC', -1.4693, -78.8169, 6263, ['Because of the equatorial bulge its summit is the farthest point from Earth’s centre.']),
  pk('aconcagua', 'Aconcagua', 'Argentina', 'AR', -32.6532, -70.0109, 6961, ['Highest mountain outside Asia.'], { wildlife: ['Andean condor', 'Guanaco'], food: ['Asado', 'Empanadas mendocinas'] }),
  pk('fitz-roy', 'Fitz Roy', 'Argentina / Chile', 'AR', -49.2712, -73.0432, 3405, ['Also called Chaltén, “smoking mountain”, after the clouds at its summit.'], {}, 'Fitz Roy'),
  pk('fuji', 'Mount Fuji', 'Japan', 'JP', 35.3606, 138.7274, 3776, ['Highest mountain in Japan; it last erupted in 1707–08.'], { food: ['Hōtō noodles', 'Fujinomiya yakisoba'] }),
  pk('kinabalu', 'Mount Kinabalu', 'Malaysia', 'MY', 6.075, 116.5586, 4095, ['Highest mountain in Borneo and a World Heritage Site for its plants.'], { wildlife: ['Kinabalu giant red leech', 'Orangutan on lower slopes'] }),
  pk('puncak-jaya', 'Puncak Jaya', 'Indonesia', 'ID', -4.0784, 137.1586, 4884, ['Highest peak between the Himalaya and the Andes.']),
  pk('kosciuszko', 'Mount Kosciuszko', 'Australia', 'AU', -36.4559, 148.2636, 2228, ['Highest mountain on the Australian mainland.']),
  pk('uluru', 'Uluru', 'Australia', 'AU', -25.3444, 131.0369, 863, ['Sandstone monolith sacred to the Anangu, rising 348 m above the plain.', 'Climbing it has been banned since October 2019.']),
  pk('aoraki', 'Aoraki / Mount Cook', 'New Zealand', 'NZ', -43.595, 170.1418, 3724, ['Highest mountain in New Zealand; lost about 10 m of its top in a 1991 rockfall.'], { wildlife: ['Kea', 'Himalayan tahr (introduced)'] }, 'Aoraki / Mount Cook'),
  pk('vinson', 'Mount Vinson', 'Antarctica', 'AQ', -78.5254, -85.6171, 4892, ['Highest mountain in Antarctica, first climbed in December 1966.', 'Expeditions usually start from Union Glacier.'], {}, 'Vinson Massif'),
  pk('erebus', 'Mount Erebus', 'Antarctica', 'AQ', -77.5297, 167.1533, 3794, ['Southernmost active volcano on Earth, with a long-lived lava lake.']),
];

const path = (s: string): LatLon[] => s.split(' ').map((p) => { const [a = 0, b = 0] = p.split(',').map(Number); return { lat: a, lon: b }; });
/** Paths run source → mouth and are simplified. lat/lon is the label point. */
const rv = (id: string, name: string, country: string, cc: string, p: string, facts: string[], x: Extra = {}, slug = name): GeoFeature => {
  const line = path(p), mid = line[Math.floor(line.length / 2)]!;
  return { id, kind: 'river', name, country, cc, lat: mid.lat, lon: mid.lon, facts, path: line, ...x, links: [...(x.links ?? []), wiki(slug)] };
};
export const RIVERS: GeoFeature[] = [
  // Europe
  rv('volga', 'Volga', 'Russia', 'RU', '57.25,32.47 56.86,35.9 58.05,38.85 57.63,39.87 56.33,44 55.8,49.1 53.2,50.1 51.53,46 48.7,44.5 46.35,48.04 45.7,47.9', ['Europe’s longest river, about 3,530 km, ending in the Caspian Sea.']),
  rv('danube', 'Danube', 'Ten countries, Germany to the Black Sea', 'AT', '47.95,8.52 48.4,10 49.02,12.1 48.57,13.46 48.43,13.87 48.3,14.29 48.21,16.37 48.14,17.11 47.75,18.1 47.79,18.95 47.5,19.04 46.2,18.95 45.25,19.85 44.82,20.45 44.67,22.4 43.8,23.9 43.85,25.97 44.1,27.3 45.4,28.05 45.2,29.7',
    ['Second-longest river in Europe, about 2,850 km.', 'Flows through or along ten countries, more than any other river.'], { wildlife: ['Beluga sturgeon', 'White pelicans in the delta', 'Eurasian beaver'], food: ['Halászlé (fisherman’s soup)'], links: [cam('360° Panomax — Schlögen loop', 'https://panomax.com/schloegen'), cam('360° Panomax — Hainburg', 'https://panomax.com/hainburg')] }),
  rv('dnieper', 'Dnieper', 'Russia, Belarus & Ukraine', 'UA', '55.87,33.72 54.78,32.05 53.9,30.33 52.0,30.6 50.45,30.52 49.44,32.06 48.47,35.05 47.84,35.14 47.5,34.4 46.63,32.62 46.5,32.28', ['About 2,200 km long, draining south into the Black Sea.'], {}, 'Dnieper'),
  rv('rhine', 'Rhine', 'Switzerland to the Netherlands', 'DE', '46.63,8.67 47.5,9.6 47.65,8.6 47.56,7.59 48.57,7.8 49.49,8.45 50,8.27 50.36,7.6 50.94,6.96 51.84,5.9 51.9,4.3', ['About 1,230 km long and one of the busiest waterways in the world.']),
  rv('loire', 'Loire', 'France', 'FR', '44.84,4.22 45.4,4.1 46.55,3.7 47.0,3.16 47.65,2.6 47.9,1.9 47.58,1.33 47.39,0.68 47.47,-0.55 47.22,-1.55 47.28,-2.2', ['France’s longest river, about 1,006 km, flowing west to the Atlantic.'], {}, 'Loire'),
  rv('thames', 'Thames', 'United Kingdom', 'GB', '51.69,-2.03 51.75,-1.26 51.45,-0.97 51.48,-0.6 51.5,-0.12 51.48,0.5', ['About 346 km long; declared biologically dead in 1957, it now supports many fish species and seals.'], {}, 'River Thames'),
  // Africa
  rv('nile', 'Nile', 'Eleven basin countries', 'EG', '0.42,33.2 2.28,31.4 4.85,31.6 9.5,30.9 15.62,32.5 17.7,33.97 19.5,33.3 19.2,30.5 21.8,31.3 24.09,32.9 25.7,32.64 26.2,32 27.2,31.2 30.05,31.23 31.45,30.36', ['Usually given as about 6,650 km long, rivalling the Amazon for the title of longest river.'], { wildlife: ['Nile crocodile', 'Hippopotamus', 'Nile perch'], food: ['Ful medames', 'Sayadieh fish and rice'] }),
  rv('congo', 'Congo', 'DR Congo / Congo', 'CD', '-11.6,27 -8,26.8 -2.95,25.93 0.52,25.2 2.2,22.5 1.2,19.8 -1.5,17 -4.3,15.3 -5.82,13.45 -6.07,12.4', ['The deepest measured river, over 220 m, and second only to the Amazon in discharge.', 'Crosses the equator twice.'], {}, 'Congo River'),
  rv('niger', 'Niger', 'Guinea to Nigeria', 'NG', '9.08,-10.72 11.4,-9.2 12.6,-8 14.5,-4.2 16.65,-3 16.95,-0.6 16.27,-0.05 13.5,2.1 10.9,4.8 7.8,6.75 5.3,6.5 4.35,6', ['Makes a great bend to the edge of the Sahara before turning south to the Gulf of Guinea.'], {}, 'Niger River'),
  rv('zambezi', 'Zambezi', 'Zambia to Mozambique', 'ZM', '-11.37,24.3 -14.4,23.2 -17.5,24.3 -17.92,25.86 -16.52,28.76 -15.6,30.4 -15.6,32.7 -16.16,33.59 -17.8,35.4 -18.8,36.3', ['Drops 108 m at Victoria Falls, Mosi-oa-Tunya.']),
  rv('orange', 'Orange', 'Lesotho to South Africa / Namibia', 'ZA', '-29.4,29.3 -29.8,27.0 -29.6,24.8 -29.1,23.5 -28.45,21.25 -28.75,19.5 -28.63,16.45', ['Longest river in South Africa, about 2,430 km, flowing west to the Atlantic.'], {}, 'Orange River'),
  rv('limpopo', 'Limpopo', 'South Africa to Mozambique', 'MZ', '-25.7,27.5 -24.1,26.8 -22.2,29.4 -22.4,31.2 -23.7,32.5 -25.2,33.5', ['Flows in a great northward arc into the Indian Ocean.'], {}, 'Limpopo River'),
  // South America
  rv('amazon', 'Amazon', 'Peru to Brazil', 'BR', '-15.5,-71.7 -12,-73.9 -8.5,-74.3 -4.45,-73.5 -3.75,-73.2 -4.2,-69.9 -3.35,-64.7 -3.13,-59.9 -2.4,-54.7 -1.5,-52 0,-50', ['Carries about a fifth of all river water reaching the oceans.', 'About 6,400 km long.'], { wildlife: ['Pink river dolphin', 'Giant otter', 'Green anaconda'], food: ['Tacacá', 'Pirarucu', 'Açaí'] }, 'Amazon River'),
  rv('parana', 'Paraná', 'Brazil to Argentina', 'AR', '-20.1,-51 -22.8,-53.2 -25.6,-54.6 -27.4,-55.9 -27.45,-58.85 -31.7,-60.5 -32.95,-60.6 -34.2,-58.4', ['Second-longest river of South America; powers the Itaipu dam.'], {}, 'Paraná River'),
  rv('orinoco', 'Orinoco', 'Venezuela / Colombia', 'VE', '2.3,-63.4 3.2,-66.0 4.5,-67.8 6.2,-67.5 7.65,-66.2 8.15,-63.5 8.55,-61.6 8.9,-60.5', ['About 2,250 km long, draining north-east into the Atlantic via a vast delta.'], {}, 'Orinoco'),
  rv('sao-francisco', 'São Francisco', 'Brazil', 'BR', '-20.2,-46.4 -18.3,-45.2 -15.5,-44.4 -13.2,-43.4 -10.5,-42.5 -9.4,-40.5 -9.4,-38.2 -10.5,-36.4', ['About 2,914 km long, running north across the Brazilian highlands before turning east to the Atlantic.'], {}, 'São Francisco River'),
  // North America
  rv('mississippi', 'Mississippi', 'United States', 'US', '47.24,-95.21 44.98,-93.26 43.05,-91.15 41.5,-90.6 38.63,-90.19 37,-89.15 35.15,-90.07 32.3,-90.9 30.45,-91.2 29.95,-90.06 29.1,-89.25', ['About 3,770 km long; its basin covers around 40 % of the contiguous US.'], { food: ['Gumbo', 'Catfish po’ boy'], wildlife: ['American alligator', 'Paddlefish'] }, 'Mississippi River'),
  rv('missouri', 'Missouri', 'United States', 'US', '45.93,-111.5 47.5,-111.3 48.0,-106.5 47.9,-103.5 46.8,-100.8 44.4,-100.3 42.5,-96.4 39.1,-94.58 38.82,-90.12', ['North America’s longest river, about 3,767 km, meeting the Mississippi near St. Louis.'], {}, 'Missouri River'),
  rv('mackenzie', 'Mackenzie', 'Canada', 'CA', '61.35,-117.7 61.9,-121.3 63.1,-123.3 65.28,-126.8 66.25,-128.6 67.46,-133.7 68.9,-135.8', ['Canada’s longest river system, draining north into the Arctic Beaufort Sea.'], {}, 'Mackenzie River'),
  rv('yukon', 'Yukon', 'Canada / United States', 'CA', '59.6,-134 60.72,-135.05 64.06,-139.43 66.56,-145.25 65.17,-152.08 62,-160 62.6,-164.8', ['About 3,190 km long; route of the Klondike gold rush.'], {}, 'Yukon River'),
  rv('st-lawrence', 'St. Lawrence', 'Canada / United States', 'CA', '44.1,-76.5 44.7,-75.5 45.5,-73.55 46.81,-71.21 47.8,-69.5 49.2,-67.5 49.5,-64.5', ['Drains the Great Lakes north-east to the Gulf of St. Lawrence and Atlantic Ocean.'], {}, 'Saint Lawrence River'),
  rv('colorado', 'Colorado', 'United States / Mexico', 'US', '40.47,-105.83 39.06,-108.55 38.2,-109.9 36.94,-111.48 36.1,-112.1 36.02,-114.74 34.3,-114.15 32.72,-114.72 31.8,-114.8', ['Carved the Grand Canyon; its water is so heavily used that it rarely reaches the sea.'], {}, 'Colorado River'),
  // Asia
  rv('yangtze', 'Yangtze', 'China', 'CN', '33.4,91 30,97.5 26.9,100 26.6,101.7 28.77,104.62 29.56,106.55 30.82,111 30.58,114.3 29.75,116 32.06,118.75 31.8,121.1 31.4,121.9', ['Longest river in Asia, about 6,300 km.', 'The Three Gorges Dam is the world’s largest power station by capacity.']),
  rv('yellow', 'Yellow River', 'China', 'CN', '35,96 34,100.5 36.06,103.8 38.5,106.3 40.7,107.4 40.6,110 37.5,110.6 34.6,110.3 34.8,113.6 36.7,117 37.75,119.2', ['Named for the loess silt it carries.']),
  rv('yenisei', 'Yenisei', 'Mongolia & Russia', 'RU', '51.7,94.4 53.5,91.8 56.0,92.9 58.2,92.5 61.5,90.0 65.8,88.0 69.4,86.2 71.8,83.2', ['One of the largest Arctic-draining rivers in the world, flowing north across Siberia.'], {}, 'Yenisey'),
  rv('ob', 'Ob', 'Russia', 'RU', '52.4,85.0 53.4,83.7 55.0,82.9 58.5,82.0 61.0,76.5 61.0,69.0 63.9,65.2 66.5,66.6 66.8,71.0', ['Major western Siberian river flowing north into the Gulf of Ob and Kara Sea.'], {}, 'Ob (river)'),
  rv('lena', 'Lena', 'Russia', 'RU', '53.9,108.1 57.8,108.1 60.4,120.4 62.03,129.7 63.5,129 66.8,123.4 70.7,127.4 72.4,126.7', ['Freezes for more than half of each year; its delta is among the largest in the Arctic.'], {}, 'Lena River'),
  rv('amur', 'Amur', 'Russia / China', 'RU', '53.3,121.5 52.8,125.0 50.25,127.5 48.0,130.5 47.7,132.5 48.5,135.1 50.5,137.0 53.0,140.7', ['Forms a long stretch of the border between Siberia and northeastern China.'], {}, 'Amur River'),
  rv('mekong', 'Mekong', 'China to Vietnam', 'VN', '33,94.5 28.5,98.8 22,100.8 20.35,100.1 19.9,102.1 17.97,102.6 15.12,105.8 13.5,106 11.56,104.93 10.3,105.9 9.6,106.6', ['One of the richest rivers for freshwater fish species.'], { wildlife: ['Mekong giant catfish', 'Irrawaddy dolphin'] }),
  rv('ganges', 'Ganges', 'India / Bangladesh', 'IN', '30.93,79.08 29.95,78.16 26.45,80.35 25.43,81.88 25.32,83.01 25.6,85.14 24.8,87.93 23.8,89.75 22.6,90.7', ['Sacred river of Hinduism, flowing into the world’s largest delta.'], { wildlife: ['Ganges river dolphin', 'Gharial'] }),
  rv('indus', 'Indus', 'China to Pakistan', 'PK', '31.2,81.7 34.15,77.58 35.7,75 33.9,72.25 31.8,70.9 28.4,69.7 25.4,68.35 24,67.4', ['Cradle of the Indus Valley civilisation, which flourished around 2600–1900 BC.'], {}, 'Indus River'),
  rv('euphrates', 'Euphrates', 'Turkey, Syria & Iraq', 'IQ', '39.6,40.3 38.4,38.9 36.8,38.0 35.9,39.0 35.3,40.2 33.4,43.7 31.0,46.2 30.0,48.5', ['Longest river in Western Asia, joining the Tigris before reaching the Persian Gulf.'], {}, 'Euphrates'),
  // Australia / Oceania
  rv('murray', 'Murray', 'Australia', 'AU', '-36.8,148.2 -36.08,146.92 -36.12,144.75 -34.18,142.16 -34.17,140.75 -34.03,139.67 -35.55,138.88', ['Australia’s longest river, about 2,500 km.'], { wildlife: ['Murray cod', 'Platypus'] }, 'Murray River'),
  rv('darling', 'Darling', 'Australia', 'AU', '-28.8,151.9 -29.5,148.6 -30.1,145.9 -31.5,143.4 -32.4,142.4 -34.11,141.91', ['Major tributary joining the Murray at Wentworth in New South Wales.'], {}, 'Darling River'),
  rv('sepik', 'Sepik', 'Papua New Guinea', 'PG', '-5.0,141.2 -4.2,141.8 -4.0,142.6 -4.15,143.4 -3.95,144.1 -3.86,144.55', ['Longest river on the island of New Guinea, meandering freely across vast floodplains.'], {}, 'Sepik'),
  rv('waikato', 'Waikato', 'New Zealand', 'NZ', '-39.15,175.65 -38.68,176.07 -38.28,175.88 -37.79,175.28 -37.39,174.72', ['Longest river in New Zealand, draining Lake Taupō north to the Tasman Sea.'], {}, 'Waikato River'),
];

const wl = (id: string, name: string, country: string, cc: string, lat: number, lon: number, facts: string[], wildlife: string[], slug: string): GeoFeature => ({ id, kind: 'wildlife', name, country, cc, lat, lon, facts, wildlife, links: [wiki(slug)] });
export const WILDLIFE: GeoFeature[] = [
  wl('galapagos', 'Galápagos Islands', 'Ecuador', 'EC', -0.67, -90.55, ['Darwin visited in 1835; its finches and mockingbirds shaped his thinking.'], ['Galápagos giant tortoise', 'Marine iguana', 'Galápagos penguin'], 'Galápagos Islands'),
  wl('serengeti', 'Serengeti', 'Tanzania', 'TZ', -2.33, 34.83, ['Stage of a yearly migration of more than a million wildebeest.'], ['Blue wildebeest', 'Lion', 'Cheetah'], 'Serengeti'),
  wl('okavango', 'Okavango Delta', 'Botswana', 'BW', -19.3, 22.9, ['An inland delta: its water never reaches the sea.'], ['African elephant', 'African wild dog', 'Red lechwe'], 'Okavango Delta'),
  wl('virunga', 'Virunga Mountains', 'DR Congo / Rwanda / Uganda', 'CD', -1.4, 29.5, ['One of only two homes of the mountain gorilla.'], ['Mountain gorilla', 'Golden monkey', 'Okapi in nearby forests'], 'Virunga Mountains'),
  wl('masoala', 'Masoala', 'Madagascar', 'MG', -15.7, 50.2, ['Most of Madagascar’s land animals live nowhere else.'], ['Red ruffed lemur', 'Aye-aye', 'Helmet vanga'], 'Masoala National Park'),
  wl('great-barrier-reef', 'Great Barrier Reef', 'Australia', 'AU', -18.29, 147.7, ['The largest coral reef system, about 2,300 km long.'], ['Green sea turtle', 'Dugong', 'Clownfish'], 'Great Barrier Reef'),
  wl('kangaroo-island', 'Kangaroo Island', 'Australia', 'AU', -35.78, 137.2, ['About a third of the island is protected.'], ['Kangaroo Island kangaroo', 'Australian sea lion', 'Koala'], 'Kangaroo Island'),
  wl('tasmania', 'Tasmanian Wilderness', 'Australia', 'AU', -42.6, 146, ['Last refuge of the largest living marsupial carnivore.'], ['Tasmanian devil', 'Platypus', 'Wombat'], 'Tasmanian Wilderness World Heritage Area'),
  wl('fiordland', 'Fiordland', 'New Zealand', 'NZ', -45.4, 167.7, ['Takahē, thought extinct, were rediscovered here in 1948.'], ['Takahē', 'Kea', 'Fiordland penguin'], 'Fiordland National Park'),
  wl('komodo', 'Komodo', 'Indonesia', 'ID', -8.55, 119.45, ['Home of the largest living lizard, up to about 3 m long.'], ['Komodo dragon', 'Manta ray', 'Timor deer'], 'Komodo National Park'),
  wl('borneo', 'Danum Valley', 'Malaysia', 'MY', 4.96, 117.8, ['Undisturbed lowland rainforest in Sabah.'], ['Bornean orangutan', 'Clouded leopard', 'Proboscis monkey'], 'Danum Valley Conservation Area'),
  wl('sundarbans', 'Sundarbans', 'Bangladesh / India', 'BD', 21.95, 89.18, ['The largest mangrove forest in the world.'], ['Bengal tiger', 'Saltwater crocodile', 'Fishing cat'], 'Sundarbans'),
  wl('sichuan', 'Wolong', 'China', 'CN', 31.03, 103.17, ['Bamboo forests with a well-known giant panda research centre.'], ['Giant panda', 'Red panda', 'Golden snub-nosed monkey'], 'Wolong National Nature Reserve'),
  wl('kamchatka', 'Kuril Lake', 'Russia', 'RU', 51.46, 157.1, ['Huge sockeye salmon runs feed a dense population of bears.'], ['Kamchatka brown bear', 'Steller’s sea eagle', 'Sockeye salmon'], 'Kurile Lake'),
  wl('baikal', 'Lake Baikal', 'Russia', 'RU', 53.5, 108, ['The deepest lake, about 1,640 m, holding around a fifth of unfrozen surface fresh water.'], ['Baikal seal', 'Omul', 'Golomyanka'], 'Lake Baikal'),
  wl('svalbard', 'Svalbard', 'Norway', 'SJ', 79, 17, ['Polar bears can be met anywhere on the archipelago.'], ['Polar bear', 'Walrus', 'Svalbard reindeer'], 'Svalbard'),
  wl('bialowieza', 'Białowieża Forest', 'Poland / Belarus', 'PL', 52.75, 23.9, ['One of the last remnants of Europe’s primeval lowland forest.'], ['European bison', 'Eurasian lynx', 'White-backed woodpecker'], 'Białowieża Forest'),
  wl('donana', 'Doñana', 'Spain', 'ES', 37, -6.45, ['Wetland crossroads for birds moving between Europe and Africa.'], ['Iberian lynx', 'Greater flamingo', 'Spanish imperial eagle'], 'Doñana National Park'),
  wl('churchill', 'Churchill', 'Canada', 'CA', 58.77, -94.17, ['Polar bears gather each autumn waiting for Hudson Bay to freeze.'], ['Polar bear', 'Beluga whale', 'Snowy owl'], 'Churchill, Manitoba'),
  wl('yellowstone', 'Yellowstone', 'United States', 'US', 44.6, -110.5, ['Wolves were reintroduced in 1995.'], ['Grey wolf', 'American bison', 'Grizzly bear'], 'Yellowstone National Park'),
  wl('monarchs', 'Monarch Butterfly Reserve', 'Mexico', 'MX', 19.6, -100.24, ['Millions of butterflies winter here after flying up to about 4,000 km.'], ['Monarch butterfly'], 'Monarch Butterfly Biosphere Reserve'),
  wl('pantanal', 'Pantanal', 'Brazil', 'BR', -17.7, -57.4, ['The world’s largest tropical wetland.'], ['Jaguar', 'Hyacinth macaw', 'Capybara'], 'Pantanal'),
  wl('valdes', 'Península Valdés', 'Argentina', 'AR', -42.5, -63.9, ['Some orcas here beach themselves briefly to catch seal pups.'], ['Southern right whale', 'Southern elephant seal', 'Magellanic penguin'], 'Valdes Peninsula'),
  wl('south-georgia', 'South Georgia', 'South Georgia', 'GS', -54.4, -36.6, ['Its beaches hold some of the largest king penguin colonies.'], ['King penguin', 'Wandering albatross', 'Antarctic fur seal'], 'South Georgia and the South Sandwich Islands'),
  wl('ross-sea', 'Ross Sea — Cape Crozier', 'Antarctica', 'AQ', -77.52, 169.4, ['The emperor penguin colony visited in the winter of 1911, as told in “The Worst Journey in the World”.'], ['Emperor penguin', 'Adélie penguin', 'Weddell seal'], 'Cape Crozier'),
];

export const GEO_FEATURES: GeoFeature[] = [...PLACES, ...PEAKS, ...RIVERS, ...WILDLIFE];
const BY_KEY = new Map(GEO_FEATURES.map((f) => [`${f.kind}:${f.id}`, f]));
export const geoFeature = (kind: string, id: string): GeoFeature | undefined => BY_KEY.get(`${kind}:${id}`);
