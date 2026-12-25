/**
 * The 13 race tracks. Waypoints are real places; each one is a checkpoint. Facts are shown when it is passed.
 * Vehicles run in compressed time: the HUD shows the vehicle's nominal speed and the time-warp factor.
 */
import type { LatLon, TrackId } from '../types/earth';
export type RaceVehicle = 'bus' | 'chariot' | 'buggy' | 'airliner' | 'sunship' | 'jet' | 'snowcat' | 'cessna' | 'pulse' | 'yacht' | 'boat' | 'iss' | 'submarine';
export interface RaceWaypoint extends LatLon { name: string; fact: string; /** metres above (or, for trenches, below) sea level */ altM?: number }
export interface RaceSubRoute {
  id: string; name: string; waypoints: RaceWaypoint[];
  laps?: number;
  /** last waypoint connects back to the first */
  closed?: boolean;
  /** 'gc' great circles (default), 'll' follows parallels/meridians */
  interp?: 'gc' | 'll';
  /** UTC start/end shown in the sky while racing (eclipse tracks) */
  event?: { startMs: number; endMs: number };
  /** one line under the route name */
  note?: string;
}
export interface RaceTrack {
  id: TrackId; name: string; icon: string; blurb: string; vehicle: RaceVehicle; vehicleName: string; color: string;
  /** nominal real-world speed of the vehicle, km/h */
  cruiseKmh: number;
  /** nominal altitude profile, metres */
  altitude: { cruiseM: number; label: string };
  metric: string; subRoutes: RaceSubRoute[];
  /** runs under the disk, along the seabed underside */
  underside?: boolean;
}
const w = (name: string, lat: number, lon: number, fact: string, altM?: number): RaceWaypoint => (altM === undefined ? { name, lat, lon, fact } : { name, lat, lon, fact, altM });
const TROPIC = 23.436, POLAR = 66.564;

/** Sub-solar point at a fixed UTC hour on the 21st of each month: the analemma drawn on the ground. */
function analemma(utcHour: number, places: string[]): RaceWaypoint[] {
  const rad = Math.PI / 180, months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const facts = [
    'The Sun is moving north again after the December solstice, and the southern summer is at its height.',
    'Mid-February has the slowest sundials of the year: they lag clock time by about 14 minutes.',
    'Around 20 March the Sun stands over the equator: day and night are nearly equal everywhere.',
    'In mid-April sundials and clocks agree. That happens only four times a year.',
    'The Sun approaches the Tropic of Cancer. Its noon latitude equals its declination.',
    'June solstice: the Sun is overhead at 23.4° N, its northernmost point.',
    'In late July sundials run about 6.5 minutes behind clock time.',
    'The path drifts back towards the equator. The two loops of the 8 have different sizes because the orbit is elliptical.',
    'Around 22 September the Sun crosses the equator southwards.',
    'Early November has the fastest sundials: about 16 minutes ahead of the clock.',
    'The Sun nears the Tropic of Capricorn.',
    'December solstice: the Sun is overhead at 23.4° S, its southernmost point.',
  ];
  return months.map((m, i) => {
    const d = Date.UTC(2026, i, 21, utcHour) / 86400000 - 10957.5, g = (357.529 + 0.98560028 * d) * rad, q = 280.459 + 0.98564736 * d;
    const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad, e = 23.439 * rad;
    const lat = Math.asin(Math.sin(e) * Math.sin(L)) / rad, ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / rad;
    const eot = ((((q - ra + 180) % 360) + 360) % 360) - 180; // degrees
    return w(`${m} 21${places[i] ? ` · ${places[i]}` : ''}`, lat, (12 - utcHour) * 15 - eot, facts[i]!);
  });
}
/** ISS ground track for one orbit: 51.6° inclination, ~93 min, Earth turning ~23° underneath. */
function issOrbit(nodeLon: number, events: [string, string][]): RaceWaypoint[] {
  const inc = (51.64 * Math.PI) / 180, n = events.length - 1;
  return events.map(([name, fact], i) => {
    const t = (i / n) * 2 * Math.PI, lat = (Math.asin(Math.sin(inc) * Math.sin(t)) * 180) / Math.PI;
    let lon = nodeLon + (Math.atan2(Math.cos(inc) * Math.sin(t), Math.cos(t)) * 180) / Math.PI - (23.3 * i) / n;
    lon = ((((lon + 180) % 360) + 360) % 360) - 180;
    return w(name, lat, lon, fact, 420000);
  });
}

