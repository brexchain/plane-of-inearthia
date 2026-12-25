/** Aircraft performance, quest landmarks and badges for GTAiroplane 6. Speeds are typical real-world figures, rounded. */
import type { AircraftId, LatLon, QuestCategory } from '../types/earth';

export interface AircraftSpec {
  id: AircraftId; name: string; role: string; maxKmh: number; minKmh: number; ceilingM: number;
  /** how much faster than real time you travel over the map */
  timeCompression: number;
  /** roll/turn response, 1 = airliner */
  agility: number; sound: 'propeller' | 'jet' | 'rotor' | 'rocket';
}
export const AIRCRAFT: Record<AircraftId, AircraftSpec> = {
  cessna: { id: 'cessna', name: 'Cessna', role: 'Light propeller plane', maxKmh: 230, minKmh: 90, ceilingM: 4300, timeCompression: 1800, agility: 1.5, sound: 'propeller' },
  airliner: { id: 'airliner', name: 'Airliner', role: 'Long-haul jet', maxKmh: 930, minKmh: 260, ceilingM: 13000, timeCompression: 800, agility: 1, sound: 'jet' },
  fighter: { id: 'fighter', name: 'Fighter', role: 'Supersonic jet', maxKmh: 2400, minKmh: 300, ceilingM: 18000, timeCompression: 500, agility: 2.1, sound: 'jet' },
  helicopter: { id: 'helicopter', name: 'Helicopter', role: 'Can hover', maxKmh: 260, minKmh: 0, ceilingM: 6000, timeCompression: 1500, agility: 1.8, sound: 'rotor' },
  shuttle: { id: 'shuttle', name: 'Space Shuttle', role: 'Climbs to orbital height', maxKmh: 28000, minKmh: 1200, ceilingM: 420000, timeCompression: 60, agility: 0.9, sound: 'rocket' },
};

export interface Landmark extends LatLon { id: string; name: string; category: QuestCategory; fact: string }
const l = (category: QuestCategory, id: string, name: string, lat: number, lon: number, fact: string): Landmark => ({ id, name, category, lat, lon, fact });
export const LANDMARKS: readonly Landmark[] = [
  l('polar', 'north-pole', 'North Pole', 90, 0, 'Sea ice floating on an ocean more than 4 km deep.'),
  l('polar', 'south-pole', 'South Pole', -90, 0, 'Home of the Amundsen–Scott Station, on ice about 2.8 km high.'),
  l('polar', 'mcmurdo', 'McMurdo Station', -77.846, 166.676, 'The largest research station in Antarctica.'),
  l('polar', 'vostok', 'Vostok Station', -78.464, 106.837, 'Measured −89.2 °C on 21 July 1983.'),
  l('polar', 'union-glacier', 'Union Glacier', -79.76, -82.87, 'A blue-ice runway used by private Antarctic expeditions.'),
  l('polar', 'svalbard', 'Longyearbyen', 78.22, 15.65, 'Near the Svalbard Global Seed Vault.'),
  l('peaks', 'everest', 'Mount Everest', 27.9881, 86.925, 'The highest summit above sea level: 8,849 m.'),
  l('peaks', 'k2', 'K2', 35.8808, 76.5151, 'The second-highest mountain, 8,611 m.'),
  l('peaks', 'aconcagua', 'Aconcagua', -32.6532, -70.0109, 'Highest mountain outside Asia, 6,961 m.'),
  l('peaks', 'denali', 'Denali', 63.0692, -151.007, 'Highest peak in North America, 6,190 m.'),
  l('peaks', 'kilimanjaro', 'Kilimanjaro', -3.0674, 37.3556, 'Africa’s highest mountain, 5,895 m, is a volcano.'),
  l('peaks', 'elbrus', 'Mount Elbrus', 43.355, 42.4392, 'A dormant volcano in the Caucasus, 5,642 m.'),
  l('peaks', 'mont-blanc', 'Mont Blanc', 45.8326, 6.8652, 'Highest peak of the Alps, about 4,806 m.'),
  l('peaks', 'fuji', 'Mount Fuji', 35.3606, 138.7274, 'Japan’s highest mountain, 3,776 m.'),
  l('peaks', 'vinson', 'Mount Vinson', -78.5254, -85.6171, 'Antarctica’s highest peak, 4,892 m.'),
  l('australia', 'uluru', 'Uluru', -25.3444, 131.0369, 'A sandstone monolith sacred to the Aṉangu people.'),
  l('australia', 'sydney', 'Sydney Opera House', -33.8568, 151.2153, 'Opened in 1973, designed by Jørn Utzon.'),
  l('australia', 'barrier-reef', 'Great Barrier Reef', -18.2871, 147.6992, 'The world’s largest coral reef system.'),
  l('australia', 'perth', 'Perth', -31.9523, 115.8613, 'The capital of Western Australia, on the Swan River.'),
  l('australia', 'coober-pedy', 'Coober Pedy', -29.0135, 134.7544, 'An opal town where many homes are underground.'),
  l('australia', 'hobart', 'Hobart', -42.8821, 147.3272, 'A gateway port for Australia’s Antarctic programme.'),
  l('pyramids', 'giza', 'Pyramids of Giza', 29.9792, 31.1342, 'The Great Pyramid was built for Khufu around 2600 BC.'),
  l('pyramids', 'teotihuacan', 'Teotihuacan', 19.6925, -98.8438, 'The Pyramid of the Sun stands beside the Avenue of the Dead.'),
  l('pyramids', 'chichen-itza', 'Chichén Itzá', 20.6843, -88.5678, 'At the equinoxes a serpent of shadow descends El Castillo.'),
  l('pyramids', 'meroe', 'Pyramids of Meroë', 16.9383, 33.7492, 'Steep Nubian pyramids of the Kingdom of Kush.'),
  l('pyramids', 'tikal', 'Tikal', 17.222, -89.6237, 'Maya temple pyramids rising above the rainforest.'),
  l('pyramids', 'borobudur', 'Borobudur', -7.6079, 110.2038, 'The world’s largest Buddhist temple, a stepped monument.'),
  l('archaeology', 'machu-picchu', 'Machu Picchu', -13.1631, -72.545, 'A 15th-century Inca estate at about 2,430 m.'),
  l('archaeology', 'petra', 'Petra', 30.3285, 35.4444, 'The Nabataean city carved into rose-coloured rock.'),
  l('archaeology', 'stonehenge', 'Stonehenge', 51.1789, -1.8262, 'Aligned with the solstice sunrise and sunset.'),
  l('archaeology', 'gobekli-tepe', 'Göbekli Tepe', 37.2231, 38.9225, 'Carved pillars more than 11,000 years old.'),
  l('archaeology', 'angkor-wat', 'Angkor Wat', 13.4125, 103.867, 'A 12th-century Khmer temple, facing west.'),
  l('archaeology', 'easter-island', 'Easter Island', -27.1212, -109.3664, 'Known for nearly a thousand moai statues.'),
  l('archaeology', 'nazca', 'Nazca Lines', -14.739, -75.13, 'Vast desert drawings best seen from the air.'),
  l('cities', 'vienna', 'Vienna', 48.2082, 16.3738, 'The Danube flows through Austria’s capital.'),
  l('cities', 'tokyo', 'Tokyo', 35.6762, 139.6503, 'Centre of one of the world’s most populous metropolitan areas.'),
  l('cities', 'new-york', 'New York', 40.7128, -74.006, 'Five boroughs around one of the great natural harbours.'),
  l('cities', 'sao-paulo', 'São Paulo', -23.5505, -46.6333, 'Brazil’s most populous city, on a plateau about 760 m high.'),
  l('cities', 'cape-town', 'Cape Town', -33.9249, 18.4241, 'Table Mountain rises 1,085 m above the city.'),
  l('cities', 'singapore', 'Singapore', 1.3521, 103.8198, 'A city-state about 1.4° north of the equator.'),
  l('cities', 'mexico-city', 'Mexico City', 19.4326, -99.1332, 'Built at 2,240 m on a former lake bed.'),
  l('cities', 'punta-arenas', 'Punta Arenas', -53.1638, -70.9171, 'Chile’s departure point for Antarctic flights.'),
  l('continents', 'c-africa', 'Africa · Congo Basin', -0.5, 22, 'The world’s second-largest tropical rainforest.'),
  l('continents', 'c-europe', 'Europe · Baltic plain', 54.5, 25.5, 'Low glacial plains between the Baltic Sea and the Carpathians.'),
  l('continents', 'c-asia', 'Asia · Mongolian steppe', 46.5, 104, 'Mongolia is the most sparsely populated sovereign country.'),
  l('continents', 'c-north-america', 'North America · Great Plains', 44, -101, 'Prairie stretching from Canada to Texas.'),
  l('continents', 'c-south-america', 'South America · Amazon', -4, -62, 'The Amazon carries more water than any other river.'),
  l('continents', 'c-australia', 'Australia · Red Centre', -23.7, 133.88, 'Alice Springs lies close to the middle of the continent.'),
  l('continents', 'c-antarctica', 'Antarctica · Dome C', -75.1, 123.33, 'Concordia Station stands here at about 3,230 m.'),
];

