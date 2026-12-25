import type { ExternalLink, GeoFeature } from '../types/earth';

const wiki = (slug: string): ExternalLink => ({ label: 'Wikipedia', url: `https://en.wikipedia.org/wiki/${encodeURIComponent(slug.replace(/ /g, '_'))}`, kind: 'info' });

/** The only cities drawn on load. */
const STARTERS: GeoFeature[] = [
  { id: 'vienna', kind: 'place', starter: true, name: 'Vienna', country: 'Austria', cc: 'AT', lat: 48.2082, lon: 16.3738, elevationM: 171, population: 2000000, tz: 'Europe/Vienna',
    facts: ['Capital of Austria on the Danube, home to about two million people.', 'Schönbrunn hosts the world’s oldest continuously operating zoo, founded in 1752.', 'One of the four main United Nations office sites.'],
    wildlife: ['European hamsters in the cemeteries', 'Beavers in the Lobau wetlands', 'Kestrels on church towers'], food: ['Wiener Schnitzel', 'Sachertorte', 'Tafelspitz'],
    links: [{ label: '360° Panomax — Vienna Arsenal', url: 'https://wien.panomax.com/arsenal', kind: 'webcam' }, { label: '360° Panomax — Kronen Zeitung tower', url: 'https://kronen-zeitung.panomax.com/wien', kind: 'webcam' }, wiki('Vienna')] },
  { id: 'punta-arenas', kind: 'place', starter: true, name: 'Punta Arenas', country: 'Chile', cc: 'CL', lat: -53.1638, lon: -70.9171, elevationM: 34, population: 125000, tz: 'America/Punta_Arenas',
    facts: ['Chilean city on the Strait of Magellan and a main air gateway to Antarctica.', 'Flights to Union Glacier take a little over four hours; King George Island is about two hours away.', 'Around the December solstice the Sun stays up for roughly 17 hours.'],
    wildlife: ['Magellanic penguins on Isla Magdalena', 'Commerson’s dolphins', 'Andean condors'], food: ['Centolla (southern king crab)', 'Cordero magallánico', 'Calafate berry desserts'],
    links: [{ label: 'Explora Australis — 24/7 live Sun stream', url: 'https://www.youtube.com/@ExploraAustralis/live', kind: 'live' },
      { label: 'Antarctica21 — the flight from Punta Arenas', url: 'https://www.antarctica21.com/itinerary/flight', kind: 'operator' },
      { label: 'Antarctica21 — Antarctic flights explained', url: 'https://www.antarctica21.com/journal/antarctica-flights', kind: 'operator' }, wiki('Punta Arenas')] },
  { id: 'sao-paulo', kind: 'place', starter: true, name: 'São Paulo', country: 'Brazil', cc: 'BR', lat: -23.5505, lon: -46.6333, elevationM: 760, population: 11500000, tz: 'America/Sao_Paulo',
    facts: ['Largest city of Brazil and of the Southern Hemisphere.', 'The Tropic of Capricorn passes through its northern suburbs.', 'Home to one of the largest Japanese communities outside Japan.'],
    wildlife: ['Capybaras along the Pinheiros river', 'Toucans in urban parks', 'Marmosets'], food: ['Virado à paulista', 'Mortadella sandwich at the Mercadão', 'Pastel de feira'], links: [wiki('São Paulo')] },
  { id: 'tokyo', kind: 'place', starter: true, name: 'Tokyo', country: 'Japan', cc: 'JP', lat: 35.6762, lon: 139.6503, elevationM: 40, population: 14000000, tz: 'Asia/Tokyo',
    facts: ['Centre of the world’s most populous metropolitan area by many counts, with about 37 million people.', 'Called Edo until 1868.', 'Tokyo Skytree is 634 m tall.'],
    wildlife: ['Tanuki (raccoon dogs)', 'Large-billed crows', 'Japanese macaques in the western hills'], food: ['Edomae sushi', 'Monjayaki', 'Tokyo-style ramen'], links: [wiki('Tokyo')] },
  { id: 'mexico-city', kind: 'place', starter: true, name: 'Mexico City', country: 'Mexico', cc: 'MX', lat: 19.4326, lon: -99.1332, elevationM: 2240, population: 9200000, tz: 'America/Mexico_City',
    facts: ['Built over the Aztec capital Tenochtitlan, founded on an island in Lake Texcoco.', 'Lies at about 2,240 m, so the air is noticeably thinner than at sea level.', 'Parts of the city sink by tens of centimetres a year as groundwater is pumped out.'],
    wildlife: ['Axolotls in the Xochimilco canals', 'Hummingbirds', 'Volcano rabbits on nearby slopes'], food: ['Tacos al pastor', 'Tlacoyos', 'Chilaquiles'], links: [wiki('Mexico City')] },
  { id: 'cape-town', kind: 'place', starter: true, name: 'Cape Town', country: 'South Africa', cc: 'ZA', lat: -33.9249, lon: 18.4241, elevationM: 25, population: 4700000, tz: 'Africa/Johannesburg',
    facts: ['Sits below the flat-topped Table Mountain (1,085 m).', 'Seat of the South African Parliament.', 'One of the gateways for flights to Antarctica’s Queen Maud Land.'],
    wildlife: ['African penguins at Boulders Beach', 'Chacma baboons', 'Southern right whales in season'], food: ['Bobotie', 'Snoek braai', 'Gatsby sandwich'], links: [wiki('Cape Town')] },
  { id: 'singapore', kind: 'place', starter: true, name: 'Singapore', country: 'Singapore', cc: 'SG', lat: 1.3521, lon: 103.8198, elevationM: 15, population: 6000000, tz: 'Asia/Singapore',
    facts: ['City-state about 137 km north of the equator.', 'Day length changes by only about nine minutes over the year.', 'Land reclamation has enlarged the country by roughly a quarter since the 1960s.'],
    wildlife: ['Smooth-coated otters', 'Long-tailed macaques', 'Oriental pied hornbills'], food: ['Hainanese chicken rice', 'Chilli crab', 'Laksa'], links: [wiki('Singapore')] },
];

