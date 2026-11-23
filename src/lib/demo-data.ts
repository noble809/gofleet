/**
 * Demo fleet: 7 branches, 15 cars, category prices and extras.
 *
 * Single source for BOTH:
 *   - supabase/seed.sql (generated: `npm run seed:generate`)
 *   - the frontend's demo mode, used when no Supabase project is configured.
 *
 * GoFleet is fictional. Branch addresses, prices and descriptions are placeholders
 * (PROJECT.md §6, §12). Keep this file free of runtime imports so Node can run the
 * seed generator on it directly (type-only imports are erased).
 *
 * TODO(open-question #2): real branches and how the 15 cars are split between them.
 * TODO(open-question #5): final extras list and prices.
 */
import type { Branch, CarCategory, Currency, Extra, Fuel, Transmission } from '@/types/domain';

export interface DemoCar {
  id: string;
  slug: string;
  branchId: string;
  make: string;
  model: string;
  year: number;
  category: CarCategory;
  seats: number;
  doors: number;
  luggage: number;
  transmission: Transmission;
  fuel: Fuel;
  rangeKm: number | null;
  /** Per-car override (minor units, branch currency); null = category price. */
  dailyPriceOverride: number | null;
  photos: string[];
  descriptionEn: string;
  descriptionFr: string;
}

const branchId = (n: number) => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const carId = (n: number) => `20000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const extraId = (n: number) => `30000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const B = {
  LON: branchId(1),
  LHR: branchId(2),
  MAN: branchId(3),
  PAR: branchId(4),
  CDG: branchId(5),
  LYO: branchId(6),
  NCE: branchId(7),
} as const;

const gb = { country: 'GB', currency: 'GBP', timezone: 'Europe/London', deliveryFee: 25_00 } as const;
const fr = { country: 'FR', currency: 'EUR', timezone: 'Europe/Paris', deliveryFee: 30_00 } as const;
const hours = { opensAt: '07:00', closesAt: '22:00', deliveryRadiusKm: 25 } as const;

export const demoBranches: Branch[] = [
  { id: B.LON, code: 'LON', slug: 'london-kings-cross', name: "London King's Cross", ...gb, ...hours, addressLine: 'Goods Way', city: 'London', postcode: 'N1C', latitude: 51.5347, longitude: -0.1246 },
  { id: B.LHR, code: 'LHR', slug: 'london-heathrow', name: 'London Heathrow', ...gb, ...hours, addressLine: 'Northern Perimeter Road', city: 'London', postcode: 'TW6', latitude: 51.4775, longitude: -0.4614 },
  { id: B.MAN, code: 'MAN', slug: 'manchester-piccadilly', name: 'Manchester Piccadilly', ...gb, ...hours, addressLine: 'Store Street', city: 'Manchester', postcode: 'M1', latitude: 53.4774, longitude: -2.2309 },
  { id: B.PAR, code: 'PAR', slug: 'paris-gare-de-lyon', name: 'Paris Gare de Lyon', ...fr, ...hours, addressLine: 'Place Louis-Armand', city: 'Paris', postcode: '75012', latitude: 48.8443, longitude: 2.3744 },
  { id: B.CDG, code: 'CDG', slug: 'paris-cdg', name: 'Paris CDG', ...fr, ...hours, addressLine: 'Aéroport Charles-de-Gaulle', city: 'Roissy-en-France', postcode: '95700', latitude: 49.0097, longitude: 2.5479 },
  { id: B.LYO, code: 'LYO', slug: 'lyon-part-dieu', name: 'Lyon Part-Dieu', ...fr, ...hours, addressLine: 'Boulevard Marius-Vivier-Merle', city: 'Lyon', postcode: '69003', latitude: 45.7606, longitude: 4.8594 },
  { id: B.NCE, code: 'NCE', slug: 'nice-cote-dazur', name: "Nice Côte d'Azur", ...fr, ...hours, addressLine: 'Aéroport Nice Côte d’Azur', city: 'Nice', postcode: '06200', latitude: 43.6584, longitude: 7.2159 },
];

/** Daily price per category, per currency, in minor units. */
export const demoCategoryPrices: Record<Currency, Record<CarCategory, number>> = {
  GBP: { suv: 145_00, luxury: 189_00, electric: 99_00, van: 129_00 },
  EUR: { suv: 169_00, luxury: 219_00, electric: 119_00, van: 149_00 },
};

