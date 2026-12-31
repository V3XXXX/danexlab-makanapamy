import type { CopyKey } from '@/lib/i18n';

export interface CityPreset {
  id: string;
  name: string;
  nameKey: CopyKey;
  lat: number;
  lon: number;
  /** Short editorial note used by the map fallback list. */
  noteMs: string;
  noteEn: string;
}

/**
 * Curated keyless fallback areas. These are NOT live nearby results; the map labels them
 * “Kawasan contoh” when Overpass is unavailable.
 */
export const CITY_PRESETS: CityPreset[] = [
  {
    id: 'kuala-lumpur', name: 'Kuala Lumpur', nameKey: 'weather.placeKualaLumpur', lat: 3.139, lon: 101.6869,
    noteMs: 'Jalan Alor, Kampung Baru, Brickfields — semua dalam satu bandar.', noteEn: 'Jalan Alor, Kampung Baru, Brickfields — all within one city.',
  },
  {
    id: 'penang', name: 'Penang', nameKey: 'weather.placePenang', lat: 5.4141, lon: 100.3288,
    noteMs: 'George Town: ratu char kway teow dan laksa asam.', noteEn: 'George Town: queen of char kway teow and assam laksa.',
  },
  {
    id: 'johor-bahru', name: 'Johor Bahru', nameKey: 'weather.placeJohorBahru', lat: 1.4927, lon: 103.7414,
    noteMs: 'Muar, Batu Pahat dan JB — laluan mee bandung dan laksa Johor.', noteEn: 'Muar, Batu Pahat and JB — home turf of mee bandung and laksa Johor.',
  },
  {
    id: 'kuching', name: 'Kuching', nameKey: 'weather.placeKuching', lat: 1.5535, lon: 110.3593,
    noteMs: 'Kolo mee, laksa Sarawak dan kek lapis di Waterfront.', noteEn: 'Kolo mee, laksa Sarawak and layer cake by the Waterfront.',
  },
  {
    id: 'kota-kinabalu', name: 'Kota Kinabalu', nameKey: 'weather.placeKotaKinabalu', lat: 5.9804, lon: 116.0735,
    noteMs: 'Gaya Street, Tuaran mee dan makanan laut pantai.', noteEn: 'Gaya Street, Tuaran mee and coastal seafood.',
  },
  {
    id: 'ipoh', name: 'Ipoh', nameKey: 'weather.placeIpoh', lat: 4.5975, lon: 101.0901,
    noteMs: 'Kai si hor fun, nasi ganja dan kopi putih yang serius.', noteEn: 'Kai si hor fun, nasi ganja and seriously good white coffee.',
  },
  {
    id: 'kuantan', name: 'Kuantan', nameKey: 'weather.placeKuantan', lat: 3.8077, lon: 103.326,
    noteMs: 'Tepi pantai, ikan bakar dan gulai tempoyak ikan patin.', noteEn: 'Coastal stalls, grilled fish and patin in fermented durian gravy.',
  },
  {
    id: 'kota-bharu', name: 'Kota Bharu', nameKey: 'weather.placeKotaBharu', lat: 6.1254, lon: 102.2386,
    noteMs: 'Nasi kerabu, ayam percik dan pasar Siti Khadijah.', noteEn: 'Nasi kerabu, ayam percik and the Siti Khadijah market.',
  },
  {
    id: 'alor-setar', name: 'Alor Setar', nameKey: 'weather.placeAlorSetar', lat: 6.1184, lon: 100.3667,
    noteMs: 'Laksa Kedah, pulut inti dan sawah hijau.', noteEn: 'Kedah laksa, pulut inti and endless green paddy fields.',
  },
  {
    id: 'melaka', name: 'Melaka', nameKey: 'weather.placeMelaka', lat: 2.1896, lon: 102.2501,
    noteMs: 'Jonker Street, satay celup dan cendol gula melaka.', noteEn: 'Jonker Street, satay celup and palm-sugar cendol.',
  },
];

export function getCityPreset(id: string): CityPreset {
  return CITY_PRESETS.find((city) => city.id === id) ?? CITY_PRESETS[0]!;
}

export function osmViewUrl(lat: number, lon: number, zoom = 15): string {
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=${zoom}/${lat}/${lon}`;
}
