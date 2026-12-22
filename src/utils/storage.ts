import {DEFAULT_MENU, DEFAULT_SETTINGS} from '../data/defaultMenu';
import type {
  ActivityEntry,
  AnalyticsData,
  CafeSettings,
  CustomerRecord,
  DishItem,
  OfferLogEntry,
} from '../types';

const MENU_KEY = 'pista_menu_v1';
const SETTINGS_KEY = 'pista_settings_v1';
const ACTIVITY_KEY = 'pista_activity_v1';
const ANALYTICS_KEY = 'pista_analytics_v1';
const OFFER_LOGS_KEY = 'pista_offer_logs_v1';
const LAST_KEY = 'last';

export function readJSON<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function writeJSON<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export function removeKey(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function loadMenu(): DishItem[] {
  const stored = readJSON<DishItem[]>(MENU_KEY);
  if (Array.isArray(stored) && stored.length > 0) {
    return stored;
  }
  return DEFAULT_MENU.map((item) => ({...item}));
}

export function saveMenu(menu: DishItem[]): void {
  writeJSON(MENU_KEY, menu);
}

export function loadSettings(): CafeSettings {
  const stored = readJSON<Partial<CafeSettings>>(SETTINGS_KEY);
  return {
    cafeName: stored?.cafeName?.trim() || DEFAULT_SETTINGS.cafeName,
    staffPin: stored?.staffPin?.trim() || DEFAULT_SETTINGS.staffPin,
    stampsRequired:
      typeof stored?.stampsRequired === 'number' &&
      stored.stampsRequired >= 2 &&
      stored.stampsRequired <= 12
        ? Math.round(stored.stampsRequired)
        : DEFAULT_SETTINGS.stampsRequired,
    whatsappCountryCode:
      stored?.whatsappCountryCode?.replace(/\D/g, '') || '91',
    offerBannerEnabled: Boolean(stored?.offerBannerEnabled),
    offerBannerText: stored?.offerBannerText || '',
    welcomeVoiceEnabled:
      typeof stored?.welcomeVoiceEnabled === 'boolean'
        ? stored.welcomeVoiceEnabled
        : DEFAULT_SETTINGS.welcomeVoiceEnabled,
  };
}

export function saveSettings(settings: CafeSettings): void {
  writeJSON(SETTINGS_KEY, settings);
}

export function getLastMobile(): string | null {
  return readJSON<string | null>(LAST_KEY);
}

export function setLastMobile(mobile: string | null): void {
  writeJSON(LAST_KEY, mobile);
}

export function loadCustomer(mobile: string): CustomerRecord | null {
  const data = readJSON<CustomerRecord>('u' + mobile);
  if (!data || typeof data !== 'object' || !data.m) return null;
  return {
    ...data,
    stamps: Number.isFinite(data.stamps) ? data.stamps : 0,
    redeemedCount: Number.isFinite(data.redeemedCount) ? data.redeemedCount : 0,
    visits: Number.isFinite(data.visits) ? data.visits : 1,
  };
}

export function saveCustomer(customer: CustomerRecord): void {
  writeJSON('u' + customer.m, customer);
}

export function deleteCustomer(mobile: string): void {
  removeKey('u' + mobile);
  if (getLastMobile() === mobile) {
    setLastMobile(null);
  }
}

export function loadAllCustomers(): CustomerRecord[] {
  const list: CustomerRecord[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && /^u[6-9]\d{9}$/.test(k)) {
        const rec = readJSON<CustomerRecord>(k);
        if (rec && rec.m && rec.name) {
          list.push({
            ...rec,
            stamps: Number.isFinite(rec.stamps) ? rec.stamps : 0,
            redeemedCount: Number.isFinite(rec.redeemedCount) ? rec.redeemedCount : 0,
            visits: Number.isFinite(rec.visits) ? rec.visits : 1,
          });
        }
      }
    }
  } catch {
    // ignore
  }
  return list.sort((a, b) => {
    const tA = a.lastLoginAt ? new Date(a.lastLoginAt).getTime() : 0;
    const tB = b.lastLoginAt ? new Date(b.lastLoginAt).getTime() : 0;
    if (tB !== tA) return tB - tA;
    return a.name.localeCompare(b.name);
  });
}

export function isBirthdayToday(birthDate: string): boolean {
  if (!birthDate) return false;
  const b = new Date(birthDate);
  if (Number.isNaN(b.getTime())) return false;
  const t = new Date();
  return b.getUTCDate() === t.getDate() && b.getUTCMonth() === t.getMonth();
}