export const RACE_TRACKS: RaceTrack[] = [
  { id: 'tropics-bus', name: 'Tropics Bus Tour', icon: '🚌', blurb: 'Tour bus along the lines where the Sun can stand overhead.', vehicle: 'bus', vehicleName: 'Tour bus', color: '#fbbf24', cruiseKmh: 100, altitude: { cruiseM: 300, label: 'Skyway over land and sea' }, metric: 'km along the parallel', subRoutes: [
    { id: 'cancer', name: 'Tropic of Cancer', closed: true, interp: 'll', waypoints: [
      w('Mazatlán coast', TROPIC, -106.6, 'The Tropic of Cancer meets the Pacific coast of Mexico just north of Mazatlán.'),
      w('Gulf of Mexico', TROPIC, -92, 'The tropic crosses the Gulf between Mexico and Cuba.'),
      w('Bahamas', TROPIC, -75.8, 'The line passes through the Bahamas, near Long Island and the Exumas.'),
      w('Western Sahara', TROPIC, -15.5, 'Africa begins here for the bus: the tropic comes ashore near Dakhla.'),
      w('Southern Algeria', TROPIC, 5.5, 'The tropic crosses the Sahara close to Tamanrasset, near the Hoggar mountains.'),
      w('Lake Nasser', TROPIC, 32.6, 'Eratosthenes used the overhead noon Sun at Syene, today Aswan, to estimate the size of the Earth.'),
      w('Oman', TROPIC, 57, 'The tropic crosses Oman just south of Muscat, near the Hajar mountains.'),
      w('Gujarat', TROPIC, 72, 'The Tropic of Cancer crosses eight Indian states.'),
      w('Taiwan', TROPIC, 120.45, 'Chiayi in Taiwan has marked the tropic with a monument since 1908.'),
      w('North of Hawaiʻi', TROPIC, -160, 'All the main Hawaiian islands lie south of the tropic, so the Sun passes overhead twice a year.')] },
    { id: 'capricorn', name: 'Tropic of Capricorn', closed: true, interp: 'll', waypoints: [
      w('Antofagasta', -TROPIC, -70.4, 'The tropic crosses the Atacama, the driest non-polar desert on Earth.'),
      w('São Paulo State', -TROPIC, -46.6, 'The Tropic of Capricorn runs through the northern edge of the São Paulo metropolitan area.'),
      w('Mid-Atlantic', -TROPIC, -15, 'Halfway between Brazil and Namibia. The Mid-Atlantic Ridge runs below.'),
      w('Namib', -TROPIC, 14.5, 'The tropic enters Africa in Namibia, not far from Walvis Bay.'),
      w('Limpopo', -TROPIC, 29.5, 'Signs beside the N1 road in South Africa mark the tropic.'),
      w('Madagascar', -TROPIC, 43.8, 'The line meets Madagascar close to Toliara.'),
      w('Exmouth Gulf', -TROPIC, 113.8, 'Australia’s Ningaloo Reef lies on the tropic.'),
      w('Rockhampton', -TROPIC, 150.5, 'Rockhampton in Queensland has a Tropic of Capricorn spire.'),
      w('South Pacific', -TROPIC, -149.5, 'Tubuai in French Polynesia lies very close to the line.')] },
    { id: 'equator', name: 'Equator Express', closed: true, interp: 'll', waypoints: [
      w('Quito', 0, -78.45, 'The Mitad del Mundo monument stands about 240 m from the GPS equator.'),
      w('Macapá', 0, -51.07, 'The halfway line of the Zerão stadium in Macapá was laid out on the equator.'),
      w('Null Island', 0, 0, 'At 0° N 0° E there is only sea. A weather buoy, station 13010, was nicknamed "Null Island".'),
      w('Gabon', 0, 10, 'The equator crosses Gabon’s rainforest.'),
      w('Mount Kenya', 0, 37.3, 'Mount Kenya, 5,199 m, has glaciers almost on the equator.'),
      w('Pontianak', 0, 109.33, 'Pontianak in Borneo celebrates the shadowless noon at the equinoxes.'),
      w('Galápagos', 0, -91.35, 'The equator cuts Wolf volcano on Isabela Island.')] } ] },

  { id: 'history-wonders', name: 'History Wonders', icon: '🏛️', blurb: 'Chariot race between ancient and modern wonders.', vehicle: 'chariot', vehicleName: 'Racing chariot', color: '#f59e0b', cruiseKmh: 55, altitude: { cruiseM: 200, label: 'Road level' }, metric: 'km between wonders', subRoutes: [
    { id: 'new7', name: 'New Seven Wonders', waypoints: [
      w('Christ the Redeemer', -22.9519, -43.2105, 'The statue above Rio is 30 m tall without its pedestal and was completed in 1931.'),
      w('Machu Picchu', -13.1631, -72.545, 'The 15th-century Inca citadel sits at about 2,430 m.'),
      w('Chichén Itzá', 20.6843, -88.5678, 'At the equinoxes, shadows form a serpent on the steps of El Castillo.'),
      w('Colosseum', 41.8902, 12.4922, 'Inaugurated in 80 AD, it held roughly 50,000 spectators.'),
      w('Petra', 30.3285, 35.4444, 'The Nabataean capital was carved into rose-red sandstone.'),
      w('Taj Mahal', 27.1751, 78.0421, 'Shah Jahan commissioned it in 1631 in memory of Mumtaz Mahal.'),
      w('Great Wall', 40.4319, 116.5704, 'China’s survey counts 21,196 km of walls from all dynasties.')] },
    { id: 'ancient7', name: 'Seven Ancient Wonders', waypoints: [
      w('Olympia', 37.6379, 21.63, 'Phidias made the seated Zeus of gold and ivory, about 12 m high.'),
      w('Ephesus', 37.9497, 27.3639, 'The Temple of Artemis was rebuilt after an arson attack in 356 BC.'),
      w('Halicarnassus', 37.0379, 27.4241, 'The tomb of Mausolus gave us the word "mausoleum".'),
      w('Rhodes', 36.4511, 28.2278, 'The Colossus stood for only about 54 years before an earthquake toppled it.'),
      w('Alexandria', 31.214, 29.8856, 'The Pharos lighthouse was at least 100 m tall and stood for well over a millennium.'),
      w('Giza', 29.9792, 31.1342, 'The Great Pyramid is the only ancient wonder still standing.'),
      w('Babylon', 32.5421, 44.4209, 'The Hanging Gardens have never been confirmed by archaeology.')] } ] },

  { id: 'pyramid-circuit', name: 'Pyramid Circuit', icon: '🔺', blurb: 'Desert buggies from pyramid to pyramid.', vehicle: 'buggy', vehicleName: 'Desert buggy', color: '#eab308', cruiseKmh: 120, altitude: { cruiseM: 150, label: 'Dune level' }, metric: 'km between pyramids', subRoutes: [
    { id: 'nile', name: 'Nile Pyramids', waypoints: [
      w('Giza', 29.9792, 31.1342, 'The Great Pyramid was originally about 146.6 m tall.'),
      w('Saqqara', 29.8713, 31.2165, 'Djoser’s step pyramid, 27th century BC, is Egypt’s oldest large stone pyramid.'),
      w('Meidum', 29.3885, 31.1571, 'The outer casing of the Meidum pyramid collapsed, leaving a tower-like core.'),
      w('Edfu South', 24.93, 32.84, 'A small step pyramid near Edfu is one of several provincial pyramids.'),
      w('Jebel Barkal', 18.5369, 31.8283, 'Kushite rulers built pyramids beside this sacred mountain.'),
      w('Meroë', 16.9383, 33.7489, 'Around 200 pyramids stand at Meroë. Sudan has more pyramids than Egypt.')] },
    { id: 'world', name: 'Pyramids of the World', waypoints: [
      w('Giza', 29.9792, 31.1342, 'The Great Pyramid was the tallest human structure for about 3,800 years.'),
      w('Rome, Cestius', 41.8764, 12.4809, 'The pyramid of Gaius Cestius was built in about 330 days, says its inscription.'),
      w('Uxmal', 20.3596, -89.7714, 'The Pyramid of the Magician has an unusual oval base.'),
      w('Tikal', 17.222, -89.6237, 'Temple IV at Tikal is about 65 m high.'),
      w('Cholula', 19.0575, -98.3019, 'Cholula has the largest pyramid on Earth by volume.'),
      w('Teotihuacan', 19.6925, -98.8438, 'The Pyramid of the Sun is about 65 m high.')] } ] },

  { id: 'emergency-flights', name: 'Emergency Diversions', icon: '🛬', blurb: 'Fly the routes of famous diversions, and learn how they ended.', vehicle: 'airliner', vehicleName: 'Airliner', color: '#f87171', cruiseKmh: 900, altitude: { cruiseM: 11000, label: 'Cruise 11,000 m' }, metric: 'km flown', subRoutes: [
    { id: 'azores-glide', name: 'Atlantic: Azores Glide 2001', note: 'Air Transat 236', waypoints: [
      w('Toronto', 43.6777, -79.6248, 'Air Transat 236 left for Lisbon on the evening of 23 August 2001.', 170),
      w('Gander', 48.937, -54.568, 'On 11 September 2001, 38 airliners were diverted to Gander.', 11000),
      w('Mid-Atlantic', 45, -38, 'A cracked fuel line began to leak in cruise.', 11900),
      w('Lajes, Azores', 38.762, -27.091, 'The A330 glided about 120 km without engines and landed safely.', 55),
      w('Lisbon', 38.7742, -9.1342, 'The planned destination. All 306 people on board survived.', 110)] },
    { id: 'gimli', name: 'Canada: Gimli Glider 1983', note: 'Air Canada 143', waypoints: [
      w('Montréal', 45.4706, -73.7408, 'The fuel load was computed in pounds instead of kilograms.', 30),
      w('Ottawa', 45.3225, -75.6692, 'The stopover did not reveal the error.', 110),
      w('Red Lake', 51.07, -93.79, 'Both engines failed near Red Lake, at about 12,500 m.', 12500),
      w('Gimli', 50.628, -97.043, 'The crew used a sideslip, a glider technique, to land on a runway turned drag strip.', 220),
      w('Edmonton', 53.3097, -113.5797, 'The original destination. The same aircraft flew until 2008.', 720)] },
    { id: 'ash-cloud', name: 'Asia: Ash Cloud 1982', note: 'British Airways 9', waypoints: [
      w('Kuala Lumpur', 3.1306, 101.549, 'British Airways 9 left Subang for Perth on 24 June 1982.', 27),
      w('Singapore', 1.364, 103.991, 'In 2010 Qantas 32 returned here after an engine failure.', 11000),
      w('Galunggung', -7.25, 108.06, 'Volcanic ash stopped all four engines of the Boeing 747.', 11300),
      w('Jakarta', -6.266, 106.891, 'The engines restarted and the crew landed with a sandblasted windscreen.', 26),
      w('Christmas Island', -10.45, 105.69, 'Today, ash advisory centres warn crews worldwide.', 11000),
      w('Perth', -31.9403, 115.9672, 'The planned destination of the flight.', 20)] } ] },

  { id: 'analemma-africa', name: 'Analemma Africa', icon: '♾️', blurb: 'Chase the Sun’s yearly figure-eight across Africa.', vehicle: 'sunship', vehicleName: 'Solar glider', color: '#fde047', cruiseKmh: 140, altitude: { cruiseM: 8000, label: 'Solar glider 8,000 m' }, metric: 'km of sub-solar path', subRoutes: [
    { id: 'east-10utc', name: '10:00 UTC · Egypt to Zimbabwe', closed: true, laps: 1, interp: 'll', note: 'Where the Sun is overhead at 10:00 UTC, month by month', waypoints: analemma(10, []) },
    { id: 'west-11utc', name: '11:00 UTC · Libya to Namibia', closed: true, laps: 1, interp: 'll', note: 'Where the Sun is overhead at 11:00 UTC, month by month', waypoints: analemma(11, []) } ] },

  { id: 'eclipse-chase', name: 'Eclipse Chase', icon: '🌘', blurb: 'Ride the Moon’s shadow along real paths of totality.', vehicle: 'jet', vehicleName: 'Chase jet', color: '#a78bfa', cruiseKmh: 2200, altitude: { cruiseM: 17000, label: 'Concorde height, 17,000 m' }, metric: 'km of the path of totality', subRoutes: [
    { id: 'na-2024', name: 'North America · 8 April 2024', event: { startMs: Date.UTC(2024, 3, 8, 18, 7), endMs: Date.UTC(2024, 3, 8, 19, 43) }, waypoints: [
      w('Mazatlán', 23.2494, -106.4111, 'Totality reached the Mexican coast at about 18:07 UTC.'),
      w('Nazas', 25.29, -104.12, 'The longest totality, about 4 min 28 s, was near Nazas in Durango.'),
      w('Dallas', 32.7767, -96.797, 'Dallas had nearly 4 minutes of totality.'),
      w('Indianapolis', 39.7684, -86.1581, 'It was the first total eclipse there in more than 800 years.'),
      w('Cleveland', 41.4993, -81.6944, 'Baily’s beads are sunlight shining through valleys on the Moon’s edge.'),
      w('Burlington', 44.4759, -73.2121, 'Clear skies over Vermont drew huge crowds.'),
      w('Houlton', 46.1262, -67.8402, 'Houlton in Maine was the last US town in the path.'),
      w('Gander', 48.9569, -54.6089, 'The shadow left Newfoundland for the Atlantic.')] },
    { id: 'us-2017', name: 'United States · 21 August 2017', event: { startMs: Date.UTC(2017, 7, 21, 17, 16), endMs: Date.UTC(2017, 7, 21, 18, 48) }, waypoints: [
      w('Oregon coast', 44.81, -124.06, 'The umbra came ashore in Oregon at about 17:16 UTC.'),
      w('Madras', 44.6335, -121.1295, 'High desert skies made Madras a favourite viewing site.'),
      w('Idaho Falls', 43.4917, -112.0339, 'During totality the solar corona becomes visible to the naked eye.'),
      w('Casper', 42.8501, -106.3252, 'The centre line passed almost through Casper.'),
      w('Grand Island', 40.9264, -98.342, 'The path of totality crossed the whole of Nebraska.'),
      w('Carbondale', 37.7273, -89.2168, 'Carbondale lay in both the 2017 and the 2024 path.'),
      w('Hopkinsville', 36.8656, -87.4886, 'Greatest eclipse was near Hopkinsville, with about 2 min 40 s of totality.'),
      w('Nashville', 36.1627, -86.7816, 'Nashville was the largest city entirely in the path.'),
      w('Charleston', 32.7765, -79.9311, 'The shadow left the coast near Charleston at about 18:48 UTC.')] },
    { id: 'eu-2026', name: 'Arctic to Spain · 12 August 2026', event: { startMs: Date.UTC(2026, 7, 12, 17, 0), endMs: Date.UTC(2026, 7, 12, 18, 32) }, waypoints: [
      w('Arctic Ocean', 86, 60, 'The path began in northern Siberia and passed close to the North Pole.'),
      w('Scoresbysund', 70.4853, -21.9667, 'East Greenland’s fjords lay under the shadow.'),
      w('West of Iceland', 65.2, -25.2, 'Greatest eclipse was here, with about 2 min 18 s of totality.'),
      w('North Atlantic', 55, -18, 'The shadow raced south across open ocean.'),
      w('A Coruña', 43.3623, -8.4115, 'The first total eclipse on the Spanish mainland in more than a century came ashore in Galicia.'),
      w('Burgos', 42.3439, -3.6969, 'The Sun was already low in the west.'),
      w('Palma', 39.5696, 2.6502, 'Majorca saw totality just before sunset.')] } ] },

  { id: 'antarctica-circle', name: 'Antarctica Circle', icon: '🧊', blurb: 'Snowcats around the ice, along the Antarctic Circle.', vehicle: 'snowcat', vehicleName: 'Snowcat', color: '#7dd3fc', cruiseKmh: 25, altitude: { cruiseM: 100, label: 'Ice shelf level' }, metric: 'km on the sphere', subRoutes: [
    { id: 'polar-circle', name: 'Antarctic Circle', closed: true, interp: 'll', note: 'The real circle is about 16,000 km long; the disk projection stretches it', waypoints: [
      w('Dumont d’Urville', -POLAR, 140.0, 'The French station is close to the South Magnetic Pole and an emperor penguin colony.'),
      w('Casey', -POLAR, 110.5, 'Australia’s Casey Station has an ice runway, Wilkins.'),
      w('Mirny', -POLAR, 93.0, 'Mirny, opened in 1956, was the first Soviet Antarctic station.'),
      w('Enderby Land', -POLAR, 55, 'John Biscoe sighted Enderby Land in 1831.'),
      w('Lazarev Sea', -POLAR, 10, 'Winter sea ice roughly doubles the frozen area around Antarctica.'),
      w('Weddell Sea', -POLAR, -40, 'Shackleton’s Endurance sank here in 1915. The wreck was found in 2022.'),
      w('Detaille Island', -POLAR, -66.8, 'Near this British base, abandoned in 1959, the circle crosses the Peninsula.'),
      w('Amundsen Sea', -POLAR, -115, 'Thwaites Glacier drains into this sea.'),
      w('Balleny Islands', -POLAR, 163, 'The Balleny Islands lie almost on the circle.')] },
    { id: 'stations', name: 'Station Hopper', closed: true, interp: 'll', waypoints: [
      w('McMurdo', -77.8419, 166.6863, 'McMurdo is the largest Antarctic station, with up to about 1,000 people in summer.'),
      w('Concordia', -75.0998, 123.3322, 'French-Italian Concordia sits on Dome C at 3,233 m.'),
      w('Vostok', -78.4644, 106.8373, 'The lowest air temperature measured at a station, −89.2 °C, was recorded here in 1983.'),
      w('Zhongshan', -69.3733, 76.3717, 'China opened Zhongshan Station in 1989.'),
      w('Syowa', -69.0042, 39.5817, 'The ozone hole was first noticed in data from Syowa and Halley.'),
      w('Neumayer III', -70.6744, -8.2742, 'The German station stands on hydraulic legs to stay above the snow.'),
      w('Halley VI', -75.568, -25.508, 'Halley VI stands on skis and was moved 23 km in 2017.'),
      w('Rothera', -67.5678, -68.1267, 'At Rothera the midnight Sun lasts for weeks around the December solstice.'),
      w('Marie Byrd Land', -76, -120, 'This is the largest territory on Earth that no state claims.')] } ] },

  { id: 'continent-circle', name: 'Continent Circle', icon: '🛩️', blurb: 'Bush planes around a whole continent.', vehicle: 'cessna', vehicleName: 'Bush plane', color: '#34d399', cruiseKmh: 230, altitude: { cruiseM: 2500, label: 'Coastal cruise 2,500 m' }, metric: 'km of coastline route', subRoutes: [
    { id: 'australia', name: 'Around Australia', closed: true, waypoints: [
      w('Sydney', -33.8688, 151.2093, 'The Sydney Opera House opened in 1973.'),
      w('Brisbane', -27.4698, 153.0251, 'Moreton Island near Brisbane is almost entirely sand.'),
      w('Cairns', -16.9186, 145.7781, 'Cairns is a gateway to the 2,300 km Great Barrier Reef.'),
      w('Darwin', -12.4634, 130.8456, 'Cyclone Tracy destroyed most of Darwin in December 1974.'),
      w('Broome', -17.9614, 122.2359, 'Dinosaur footprints are visible near Broome at very low tide.'),
      w('Exmouth', -21.93, 114.12, 'Whale sharks visit Ningaloo Reef from about March to August.'),
      w('Perth', -31.9505, 115.8605, 'Perth switched on its lights for John Glenn’s orbit in 1962.'),
      w('Nullarbor', -31.45, 130.9, 'The railway across the Nullarbor has a dead-straight stretch of 478 km.'),
      w('Adelaide', -34.9285, 138.6007, 'Kangaroo Island lies south-west of Adelaide.'),
      w('Melbourne', -37.8136, 144.9631, 'The Great Ocean Road begins south-west of Melbourne.')] },
    { id: 'africa', name: 'Around Africa', closed: true, waypoints: [
      w('Cairo', 30.0444, 31.2357, 'Greater Cairo is the largest urban area in the Arab world.'),
      w('Djibouti', 11.5721, 43.1456, 'Lake Assal, 155 m below sea level, is Africa’s lowest point.'),
      w('Mombasa', -4.0435, 39.6682, 'Fort Jesus in Mombasa was built by the Portuguese in the 1590s.'),
      w('Durban', -29.8587, 31.0218, 'The warm Agulhas Current flows down this coast.'),
      w('Cape Town', -33.9249, 18.4241, 'Africa’s southernmost point is Cape Agulhas, not the Cape of Good Hope.'),
      w('Luanda', -8.839, 13.2894, 'South of here the cold Benguela Current keeps the Namib dry.'),
      w('Lagos', 6.5244, 3.3792, 'Lagos is Nigeria’s largest city.'),
      w('Dakar', 14.7167, -17.4677, 'Near Dakar, Pointe des Almadies is the westernmost point of mainland Africa.'),
      w('Casablanca', 33.5731, -7.5898, 'The Hassan II Mosque has a 210 m minaret.'),
      w('Tunis', 36.8065, 10.1815, 'The ruins of Carthage lie in the suburbs of Tunis.')] } ] },

  { id: 'telecom-cables', name: 'Subsea Telecom Cables', icon: '🔌', blurb: 'Race as a pulse of light through ocean cables.', vehicle: 'pulse', vehicleName: 'Light pulse', color: '#22d3ee', cruiseKmh: 720000000, altitude: { cruiseM: -4000, label: 'Cable depth down to about 4,000 m and more' }, metric: 'km of cable', subRoutes: [
    { id: 'southern-cross', name: 'Southern Cross', note: 'Simplified route', waypoints: [
      w('Sydney', -33.8688, 151.2093, 'The Southern Cross Cable has linked Australia and the USA since 2000.'),
      w('Auckland', -36.8485, 174.7633, 'New Zealand depends on a handful of undersea cables for almost all international data.'),
      w('Suva', -18.1248, 178.4501, 'Fiji is a stop on the way across the Pacific.'),
      w('Hawaiʻi', 21.0, -157.5, 'Hawaiʻi has been a cable hub since the telegraph era.'),
      w('California', 35.3, -120.9, 'Light in glass travels at about 200,000 km/s, two thirds of its speed in vacuum.')] },
    { id: 'atlantic', name: 'Atlantic Fibre', note: 'MAREA cable, simplified route', waypoints: [
      w('Virginia Beach', 36.8529, -75.978, 'The MAREA cable, finished in 2017, starts here.'),
      w('Sohm Plain', 37.5, -55, 'On the deep plains a cable is only about as thick as a garden hose.'),
      w('Mid-Atlantic Ridge', 40.5, -29.5, 'Cables must cross the rugged ridge in the middle of the ocean.'),
      w('Bay of Biscay', 44.5, -10, 'Near the coast, cables are armoured and buried against anchors and trawlers.'),
      w('Bilbao', 43.3833, -3.01, 'MAREA is about 6,600 km long and lands near Bilbao.')] },
    { id: 'east-west', name: 'Europe to Asia', note: 'Along the SEA-ME-WE corridor, simplified', waypoints: [
      w('Marseille', 43.2965, 5.3698, 'Marseille is one of the busiest cable landing cities in Europe.'),
      w('Sicily Strait', 37.0, 11.7, 'Many Mediterranean cables squeeze past Sicily.'),
      w('Alexandria', 31.2001, 29.9187, 'Egypt carries a large share of Europe–Asia traffic over land and through the Red Sea.'),
      w('Red Sea', 20, 38.6, 'Several cables were cut in the Red Sea in 2024.'),
      w('Djibouti', 11.6, 43.3, 'Djibouti is a landing hub for East Africa.'),
      w('Mumbai', 19.0, 72.7, 'Most of India’s cables land in Mumbai and Chennai.'),
      w('Colombo', 6.4, 79.8, 'Repeaters every 50 to 100 km amplify the light.'),
      w('Singapore', 1.2, 103.8, 'Singapore is one of the world’s densest cable hubs.')] } ] },

  { id: 'yacht-current', name: 'World-Record Yacht Currents', icon: '⛵', blurb: 'Foiling trimarans on record sailing routes.', vehicle: 'yacht', vehicleName: 'Racing trimaran', color: '#38bdf8', cruiseKmh: 65, altitude: { cruiseM: 0, label: 'Sea level' }, metric: 'km sailed', subRoutes: [
    { id: 'jules-verne', name: 'Jules Verne Trophy', interp: 'll', note: 'Typical route around the three great capes', waypoints: [
      w('Ushant', 48.3, -5.6, 'The Jules Verne Trophy starts and ends off Ushant.'),
      w('Cape Verde', 17, -27, 'North-east trade winds carry the boats south.'),
      w('Doldrums', 2, -28, 'Light, unstable winds near the equator can cost days.'),
      w('South Atlantic', -30, -25, 'Crews curve around the St Helena high.'),
      w('Cape of Good Hope', -42, 18.5, 'The first of the three great capes.'),
      w('Cape Leeuwin', -48, 115, 'The Roaring Forties and Furious Fifties give the fastest sailing on Earth.'),
      w('Point Nemo longitude', -52, -123.4, 'Point Nemo, 2,688 km from the nearest land, lies further north on this meridian.'),
      w('Cape Horn', -56.5, -67.3, 'The third cape, at almost 56° S.'),
      w('Off Brazil', -15, -33, 'The climb up the Atlantic means upwind sailing.'),
      w('Azores', 38, -30, 'Boats round the Azores high to find westerlies.'),
      w('Ushant finish', 48.2, -5.8, 'In January 2017 IDEC Sport finished in 40 d 23 h 30 min 30 s.')] },
    { id: 'north-atlantic', name: 'North Atlantic Record', waypoints: [
      w('Ambrose Light', 40.45, -73.8, 'The historic start line lies off New York.'),
      w('Georges Bank', 40.8, -66.5, 'The Gulf Stream helps eastbound yachts.'),
      w('Grand Banks', 43, -50, 'Cold Labrador water meets the Gulf Stream here, causing fog.'),
      w('Mid-Atlantic', 47.5, -32, 'Boats try to stay in front of one weather system the whole way.'),
      w('Celtic Sea', 49.6, -12, 'Charlie Barr’s schooner Atlantic set a 1905 record that stood for 75 years.'),
      w('The Lizard', 49.95, -5.2, 'In 2009 Banque Populaire V crossed in 3 d 15 h 25 min.')] } ] },

  { id: 'river-current', name: 'Major River Currents', icon: '🏞️', blurb: 'Jet boats down the great rivers.', vehicle: 'boat', vehicleName: 'Jet boat', color: '#60a5fa', cruiseKmh: 90, altitude: { cruiseM: 100, label: 'River level' }, metric: 'km, simplified river course', subRoutes: [
    { id: 'danube', name: 'Danube', waypoints: [
      w('Donaueschingen', 47.9531, 8.5033, 'The Brigach and Breg join here to form the Danube.'),
      w('Ulm', 48.4011, 9.9876, 'Ulm Minster’s spire is 161.5 m high.'),
      w('Regensburg', 49.0134, 12.1016, 'The river’s northernmost point is near Regensburg.'),
      w('Schlögen', 48.4247, 13.869, 'The river makes a 180° bend at the Schlögener Schlinge.'),
      w('Vienna', 48.2082, 16.3738, 'The Danube flows through ten countries, more than any other river.'),
      w('Budapest', 47.4979, 19.0402, 'Buda and Pest were united in 1873.'),
      w('Belgrade', 44.8176, 20.4569, 'The Sava joins the Danube at Belgrade.'),
      w('Iron Gates', 44.671, 22.53, 'The gorge cuts between the Carpathians and the Balkan Mountains.'),
      w('Ruse', 43.8356, 25.9657, 'For hundreds of kilometres the river is the Romania–Bulgaria border.'),
      w('Galați', 45.4353, 28.008, 'Galați is Romania’s largest Danube port.'),
      w('Sulina', 45.1569, 29.655, 'After about 2,850 km the river reaches the Black Sea through a vast delta.')] },
    { id: 'nile', name: 'Nile', waypoints: [
      w('Jinja', 0.4244, 33.2042, 'The White Nile leaves Lake Victoria here.'),
      w('Murchison Falls', 2.2783, 31.6868, 'The river squeezes through a gap about 7 m wide.'),
      w('Juba', 4.8594, 31.5713, 'North of Juba the river spreads into the Sudd wetland.'),
      w('Malakal', 9.5334, 31.6605, 'The Sobat joins near Malakal.'),
      w('Khartoum', 15.6031, 32.5265, 'The Blue Nile and White Nile meet at Khartoum.'),
      w('Abu Hamed', 19.533, 33.333, 'Here the river turns south-west in its great S-bend.'),
      w('Dongola', 19.18, 30.476, 'Ancient Nubian kingdoms lined this stretch.'),
      w('Aswan', 24.0889, 32.8998, 'The High Dam was completed in 1970.'),
      w('Luxor', 25.6872, 32.6396, 'Karnak and the Valley of the Kings face each other across the river.'),
      w('Cairo', 30.0444, 31.2357, 'North of Cairo the delta begins.'),
      w('Rosetta', 31.4014, 30.4194, 'The Rosetta Stone was found near here in 1799.')] },
    { id: 'amazon', name: 'Amazon', waypoints: [
      w('Iquitos', -3.7491, -73.2538, 'Iquitos is the largest city in the world that cannot be reached by road.'),
      w('Tabatinga', -4.2416, -69.9383, 'Peru, Colombia and Brazil meet here.'),
      w('Tefé', -3.354, -64.711, 'Pink river dolphins live in these waters.'),
      w('Manaus', -3.14, -59.95, 'The dark Rio Negro and the pale Solimões flow side by side without mixing.'),
      w('Óbidos', -1.9177, -55.5183, 'The river narrows to under 2 km here, and is over 50 m deep.'),
      w('Santarém', -2.4385, -54.6996, 'The clear blue Tapajós joins the Amazon.'),
      w('Macapá', 0.0349, -51.0694, 'The Amazon carries about a fifth of all river water that reaches the sea.')] } ] },

  { id: 'iss-orbit', name: 'ISS Orbital Track', icon: '🛰️', blurb: 'One lap of the planet, 420 km up.', vehicle: 'iss', vehicleName: 'Orbital racer', color: '#e2e8f0', cruiseKmh: 27600, altitude: { cruiseM: 420000, label: 'Orbit 420 km' }, metric: 'km of ground track', subRoutes: [
    { id: 'atlantic-node', name: 'Orbit A · Atlantic start', interp: 'll', note: 'Computed typical orbit, not the live station', waypoints: issOrbit(-35, [
      ['Ascending node', 'The ISS crosses the equator northbound. Its orbit is inclined by 51.6°.'], ['Climbing north', 'The station moves at about 7.7 km/s.'],
      ['51.6° north', 'This is as far north as the ground track goes, about the latitude of London.'], ['Heading south', 'Crews see about 16 sunrises and sunsets a day.'],
      ['Descending node', 'Half an orbit takes about 46 minutes.'], ['Southern Ocean', 'Crews photograph the aurora australis from above.'],
      ['51.6° south', 'The southern turning point is north of Antarctica.'], ['Climbing again', 'People have lived on the ISS without a break since 2 November 2000.'],
      ['Orbit complete', 'The Earth turned about 23° meanwhile, so the next orbit passes further west.']]) },
    { id: 'pacific-node', name: 'Orbit B · Pacific start', interp: 'll', note: 'Computed typical orbit, not the live station', waypoints: issOrbit(150, [
      ['Ascending node', 'The first ISS module, Zarya, was launched on 20 November 1998.'], ['Climbing north', 'The station is 109 m across, including its solar arrays.'],
      ['51.6° north', 'The inclination lets rockets from Baikonur reach the station.'], ['Heading south', 'The ISS has a mass of roughly 420 tonnes.'],
      ['Descending node', 'Thin air still slows the station, so it needs regular reboosts.'], ['South Atlantic', 'Radiation is higher in the South Atlantic Anomaly.'],
      ['51.6° south', 'The Cupola’s seven windows were installed in 2010.'], ['Climbing again', 'On clear evenings the ISS is one of the brightest objects in the sky.'],
      ['Orbit complete', 'One orbit takes about 93 minutes.']]) } ] },

  { id: 'subsea-trenches', name: 'Deep-Ocean Trenches', icon: '🌊', blurb: 'Submarines along the underside of the seabed relief.', vehicle: 'submarine', vehicleName: 'Deep submersible', color: '#2dd4bf', cruiseKmh: 40, underside: true, altitude: { cruiseM: -8000, label: 'Seabed relief, seen from below' }, metric: 'km between trenches', subRoutes: [
    { id: 'west-pacific', name: 'West Pacific Deeps', waypoints: [
      w('Kermadec Trench', -31.9, -177.3, 'Kermadec reaches about 10,000 m.', -10000),
      w('Tonga Trench', -23.26, -174.73, 'Horizon Deep, about 10,800 m, is the second deepest point known.', -10800),
      w('New Britain Trench', -6.3, 153.6, 'This trench is close to 9,000 m deep.', -8900),
      w('Philippine Trench', 10.4, 126.67, 'The Galathea Depth lies about 10,500 m down.', -10500),
      w('Challenger Deep', 11.37, 142.58, 'The deepest known point, about 10,935 m. Piccard and Walsh reached it in 1960.', -10935),
      w('Izu–Bonin Trench', 29.5, 142.7, 'The Pacific plate sinks beneath the Philippine Sea plate here.', -9700),
      w('Japan Trench', 38, 144.05, 'The 2011 Tōhoku earthquake broke the plate boundary at this trench.', -7500),
      w('Kuril–Kamchatka', 45.5, 153, 'Snailfish have been filmed below 8,000 m in trenches of the north-west Pacific.', -9000)] },
    { id: 'atlantic', name: 'Atlantic Deeps', waypoints: [
      w('Cayman Trough', 19.1, -80, 'Some of the deepest known hydrothermal vents are in this trough, near 5,000 m.', -7600),
      w('Puerto Rico Trench', 19.75, -66.8, 'The deepest part of the Atlantic, about 8,400 m.', -8400),
      w('Romanche Trench', -0.22, -18.5, 'A 7,700 m deep gap in the Mid-Atlantic Ridge almost on the equator.', -7700),
      w('Mid-Atlantic Ridge', -28, -13.5, 'The plates move apart by a few centimetres a year.', -2500),
      w('South Sandwich Trench', -56, -24.8, 'About 8,265 m deep. Its southern end is colder than 0 °C.', -8200)] },
    { id: 'east-pacific', name: 'American Margin', waypoints: [
      w('Aleutian Trench', 53.5, -160, 'It stretches about 3,400 km along Alaska and the Aleutians.', -7300),
      w('Mendocino', 40.3, -128, 'The Mendocino fracture zone is a scar thousands of kilometres long.', -4000),
      w('Middle America Trench', 14.0, -93.5, 'About 6,700 m deep off Mexico and Guatemala.', -6600),
      w('Peru Trench', -10, -80.5, 'The Nazca plate dives under South America here.', -6200),
      w('Atacama Trench', -23.2, -71.35, 'Richards Deep, about 8,065 m, faces the driest desert on Earth.', -8000),
      w('Valdivia', -39, -75, 'The strongest earthquake ever measured, magnitude 9.5, struck here in 1960.', -4500)] } ] },
];
export const getTrack = (id: TrackId): RaceTrack => RACE_TRACKS.find((t) => t.id === id) ?? RACE_TRACKS[0]!;
export const getSubRoute = (t: RaceTrack, id: string): RaceSubRoute => t.subRoutes.find((s) => s.id === id) ?? t.subRoutes[0]!;
