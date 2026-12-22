import {useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  Cake,
  Check,
  Coffee,
  Crown,
  Download,
  FileSpreadsheet,
  Lock,
  LogOut,
  Megaphone,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
  Users,
  UtensilsCrossed,
  Volume2,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  DEFAULT_MENU,
  DISH_SHAPES,
  FALL_PRESETS,
  TINT_MAP,
  generateDefaultAnchors,
  hexToNumber,
  numberToHex,
} from '../data/defaultMenu';
import type {
  ActivityEntry,
  AnalyticsData,
  CafeSettings,
  Category,
  CustomerRecord,
  DishItem,
  DishShape,
  OfferLogEntry,
} from '../types';
import {
  buildWhatsAppUrl,
  daysUntilBirthday,
  formatBirthday,
  isBirthdayToday,
} from '../utils/storage';
import {playHotelChime} from '../utils/welcomeVoice';
import {WhatsAppOffersTab} from './WhatsAppOffersTab';

type AdminTab = 'overview' | 'menu' | 'customers' | 'offers' | 'settings';

interface AdminPanelProps {
  menu: DishItem[];
  customers: CustomerRecord[];
  currentUserMobile: string | null;
  settings: CafeSettings;
  activity: ActivityEntry[];
  analytics: AnalyticsData;
  offerLogs: OfferLogEntry[];
  thumbs: Record<string, string>;
  onClose: () => void;
  onSaveMenu: (next: DishItem[], logMsg?: string) => void;
  onUpsertCustomer: (customer: CustomerRecord, logMsg?: string, kind?: ActivityEntry['kind']) => void;
  onDeleteCustomer: (mobile: string, name: string) => void;
  onSaveSettings: (next: CafeSettings, logMsg?: string) => void;
  onClearActivity: () => void;
  onResetAnalytics: () => void;
  onLogOffer: (customer: CustomerRecord, template: string, message: string) => void;
  onClearOfferLogs: () => void;
  onImportBackup: (data: {
    menu?: DishItem[];
    customers?: CustomerRecord[];
    settings?: CafeSettings;
    analytics?: AnalyticsData;
  }) => void;
}

const COLOR_SWATCHES = [
  '#9a623a',
  '#a9764f',
  '#ffb522',
  '#c58b55',
  '#5a2f1d',
  '#f06c93',
  '#5c8a2e',
  '#d8402c',
  '#f2b33d',
  '#14757a',
];

function emptyDishForm(): DishFormState {
  return {
    name: '',
    price: '160',
    category: 'Coffee',
    description: '',
    ingredients: 'Espresso,Steamed milk',
    tags: 'hot coffee drink',
    shape: 'cup',
    colorHex: '#9a623a',
    fallKinds: 'bean',
    available: true,
  };
}

interface DishFormState {
  id?: string;
  name: string;
  price: string;
  category: Category;
  description: string;
  ingredients: string;
  tags: string;
  shape: DishShape;
  colorHex: string;
  fallKinds: string;
  available: boolean;
}

