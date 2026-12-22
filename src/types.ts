export type Category = 'Coffee' | 'Drinks' | 'Desserts' | 'Food';

export type DishShape =
  | 'cup'
  | 'glass'
  | 'cake'
  | 'donut'
  | 'burger'
  | 'pizza'
  | 'fries'
  | 'deluxe';

/** [radius, angleDeg, height, optionalColorHex] */
export type OrbitAnchor = [number, number, number, number?];

export interface DishItem {
  id: string;
  name: string;
  price: number;
  category: Category;
  tags: string;
  shape: DishShape;
  color: number;
  description: string;
  ingredients: string; // comma-separated
  fallKinds: string; // space-separated MAKE keys
  anchors?: OrbitAnchor[];
  available: boolean;
}

export interface CustomerRecord {
  name: string;
  m: string; // 10-digit mobile
  d: string; // YYYY-MM-DD birth date
  stamps: number;
  last?: string; // Date.toDateString()
  redeemedCount?: number;
  createdAt?: string;
  visits?: number;
  lastLoginAt?: string;
}

export interface CafeSettings {
  cafeName: string;
  staffPin: string;
  stampsRequired: number;
  whatsappCountryCode: string;
  offerBannerEnabled: boolean;
  offerBannerText: string;
  welcomeVoiceEnabled: boolean;
}

export interface ActivityEntry {
  id: string;
  time: string;
  message: string;
  kind: 'stamp' | 'redeem' | 'menu' | 'customer' | 'settings' | 'offer';
}

export interface AnalyticsData {
  dishViews: Record<string, number>;
  categoryTaps: Record<string, number>;
  queries: Record<string, number>;
}

export interface OfferLogEntry {
  id: string;
  time: string;
  customerName: string;
  mobile: string;
  template: string;
  message: string;
}
