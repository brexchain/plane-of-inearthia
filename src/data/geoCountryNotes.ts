/** Typical dishes and wild animals by country, for places without notes of their own. cc: dishes | animals */
const T = `
GB:Fish and chips, Cornish pasty|Red fox, Atlantic puffin
IE:Irish stew, Soda bread|Red deer, Grey seal
FR:Coq au vin, Ratatouille|Chamois, Wild boar
ES:Paella, Tortilla española|Iberian lynx, Iberian ibex
PT:Bacalhau, Pastel de nata|Azure-winged magpie, Common dolphin
IT:Pizza napoletana, Risotto|Italian wolf, Marsican brown bear
GR:Moussaka, Souvlaki|Loggerhead turtle, Mediterranean monk seal
DE:Sauerbraten, Bratwurst|Red deer, White-tailed eagle
AT:Wiener Schnitzel, Kaiserschmarrn|Alpine marmot, Chamois
CH:Fondue, Rösti|Alpine ibex, Marmot
NL:Stamppot, Raw herring|Black-tailed godwit, Harbour seal
BE:Moules-frites, Waffles|Roe deer, Eurasian beaver
DK:Smørrebrød, Stegt flæsk|Harbour porpoise, Mute swan
NO:Fårikål, Brown cheese|Reindeer, Musk ox
SE:Köttbullar, Gravlax|Moose, Wolverine
FI:Karelian pasty, Salmon soup|Brown bear, Saimaa ringed seal
IS:Skyr, Lamb soup|Arctic fox, Atlantic puffin
EE:Black bread, Kiluvõileib|Eurasian lynx, Moose
LV:Grey peas with bacon, Rye bread|White stork, Eurasian beaver
LT:Cepelinai, Šaltibarščiai|White stork, Grey wolf
PL:Pierogi, Bigos|European bison, White stork
CZ:Svíčková, Trdelník|Red deer, Eurasian otter
SK:Bryndzové halušky|Tatra chamois, Brown bear
HU:Gulyás, Lángos|Great bustard, Grey heron
SI:Potica, Kranjska klobasa|Brown bear, Olm
HR:Peka, Black risotto|Griffon vulture, Olm
RS:Ćevapi, Ajvar|Long-eared owl, Grey wolf
BA:Ćevapi, Burek|Brown bear, Chamois
BG:Banitsa, Shopska salad|Dalmatian pelican, Brown bear
RO:Sarmale, Mămăligă|Brown bear, Great white pelican
UA:Borshch, Varenyky|Steppe marmot, White stork
TR:Meze, Iskender kebap|Loggerhead turtle, Bezoar ibex
RU:Pelmeni, Blini|Brown bear, Siberian tiger
GE:Khachapuri, Khinkali|East Caucasian tur
AM:Lavash, Dolma|Armenian mouflon
AZ:Plov, Dolma|Goitered gazelle
IL:Hummus, Falafel|Nubian ibex, Rock hyrax
LB:Tabbouleh, Kibbeh|Striped hyena
SY:Kibbeh, Muhammara|Golden jackal
JO:Mansaf|Arabian oryx, Nubian ibex
IQ:Masgouf|Euphrates softshell turtle
SA:Kabsa|Arabian oryx, Hamadryas baboon
QA:Machboos|Arabian oryx, Dugong
AE:Harees, Machboos|Arabian oryx, Dugong
OM:Shuwa|Arabian tahr, Green turtle
IR:Ghormeh sabzi, Chelow kebab|Asiatic cheetah, Persian fallow deer
AF:Kabuli palaw, Mantu|Snow leopard, Marco Polo sheep
UZ:Plov, Samsa|Saiga antelope
KZ:Beshbarmak|Saiga antelope, Snow leopard
PK:Nihari, Biryani|Markhor, Indus river dolphin
IN:Biryani, Dosa|Bengal tiger, Indian elephant
NP:Dal bhat, Momo|One-horned rhinoceros, Red panda
BT:Ema datshi|Takin, Red panda
CN:Hot pot, Dumplings|Giant panda, Golden snub-nosed monkey
BD:Hilsa curry|Bengal tiger, Ganges river dolphin
LK:Rice and curry, Hoppers|Sri Lankan leopard, Asian elephant
MV:Mas huni|Whale shark, Manta ray
MM:Mohinga|Irrawaddy dolphin
TH:Pad thai, Tom yum|Asian elephant, White-handed gibbon
VN:Phở, Bánh mì|Saola, Douc langur
KH:Fish amok|Irrawaddy dolphin, Giant ibis
MY:Nasi lemak, Satay|Bornean orangutan, Malayan tapir
ID:Rendang, Nasi goreng|Komodo dragon, Sumatran orangutan
PH:Adobo, Sinigang|Philippine eagle, Tarsier
HK:Dim sum, Wonton noodles|Chinese white dolphin
TW:Beef noodle soup, Xiaolongbao|Formosan black bear
KR:Kimchi, Bibimbap|Water deer
KP:Pyongyang naengmyeon|Water deer
JP:Sushi, Okonomiyaki|Japanese macaque, Red-crowned crane
MN:Buuz, Airag|Przewalski’s horse, Bactrian camel
EG:Koshari, Ful medames|Nile crocodile, Dorcas gazelle
LY:Bazeen|Barbary sheep
TN:Couscous, Brik|Fennec fox
DZ:Couscous, Chakhchoukha|Barbary macaque, Fennec fox
MA:Tagine, Pastilla|Barbary macaque
SN:Thieboudienne|West African manatee
ML:Tiguadèguèna|African bush elephant
GH:Fufu, Jollof rice|African forest elephant
NG:Jollof rice, Egusi soup|Cross River gorilla
CD:Moambe chicken, Pondu|Okapi, Bonobo
AO:Moamba de galinha|Giant sable antelope
ET:Injera with doro wat|Gelada, Ethiopian wolf
SD:Ful medames|Nubian ibex
KE:Ugali, Nyama choma|Lion, Reticulated giraffe
UG:Rolex, Matoke|Mountain gorilla, Shoebill
RW:Isombe|Mountain gorilla
TZ:Ugali, Zanzibar pizza|Wildebeest, Lion
ZM:Nshima|African wild dog, Hippopotamus
ZW:Sadza|African elephant, Sable antelope
NA:Potjiekos|Desert elephant, Oryx
ZA:Bobotie, Biltong|African penguin, White rhinoceros
MG:Romazava|Ring-tailed lemur, Fossa
MU:Dholl puri|Mauritius kestrel
US:Barbecue, Clam chowder|American bison, Bald eagle
CA:Poutine, Butter tarts|Moose, Beaver
GL:Suaasat|Musk ox, Narwhal
CU:Ropa vieja|Bee hummingbird
JM:Ackee and saltfish, Jerk chicken|Doctor bird
PR:Mofongo|Coquí frog
PA:Sancocho|Harpy eagle, Three-toed sloth
CR:Gallo pinto|Resplendent quetzal, Three-toed sloth
GT:Pepián|Resplendent quetzal
MX:Mole, Tacos|Axolotl, Monarch butterfly
CO:Bandeja paisa, Ajiaco|Andean condor, Cotton-top tamarin
VE:Arepas, Pabellón criollo|Orinoco crocodile, Troupial
EC:Ceviche, Locro de papa|Spectacled bear, Andean condor
PE:Ceviche, Lomo saltado|Vicuña, Andean cock-of-the-rock
BO:Salteñas|Andean flamingo, Llama (domestic)
CL:Empanadas, Pastel de choclo|Guanaco, Puma
AR:Asado, Empanadas|Guanaco, Patagonian mara
UY:Chivito|Capybara, Greater rhea
PY:Sopa paraguaya|Chacoan peccary
BR:Feijoada, Pão de queijo|Jaguar, Toco toucan
AU:Meat pie, Barramundi|Red kangaroo, Koala
NZ:Hāngī, Pavlova|Kiwi, Kea
FJ:Kokoda|Fiji banded iguana
PF:Poisson cru|Humpback whale
WS:Palusami|Tooth-billed pigeon
PG:Mumu|Birds-of-paradise
NC:Bougna|Kagu
KI:Palusami|Green turtle
GU:Kelaguen|Mariana fruit bat
FK:Diddle-dee jam|King penguin, Southern elephant seal
SH:Fishcakes|Wirebird
SJ:Arctic char|Polar bear, Walrus`;
const MAP = new Map(T.trim().split('\n').map((l) => { const [f = '', w = ''] = l.slice(3).split('|'); return [l.slice(0, 2), { food: f.split(', '), wildlife: w.split(', ') }] as const; }));
export const countryNotes = (cc: string): { food: string[]; wildlife: string[] } | undefined => MAP.get(cc);