export function daysUntilBirthday(birthDate: string): number | null {
  if (!birthDate) return null;
  const b = new Date(birthDate);
  if (Number.isNaN(b.getTime())) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let next = new Date(today.getFullYear(), b.getUTCMonth(), b.getUTCDate());
  if (next < today) {
    next = new Date(today.getFullYear() + 1, b.getUTCMonth(), b.getUTCDate());
  }
  return Math.round((next.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function isBirthdayThisMonth(birthDate: string): boolean {
  if (!birthDate) return false;
  const b = new Date(birthDate);
  if (Number.isNaN(b.getTime())) return false;
  return b.getUTCMonth() === new Date().getMonth();
}

export function formatBirthday(birthDate: string): string {
  if (!birthDate) return '—';
  const b = new Date(birthDate);
  if (Number.isNaN(b.getTime())) return birthDate;
  return b.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function loadActivity(): ActivityEntry[] {
  const stored = readJSON<ActivityEntry[]>(ACTIVITY_KEY);
  return Array.isArray(stored) ? stored : [];
}

export function appendActivity(
  message: string,
  kind: ActivityEntry['kind'],
): ActivityEntry[] {
  const entry: ActivityEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    time: new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'}),
    message,
    kind,
  };
  const next = [entry, ...loadActivity()].slice(0, 50);
  writeJSON(ACTIVITY_KEY, next);
  return next;
}

export function clearActivity(): void {
  writeJSON(ACTIVITY_KEY, []);
}

// Analytics tracking
export function loadAnalytics(): AnalyticsData {
  const stored = readJSON<Partial<AnalyticsData>>(ANALYTICS_KEY);
  return {
    dishViews: stored?.dishViews && typeof stored.dishViews === 'object' ? stored.dishViews : {},
    categoryTaps:
      stored?.categoryTaps && typeof stored.categoryTaps === 'object' ? stored.categoryTaps : {},
    queries: stored?.queries && typeof stored.queries === 'object' ? stored.queries : {},
  };
}

export function trackDishView(dishId: string): AnalyticsData {
  const data = loadAnalytics();
  data.dishViews[dishId] = (data.dishViews[dishId] || 0) + 1;
  writeJSON(ANALYTICS_KEY, data);
  return data;
}

export function trackCategoryTap(category: string): AnalyticsData {
  if (category === 'All') return loadAnalytics();
  const data = loadAnalytics();
  data.categoryTaps[category] = (data.categoryTaps[category] || 0) + 1;
  writeJSON(ANALYTICS_KEY, data);
  return data;
}

export function trackSearchQuery(rawQuery: string): AnalyticsData {
  const cleaned = rawQuery.trim().toLowerCase().slice(0, 48);
  if (cleaned.length < 2) return loadAnalytics();
  const data = loadAnalytics();
  data.queries[cleaned] = (data.queries[cleaned] || 0) + 1;
  writeJSON(ANALYTICS_KEY, data);
  return data;
}

export function resetAnalytics(): AnalyticsData {
  const empty: AnalyticsData = {dishViews: {}, categoryTaps: {}, queries: {}};
  writeJSON(ANALYTICS_KEY, empty);
  return empty;
}

// WhatsApp offer helpers
export function buildWhatsAppUrl(
  mobile: string,
  message: string,
  countryCode = '91',
): string {
  const cleanCode = countryCode.replace(/\D/g, '') || '91';
  const cleanMobile = mobile.replace(/\D/g, '');
  const fullNumber = cleanMobile.startsWith(cleanCode) && cleanMobile.length > 10
    ? cleanMobile
    : `${cleanCode}${cleanMobile}`;
  return `https://wa.me/${fullNumber}?text=${encodeURIComponent(message)}`;
}

export function loadOfferLogs(): OfferLogEntry[] {
  const stored = readJSON<OfferLogEntry[]>(OFFER_LOGS_KEY);
  return Array.isArray(stored) ? stored : [];
}

export function appendOfferLog(
  customerName: string,
  mobile: string,
  template: string,
  message: string,
): OfferLogEntry[] {
  const entry: OfferLogEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    time: new Date().toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
    customerName,
    mobile,
    template,
    message,
  };
  const next = [entry, ...loadOfferLogs()].slice(0, 60);
  writeJSON(OFFER_LOGS_KEY, next);
  return next;
}

export function clearOfferLogs(): void {
  writeJSON(OFFER_LOGS_KEY, []);
}