/** name | country | cc | lat | lon | IANA zone | fact [| Wikipedia slug] */
const TABLE = `
London|United Kingdom|GB|51.5074|-0.1278|Europe/London|The prime meridian was defined at the Royal Observatory in Greenwich.
Edinburgh|United Kingdom|GB|55.9533|-3.1883|Europe/London|Its castle stands on the plug of an extinct volcano.
Dublin|Ireland|IE|53.3498|-6.2603|Europe/Dublin|Trinity College keeps the Book of Kells, made around 800.
Paris|France|FR|48.8566|2.3522|Europe/Paris|The Eiffel Tower opened for the 1889 World’s Fair.
Marseille|France|FR|43.2965|5.3698|Europe/Paris|Founded by Greek settlers from Phocaea around 600 BC.
Chamonix|France|FR|45.9237|6.8694|Europe/Paris|Hosted the first Winter Olympics in 1924.
Madrid|Spain|ES|40.4168|-3.7038|Europe/Madrid|One of Europe’s highest capitals, at about 650 m.
Barcelona|Spain|ES|41.3874|2.1686|Europe/Madrid|Construction of the Sagrada Família began in 1882.
Lisbon|Portugal|PT|38.7223|-9.1393|Europe/Lisbon|Largely rebuilt after the great earthquake of 1755.
Ponta Delgada|Portugal|PT|37.7412|-25.6756|Atlantic/Azores|Capital of São Miguel in the Azores, sitting atop the Mid-Atlantic Ridge triple junction where the North American, Eurasian, and African tectonic plates meet. // Famed for the emerald volcanic crater lakes of Sete Cidades and the boiling geothermal fumaroles of Furnas. // Regional center for debates over the nearby stepped basalt pyramids of Madalena and the 2013 sonar-detected underwater pyramid seamount anomaly.
Rome|Italy|IT|41.9028|12.4964|Europe/Rome|The Pantheon’s unreinforced concrete dome is nearly 1,900 years old. // Home to the ancient Pyramid of Cestius, built in 12 BC as a monumental Roman tomb.
Venice|Italy|IT|45.4408|12.3155|Europe/Rome|Built on more than 100 small islands in a lagoon.
Naples|Italy|IT|40.8518|14.2681|Europe/Rome|Lies between Vesuvius and the Campi Flegrei caldera.
Athens|Greece|GR|37.9838|23.7275|Europe/Athens|Hosted the first modern Olympic Games in 1896.
Berlin|Germany|DE|52.52|13.405|Europe/Berlin|Divided by the Wall from 1961 to 1989.
Munich|Germany|DE|48.1351|11.582|Europe/Berlin|The Alps are visible from the city on clear föhn days.
Hamburg|Germany|DE|53.5511|9.9937|Europe/Berlin|Germany’s largest port, about 100 km up the Elbe from the sea.
Zurich|Switzerland|CH|47.3769|8.5417|Europe/Zurich|Largest Swiss city, though the seat of government is Bern.
Geneva|Switzerland|CH|46.2044|6.1432|Europe/Zurich|CERN’s 27 km Large Hadron Collider ring runs under the area.
Amsterdam|Netherlands|NL|52.3676|4.9041|Europe/Amsterdam|Its 17th-century canal ring is a World Heritage Site.
Brussels|Belgium|BE|50.8503|4.3517|Europe/Brussels|Hosts major institutions of the European Union.
Luxembourg|Luxembourg|LU|49.6116|6.1319|Europe/Luxembourg|Capital of the world’s only sovereign grand duchy.|Luxembourg City
Copenhagen|Denmark|DK|55.6761|12.5683|Europe/Copenhagen|Linked to Malmö by the Øresund Bridge since 2000.
Oslo|Norway|NO|59.9139|10.7522|Europe/Oslo|Was called Christiania, then Kristiania, until 1925.
Tromsø|Norway|NO|69.6492|18.9553|Europe/Oslo|Has midnight sun from about 20 May to 22 July.
Longyearbyen|Svalbard (Norway)|SJ|78.2232|15.6267|Arctic/Longyearbyen|One of the world’s northernmost towns with a permanent population.
Stockholm|Sweden|SE|59.3293|18.0686|Europe/Stockholm|Spread across 14 islands.
Helsinki|Finland|FI|60.1699|24.9384|Europe/Helsinki|Northernmost capital in the mainland European Union.
Rovaniemi|Finland|FI|66.5039|25.7294|Europe/Helsinki|Lies just south of the Arctic Circle.
Reykjavík|Iceland|IS|64.1466|-21.9426|Atlantic/Reykjavik|The world’s northernmost capital of a sovereign state.
Tallinn|Estonia|EE|59.437|24.7536|Europe/Tallinn|Known as Reval for centuries.
Riga|Latvia|LV|56.9496|24.1052|Europe/Riga|Famous for its Art Nouveau architecture.
Vilnius|Lithuania|LT|54.6872|25.2797|Europe/Vilnius|Its baroque old town is a World Heritage Site.
Warsaw|Poland|PL|52.2297|21.0122|Europe/Warsaw|The old town was rebuilt after its destruction in 1944.
Kraków|Poland|PL|50.0647|19.945|Europe/Warsaw|Copernicus studied at its university in the 1490s.
Prague|Czechia|CZ|50.0755|14.4378|Europe/Prague|Its astronomical clock was first installed in 1410.
Bratislava|Slovakia|SK|48.1486|17.1077|Europe/Bratislava|A capital that borders two other countries: Austria and Hungary.
Budapest|Hungary|HU|47.4979|19.0402|Europe/Budapest|Formed in 1873 from Buda, Óbuda and Pest.
Salzburg|Austria|AT|47.8095|13.055|Europe/Vienna|Birthplace of Mozart.
Innsbruck|Austria|AT|47.2692|11.4041|Europe/Vienna|Hosted the Winter Olympics in 1964 and 1976.
Ljubljana|Slovenia|SI|46.0569|14.5058|Europe/Ljubljana|Its symbol is the dragon of the Dragon Bridge.
Zagreb|Croatia|HR|45.815|15.9819|Europe/Zagreb|Its funicular is one of the shortest in the world, at 66 m.
Belgrade|Serbia|RS|44.7866|20.4489|Europe/Belgrade|Stands where the Sava meets the Danube.
Sarajevo|Bosnia and Herzegovina|BA|43.8563|18.4131|Europe/Sarajevo|Hosted the 1984 Winter Olympics.
Sofia|Bulgaria|BG|42.6977|23.3219|Europe/Sofia|Known as Serdica in Roman times.
Bucharest|Romania|RO|44.4268|26.1025|Europe/Bucharest|Its Palace of the Parliament is among the heaviest buildings on Earth.
Kyiv|Ukraine|UA|50.4501|30.5234|Europe/Kyiv|Its Arsenalna metro station is about 105 m deep.
Istanbul|Türkiye|TR|41.0082|28.9784|Europe/Istanbul|Spans two continents across the Bosphorus.
Ankara|Türkiye|TR|39.9334|32.8597|Europe/Istanbul|Capital of Türkiye since 1923; ancient Ancyra.
Moscow|Russia|RU|55.7558|37.6173|Europe/Moscow|The Kremlin’s red brick walls date from the late 15th century.
Saint Petersburg|Russia|RU|59.9311|30.3609|Europe/Moscow|Founded by Peter the Great in 1703.
Murmansk|Russia|RU|68.9585|33.0827|Europe/Moscow|The largest city north of the Arctic Circle.
Novosibirsk|Russia|RU|55.0084|82.9357|Asia/Novosibirsk|Grew around the Trans-Siberian Railway bridge over the Ob.
Yakutsk|Russia|RU|62.0355|129.6755|Asia/Yakutsk|Built on continuous permafrost, with very cold winters.
Vladivostok|Russia|RU|43.1155|131.8855|Asia/Vladivostok|Eastern terminus of the Trans-Siberian Railway.
Tbilisi|Georgia|GE|41.7151|44.8271|Asia/Tbilisi|Its name refers to warm springs.
Yerevan|Armenia|AM|40.1792|44.4991|Asia/Yerevan|The Erebuni fortress was founded here in 782 BC.
Baku|Azerbaijan|AZ|40.4093|49.8671|Asia/Baku|The lowest-lying national capital, about 28 m below sea level.
Jerusalem|Israel / Palestine|IL|31.7683|35.2137|Asia/Jerusalem|Holy to Judaism, Christianity and Islam; its status is disputed.
Beirut|Lebanon|LB|33.8938|35.5018|Asia/Beirut|Continuously inhabited for about 5,000 years.
Damascus|Syria|SY|33.5138|36.2765|Asia/Damascus|Often listed among the oldest continuously inhabited cities.
Amman|Jordan|JO|31.9454|35.9284|Asia/Amman|Was called Philadelphia in the Hellenistic and Roman periods.
Baghdad|Iraq|IQ|33.3152|44.3661|Asia/Baghdad|Founded as a planned round city in 762.
Riyadh|Saudi Arabia|SA|24.7136|46.6753|Asia/Riyadh|Its name comes from the Arabic word for gardens.
Mecca|Saudi Arabia|SA|21.3891|39.8579|Asia/Riyadh|The Sun passes directly overhead twice a year, around 27–28 May and 15–16 July.
Doha|Qatar|QA|25.2854|51.531|Asia/Qatar|Hosted matches of the 2022 FIFA World Cup.
Dubai|United Arab Emirates|AE|25.2048|55.2708|Asia/Dubai|The Burj Khalifa stands 828 m tall.
Abu Dhabi|United Arab Emirates|AE|24.4539|54.3773|Asia/Dubai|Capital of the United Arab Emirates, on an island.
Muscat|Oman|OM|23.588|58.3829|Asia/Muscat|Lies very close to the Tropic of Cancer.
Tehran|Iran|IR|35.6892|51.389|Asia/Tehran|Lies below the Alborz range, which includes Damavand (about 5,610 m).
Kabul|Afghanistan|AF|34.5553|69.2075|Asia/Kabul|One of the higher capitals, at about 1,790 m.
Tashkent|Uzbekistan|UZ|41.2995|69.2401|Asia/Tashkent|Largely rebuilt after an earthquake in 1966.
Samarkand|Uzbekistan|UZ|39.627|66.975|Asia/Samarkand|Ulugh Beg built a great observatory here in the 1420s.
Almaty|Kazakhstan|KZ|43.222|76.8512|Asia/Almaty|Kazakhstan’s largest city; the capital until 1997.
Baikonur|Kazakhstan|KZ|45.6167|63.3167|Asia/Qyzylorda|The nearby cosmodrome launched Sputnik 1 and Yuri Gagarin.
Karachi|Pakistan|PK|24.8607|67.0011|Asia/Karachi|Pakistan’s largest city and first capital.
Islamabad|Pakistan|PK|33.6844|73.0479|Asia/Karachi|Planned in the 1960s as the new capital.
Delhi|India|IN|28.6139|77.209|Asia/Kolkata|Its 1,600-year-old Iron Pillar has barely rusted.
Mumbai|India|IN|19.076|72.8777|Asia/Kolkata|Grew from seven islands that were joined by reclamation.
Kolkata|India|IN|22.5726|88.3639|Asia/Kolkata|Capital of British India until 1911.
Bengaluru|India|IN|12.9716|77.5946|Asia/Kolkata|On the Deccan plateau at about 900 m.|Bangalore
Chennai|India|IN|13.0827|80.2707|Asia/Kolkata|Marina Beach is among the longest urban beaches in the world.
Kathmandu|Nepal|NP|27.7172|85.324|Asia/Kathmandu|Main gateway to Everest; Nepal’s clock is UTC+5:45.
Thimphu|Bhutan|BT|27.4712|89.6339|Asia/Thimphu|Known for having no traffic lights.
Lhasa|China|CN|29.652|91.1721|Asia/Shanghai|The Potala Palace stands at about 3,700 m.
Dhaka|Bangladesh|BD|23.8103|90.4125|Asia/Dhaka|Known for its enormous number of cycle rickshaws.
Colombo|Sri Lanka|LK|6.9271|79.8612|Asia/Colombo|Commercial capital; the legislature sits in Sri Jayawardenepura Kotte.
Malé|Maldives|MV|4.1755|73.5093|Indian/Maldives|Capital of the world’s lowest-lying country.
Yangon|Myanmar|MM|16.8409|96.1735|Asia/Yangon|Home of the gilded Shwedagon Pagoda.
Bangkok|Thailand|TH|13.7563|100.5018|Asia/Bangkok|Its ceremonial Thai name is the longest city name in the world.
Hanoi|Vietnam|VN|21.0278|105.8342|Asia/Bangkok|Founded as Thăng Long in 1010.
Ho Chi Minh City|Vietnam|VN|10.8231|106.6297|Asia/Ho_Chi_Minh|Known as Saigon until 1976.
Phnom Penh|Cambodia|KH|11.5564|104.9282|Asia/Phnom_Penh|Stands at the meeting of the Mekong and Tonlé Sap.
Kuala Lumpur|Malaysia|MY|3.139|101.6869|Asia/Kuala_Lumpur|Its name means “muddy confluence”.
Jakarta|Indonesia|ID|-6.2088|106.8456|Asia/Jakarta|Known as Batavia under Dutch rule.
Denpasar|Indonesia|ID|-8.6705|115.2126|Asia/Makassar|Main city of Bali.
Manila|Philippines|PH|14.5995|120.9842|Asia/Manila|Western end of the Acapulco galleon trade for 250 years.
Hong Kong|Hong Kong SAR, China|HK|22.3193|114.1694|Asia/Hong_Kong|Has more skyscrapers over 150 m than almost any other city.
Shanghai|China|CN|31.2304|121.4737|Asia/Shanghai|The Shanghai Tower is 632 m tall.
Beijing|China|CN|39.9042|116.4074|Asia/Shanghai|Hosted both the Summer (2008) and Winter (2022) Olympics.
Xi’an|China|CN|34.3416|108.9398|Asia/Shanghai|The Terracotta Army lies just outside the city.|Xi'an
Ürümqi|China|CN|43.8256|87.6168|Asia/Urumqi|Among the large cities farthest from any ocean.
Taipei|Taiwan|TW|25.033|121.5654|Asia/Taipei|Taipei 101 is stabilised by a 660-tonne damper.
Seoul|South Korea|KR|37.5665|126.978|Asia/Seoul|Capital of the Joseon dynasty from 1394.
Pyongyang|North Korea|KP|39.0392|125.7625|Asia/Pyongyang|Lies on the Taedong river.
Osaka|Japan|JP|34.6937|135.5023|Asia/Tokyo|Hosted Expo 1970 and Expo 2025.
Sapporo|Japan|JP|43.0618|141.3545|Asia/Tokyo|Hosted the first Winter Olympics in Asia, in 1972.
Ulaanbaatar|Mongolia|MN|47.8864|106.9057|Asia/Ulaanbaatar|The coldest national capital by annual average temperature.
Cairo|Egypt|EG|30.0444|31.2357|Africa/Cairo|Africa’s largest metropolis, straddling the Nile just north of the Great Pyramids of Giza. // Preserves the historic Islamic Cairo citadel and the 1,050-year-old Al-Azhar, one of Earth’s oldest operating universities.
Alexandria|Egypt|EG|31.2001|29.9187|Africa/Cairo|Eratosthenes calculated Earth’s circumference here around 240 BC by comparing shadow angles with Syene.
Aswan|Egypt|EG|24.0889|32.8998|Africa/Cairo|Ancient Syene, where midsummer noon cast zero shadow into deep wells, anchoring the first measurement of Earth.
Tripoli|Libya|LY|32.8872|13.1913|Africa/Tripoli|Preserves the Roman arch of Marcus Aurelius.|Tripoli, Libya
Tunis|Tunisia|TN|36.8065|10.1815|Africa/Tunis|Ancient Carthage lies in its suburbs.
Algiers|Algeria|DZ|36.7538|3.0588|Africa/Algiers|Capital of Africa’s largest country by area.
Casablanca|Morocco|MA|33.5731|-7.5898|Africa/Casablanca|The Hassan II Mosque minaret is about 210 m tall.
Marrakesh|Morocco|MA|31.6295|-7.9811|Africa/Casablanca|Historic Almoravid imperial capital nestled at the foot of the snow-crested High Atlas Mountains. // The 12th-century Koutoubia minaret served as the classical architectural prototype for Seville’s Giralda and Rabat’s Hassan Tower.
Dakar|Senegal|SN|14.7167|-17.4677|Africa/Dakar|Westernmost point of mainland Africa, situated on the dramatic volcanic cliffs of the Cap-Vert peninsula. // Atlantic crossroads home to Gorée Island and the colossal bronze African Renaissance Monument.
Timbuktu|Mali|ML|16.7666|-3.0026|Africa/Bamako|Legendary trading metropolis where the Sahara desert meets the Niger River bend. // Renowned medieval center of Islamic learning preserving over 700,000 scientific and theological manuscripts at Sankore University.
Accra|Ghana|GH|5.6037|-0.187|Africa/Accra|Close to the point where the equator meets the prime meridian.
Lagos|Nigeria|NG|6.5244|3.3792|Africa/Lagos|Nigeria’s largest city and one of Africa’s largest.
Abuja|Nigeria|NG|9.0765|7.3986|Africa/Lagos|Planned capital that replaced Lagos in 1991.
Kinshasa|DR Congo|CD|-4.4419|15.2663|Africa/Kinshasa|Faces Brazzaville, another capital, across the Congo River.
Luanda|Angola|AO|-8.839|13.2894|Africa/Luanda|Founded by the Portuguese in 1576.
Addis Ababa|Ethiopia|ET|9.03|38.74|Africa/Addis_Ababa|Headquarters of the African Union, at about 2,350 m.
Khartoum|Sudan|SD|15.5007|32.5599|Africa/Khartoum|The Blue Nile and White Nile meet here.
Nairobi|Kenya|KE|-1.2921|36.8219|Africa/Nairobi|Has a national park within the city limits.
Kampala|Uganda|UG|0.3476|32.5825|Africa/Kampala|Lies just north of the equator near Lake Victoria.
Kigali|Rwanda|RW|-1.9441|30.0619|Africa/Kigali|Capital of the “land of a thousand hills”.
Dar es Salaam|Tanzania|TZ|-6.7924|39.2083|Africa/Dar_es_Salaam|Its name is usually translated as “abode of peace”.
Zanzibar City|Tanzania|TZ|-6.1659|39.2026|Africa/Dar_es_Salaam|Its Stone Town is a World Heritage Site.
Lusaka|Zambia|ZM|-15.3875|28.3228|Africa/Lusaka|Capital of Zambia on a plateau at about 1,280 m.
Harare|Zimbabwe|ZW|-17.8252|31.0335|Africa/Harare|Called Salisbury until 1982.
Windhoek|Namibia|NA|-22.5609|17.0658|Africa/Windhoek|Capital of one of the least densely populated countries.
Johannesburg|South Africa|ZA|-26.2041|28.0473|Africa/Johannesburg|Grew from the Witwatersrand gold rush of 1886.
Antananarivo|Madagascar|MG|-18.8792|47.5079|Indian/Antananarivo|Its name means “city of the thousand”.
Port Louis|Mauritius|MU|-20.1609|57.5012|Indian/Mauritius|Capital of the only known home of the dodo.
New York|United States|US|40.7128|-74.006|America/New_York|Founded as New Amsterdam in the 1620s.|New York City
Washington, D.C.|United States|US|38.9072|-77.0369|America/New_York|Planned by Pierre L’Enfant in 1791.
Boston|United States|US|42.3601|-71.0589|America/New_York|Opened the first subway in North America in 1897.
Chicago|United States|US|41.8781|-87.6298|America/Chicago|Its river’s flow was reversed in 1900.
Miami|United States|US|25.7617|-80.1918|America/New_York|The Everglades begin at its western edge.
Houston|United States|US|29.7604|-95.3698|America/Chicago|Home of NASA’s Johnson Space Center.
Denver|United States|US|39.7392|-104.9903|America/Denver|The “Mile High City”, officially at 5,280 feet.
Phoenix|United States|US|33.4484|-112.074|America/Phoenix|Built over canals first dug by the Hohokam.|Phoenix, Arizona
Los Angeles|United States|US|34.0522|-118.2437|America/Los_Angeles|Its La Brea Tar Pits preserve Ice Age animals.
San Francisco|United States|US|37.7749|-122.4194|America/Los_Angeles|The Golden Gate Bridge opened in 1937.
Seattle|United States|US|47.6062|-122.3321|America/Los_Angeles|The Space Needle was built for the 1962 World’s Fair.
Anchorage|United States|US|61.2181|-149.9003|America/Anchorage|Home to roughly 40 % of Alaska’s people.|Anchorage, Alaska
Utqiaġvik|United States|US|71.2906|-156.7886|America/Anchorage|Northernmost city in the US; the Sun does not rise for about two months.
Honolulu|United States|US|21.3069|-157.8583|Pacific/Honolulu|The Sun passes directly overhead twice a year (“Lahaina noon”).
Toronto|Canada|CA|43.6532|-79.3832|America/Toronto|The CN Tower is 553 m tall.
Montréal|Canada|CA|45.5019|-73.5674|America/Toronto|Built on an island in the Saint Lawrence River.|Montreal
Vancouver|Canada|CA|49.2827|-123.1207|America/Vancouver|Hosted the 2010 Winter Olympics.
Calgary|Canada|CA|51.0447|-114.0719|America/Edmonton|Hosted the 1988 Winter Olympics.
Iqaluit|Canada|CA|63.7467|-68.517|America/Iqaluit|Capital of Nunavut, on Baffin Island.
Nuuk|Greenland|GL|64.1814|-51.6941|America/Nuuk|Capital of Greenland, the world’s largest island.
Havana|Cuba|CU|23.1136|-82.3666|America/Havana|Its old centre and fortifications are a World Heritage Site.
Kingston|Jamaica|JM|17.9712|-76.7936|America/Jamaica|Founded after the 1692 earthquake destroyed Port Royal.|Kingston, Jamaica
San Juan|Puerto Rico|PR|18.4655|-66.1057|America/Puerto_Rico|Oldest European-established city under US jurisdiction, founded in 1521. // Guarded by the monumental 16th-century fortress of Castillo San Felipe del Morro, with massive stone ramparts jutting into Atlantic currents. // Surrounded by bioluminescent bays where glowing dinoflagellates illuminate nocturnal waters.|San Juan, Puerto Rico
Panama City|Panama|PA|8.9824|-79.5199|America/Panama|Stands at the Pacific entrance of the Panama Canal.
San José|Costa Rica|CR|9.9281|-84.0907|America/Costa_Rica|Capital of a country that abolished its army in 1948.|San José, Costa Rica
Guatemala City|Guatemala|GT|14.6349|-90.5069|America/Guatemala|Surrounds the Maya site of Kaminaljuyu.
Cancún|Mexico|MX|21.1619|-86.8515|America/Cancun|A planned resort developed from 1970.
Bogotá|Colombia|CO|4.711|-74.0721|America/Bogota|Lies at about 2,600 m in the Andes.
Caracas|Venezuela|VE|10.4806|-66.9036|America/Caracas|Nested in a lush high-mountain valley under the 2,765 m Mount Ávila cordillera. // Just 10 km from the Caribbean Sea yet elevated at 900 m with a perpetual spring climate. // Birthplace of Simón Bolívar.
Quito|Ecuador|EC|-0.1807|-78.4678|America/Guayaquil|At about 2,850 m, only some 20 km south of the equator.
Lima|Peru|PE|-12.0464|-77.0428|America/Lima|A desert city with almost no rain but frequent fog.
Cusco|Peru|PE|-13.532|-71.9675|America/Lima|Capital of the Inca Empire, at about 3,400 m.
La Paz|Bolivia|BO|-16.4897|-68.1193|America/La_Paz|The world’s highest seat of government, at about 3,650 m.
Santiago|Chile|CL|-33.4489|-70.6693|America/Santiago|Direct flights to Sydney cross the far South Pacific.
Hanga Roa|Chile|CL|-27.15|-109.4333|Pacific/Easter|Main town of Rapa Nui (Easter Island), known for its moai.
Puerto Williams|Chile|CL|-54.9333|-67.6167|America/Punta_Arenas|Chilean town on Navarino Island, south of Ushuaia.
Buenos Aires|Argentina|AR|-34.6037|-58.3816|America/Argentina/Buenos_Aires|Avenida 9 de Julio is one of the widest avenues in the world.
Ushuaia|Argentina|AR|-54.8019|-68.303|America/Argentina/Ushuaia|Departure port for most Antarctic cruises.
Montevideo|Uruguay|UY|-34.9011|-56.1645|America/Montevideo|Hosted the first FIFA World Cup in 1930.
Asunción|Paraguay|PY|-25.2637|-57.5759|America/Asuncion|Founded in 1537 on the Paraguay River.
Rio de Janeiro|Brazil|BR|-22.9068|-43.1729|America/Sao_Paulo|Christ the Redeemer stands at 710 m on Corcovado.
Brasília|Brazil|BR|-15.7939|-47.8828|America/Sao_Paulo|Purpose-built capital inaugurated in 1960.
Manaus|Brazil|BR|-3.119|-60.0217|America/Manaus|Amazon metropolis near the “Meeting of the Waters”, where the dark Rio Negro and sandy Amazon flow side by side for 6 km without mixing. // Home to the grand 1896 Amazon Theatre opera house built from Italian marble and European tiles during the rubber boom. // Accessible only by boat or plane through the heart of the Amazon rainforest.
Fernando de Noronha|Brazil|BR|-3.8548|-32.4297|America/Noronha|Volcanic archipelago rising from the Atlantic seabed with the world’s highest resident density of spinner dolphins. // Strictly protected UNESCO marine reserve with Baía do Sancho, repeatedly ranked Earth’s most scenic beach.
Stanley|Falkland Islands|FK|-51.6977|-57.8517|Atlantic/Stanley|Capital of the Falkland Islands; sovereignty is claimed by Argentina.|Stanley, Falkland Islands
Jamestown|Saint Helena|SH|-15.9244|-5.7181|Atlantic/St_Helena|Napoleon died in exile on the island in 1821.|Jamestown, Saint Helena
Sydney|Australia|AU|-33.8688|151.2093|Australia/Sydney|The Opera House opened in 1973.
Melbourne|Australia|AU|-37.8136|144.9631|Australia/Melbourne|Has the world’s largest operating tram network by many measures.
Brisbane|Australia|AU|-27.4698|153.0251|Australia/Brisbane|Chosen to host the 2032 Summer Olympics.
Perth|Australia|AU|-31.9505|115.8605|Australia/Perth|More than 2,000 km from the next city of comparable size, Adelaide.
Adelaide|Australia|AU|-34.9285|138.6007|Australia/Adelaide|Its centre is a planned grid ringed by parkland.
Darwin|Australia|AU|-12.4634|130.8456|Australia/Darwin|Rebuilt after Cyclone Tracy in 1974.|Darwin, Northern Territory
Hobart|Australia|AU|-42.8821|147.3272|Australia/Hobart|Home port for Australian and French Antarctic voyages.
Alice Springs|Australia|AU|-23.698|133.8807|Australia/Darwin|Lies near the geographic centre of Australia.
Auckland|New Zealand|NZ|-36.8509|174.7645|Pacific/Auckland|Built on a field of about 50 volcanoes.
Wellington|New Zealand|NZ|-41.2866|174.7756|Pacific/Auckland|The world’s southernmost capital of a sovereign state.
Christchurch|New Zealand|NZ|-43.5321|172.6362|Pacific/Auckland|Staging point for flights to McMurdo Station and Scott Base.
Suva|Fiji|FJ|-18.1248|178.4501|Pacific/Fiji|Capital of Fiji, close to the 180° meridian.
Papeete|French Polynesia|PF|-17.5516|-149.5585|Pacific/Tahiti|Main town of Tahiti.
Apia|Samoa|WS|-13.8506|-171.7513|Pacific/Apia|Samoa moved across the date line by skipping 30 December 2011.
Port Moresby|Papua New Guinea|PG|-9.4438|147.1803|Pacific/Port_Moresby|Capital of a country with over 800 languages.
Nouméa|New Caledonia|NC|-22.2558|166.4505|Pacific/Noumea|Its lagoon is enclosed by one of the longest barrier reefs.
South Tarawa|Kiribati|KI|1.3291|172.979|Pacific/Tarawa|Capital of a country reaching into all four hemispheres.
Hagåtña|Guam|GU|13.4443|144.7937|Pacific/Guam|Capital of Guam, the nearest large island to the Challenger Deep.`;

