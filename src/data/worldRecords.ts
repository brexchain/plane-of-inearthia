/** Well-documented records, shown as context in the detail cards. */
export interface WorldRecord { id: string; category: 'sailing' | 'aviation' | 'ocean' | 'space' | 'cable' | 'nature'; title: string; value: string; year?: number }
export const WORLD_RECORDS: WorldRecord[] = [
  { id: 'jules-verne', category: 'sailing', title: 'Fastest crewed sail around the world (Sodebo Ultim 3)', value: '40 d 10 h 45 min', year: 2026 },
  { id: 'vendee', category: 'sailing', title: 'Vendée Globe race record (Charlie Dalin)', value: '64 d 19 h 22 min', year: 2025 },
  { id: 'iss-crew', category: 'space', title: 'ISS continuously crewed', value: 'since 2 November 2000', year: 2000 },
  { id: 'polyakov', category: 'space', title: 'Longest single spaceflight (Valeri Polyakov, Mir)', value: '437 days', year: 1995 },
  { id: 'longest-route', category: 'aviation', title: 'Longest scheduled passenger route (Singapore–New York JFK)', value: '≈ 15,350 km' },
  { id: 'sr71', category: 'aviation', title: 'Absolute speed record, air-breathing crewed jet (SR-71A)', value: '3,529.6 km/h', year: 1976 },
  { id: 'trieste', category: 'ocean', title: 'First crewed dive to Challenger Deep (Trieste)', value: '23 January 1960', year: 1960 },
  { id: 'valdivia', category: 'nature', title: 'Strongest instrumentally recorded earthquake (Valdivia, Chile)', value: 'Mw 9.5', year: 1960 },
];
export const recordsFor = (c: WorldRecord['category']): WorldRecord[] => WORLD_RECORDS.filter((r) => r.category === c);