export const demoCars: DemoCar[] = [
  // ---- England (GBP) ----
  {
    id: carId(1), slug: 'range-rover-sport-london', branchId: B.LON,
    make: 'Range Rover', model: 'Sport', year: 2025, category: 'suv',
    seats: 5, doors: 5, luggage: 4, transmission: 'automatic', fuel: 'hybrid', rangeKm: null,
    dailyPriceOverride: null, photos: [],
    descriptionEn: 'Commanding, quiet and quick. Air suspension, a heated leather cabin and room for four large cases make it our most-requested car for long weekends out of town.',
    descriptionFr: 'Imposant, silencieux et vif. Suspension pneumatique, habitacle cuir chauffé et place pour quatre grandes valises : notre voiture la plus demandée pour les longs week-ends.',
  },
  {
    id: carId(2), slug: 'mercedes-s-class-london', branchId: B.LON,
    make: 'Mercedes-Benz', model: 'S-Class', year: 2025, category: 'luxury',
    seats: 5, doors: 4, luggage: 3, transmission: 'automatic', fuel: 'hybrid', rangeKm: null,
    dailyPriceOverride: null, photos: [],
    descriptionEn: 'The executive saloon, made for arriving rested. Massage seats, rear comfort package and near-silent electric running in town.',
    descriptionFr: 'La berline de direction, pensée pour arriver reposé. Sièges massants, confort arrière et conduite électrique quasi silencieuse en ville.',
  },
  {
    id: carId(3), slug: 'tesla-model-y-london', branchId: B.LON,
    make: 'Tesla', model: 'Model Y', year: 2025, category: 'electric',
    seats: 5, doors: 5, luggage: 4, transmission: 'automatic', fuel: 'electric', rangeKm: 530,
    dailyPriceOverride: null, photos: [],
    descriptionEn: 'Practical, fully electric and charged before every rental. Access to the Supercharger network is included.',
    descriptionFr: 'Pratique, 100 % électrique et rechargée avant chaque location. Accès au réseau Superchargeur inclus.',
  },
  {
    id: carId(4), slug: 'bmw-x5-heathrow', branchId: B.LHR,
    make: 'BMW', model: 'X5', year: 2024, category: 'suv',
    seats: 5, doors: 5, luggage: 4, transmission: 'automatic', fuel: 'hybrid', rangeKm: null,
    dailyPriceOverride: 135_00, photos: [],
    descriptionEn: 'A composed plug-in hybrid SUV waiting at the terminal. Big boot, adaptive cruise control and Apple CarPlay.',
    descriptionFr: 'Un SUV hybride rechargeable posé, qui vous attend au terminal. Grand coffre, régulateur adaptatif et Apple CarPlay.',
  },
  {
    id: carId(5), slug: 'mercedes-v-class-heathrow', branchId: B.LHR,
    make: 'Mercedes-Benz', model: 'V-Class', year: 2024, category: 'van',
    seats: 7, doors: 5, luggage: 6, transmission: 'automatic', fuel: 'diesel', rangeKm: null,
    dailyPriceOverride: null, photos: [],
    descriptionEn: 'Seven leather seats, sliding doors on both sides and space for everyone’s luggage. Ideal for airport runs with family or clients.',
    descriptionFr: 'Sept sièges cuir, portes coulissantes des deux côtés et de la place pour tous les bagages. Idéal pour les trajets aéroport en famille ou avec des clients.',
  },
  {
    id: carId(6), slug: 'porsche-taycan-manchester', branchId: B.MAN,
    make: 'Porsche', model: 'Taycan', year: 2025, category: 'electric',
    seats: 4, doors: 4, luggage: 2, transmission: 'automatic', fuel: 'electric', rangeKm: 590,
    dailyPriceOverride: 165_00, photos: [],
    descriptionEn: 'An electric sports saloon with a real sense of occasion. Fast charging, four proper seats and a long range.',
    descriptionFr: 'Une berline sportive électrique qui fait de chaque trajet un événement. Recharge rapide, quatre vraies places et une grande autonomie.',
  },
  {
    id: carId(7), slug: 'volvo-xc90-manchester', branchId: B.MAN,
    make: 'Volvo', model: 'XC90', year: 2024, category: 'suv',
    seats: 7, doors: 5, luggage: 4, transmission: 'automatic', fuel: 'hybrid', rangeKm: null,
    dailyPriceOverride: 125_00, photos: [],
    descriptionEn: 'Seven seats, Scandinavian calm and every safety system Volvo makes. Our pick for families heading to the Lakes or the Peak District.',
    descriptionFr: 'Sept places, le calme scandinave et tous les systèmes de sécurité Volvo. Notre choix pour les familles en route vers la campagne.',
  },
  // ---- France (EUR) ----
  {
    id: carId(8), slug: 'range-rover-sport-paris', branchId: B.PAR,
    make: 'Range Rover', model: 'Sport', year: 2025, category: 'suv',
    seats: 5, doors: 5, luggage: 4, transmission: 'automatic', fuel: 'hybrid', rangeKm: null,
    dailyPriceOverride: null, photos: [],
    descriptionEn: 'Commanding, quiet and quick. Air suspension, a heated leather cabin and room for four large cases.',
    descriptionFr: 'Imposant, silencieux et vif. Suspension pneumatique, habitacle cuir chauffé et place pour quatre grandes valises.',
  },
  {
    id: carId(9), slug: 'bmw-7-series-paris', branchId: B.PAR,
    make: 'BMW', model: '7 Series', year: 2025, category: 'luxury',
    seats: 5, doors: 4, luggage: 3, transmission: 'automatic', fuel: 'hybrid', rangeKm: null,
    dailyPriceOverride: null, photos: [],
    descriptionEn: 'A flagship saloon with a lounge-like rear cabin. Panoramic roof, ambient lighting and a quiet, smooth hybrid drive.',
    descriptionFr: 'Une berline de prestige à l’arrière digne d’un salon. Toit panoramique, éclairage d’ambiance et motorisation hybride douce et silencieuse.',
  },
  {
    id: carId(10), slug: 'polestar-3-paris', branchId: B.PAR,
    make: 'Polestar', model: '3', year: 2025, category: 'electric',
    seats: 5, doors: 5, luggage: 4, transmission: 'automatic', fuel: 'electric', rangeKm: 610,
    dailyPriceOverride: null, photos: [],
    descriptionEn: 'A spacious electric SUV with Google built in and a long real-world range. Fully charged at pick-up.',
    descriptionFr: 'Un SUV électrique spacieux avec Google intégré et une grande autonomie réelle. Chargé à 100 % au départ.',
  },
  {
    id: carId(11), slug: 'audi-q7-paris-cdg', branchId: B.CDG,
    make: 'Audi', model: 'Q7', year: 2024, category: 'suv',
    seats: 7, doors: 5, luggage: 4, transmission: 'automatic', fuel: 'diesel', rangeKm: null,
    dailyPriceOverride: 159_00, photos: [],
    descriptionEn: 'Seven seats and quattro all-wheel drive, ready at the airport for the drive to the Alps or the coast.',
    descriptionFr: 'Sept places et transmission intégrale quattro, prête à l’aéroport pour la route des Alpes ou de la côte.',
  },
  {
    id: carId(12), slug: 'mercedes-v-class-paris-cdg', branchId: B.CDG,
    make: 'Mercedes-Benz', model: 'V-Class', year: 2024, category: 'van',
    seats: 7, doors: 5, luggage: 6, transmission: 'manual', fuel: 'diesel', rangeKm: null,
    dailyPriceOverride: null, photos: [],
    descriptionEn: 'Seven leather seats and space for everyone’s luggage. Ideal for airport transfers with family or clients.',
    descriptionFr: 'Sept sièges cuir et de la place pour tous les bagages. Idéal pour les transferts aéroport en famille ou avec des clients.',
  },
  {
    id: carId(13), slug: 'porsche-cayenne-lyon', branchId: B.LYO,
    make: 'Porsche', model: 'Cayenne', year: 2025, category: 'suv',
    seats: 5, doors: 5, luggage: 3, transmission: 'automatic', fuel: 'hybrid', rangeKm: null,
    dailyPriceOverride: 199_00, photos: [],
    descriptionEn: 'A sports car disguised as an SUV. Sharp handling for the mountain roads around Lyon, comfortable on the motorway.',
    descriptionFr: 'Une sportive déguisée en SUV. Précise sur les routes de montagne autour de Lyon, confortable sur l’autoroute.',
  },
  {
    id: carId(14), slug: 'bmw-ix-lyon', branchId: B.LYO,
    make: 'BMW', model: 'iX', year: 2025, category: 'electric',
    seats: 5, doors: 5, luggage: 4, transmission: 'automatic', fuel: 'electric', rangeKm: 600,
    dailyPriceOverride: 139_00, photos: [],
    descriptionEn: 'A calm, roomy electric SUV with a minimalist cabin and fast charging. Charged before every rental.',
    descriptionFr: 'Un SUV électrique calme et spacieux, à l’habitacle épuré et à la recharge rapide. Rechargé avant chaque location.',
  },
  {
    id: carId(15), slug: 'mercedes-s-class-nice', branchId: B.NCE,
    make: 'Mercedes-Benz', model: 'S-Class', year: 2025, category: 'luxury',
    seats: 5, doors: 4, luggage: 3, transmission: 'automatic', fuel: 'hybrid', rangeKm: null,
    dailyPriceOverride: 229_00, photos: [],
    descriptionEn: 'The executive saloon for the Riviera. Massage seats, rear comfort package and near-silent running along the coast.',
    descriptionFr: 'La berline de direction pour la Riviera. Sièges massants, confort arrière et conduite quasi silencieuse le long de la côte.',
  },
];