export const QUESTS: Record<QuestCategory, { label: string; color: number }> = {
  polar: { label: 'Polar', color: 0x9fe8ff }, peaks: { label: 'Peaks', color: 0xffffff }, australia: { label: 'Australia', color: 0xff8a3d },
  pyramids: { label: 'Pyramids', color: 0xffd257 }, archaeology: { label: 'Archaeology', color: 0xc99bff }, cities: { label: 'Cities', color: 0x5fb4ff }, continents: { label: 'Continents', color: 0x6df0a1 },
};

export type BadgeId = 'polar-pilot' | 'skyline-climber' | 'outback-flyer' | 'ancient-detective' | 'world-explorer' | 'speed-demon' | 'space-cadet' | 'slow-sightseer' | 'master-aviator';
export interface Badge { id: BadgeId; name: string; hint: string; emoji: string }
export const BADGES: readonly Badge[] = [
  { id: 'polar-pilot', name: 'Polar Pilot', hint: 'Find 3 polar landmarks', emoji: '🧊' },
  { id: 'skyline-climber', name: 'Skyline Climber', hint: 'Fly over 5 great peaks', emoji: '🏔️' },
  { id: 'outback-flyer', name: 'Outback Flyer', hint: 'Find 4 Australian landmarks', emoji: '🦘' },
  { id: 'ancient-detective', name: 'Ancient Detective', hint: 'Find 6 pyramid or archaeology sites', emoji: '🏺' },
  { id: 'world-explorer', name: 'World Explorer', hint: 'Reach all 7 continents', emoji: '🌍' },
  { id: 'speed-demon', name: 'Speed Demon', hint: 'Exceed 2,000 km/h', emoji: '⚡' },
  { id: 'space-cadet', name: 'Space Cadet', hint: 'Climb above 100 km', emoji: '🚀' },
  { id: 'slow-sightseer', name: 'Slow Sightseer', hint: 'Cruise 90 s below 150 km/h', emoji: '🐌' },
  { id: 'master-aviator', name: 'Master Aviator', hint: 'Fly all 5 aircraft and find 30 landmarks', emoji: '🏅' },
];