function formatLoginTime(iso?: string): string {
  if (!iso) return 'Not recorded';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Not recorded';
  return d.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AdminPanel({
  menu,
  customers,
  currentUserMobile,
  settings,
  activity,
  analytics,
  offerLogs,
  thumbs,
  onClose,
  onSaveMenu,
  onUpsertCustomer,
  onDeleteCustomer,
  onSaveSettings,
  onClearActivity,
  onResetAnalytics,
  onLogOffer,
  onClearOfferLogs,
  onImportBackup,
}: AdminPanelProps) {
  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [tab, setTab] = useState<AdminTab>('overview');
  const [toast, setToast] = useState<string | null>(null);
  const [offerPreset, setOfferPreset] = useState<{
    audience: 'all' | 'birthday_today' | 'birthday_month' | 'reward';
    template: string;
    key: number;
  }>({audience: 'all', template: 'popular', key: 0});

  // Menu state
  const [menuSearch, setMenuSearch] = useState('');
  const [menuCat, setMenuCat] = useState<'All' | Category>('All');
  const [editingDish, setEditingDish] = useState<DishFormState | null>(null);
  const [confirmDeleteDishId, setConfirmDeleteDishId] = useState<string | null>(null);
  const [confirmResetMenu, setConfirmResetMenu] = useState(false);

  // Customer state
  const [custSearch, setCustSearch] = useState('');
  const [custFilter, setCustFilter] = useState<'all' | 'reward' | 'birthday' | 'active'>('all');
  const [confirmDeleteMobile, setConfirmDeleteMobile] = useState<string | null>(null);
  const [editingCustomer, setEditingCustomer] = useState<{
    isNew: boolean;
    name: string;
    m: string;
    d: string;
    stamps: string;
  } | null>(null);
  const [custFormError, setCustFormError] = useState('');

  // Settings state
  const [cafeNameDraft, setCafeNameDraft] = useState(settings.cafeName);
  const [stampsReqDraft, setStampsReqDraft] = useState(String(settings.stampsRequired));
  const [waCodeDraft, setWaCodeDraft] = useState(settings.whatsappCountryCode || '91');
  const [bannerEnabledDraft, setBannerEnabledDraft] = useState(settings.offerBannerEnabled);
  const [bannerTextDraft, setBannerTextDraft] = useState(settings.offerBannerText);
  const [welcomeVoiceEnabledDraft, setWelcomeVoiceEnabledDraft] = useState(
    settings.welcomeVoiceEnabled,
  );
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');
  const [pinChangeMsg, setPinChangeMsg] = useState<{type: 'ok' | 'err'; text: string} | null>(null);
  const [confirmResetAnalytics, setConfirmResetAnalytics] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2600);
  };

  const req = settings.stampsRequired || 6;

  const stats = useMemo(() => {
    const totalStamps = customers.reduce((sum, c) => sum + c.stamps, 0);
    const totalRedeemed = customers.reduce((sum, c) => sum + (c.redeemedCount || 0), 0);
    const totalVisits = customers.reduce((sum, c) => sum + (c.visits || 1), 0);
    const rewardReady = customers.filter((c) => c.stamps >= req);
    const birthdaysToday = customers.filter((c) => isBirthdayToday(c.d));
    const upcomingBirthdays = customers
      .map((c) => ({customer: c, days: daysUntilBirthday(c.d)}))
      .filter((x): x is {customer: CustomerRecord; days: number} => x.days !== null && x.days <= 30)
      .sort((a, b) => a.days - b.days);

    const availableCount = menu.filter((m) => m.available).length;
    const byCategory = CATEGORIES.map((cat) => ({
      cat,
      count: menu.filter((m) => m.category === cat).length,
      available: menu.filter((m) => m.category === cat && m.available).length,
      taps: analytics.categoryTaps[cat] || 0,
    }));

    const rankedDishes = menu
      .map((dish) => ({dish, views: analytics.dishViews[dish.id] || 0}))
      .sort((a, b) => b.views - a.views);
    const totalViews = rankedDishes.reduce((sum, x) => sum + x.views, 0);
    const topDish = rankedDishes[0]?.views ? rankedDishes[0].dish : null;

    const topQueries = Object.entries(analytics.queries)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    const loggedInNow = currentUserMobile
      ? customers.find((c) => c.m === currentUserMobile) ?? null
      : null;

    return {
      totalStamps,
      totalRedeemed,
      totalVisits,
      rewardReady,
      birthdaysToday,
      upcomingBirthdays,
      availableCount,
      byCategory,
      rankedDishes,
      totalViews,
      topDish,
      topQueries,
      loggedInNow,
    };
  }, [customers, menu, analytics, currentUserMobile, req]);

  const filteredMenu = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    return menu.filter(
      (d) =>
        (menuCat === 'All' || d.category === menuCat) &&
        (!q ||
          `${d.name} ${d.description} ${d.ingredients} ${d.tags}`.toLowerCase().includes(q)),
    );
  }, [menu, menuSearch, menuCat]);

  const filteredCustomers = useMemo(() => {
    const q = custSearch.trim().toLowerCase();
    return customers.filter((c) => {
      if (custFilter === 'reward' && c.stamps < req) return false;
      if (custFilter === 'birthday' && !isBirthdayToday(c.d)) return false;
      if (custFilter === 'active' && c.m !== currentUserMobile) return false;
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || c.m.includes(q) || (c.d || '').includes(q);
    });
  }, [customers, custSearch, custFilter, currentUserMobile, req]);

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput === settings.staffPin) {
      setUnlocked(true);
      setPinError('');
      setPinInput('');
    } else {
      setPinError('Incorrect PIN. Please try again.');
      setPinInput('');
    }
  };

  const openOffersPreset = (
    audience: 'all' | 'birthday_today' | 'birthday_month' | 'reward',
    template: string,
  ) => {
    setOfferPreset({audience, template, key: Date.now()});
    setTab('offers');
  };

  const openEditDish = (dish: DishItem) => {
    setEditingDish({
      id: dish.id,
      name: dish.name,
      price: String(dish.price),
      category: dish.category,
      description: dish.description,
      ingredients: dish.ingredients,
      tags: dish.tags,
      shape: dish.shape,
      colorHex: numberToHex(dish.color),
      fallKinds: dish.fallKinds,
      available: dish.available,
    });
  };

  const saveDishForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDish) return;
    const trimmedName = editingDish.name.trim();
    const numericPrice = Math.max(0, Number(editingDish.price) || 0);
    if (!trimmedName) return;

    const ingList = editingDish.ingredients
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const cleanedIng = ingList.join(',') || trimmedName;

    if (editingDish.id) {
      const next = menu.map((item) => {
        if (item.id !== editingDish.id) return item;
        const prevCount = item.ingredients.split(',').filter((s) => s.trim()).length;
        const keepAnchors =
          item.anchors && item.anchors.length === ingList.length && prevCount === ingList.length;
        return {
          ...item,
          name: trimmedName,
          price: numericPrice,
          category: editingDish.category,
          description: editingDish.description.trim() || 'Freshly prepared at the café',
          ingredients: cleanedIng,
          tags: editingDish.tags.trim().toLowerCase() || editingDish.category.toLowerCase(),
          shape: editingDish.shape,
          color: hexToNumber(editingDish.colorHex),
          fallKinds: editingDish.fallKinds,
          available: editingDish.available,
          anchors: keepAnchors ? item.anchors : generateDefaultAnchors(ingList.length || 1),
        };
      });
      onSaveMenu(next, `Updated "${trimmedName}"`);
      flash(`Saved "${trimmedName}"`);
    } else {
      const newDish: DishItem = {
        id: `dish-${Date.now()}`,
        name: trimmedName,
        price: numericPrice,
        category: editingDish.category,
        description: editingDish.description.trim() || 'Freshly prepared at the café',
        ingredients: cleanedIng,
        tags: editingDish.tags.trim().toLowerCase() || editingDish.category.toLowerCase(),
        shape: editingDish.shape,
        color: hexToNumber(editingDish.colorHex),
        fallKinds: editingDish.fallKinds,
        available: editingDish.available,
        anchors: generateDefaultAnchors(ingList.length || 1),
      };
      onSaveMenu([...menu, newDish], `Added "${trimmedName}" (₹${numericPrice})`);
      flash(`Added "${trimmedName}"`);
    }
    setEditingDish(null);
  };

  const toggleDishAvailable = (dish: DishItem) => {
    const next = menu.map((item) =>
      item.id === dish.id ? {...item, available: !item.available} : item,
    );
    onSaveMenu(next, `${dish.name} marked ${!dish.available ? 'available' : 'sold out'}`);
    flash(`${dish.name}: ${!dish.available ? 'Available' : 'Sold out'}`);
  };

  const deleteDish = (dish: DishItem) => {
    if (menu.length <= 1) {
      flash('Keep at least one dish on the menu.');
      setConfirmDeleteDishId(null);
      return;
    }
    const next = menu.filter((d) => d.id !== dish.id);
    onSaveMenu(next, `Removed "${dish.name}"`);
    setConfirmDeleteDishId(null);
    flash(`Removed "${dish.name}"`);
  };

  const handleResetMenu = () => {
    onSaveMenu(
      DEFAULT_MENU.map((item) => ({...item})),
      'Reset menu to defaults',
    );
    setConfirmResetMenu(false);
    flash('Default menu restored');
  };

  const adjustStamps = (c: CustomerRecord, delta: number) => {
    const nextStamps = Math.max(0, Math.min(req, c.stamps + delta));
    if (nextStamps === c.stamps) return;
    const updated: CustomerRecord = {
      ...c,
      stamps: nextStamps,
      ...(delta > 0 ? {last: new Date().toDateString()} : {}),
    };
    onUpsertCustomer(
      updated,
      `${delta > 0 ? 'Stamped' : 'Removed stamp for'} ${c.name} (${nextStamps}/${req})`,
      'stamp',
    );
    flash(`${c.name}: ${nextStamps}/${req} stamps`);
  };

  const redeemCustomer = (c: CustomerRecord) => {
    const updated: CustomerRecord = {
      ...c,
      stamps: 0,
      redeemedCount: (c.redeemedCount || 0) + 1,
    };
    onUpsertCustomer(updated, `Redeemed free coffee for ${c.name}`, 'redeem');
    flash(`Free coffee redeemed for ${c.name}`);
  };

  const saveCustomerForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCustomer) return;
    const cleanName = editingCustomer.name.trim();
    const cleanMobile = editingCustomer.m.trim();
    if (!cleanName) {
      setCustFormError('Enter customer name.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      setCustFormError('Enter a valid 10-digit mobile number starting with 6–9.');
      return;
    }
    if (editingCustomer.isNew && customers.some((c) => c.m === cleanMobile)) {
      setCustFormError('A customer with this mobile number already exists.');
      return;
    }
    const existing = customers.find((c) => c.m === cleanMobile);
    const stampsVal = Math.max(0, Math.min(req, Number(editingCustomer.stamps) || 0));
    const record: CustomerRecord = {
      ...(existing || {
        redeemedCount: 0,
        visits: 1,
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
      }),
      name: cleanName,
      m: cleanMobile,
      d: editingCustomer.d,
      stamps: stampsVal,
    };
    onUpsertCustomer(
      record,
      editingCustomer.isNew ? `Added guest ${cleanName}` : `Updated ${cleanName}`,
      'customer',
    );
    setEditingCustomer(null);
    setCustFormError('');
    flash(editingCustomer.isNew ? `Added ${cleanName}` : `Updated ${cleanName}`);
  };

  const handleExportCsv = () => {
    const headers = [
      'Name',
      'Phone Number',
      'Birth Date',
      'Stamps',
      'Redeemed Free Coffees',
      'Visits',
      'Last Visit',
      'Last Login',
    ];
    const escapeCell = (v: string | number) => `"${String(v ?? '').replaceAll('"', '""')}"`;
    const rows = customers.map((c) =>
      [
        c.name,
        `+${settings.whatsappCountryCode}${c.m}`,
        c.d || '',
        `${c.stamps}/${req}`,
        c.redeemedCount || 0,
        c.visits || 1,
        c.last || '',
        formatLoginTime(c.lastLoginAt),
      ]
        .map(escapeCell)
        .join(','),
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pista-cafe-guests-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    flash('Exported guests CSV');
  };

  const handleSaveGeneralSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = cafeNameDraft.trim() || 'Pista Café';
    const cleanReq = Math.max(2, Math.min(12, Math.round(Number(stampsReqDraft) || 6)));
    const cleanCode = waCodeDraft.replace(/\D/g, '') || '91';
    onSaveSettings(
      {
        ...settings,
        cafeName: cleanName,
        stampsRequired: cleanReq,
        whatsappCountryCode: cleanCode,
        offerBannerEnabled: bannerEnabledDraft,
        offerBannerText: bannerTextDraft.trim(),
        welcomeVoiceEnabled: welcomeVoiceEnabledDraft,
      },
      `Updated café settings (${cleanName}, ${cleanReq} stamps)`,
    );
    setStampsReqDraft(String(cleanReq));
    setWaCodeDraft(cleanCode);
    flash('Settings saved');
  };

  const handleChangePin = (e: React.FormEvent) => {
    e.preventDefault();
    if (currentPin !== settings.staffPin) {
      setPinChangeMsg({type: 'err', text: 'Current PIN is incorrect.'});
      return;
    }
    if (!/^\d{4,8}$/.test(newPin)) {
      setPinChangeMsg({type: 'err', text: 'New PIN must be 4 to 8 digits.'});
      return;
    }
    if (newPin !== confirmNewPin) {
      setPinChangeMsg({type: 'err', text: 'New PIN entries do not match.'});
      return;
    }
    onSaveSettings({...settings, staffPin: newPin}, 'Updated staff PIN');
    setCurrentPin('');
    setNewPin('');
    setConfirmNewPin('');
    setPinChangeMsg({type: 'ok', text: 'Staff PIN updated successfully.'});
  };

  const handleExportBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      settings,
      menu,
      customers,
      analytics,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pista-cafe-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    flash('Backup exported');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        onImportBackup({
          menu: Array.isArray(parsed.menu) ? parsed.menu : undefined,
          customers: Array.isArray(parsed.customers) ? parsed.customers : undefined,
          settings:
            parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : undefined,
          analytics:
            parsed.analytics && typeof parsed.analytics === 'object' ? parsed.analytics : undefined,
        });
        flash('Backup imported successfully');
      } catch {
        flash('Could not read backup file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const quickWhatsAppUrl = (c: CustomerRecord, kind: 'birthday' | 'reward' | 'general') => {
    const text =
      kind === 'birthday'
        ? `Happy Birthday ${c.name}! Celebrate at ${settings.cafeName} today with a special 20% birthday offer + treat.`
        : kind === 'reward'
          ? `Hi ${c.name}! Your free coffee reward is ready at ${settings.cafeName} (${c.stamps}/${req} stamps). Come redeem it today!`
          : `Hi ${c.name}, we have a special offer waiting for you at ${settings.cafeName} today!`;
    return {url: buildWhatsAppUrl(c.m, text, settings.whatsappCountryCode), text};
  };

  // PIN Lock screen
  if (!unlocked) {
    return (
      <div className="mx-auto max-w-md px-4 py-8">
        <button
          type="button"
          onClick={onClose}
          className="mb-5 inline-flex items-center gap-2 rounded-full bg-white/85 px-4 py-2 text-sm font-semibold text-[var(--ink)] shadow-sm transition hover:bg-white cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to café menu
        </button>

        <div className="rounded-3xl bg-white p-6 shadow-xl border border-black/5">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--t0)] text-[var(--jam)]">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="text-3xl font-bold text-[var(--jam)]">{settings.cafeName} Admin</h1>
          <p className="mt-1 text-sm text-[var(--mute)]">
            Enter your staff PIN to view guests, popular dishes, WhatsApp offers, menu items, and settings.
          </p>

          <form onSubmit={handleUnlock} className="mt-5 space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-[var(--ink)]">
                Staff / Admin PIN
              </label>
              <input
                type="password"
                inputMode="numeric"
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value);
                  setPinError('');
                }}
                placeholder="Enter PIN"
                autoFocus
                className="w-full rounded-xl border border-[var(--mute)]/40 bg-white px-4 py-3 text-center text-xl tracking-[0.35em] text-[var(--ink)] outline-none focus:border-[var(--jam)]"
              />
            </div>

            {pinError && (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
                {pinError}
              </p>
            )}

            <button
              type="submit"
              className="w-full rounded-full bg-[var(--jam)] px-5 py-3 text-sm font-semibold text-white shadow-md transition hover:opacity-95 cursor-pointer"
            >
              Unlock admin panel
            </button>
          </form>

          <p className="mt-4 text-center text-xs text-[var(--mute)]">
            Demo PIN: <span className="font-semibold text-[var(--ink)]">1234</span> (stored locally — change in Settings)
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-5 pb-16">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--jam)]">
            <ShieldCheck className="h-4 w-4" />
            Admin panel
          </div>
          <h1 className="text-3xl font-bold text-[var(--jam)]">{settings.cafeName}</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-[var(--ink)] shadow-sm transition hover:bg-[var(--t0)] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Customer view
          </button>
          <button
            type="button"
            onClick={() => setUnlocked(false)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ink)] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 cursor-pointer"
            title="Lock admin panel"
          >
            <LogOut className="h-4 w-4" />
            Lock
          </button>
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div className="mt-3 flex items-center gap-2 rounded-2xl bg-[#1d3b2f] px-4 py-2.5 text-sm font-medium text-[#fff8ea] shadow-lg">
          <Check className="h-4 w-4 text-[#e9c77b]" />
          {toast}
        </div>
      )}

      {/* Navigation */}
      <nav className="mt-4 grid grid-cols-5 gap-1 rounded-2xl sm:rounded-full bg-white p-1.5 shadow-sm">
        {(
          [
            {id: 'overview', label: 'Overview', short: 'Stats', icon: Sparkles},
            {id: 'menu', label: 'Menu', short: 'Menu', icon: UtensilsCrossed},
            {id: 'customers', label: 'Guests', short: 'Guests', icon: Users},
            {id: 'offers', label: 'WhatsApp', short: 'Offers', icon: MessageCircle},
            {id: 'settings', label: 'Settings', short: 'Setup', icon: Settings},
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-w-0 inline-flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 rounded-xl sm:rounded-full px-1 sm:px-2 py-2 sm:py-2.5 text-[10px] sm:text-sm font-semibold transition cursor-pointer ${
                active
                  ? 'bg-[var(--jam)] text-white shadow-sm'
                  : 'text-[var(--ink)] hover:bg-[var(--bg)]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline truncate">{item.label}</span>
              <span className="sm:hidden truncate leading-tight">{item.short}</span>
            </button>
          );
        })}
      </nav>

      {/* OVERVIEW */}
      {tab === 'overview' && (
        <div className="mt-5 space-y-4">
          {/* Currently Logged-in Person Spotlight */}
          {stats.loggedInNow && (() => {
            const c = stats.loggedInNow;
            const wa = quickWhatsAppUrl(c, isBirthdayToday(c.d) ? 'birthday' : c.stamps >= req ? 'reward' : 'general');
            return (
              <div className="rounded-3xl bg-white p-4 shadow-sm border-2 border-[var(--jam)]/30">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                      <span className="h-2 w-2 rounded-full bg-emerald-500" />
                      Currently logged in guest
                    </span>
                    <h3 className="mt-1.5 font-serif text-2xl font-bold text-[var(--ink)]">
                      {c.name}
                    </h3>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--mute)]">
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--ink)]">
                        <Phone className="h-3.5 w-3.5 text-[var(--jam)]" />
                        +{settings.whatsappCountryCode} {c.m}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--ink)]">
                        <Cake className="h-3.5 w-3.5 text-[#bd2f6c]" />
                        {formatBirthday(c.d)}
                      </span>
                      <span>
                        {c.stamps}/{req} stamps · {c.visits || 1} visit(s)
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={wa.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => onLogOffer(c, 'Quick offer', wa.text)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#1f8f4e] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#197841]"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Send WhatsApp offer
                    </a>
                    <button
                      type="button"
                      onClick={() => setTab('customers')}
                      className="rounded-full bg-black/5 px-3.5 py-2 text-xs font-semibold text-[var(--ink)] hover:bg-black/10 cursor-pointer"
                    >
                      View all guests
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* KPI Tiles */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-3xl bg-white p-4 shadow-sm border border-black/5">
              <p className="text-xs font-semibold text-[var(--mute)]">Most popular dish</p>
              <p className="mt-1 truncate font-serif text-xl font-bold text-[var(--jam)]">
                {stats.topDish ? stats.topDish.name : 'No views yet'}
              </p>
              <p className="text-xs text-[var(--mute)]">
                {stats.totalViews} total 3D view(s)
              </p>
            </div>
            <div className="rounded-3xl bg-white p-4 shadow-sm border border-black/5">
              <p className="text-xs font-semibold text-[var(--mute)]">Registered guests</p>
              <p className="mt-1 text-3xl font-bold text-[var(--ink)]">{customers.length}</p>
              <p className="text-xs text-[var(--mute)]">
                {stats.totalVisits} total logins
              </p>
            </div>
            <div className="rounded-3xl bg-white p-4 shadow-sm border border-black/5">
              <p className="text-xs font-semibold text-[var(--mute)]">Menu dishes</p>
              <p className="mt-1 text-3xl font-bold text-[var(--ink)]">{menu.length}</p>
              <p className="text-xs text-[var(--jam)]">{stats.availableCount} available</p>
            </div>
            <div className="rounded-3xl bg-gradient-to-br from-[#1d3b2f] to-[#0f231b] p-4 text-[#fff8ea] shadow-md border border-[#e9c77b]">
              <p className="text-xs font-semibold text-[#e9c77b]">Rewards ready</p>
              <p className="mt-1 text-3xl font-bold">{stats.rewardReady.length}</p>
              <p className="text-xs text-[#fff8ea]/80">
                {stats.totalStamps} active stamps
              </p>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setTab('menu');
                setEditingDish(emptyDishForm());
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--jam)] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:opacity-95 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Add dish
            </button>
            <button
              type="button"
              onClick={() => openOffersPreset('all', 'popular')}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#1f8f4e] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#197841] cursor-pointer"
            >
              <MessageCircle className="h-4 w-4" />
              Send WhatsApp offer
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-[var(--ink)] shadow-sm hover:bg-[var(--t0)] cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Export guests CSV
            </button>
            <button
              type="button"
              onClick={handleExportBackup}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-[var(--ink)] shadow-sm hover:bg-[var(--t0)] cursor-pointer"
            >
              <Download className="h-4 w-4" />
              Backup JSON
            </button>
          </div>

          {/* MOST POPULAR DISHES SECTION */}
          <div className="rounded-3xl bg-white p-5 shadow-sm border border-black/5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-2xl font-bold text-[var(--ink)]">
                <TrendingUp className="h-5 w-5 text-[var(--jam)]" />
                Most popular dishes
              </h3>
              <span className="text-xs font-semibold text-[var(--mute)]">
                Based on live 3D menu views
              </span>
            </div>

            {stats.totalViews === 0 ? (
              <p className="mt-3 rounded-2xl bg-black/[0.03] p-4 text-sm text-[var(--mute)]">
                As guests open and inspect dishes in 3D on the menu, the most viewed dishes will automatically rank here.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {stats.rankedDishes.slice(0, 6).map(({dish, views}, idx) => {
                  const maxViews = stats.rankedDishes[0]?.views || 1;
                  const pct = Math.round((views / maxViews) * 100);
                  const share = Math.round((views / Math.max(1, stats.totalViews)) * 100);
                  return (
                    <div
                      key={dish.id}
                      className={`flex items-center gap-3 rounded-2xl p-2.5 ${
                        idx === 0 ? 'bg-[var(--bg)] ring-1 ring-[var(--jam)]/30' : ''
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          idx === 0
                            ? 'bg-[#c99a45] text-white'
                            : 'bg-black/5 text-[var(--ink)]'
                        }`}
                      >
                        {idx === 0 ? <Crown className="h-3.5 w-3.5" /> : idx + 1}
                      </span>
                      <div
                        className="h-11 w-14 shrink-0 overflow-hidden rounded-xl flex items-center justify-center"
                        style={{backgroundColor: TINT_MAP[dish.category]}}
                      >
                        {thumbs[dish.id] ? (
                          <img src={thumbs[dish.id]} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <UtensilsCrossed className="h-4 w-4 text-black/40" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="truncate font-semibold text-sm text-[var(--ink)]">
                            {dish.name}{' '}
                            {idx === 0 && (
                              <span className="ml-1 rounded-full bg-[var(--jam)] px-2 py-0.5 text-[10px] font-semibold text-white">
                                #1 Most loved
                              </span>
                            )}
                          </span>
                          <span className="text-xs font-bold text-[var(--jam)]">
                            {views} view{views === 1 ? '' : 's'} ({share}%)
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-black/5">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{width: `${pct}%`, backgroundColor: 'var(--jam)'}}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Birthdays & Rewards */}
          <div className="grid gap-3 sm:grid-cols-2">
            {/* Upcoming Birthdays */}
            <div className="rounded-3xl bg-[#fff0f6] p-4 shadow-sm border border-[#ffc1da]">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-xl font-bold text-[#561536]">
                  <Cake className="h-5 w-5 text-[#bd2f6c]" />
                  Upcoming birthdays (30 days)
                </h3>
                {stats.birthdaysToday.length > 0 && (
                  <button
                    type="button"
                    onClick={() => openOffersPreset('birthday_today', 'birthday')}
                    className="rounded-full bg-[#bd2f6c] px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                  >
                    Message all
                  </button>
                )}
              </div>
              {stats.upcomingBirthdays.length === 0 ? (
                <p className="mt-2 text-xs text-[#561536]/75">
                  No guest birthdays in the next 30 days yet.
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {stats.upcomingBirthdays.slice(0, 5).map(({customer: c, days}) => {
                    const wa = quickWhatsAppUrl(c, 'birthday');
                    return (
                      <div
                        key={c.m}
                        className="flex items-center justify-between gap-2 rounded-2xl bg-white/85 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#561536]">{c.name}</p>
                          <p className="text-[11px] text-[#561536]/75">
                            {days === 0 ? 'Today 🎂' : `In ${days} day${days === 1 ? '' : 's'}`} ·{' '}
                            {formatBirthday(c.d)} · {c.m}
                          </p>
                        </div>
                        <a
                          href={wa.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => onLogOffer(c, 'Birthday special', wa.text)}
                          className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[#1f8f4e] px-2.5 py-1 text-[11px] font-semibold text-white"
                        >
                          <MessageCircle className="h-3 w-3" />
                          Wish
                        </a>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Reward Ready */}
            <div className="rounded-3xl bg-white p-4 shadow-sm border border-[#e9c77b]">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-xl font-bold text-[#1d3b2f]">
                  <Coffee className="h-5 w-5 text-[#c99a45]" />
                  Free coffee ready ({stats.rewardReady.length})
                </h3>
                {stats.rewardReady.length > 0 && (
                  <button
                    type="button"
                    onClick={() => openOffersPreset('reward', 'reward')}
                    className="rounded-full bg-[#1d3b2f] px-2.5 py-1 text-[11px] font-semibold text-[#e9c77b] cursor-pointer"
                  >
                    Notify all
                  </button>
                )}
              </div>
              {stats.rewardReady.length === 0 ? (
                <p className="mt-2 text-xs text-[var(--mute)]">
                  Guests who reach {req} stamps will show up here for redemption.
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {stats.rewardReady.map((c) => {
                    const wa = quickWhatsAppUrl(c, 'reward');
                    return (
                      <div
                        key={c.m}
                        className="flex items-center justify-between gap-2 rounded-2xl bg-[#f8f5ec] px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#1d3b2f]">{c.name}</p>
                          <p className="text-[11px] text-[var(--mute)]">
                            {c.m} · {c.stamps}/{req} stamps
                          </p>
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <a
                            href={wa.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => onLogOffer(c, 'Free coffee ready', wa.text)}
                            className="rounded-full bg-[#1f8f4e] p-1.5 text-white"
                            title="Send WhatsApp reward notice"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                          </a>
                          <button
                            type="button"
                            onClick={() => redeemCustomer(c)}
                            className="rounded-full bg-[#1d3b2f] px-2.5 py-1 text-[11px] font-semibold text-[#e9c77b] hover:opacity-90 cursor-pointer"
                          >
                            Redeem
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Categories & Search Requests */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-3xl bg-white p-5 shadow-sm border border-black/5">
              <h3 className="text-xl font-bold text-[var(--ink)]">Categories & interest</h3>
              <div className="mt-3 space-y-3">
                {stats.byCategory.map(({cat, count, available, taps}) => {
                  const pct = menu.length ? Math.round((count / menu.length) * 100) : 0;
                  return (
                    <div key={cat}>
                      <div className="mb-1 flex justify-between text-xs font-medium">
                        <span className="font-semibold text-[var(--ink)]">{cat}</span>
                        <span className="text-[var(--mute)]">
                          {available}/{count} dishes · {taps} tap{taps === 1 ? '' : 's'}
                        </span>
                      </div>
                      <div className="h-2.5 overflow-hidden rounded-full bg-black/5">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{width: `${pct}%`, backgroundColor: TINT_MAP[cat]}}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-3xl bg-white p-5 shadow-sm border border-black/5">
              <h3 className="text-xl font-bold text-[var(--ink)]">Top voice & search requests</h3>
              {stats.topQueries.length === 0 ? (
                <p className="mt-3 text-xs text-[var(--mute)]">
                  Popular words guests ask the voice assistant or search bar will appear here.
                </p>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  {stats.topQueries.map(([term, count]) => (
                    <span
                      key={term}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)]"
                    >
                      “{term}”
                      <b className="rounded-full bg-[var(--jam)] px-1.5 py-0.5 text-[10px] text-white">
                        {count}
                      </b>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Activity log */}
          <div className="rounded-3xl bg-white p-5 shadow-sm border border-black/5">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold text-[var(--ink)]">Recent activity</h3>
              {activity.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onClearActivity();
                    flash('Activity cleared');
                  }}
                  className="text-xs font-semibold text-[var(--mute)] hover:text-[var(--ink)] cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
            {activity.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--mute)]">
                No activity recorded yet. Logins, stamps, redemptions, offers, and menu updates appear here.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-black/5">
                {activity.slice(0, 8).map((entry) => (
                  <li key={entry.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="text-[var(--ink)]">{entry.message}</span>
                    <span className="shrink-0 text-xs text-[var(--mute)]">{entry.time}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* MENU MANAGEMENT */}
      {tab === 'menu' && (
        <div className="mt-5 space-y-4">
          {editingDish && (
            <form
              onSubmit={saveDishForm}
              className="rounded-3xl bg-white p-5 shadow-lg border-2 border-[var(--jam)]/30 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-2xl font-bold text-[var(--jam)]">
                  {editingDish.id ? 'Edit dish' : 'Add new dish'}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingDish(null)}
                  className="rounded-full p-2 text-[var(--mute)] hover:bg-black/5 cursor-pointer"
                  aria-label="Cancel"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--ink)]">
                    Dish name *
                  </label>
                  <input
                    required
                    value={editingDish.name}
                    onChange={(e) => setEditingDish({...editingDish, name: e.target.value})}
                    placeholder="e.g. Hazelnut Latte"
                    className="w-full rounded-xl border border-black/15 px-3 py-2.5 text-sm outline-none focus:border-[var(--jam)]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--ink)]">
                    Price (₹) *
                  </label>
                  <input
                    required
                    type="number"
                    min={0}
                    step={1}
                    value={editingDish.price}
                    onChange={(e) => setEditingDish({...editingDish, price: e.target.value})}
                    className="w-full rounded-xl border border-black/15 px-3 py-2.5 text-sm outline-none focus:border-[var(--jam)]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--ink)]">
                    Category
                  </label>
                  <select
                    value={editingDish.category}
                    onChange={(e) =>
                      setEditingDish({...editingDish, category: e.target.value as Category})
                    }
                    className="w-full rounded-xl border border-black/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-[var(--jam)]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--ink)]">
                    3D shape
                  </label>
                  <select
                    value={editingDish.shape}
                    onChange={(e) =>
                      setEditingDish({...editingDish, shape: e.target.value as DishShape})
                    }
                    className="w-full rounded-xl border border-black/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-[var(--jam)]"
                  >
                    {DISH_SHAPES.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--ink)]">
                  Short description
                </label>
                <input
                  value={editingDish.description}
                  onChange={(e) => setEditingDish({...editingDish, description: e.target.value})}
                  placeholder="Smooth espresso with roasted hazelnut"
                  className="w-full rounded-xl border border-black/15 px-3 py-2.5 text-sm outline-none focus:border-[var(--jam)]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--ink)]">
                  Ingredients (comma-separated — shown as 3D orbiting labels)
                </label>
                <input
                  value={editingDish.ingredients}
                  onChange={(e) => setEditingDish({...editingDish, ingredients: e.target.value})}
                  placeholder="Espresso,Milk,Hazelnut syrup,Foam"
                  className="w-full rounded-xl border border-black/15 px-3 py-2.5 text-sm outline-none focus:border-[var(--jam)]"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--ink)]">
                    Voice & search tags (space-separated)
                  </label>
                  <input
                    value={editingDish.tags}
                    onChange={(e) => setEditingDish({...editingDish, tags: e.target.value})}
                    placeholder="hot sweet coffee drink"
                    className="w-full rounded-xl border border-black/15 px-3 py-2.5 text-sm outline-none focus:border-[var(--jam)]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--ink)]">
                    Falling background ingredients
                  </label>
                  <select
                    value={editingDish.fallKinds}
                    onChange={(e) => setEditingDish({...editingDish, fallKinds: e.target.value})}
                    className="w-full rounded-xl border border-black/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-[var(--jam)]"
                  >
                    {FALL_PRESETS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[var(--ink)]">
                  3D accent color
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {COLOR_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setEditingDish({...editingDish, colorHex: hex})}
                      className={`h-7 w-7 rounded-full border-2 transition cursor-pointer ${
                        editingDish.colorHex.toLowerCase() === hex.toLowerCase()
                          ? 'scale-110 border-[var(--ink)]'
                          : 'border-white shadow-sm'
                      }`}
                      style={{backgroundColor: hex}}
                      aria-label={`Color ${hex}`}
                    />
                  ))}
                  <input
                    type="color"
                    value={editingDish.colorHex}
                    onChange={(e) => setEditingDish({...editingDish, colorHex: e.target.value})}
                    className="h-8 w-12 cursor-pointer rounded-lg border border-black/15 bg-white p-0.5"
                    aria-label="Custom dish color"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-sm font-medium text-[var(--ink)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingDish.available}
                  onChange={(e) => setEditingDish({...editingDish, available: e.target.checked})}
                  className="h-4 w-4 accent-[var(--jam)]"
                />
                Available on menu right now
              </label>

              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingDish(null)}
                  className="rounded-full bg-black/5 px-5 py-2.5 text-sm font-semibold text-[var(--ink)] hover:bg-black/10 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-[var(--jam)] px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-95 cursor-pointer"
                >
                  {editingDish.id ? 'Save changes' : 'Add dish'}
                </button>
              </div>
            </form>
          )}

          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--mute)]" />
              <input
                type="search"
                value={menuSearch}
                onChange={(e) => setMenuSearch(e.target.value)}
                placeholder="Search dishes..."
                className="w-full rounded-full bg-white py-2.5 pl-10 pr-4 text-sm shadow-sm outline-none focus:ring-2 focus:ring-[var(--jam)]/30"
              />
            </div>
            <button
              type="button"
              onClick={() => setEditingDish(emptyDishForm())}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--jam)] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-95 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Add dish
            </button>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1">
            {(['All', ...CATEGORIES] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setMenuCat(c)}
                className={`whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-semibold transition cursor-pointer ${
                  menuCat === c
                    ? 'bg-[var(--jam)] text-white'
                    : 'bg-white text-[var(--ink)] shadow-sm hover:bg-[var(--t0)]'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {filteredMenu.length === 0 ? (
              <div className="rounded-3xl bg-white p-6 text-center text-sm text-[var(--mute)] shadow-sm">
                No dishes match your filter.
              </div>
            ) : (
              filteredMenu.map((dish) => {
                const views = analytics.dishViews[dish.id] || 0;
                const isTop = stats.topDish?.id === dish.id && views > 0;
                return (
                  <div
                    key={dish.id}
                    className={`flex flex-col gap-3 rounded-3xl bg-white p-3.5 shadow-sm border border-black/5 sm:flex-row sm:items-center ${
                      dish.available ? '' : 'opacity-70'
                    }`}
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div
                        className="h-16 w-20 shrink-0 overflow-hidden rounded-2xl flex items-center justify-center"
                        style={{backgroundColor: TINT_MAP[dish.category]}}
                      >
                        {thumbs[dish.id] ? (
                          <img src={thumbs[dish.id]} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <UtensilsCrossed className="h-5 w-5 text-black/40" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="truncate font-serif text-xl font-bold text-[var(--ink)]">
                            {dish.name}
                          </h4>
                          <span className="rounded-full bg-black/5 px-2.5 py-0.5 text-xs font-semibold text-[var(--ink)]">
                            {dish.category}
                          </span>
                          {isTop && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#c99a45] px-2 py-0.5 text-[11px] font-semibold text-white">
                              <Crown className="h-3 w-3" /> Most popular
                            </span>
                          )}
                          {!dish.available && (
                            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                              Sold out
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs text-[var(--mute)]">{dish.description}</p>
                        <p className="mt-0.5 text-sm font-bold text-[var(--jam)]">
                          ₹{dish.price}
                          <span className="ml-2 text-xs font-normal text-[var(--mute)]">
                            {views} view{views === 1 ? '' : 's'}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleDishAvailable(dish)}
                        className={`rounded-full px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                          dish.available
                            ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                            : 'bg-amber-50 text-amber-900 hover:bg-amber-100'
                        }`}
                      >
                        {dish.available ? 'In stock' : 'Mark in stock'}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditDish(dish)}
                        className="inline-flex items-center gap-1 rounded-full bg-black/5 px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:bg-black/10 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      {confirmDeleteDishId === dish.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => deleteDish(dish)}
                            className="rounded-full bg-red-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteDishId(null)}
                            className="rounded-full bg-black/5 px-2.5 py-1.5 text-xs font-semibold text-[var(--ink)] cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteDishId(dish.id)}
                          className="rounded-full p-2 text-red-600 hover:bg-red-50 cursor-pointer"
                          aria-label={`Delete ${dish.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="pt-2 flex justify-end">
            {confirmResetMenu ? (
              <div className="flex items-center gap-2 rounded-full bg-white px-4 py-2 shadow-sm">
                <span className="text-xs font-semibold text-[var(--ink)]">
                  Restore original 10 dishes?
                </span>
                <button
                  type="button"
                  onClick={handleResetMenu}
                  className="rounded-full bg-[var(--jam)] px-3 py-1 text-xs font-semibold text-white cursor-pointer"
                >
                  Yes, restore
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetMenu(false)}
                  className="rounded-full bg-black/5 px-3 py-1 text-xs font-semibold text-[var(--ink)] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmResetMenu(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[var(--mute)] shadow-sm hover:text-[var(--ink)] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset default menu
              </button>
            )}
          </div>
        </div>
      )}

      {/* GUESTS (NAME, PHONE, BIRTHDAY, LOGINS, STAMPS & WHATSAPP) */}
      {tab === 'customers' && (
        <div className="mt-5 space-y-4">
          {editingCustomer && (
            <form
              onSubmit={saveCustomerForm}
              className="rounded-3xl bg-white p-5 shadow-lg border-2 border-[var(--jam)]/30 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-2xl font-bold text-[var(--jam)]">
                  {editingCustomer.isNew ? 'Add guest' : 'Edit guest'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setEditingCustomer(null);
                    setCustFormError('');
                  }}
                  className="rounded-full p-2 text-[var(--mute)] hover:bg-black/5 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--ink)]">
                    Name *
                  </label>
                  <input
                    required
                    value={editingCustomer.name}
                    onChange={(e) =>
                      setEditingCustomer({...editingCustomer, name: e.target.value})
                    }
                    className="w-full rounded-xl border border-black/15 px-3 py-2.5 text-sm outline-none focus:border-[var(--jam)]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--ink)]">
                    Phone number (10 digits) *
                  </label>
                  <input
                    required
                    maxLength={10}
                    inputMode="numeric"
                    disabled={!editingCustomer.isNew}
                    value={editingCustomer.m}
                    onChange={(e) =>
                      setEditingCustomer({
                        ...editingCustomer,
                        m: e.target.value.replace(/\D/g, '').slice(0, 10),
                      })
                    }
                    className="w-full rounded-xl border border-black/15 px-3 py-2.5 text-sm outline-none focus:border-[var(--jam)] disabled:bg-black/5 disabled:text-[var(--mute)]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--ink)]">
                    Birth date
                  </label>
                  <input
                    type="date"
                    value={editingCustomer.d}
                    onChange={(e) =>
                      setEditingCustomer({...editingCustomer, d: e.target.value})
                    }
                    className="w-full rounded-xl border border-black/15 px-3 py-2.5 text-sm outline-none focus:border-[var(--jam)]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--ink)]">
                    Stamps (0–{req})
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={req}
                    value={editingCustomer.stamps}
                    onChange={(e) =>
                      setEditingCustomer({...editingCustomer, stamps: e.target.value})
                    }
                    className="w-full rounded-xl border border-black/15 px-3 py-2.5 text-sm outline-none focus:border-[var(--jam)]"
                  />
                </div>
              </div>

              {custFormError && (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                  {custFormError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setEditingCustomer(null);
                    setCustFormError('');
                  }}
                  className="rounded-full bg-black/5 px-4 py-2 text-sm font-semibold text-[var(--ink)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-[var(--jam)] px-5 py-2 text-sm font-semibold text-white cursor-pointer"
                >
                  {editingCustomer.isNew ? 'Add guest' : 'Save guest'}
                </button>
              </div>
            </form>
          )}

          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--mute)]" />
              <input
                type="search"
                value={custSearch}
                onChange={(e) => setCustSearch(e.target.value)}
                placeholder="Search name, phone, or birthday..."
                className="w-full rounded-full bg-white py-2.5 pl-10 pr-4 text-sm shadow-sm outline-none focus:ring-2 focus:ring-[var(--jam)]/30"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2.5 text-xs font-semibold text-[var(--ink)] shadow-sm hover:bg-[var(--t0)] cursor-pointer"
              >
                <FileSpreadsheet className="h-4 w-4" />
                CSV
              </button>
              <button
                type="button"
                onClick={() => {
                  setCustFormError('');
                  setEditingCustomer({isNew: true, name: '', m: '', d: '', stamps: '0'});
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--jam)] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-95 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Add guest
              </button>
            </div>
          </div>

          {/* Filter pills */}
          <div className="flex flex-wrap gap-2">
            {(
              [
                {id: 'all', label: `All (${customers.length})`},
                ...(currentUserMobile ? [{id: 'active' as const, label: 'Logged in now (1)'}] : []),
                {id: 'reward', label: `Reward ready (${stats.rewardReady.length})`},
                {id: 'birthday', label: `Birthdays today (${stats.birthdaysToday.length})`},
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setCustFilter(f.id)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  custFilter === f.id
                    ? 'bg-[var(--jam)] text-white'
                    : 'bg-white text-[var(--ink)] shadow-sm hover:bg-[var(--t0)]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Customer Records */}
          <div className="space-y-3">
            {filteredCustomers.length === 0 ? (
              <div className="rounded-3xl bg-white p-6 text-center text-sm text-[var(--mute)] shadow-sm">
                No registered guests match this view yet.
              </div>
            ) : (
              filteredCustomers.map((c) => {
                const ready = c.stamps >= req;
                const bday = isBirthdayToday(c.d);
                const isActive = c.m === currentUserMobile;
                const wa = quickWhatsAppUrl(c, bday ? 'birthday' : ready ? 'reward' : 'general');
                return (
                  <div
                    key={c.m}
                    className={`rounded-3xl bg-white p-4 shadow-sm border ${
                      isActive
                        ? 'border-[var(--jam)] ring-1 ring-[var(--jam)]/30'
                        : ready
                          ? 'border-[#e9c77b] ring-1 ring-[#e9c77b]/40'
                          : 'border-black/5'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-serif text-xl font-bold text-[var(--ink)]">
                            {c.name}
                          </h4>
                          {isActive && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-900">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                              Logged in
                            </span>
                          )}
                          {bday && (
                            <span className="rounded-full bg-[#ffc1da] px-2.5 py-0.5 text-xs font-semibold text-[#561536]">
                              🎂 Birthday
                            </span>
                          )}
                          {ready && (
                            <span className="rounded-full bg-[#1d3b2f] px-2.5 py-0.5 text-xs font-semibold text-[#e9c77b]">
                              Free coffee ready
                            </span>
                          )}
                        </div>

                        {/* Clear Name / Phone / Birthday grid */}
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                          <span className="inline-flex items-center gap-1 font-semibold text-[var(--ink)]">
                            <Phone className="h-3.5 w-3.5 text-[var(--jam)]" />
                            +{settings.whatsappCountryCode} {c.m}
                          </span>
                          <span className="inline-flex items-center gap-1 font-semibold text-[var(--ink)]">
                            <Cake className="h-3.5 w-3.5 text-[#bd2f6c]" />
                            Birthday: {formatBirthday(c.d)}
                          </span>
                        </div>

                        <p className="text-[11px] text-[var(--mute)]">
                          Visits: {c.visits || 1}
                          {c.lastLoginAt ? ` · Last login: ${formatLoginTime(c.lastLoginAt)}` : ''}
                          {c.redeemedCount ? ` · ${c.redeemedCount} redeemed` : ''}
                        </p>
                      </div>

                      <div className="text-right">
                        <span className="text-sm font-bold text-[var(--jam)]">
                          {c.stamps}/{req}
                        </span>
                        <span className="ml-1 text-xs text-[var(--mute)]">stamps</span>
                      </div>
                    </div>

                    <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-black/5">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100, (c.stamps / req) * 100)}%`,
                          background: ready
                            ? 'linear-gradient(90deg, #1d3b2f, #c99a45)'
                            : 'var(--jam)',
                        }}
                      />
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => adjustStamps(c, -1)}
                          disabled={c.stamps <= 0}
                          className="rounded-full bg-black/5 px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:bg-black/10 disabled:opacity-40 cursor-pointer"
                        >
                          −1
                        </button>
                        <button
                          type="button"
                          onClick={() => adjustStamps(c, 1)}
                          disabled={c.stamps >= req}
                          className="rounded-full bg-[var(--jam)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-40 cursor-pointer"
                        >
                          +1 stamp
                        </button>
                        {ready && (
                          <button
                            type="button"
                            onClick={() => redeemCustomer(c)}
                            className="rounded-full bg-[#1d3b2f] px-3 py-1.5 text-xs font-semibold text-[#e9c77b] hover:opacity-90 cursor-pointer"
                          >
                            Redeem reward
                          </button>
                        )}
                        <a
                          href={wa.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() =>
                            onLogOffer(
                              c,
                              bday ? 'Birthday special' : ready ? 'Free coffee ready' : 'Quick offer',
                              wa.text,
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-full bg-[#1f8f4e] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#197841]"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          WhatsApp
                        </a>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setCustFormError('');
                            setEditingCustomer({
                              isNew: false,
                              name: c.name,
                              m: c.m,
                              d: c.d,
                              stamps: String(c.stamps),
                            });
                          }}
                          className="inline-flex items-center gap-1 rounded-full bg-black/5 px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:bg-black/10 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        {confirmDeleteMobile === c.m ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteCustomer(c.m, c.name);
                                setConfirmDeleteMobile(null);
                                flash(`Deleted ${c.name}`);
                              }}
                              className="rounded-full bg-red-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteMobile(null)}
                              className="rounded-full bg-black/5 px-2.5 py-1.5 text-xs font-semibold text-[var(--ink)] cursor-pointer"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteMobile(c.m)}
                            className="rounded-full p-2 text-red-600 hover:bg-red-50 cursor-pointer"
                            aria-label={`Delete ${c.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* WHATSAPP OFFERS */}
      {tab === 'offers' && (
        <WhatsAppOffersTab
          key={offerPreset.key}
          customers={customers}
          menu={menu}
          topDish={stats.topDish}
          settings={settings}
          offerLogs={offerLogs}
          preselectedAudience={offerPreset.audience}
          preselectedTemplate={offerPreset.template}
          onLogOffer={(customer, template, message) => {
            onLogOffer(customer, template, message);
            flash(`WhatsApp offer opened for ${customer.name}`);
          }}
          onClearOfferLogs={() => {
            onClearOfferLogs();
            flash('Sent offers log cleared');
          }}
          onNotify={flash}
        />
      )}

      {/* SETTINGS */}
      {tab === 'settings' && (
        <div className="mt-5 space-y-4">
          <form
            onSubmit={handleSaveGeneralSettings}
            className="rounded-3xl bg-white p-5 shadow-sm border border-black/5 space-y-4"
          >
            <h3 className="text-2xl font-bold text-[var(--ink)]">Café, rewards & notifications</h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--ink)]">
                  Café name
                </label>
                <input
                  value={cafeNameDraft}
                  onChange={(e) => setCafeNameDraft(e.target.value)}
                  className="w-full rounded-xl border border-black/15 px-3 py-2.5 text-sm outline-none focus:border-[var(--jam)]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--ink)]">
                  Stamps for free coffee (2–12)
                </label>
                <input
                  type="number"
                  min={2}
                  max={12}
                  value={stampsReqDraft}
                  onChange={(e) => setStampsReqDraft(e.target.value)}
                  className="w-full rounded-xl border border-black/15 px-3 py-2.5 text-sm outline-none focus:border-[var(--jam)]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--ink)]">
                  WhatsApp country code
                </label>
                <input
                  inputMode="numeric"
                  maxLength={4}
                  value={waCodeDraft}
                  onChange={(e) => setWaCodeDraft(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="91"
                  className="w-full rounded-xl border border-black/15 px-3 py-2.5 text-sm outline-none focus:border-[var(--jam)]"
                />
              </div>
            </div>

            {/* In-app offer banner */}
            <div className="rounded-2xl bg-[var(--bg)] p-4 space-y-2.5 border border-[var(--jam)]/15">
              <div className="flex items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--ink)] cursor-pointer">
                  <Megaphone className="h-4 w-4 text-[var(--jam)]" />
                  Show live offer banner to customers
                </label>
                <input
                  type="checkbox"
                  checked={bannerEnabledDraft}
                  onChange={(e) => setBannerEnabledDraft(e.target.checked)}
                  className="h-4 w-4 accent-[var(--jam)] cursor-pointer"
                />
              </div>
              <input
                value={bannerTextDraft}
                onChange={(e) => setBannerTextDraft(e.target.value)}
                placeholder="e.g. Today only: 20% off Cold coffee & Chocolate cake!"
                className="w-full rounded-xl border border-black/15 bg-white px-3 py-2 text-sm outline-none focus:border-[var(--jam)]"
              />
            </div>

            {/* Hotel-style Welcome Chime */}
            <div className="rounded-2xl bg-[#f8f5ec] p-4 border border-[#e9c77b]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-sm font-semibold text-[#1d3b2f] cursor-pointer">
                  <Volume2 className="h-4 w-4 text-[#c99a45]" />
                  Welcome chime on guest sign-in
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => playHotelChime()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#1d3b2f] px-3.5 py-1.5 text-xs font-semibold text-[#fff8ea] hover:opacity-90 cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-[#e9c77b]" />
                    Test chime
                  </button>
                  <input
                    type="checkbox"
                    checked={welcomeVoiceEnabledDraft}
                    onChange={(e) => setWelcomeVoiceEnabledDraft(e.target.checked)}
                    className="h-4 w-4 accent-[#1d3b2f] cursor-pointer"
                  />
                </div>
              </div>
              <p className="mt-1.5 text-[11px] text-[var(--mute)]">
                Plays a soft welcome chime when a guest signs in to open the menu.
              </p>
            </div>

            <button
              type="submit"
              className="rounded-full bg-[var(--jam)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-95 cursor-pointer"
            >
              Save café settings
            </button>
          </form>

          <form
            onSubmit={handleChangePin}
            className="rounded-3xl bg-white p-5 shadow-sm border border-black/5 space-y-4"
          >
            <h3 className="text-2xl font-bold text-[var(--ink)]">Change staff PIN</h3>
            <p className="text-xs text-[var(--mute)]">
              This PIN unlocks both the Admin Panel and the loyalty card stamp button.
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--ink)]">
                  Current PIN
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  value={currentPin}
                  onChange={(e) => {
                    setCurrentPin(e.target.value);
                    setPinChangeMsg(null);
                  }}
                  className="w-full rounded-xl border border-black/15 px-3 py-2.5 text-sm outline-none focus:border-[var(--jam)]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--ink)]">
                  New PIN (4–8 digits)
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  value={newPin}
                  onChange={(e) => {
                    setNewPin(e.target.value.replace(/\D/g, '').slice(0, 8));
                    setPinChangeMsg(null);
                  }}
                  className="w-full rounded-xl border border-black/15 px-3 py-2.5 text-sm outline-none focus:border-[var(--jam)]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--ink)]">
                  Confirm new PIN
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  value={confirmNewPin}
                  onChange={(e) => {
                    setConfirmNewPin(e.target.value.replace(/\D/g, '').slice(0, 8));
                    setPinChangeMsg(null);
                  }}
                  className="w-full rounded-xl border border-black/15 px-3 py-2.5 text-sm outline-none focus:border-[var(--jam)]"
                />
              </div>
            </div>
            {pinChangeMsg && (
              <p
                className={`rounded-xl px-3 py-2 text-xs font-semibold ${
                  pinChangeMsg.type === 'ok'
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'bg-red-50 text-red-700'
                }`}
              >
                {pinChangeMsg.text}
              </p>
            )}
            <button
              type="submit"
              className="rounded-full bg-[var(--ink)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 cursor-pointer"
            >
              Update PIN
            </button>
          </form>

          <div className="rounded-3xl bg-white p-5 shadow-sm border border-black/5 space-y-3">
            <h3 className="text-2xl font-bold text-[var(--ink)]">Data, analytics & backup</h3>
            <p className="text-xs text-[var(--mute)]">
              Export guest lists to CSV, back up your entire café data as JSON, or reset dish view statistics.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportBackup}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--jam)] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95 cursor-pointer"
              >
                <Download className="h-4 w-4" />
                Export JSON backup
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-full bg-black/5 px-4 py-2.5 text-sm font-semibold text-[var(--ink)] hover:bg-black/10 cursor-pointer"
              >
                <FileSpreadsheet className="h-4 w-4" />
                Export guests CSV
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-full bg-black/5 px-4 py-2.5 text-sm font-semibold text-[var(--ink)] hover:bg-black/10 cursor-pointer"
              >
                <Upload className="h-4 w-4" />
                Import backup
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={handleImportFile}
              />

              {confirmResetAnalytics ? (
                <div className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1.5">
                  <span className="text-xs font-semibold text-red-800">Reset dish views?</span>
                  <button
                    type="button"
                    onClick={() => {
                      onResetAnalytics();
                      setConfirmResetAnalytics(false);
                      flash('Analytics reset');
                    }}
                    className="rounded-full bg-red-600 px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResetAnalytics(false)}
                    className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-[var(--ink)] cursor-pointer"
                  >
                    No
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmResetAnalytics(true)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset analytics
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