type ExtraSeed = Omit<Extra, 'id' | 'currency' | 'price' | 'excess'> & {
  price: Record<Currency, number>;
  excess: Record<Currency, number> | null;
};

const extraSeeds: ExtraSeed[] = [
  {
    code: 'protection_basic', kind: 'protection', pricing: 'per_day', maxQuantity: 1, isRecommended: false, sortOrder: 1,
    price: { GBP: 0, EUR: 0 }, excess: { GBP: 1500_00, EUR: 1750_00 },
    nameEn: 'Basic', nameFr: 'Essentielle',
    descriptionEn: 'Third-party cover and collision damage waiver.',
    descriptionFr: 'Responsabilité civile et garantie dommages par collision.',
  },
  {
    code: 'protection_plus', kind: 'protection', pricing: 'per_day', maxQuantity: 1, isRecommended: false, sortOrder: 2,
    price: { GBP: 14_00, EUR: 16_00 }, excess: { GBP: 500_00, EUR: 600_00 },
    nameEn: 'Plus', nameFr: 'Plus',
    descriptionEn: 'Lower excess, plus glass and tyre cover.',
    descriptionFr: 'Franchise réduite, vitres et pneus couverts.',
  },
  {
    code: 'protection_full', kind: 'protection', pricing: 'per_day', maxQuantity: 1, isRecommended: true, sortOrder: 3,
    price: { GBP: 24_00, EUR: 28_00 }, excess: { GBP: 0, EUR: 0 },
    nameEn: 'Full', nameFr: 'Intégrale',
    descriptionEn: 'No excess. Glass, tyres, theft and roadside assistance included.',
    descriptionFr: 'Sans franchise. Vitres, pneus, vol et assistance incluses.',
  },
  {
    code: 'child_seat', kind: 'addon', pricing: 'per_day', maxQuantity: 3, isRecommended: false, sortOrder: 10,
    price: { GBP: 6_00, EUR: 7_00 }, excess: null,
    nameEn: 'Child seat', nameFr: 'Siège enfant',
    descriptionEn: 'Infant, toddler or booster seat, fitted for you.',
    descriptionFr: 'Siège bébé, enfant ou rehausseur, installé pour vous.',
  },
  {
    code: 'additional_driver', kind: 'addon', pricing: 'per_day', maxQuantity: 2, isRecommended: false, sortOrder: 11,
    price: { GBP: 10_00, EUR: 12_00 }, excess: null,
    nameEn: 'Additional driver', nameFr: 'Conducteur supplémentaire',
    descriptionEn: 'Share the driving. Each driver adds their licence details.',
    descriptionFr: 'Partagez la conduite. Chaque conducteur renseigne son permis.',
  },
  {
    code: 'sat_nav', kind: 'addon', pricing: 'per_day', maxQuantity: 1, isRecommended: false, sortOrder: 12,
    price: { GBP: 5_00, EUR: 6_00 }, excess: null,
    nameEn: 'Sat nav', nameFr: 'GPS',
    descriptionEn: 'Portable navigation with up-to-date European maps.',
    descriptionFr: 'Navigation portable avec cartes européennes à jour.',
  },
  {
    code: 'unlimited_mileage', kind: 'addon', pricing: 'per_day', maxQuantity: 1, isRecommended: false, sortOrder: 13,
    price: { GBP: 15_00, EUR: 18_00 }, excess: null,
    nameEn: 'Unlimited mileage', nameFr: 'Kilométrage illimité',
    descriptionEn: 'Drive as far as you like. Otherwise 250 km a day is included.',
    descriptionFr: 'Roulez autant que vous voulez. Sinon, 250 km par jour sont inclus.',
  },
];

export const demoExtras: Extra[] = (['GBP', 'EUR'] as const).flatMap((currency, c) =>
  extraSeeds.map((seed, i) => ({
    ...seed,
    id: extraId(c * 100 + i + 1),
    currency,
    price: seed.price[currency],
    excess: seed.excess ? seed.excess[currency] : null,
  })),
);
