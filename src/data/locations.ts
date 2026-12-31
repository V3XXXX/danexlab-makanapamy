import type { StateKey } from '@/types';

export interface ManualLocation {
  id: string;
  /** Town / city name as shown to users. */
  name: string;
  state: StateKey;
  lat: number;
  lon: number;
}

/**
 * Lightweight local dataset of Malaysian states, cities and towns.
 * Coordinates are approximate town centres for nearby searches — not GPS fixes or boundaries.
 * Manual selection never calls a geocoding/autocomplete service.
 */
export const MANUAL_LOCATIONS: ManualLocation[] = [
  { id: 'kuala-lumpur', name: 'Kuala Lumpur', state: 'kuala_lumpur', lat: 3.139, lon: 101.6869 },
  { id: 'putrajaya', name: 'Putrajaya', state: 'putrajaya', lat: 2.9264, lon: 101.6964 },
  { id: 'shah-alam', name: 'Shah Alam', state: 'selangor', lat: 3.0733, lon: 101.5185 },
  { id: 'petaling-jaya', name: 'Petaling Jaya', state: 'selangor', lat: 3.1073, lon: 101.6067 },
  { id: 'subang-jaya', name: 'Subang Jaya', state: 'selangor', lat: 3.0567, lon: 101.5851 },
  { id: 'klang', name: 'Klang', state: 'selangor', lat: 3.0449, lon: 101.4456 },
  { id: 'kajang', name: 'Kajang', state: 'selangor', lat: 2.9927, lon: 101.7909 },
  { id: 'rawang', name: 'Rawang', state: 'selangor', lat: 3.3213, lon: 101.5768 },
  { id: 'johor-bahru', name: 'Johor Bahru', state: 'johor', lat: 1.4927, lon: 103.7414 },
  { id: 'batu-pahat', name: 'Batu Pahat', state: 'johor', lat: 1.8548, lon: 102.9325 },
  { id: 'muar', name: 'Muar', state: 'johor', lat: 2.0442, lon: 102.5689 },
  { id: 'kluang', name: 'Kluang', state: 'johor', lat: 2.0301, lon: 103.3185 },
  { id: 'segamat', name: 'Segamat', state: 'johor', lat: 2.5148, lon: 102.8158 },
  { id: 'melaka', name: 'Bandar Melaka', state: 'melaka', lat: 2.1896, lon: 102.2501 },
  { id: 'alor-gajah', name: 'Alor Gajah', state: 'melaka', lat: 2.3833, lon: 102.2089 },
  { id: 'seremban', name: 'Seremban', state: 'negeri_sembilan', lat: 2.7297, lon: 101.9381 },
  { id: 'port-dickson', name: 'Port Dickson', state: 'negeri_sembilan', lat: 2.5225, lon: 101.7968 },
  { id: 'nilai', name: 'Nilai', state: 'negeri_sembilan', lat: 2.8023, lon: 101.7973 },
  { id: 'ipoh', name: 'Ipoh', state: 'perak', lat: 4.5975, lon: 101.0901 },
  { id: 'taiping', name: 'Taiping', state: 'perak', lat: 4.85, lon: 100.7333 },
  { id: 'teluk-intan', name: 'Teluk Intan', state: 'perak', lat: 4.0259, lon: 101.0213 },
  { id: 'lumut', name: 'Lumut', state: 'perak', lat: 4.2323, lon: 100.6316 },
  { id: 'george-town', name: 'George Town', state: 'pulau_pinang', lat: 5.4141, lon: 100.3288 },
  { id: 'butterworth', name: 'Butterworth', state: 'pulau_pinang', lat: 5.3991, lon: 100.3638 },
  { id: 'bukit-mertajam', name: 'Bukit Mertajam', state: 'pulau_pinang', lat: 5.363, lon: 100.4666 },
  { id: 'alor-setar', name: 'Alor Setar', state: 'kedah', lat: 6.1184, lon: 100.3667 },
  { id: 'sungai-petani', name: 'Sungai Petani', state: 'kedah', lat: 5.647, lon: 100.4877 },
  { id: 'langkawi', name: 'Langkawi (Kuah)', state: 'kedah', lat: 6.3528, lon: 99.8 },
  { id: 'kangar', name: 'Kangar', state: 'perlis', lat: 6.4414, lon: 100.1986 },
  { id: 'kota-bharu', name: 'Kota Bharu', state: 'kelantan', lat: 6.1254, lon: 102.2386 },
  { id: 'gua-musang', name: 'Gua Musang', state: 'kelantan', lat: 4.8844, lon: 101.964 },
  { id: 'kuala-terengganu', name: 'Kuala Terengganu', state: 'terengganu', lat: 5.3302, lon: 103.1408 },
  { id: 'dungun', name: 'Dungun', state: 'terengganu', lat: 4.756, lon: 103.416 },
  { id: 'chukai', name: 'Chukai (Kemaman)', state: 'terengganu', lat: 4.2333, lon: 103.4167 },
  { id: 'kuantan', name: 'Kuantan', state: 'pahang', lat: 3.8077, lon: 103.326 },
  { id: 'temerloh', name: 'Temerloh', state: 'pahang', lat: 3.45, lon: 102.4167 },
  { id: 'tanah-rata', name: 'Tanah Rata (Cameron Highlands)', state: 'pahang', lat: 4.4718, lon: 101.3766 },
  { id: 'genting', name: 'Genting Highlands', state: 'pahang', lat: 3.4219, lon: 101.7936 },
  { id: 'kota-kinabalu', name: 'Kota Kinabalu', state: 'sabah', lat: 5.9804, lon: 116.0735 },
  { id: 'sandakan', name: 'Sandakan', state: 'sabah', lat: 5.8394, lon: 118.1172 },
  { id: 'tawau', name: 'Tawau', state: 'sabah', lat: 4.2448, lon: 117.8912 },
  { id: 'lahad-datu', name: 'Lahad Datu', state: 'sabah', lat: 5.0268, lon: 118.327 },
  { id: 'kuching', name: 'Kuching', state: 'sarawak', lat: 1.5535, lon: 110.3593 },
  { id: 'miri', name: 'Miri', state: 'sarawak', lat: 4.3995, lon: 113.9914 },
  { id: 'sibu', name: 'Sibu', state: 'sarawak', lat: 2.3, lon: 111.84 },
  { id: 'bintulu', name: 'Bintulu', state: 'sarawak', lat: 3.1667, lon: 113.0333 },
  { id: 'labuan', name: 'Labuan', state: 'labuan', lat: 5.2831, lon: 115.2308 },
];

export function findManualLocation(id: string): ManualLocation | undefined {
  return MANUAL_LOCATIONS.find((location) => location.id === id);
}