const fold = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f’'.,]/g, '').replace(/ø/gi, 'o').replace(/ł/gi, 'l').replace(/ı/g, 'i').toLowerCase();
const slugify = (s: string): string => fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const OTHERS: GeoFeature[] = TABLE.trim().split('\n').map((row) => {
  const [name = '', country = '', cc = '', lat = '0', lon = '0', tz = '', fact = '', slug] = row.split('|');
  const facts = fact ? fact.split(' // ').map((s) => s.trim()).filter(Boolean) : [];
  return { id: slugify(name), kind: 'place', name, country, cc, lat: +lat, lon: +lon, tz, facts, links: [wiki(slug ?? name.replace(/’/g, "'"))] };
});

export const PLACES: GeoFeature[] = [...STARTERS, ...OTHERS];
export const STARTER_PLACES: GeoFeature[] = STARTERS;
const BY_ID = new Map(PLACES.map((p) => [p.id, p]));
export const placeById = (id: string): GeoFeature | undefined => BY_ID.get(id);

const INDEX = PLACES.map((p) => ({ p, n: fold(p.name), c: fold(p.country) }));
/** Accent-insensitive; name prefix first, then name infix, then country. Empty query lists the starters first. */
export function searchPlaces(q: string, limit = 12): GeoFeature[] {
  const n = fold(q.trim());
  if (!n) return PLACES.slice(0, limit);
  const rank = (x: (typeof INDEX)[number]): number => (x.n.startsWith(n) ? 0 : x.n.includes(n) ? 1 : x.c.startsWith(n) || x.p.cc.toLowerCase() === n ? 2 : 9);
  return INDEX.map((x) => ({ x, r: rank(x) })).filter((e) => e.r < 9).sort((a, b) => a.r - b.r).slice(0, limit).map((e) => e.x.p);
}

const R = Math.PI / 180;
const UNIT = new Float32Array(PLACES.length * 3);
PLACES.forEach((p, i) => { UNIT[i * 3] = Math.cos(p.lat * R) * Math.cos(p.lon * R); UNIT[i * 3 + 1] = Math.cos(p.lat * R) * Math.sin(p.lon * R); UNIT[i * 3 + 2] = Math.sin(p.lat * R); });
/** Nearest known place, for sub-solar/sub-lunar naming. */
export function nearestPlace(lat: number, lon: number): GeoFeature {
  const x = Math.cos(lat * R) * Math.cos(lon * R), y = Math.cos(lat * R) * Math.sin(lon * R), z = Math.sin(lat * R);
  let best = 0, bd = -2;
  for (let i = 0; i < PLACES.length; i++) { const d = x * UNIT[i * 3]! + y * UNIT[i * 3 + 1]! + z * UNIT[i * 3 + 2]!; if (d > bd) { bd = d; best = i; } }
  return PLACES[best]!;
}
