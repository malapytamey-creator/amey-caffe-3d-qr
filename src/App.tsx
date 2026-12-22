import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Megaphone, ShieldCheck} from 'lucide-react';
import {AdminPanel} from './components/AdminPanel';
import {DishStage} from './components/DishStage';
import {IngredientRain} from './components/IngredientRain';
import {LoyaltyCard} from './components/LoyaltyCard';
import {VoiceAssistant} from './components/VoiceAssistant';
import {CATEGORIES, TINT_MAP, applyTheme} from './data/defaultMenu';
import type {
  ActivityEntry,
  AnalyticsData,
  CafeSettings,
  Category,
  CustomerRecord,
  DishItem,
  OfferLogEntry,
} from './types';
import {
  appendActivity,
  appendOfferLog,
  clearActivity,
  clearOfferLogs,
  deleteCustomer,
  getLastMobile,
  isBirthdayToday,
  loadActivity,
  loadAllCustomers,
  loadAnalytics,
  loadCustomer,
  loadMenu,
  loadOfferLogs,
  loadSettings,
  resetAnalytics,
  saveCustomer,
  saveMenu,
  saveSettings,
  setLastMobile,
  trackCategoryTap,
  trackDishView,
  trackSearchQuery,
  writeJSON,
} from './utils/storage';
import {playHotelChime} from './utils/welcomeVoice';

type ViewTab = 'vMenu' | 'vLoyal';

export default function App() {
  const [menu, setMenu] = useState<DishItem[]>(() => loadMenu());
  const [settings, setSettings] = useState<CafeSettings>(() => loadSettings());
  const [customers, setCustomers] = useState<CustomerRecord[]>(() => loadAllCustomers());
  const [activity, setActivity] = useState<ActivityEntry[]>(() => loadActivity());
  const [analytics, setAnalytics] = useState<AnalyticsData>(() => loadAnalytics());
  const [offerLogs, setOfferLogs] = useState<OfferLogEntry[]>(() => loadOfferLogs());

  const [user, setUser] = useState<CustomerRecord | null>(() => {
    const last = getLastMobile();
    return last ? loadCustomer(last) : null;
  });

  const [adminOpen, setAdminOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<ViewTab>('vMenu');
  const [activeDishId, setActiveDishId] = useState<string>(() => {
    const starter =
      menu.find((d) => d.shape === 'deluxe') ??
      menu.find((d) => d.category === 'Food') ??
      menu[0];
    return starter?.id ?? '';
  });
  const [cat, setCat] = useState<'All' | Category>('All');
  const [search, setSearch] = useState('');
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [shineMap, setShineMap] = useState<Record<string, number>>({});

  // Login form fields
  const [loginName, setLoginName] = useState('');
  const [loginMobile, setLoginMobile] = useState('');
  const [loginBirth, setLoginBirth] = useState('');

  const stageRef = useRef<HTMLDivElement>(null);
  const scrollTimerRef = useRef<number | null>(null);
  const searchTrackTimerRef = useRef<number | null>(null);

  const activeDish = useMemo(
    () => menu.find((d) => d.id === activeDishId) ?? menu[0],
    [menu, activeDishId],
  );

  // Sync page theme and mobile browser address-bar color with active dish category
  useEffect(() => {
    const category = activeDish ? activeDish.category : 'Food';
    applyTheme(category);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', TINT_MAP[category] || '#cdeeb0');
    }
  }, [activeDish]);

  useEffect(() => {
    if (menu.length > 0 && !menu.some((d) => d.id === activeDishId)) {
      setActiveDishId(menu[0].id);
    }
  }, [menu, activeDishId]);

  const handleThumbnailsReady = useCallback((next: Record<string, string>) => {
    setThumbs((prev) => {
      const sameKeys = Object.keys(next).every((k) => prev[k] === next[k]);
      if (sameKeys && Object.keys(next).length === Object.keys(prev).length) return prev;
      return {...prev, ...next};
    });
  }, []);

  const triggerShine = useCallback((ids: string[], gapMs = 0) => {
    const next: Record<string, number> = {};
    ids.forEach((id, idx) => {
      next[id] = idx * gapMs;
    });
    setShineMap(next);
    window.setTimeout(() => {
      setShineMap((curr) => {
        const copy = {...curr};
        ids.forEach((id) => delete copy[id]);
        return copy;
      });
    }, ids.length * gapMs + 850);
  }, []);

  const filteredDishes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menu
      .filter(
        (d) =>
          (cat === 'All' || d.category === cat) &&
          `${d.name} ${d.ingredients}`.toLowerCase().includes(q),
      )
      .sort((a, b) => {
        const score = (d: DishItem) =>
          d.shape === 'deluxe' ? 0 : d.category === 'Food' ? 1 : 2;
        return score(a) - score(b);
      });
  }, [menu, cat, search]);

  const handleSelectDish = (dishId: string) => {
    setActiveDishId(dishId);
    setAnalytics(trackDishView(dishId));
    triggerShine([dishId]);
    if (scrollTimerRef.current) {
      window.clearTimeout(scrollTimerRef.current);
    }
    scrollTimerRef.current = window.setTimeout(() => {
      stageRef.current?.scrollIntoView({behavior: 'smooth'});
    }, 700);
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    if (searchTrackTimerRef.current) {
      window.clearTimeout(searchTrackTimerRef.current);
    }
    if (value.trim().length >= 3) {
      searchTrackTimerRef.current = window.setTimeout(() => {
        setAnalytics(trackSearchQuery(value));
      }, 900);
    }
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const m = loginMobile.trim();
    const existing = loadCustomer(m);
    const nextUser: CustomerRecord = {
      ...(existing || {
        stamps: 0,
        m,
        name: loginName.trim(),
        d: loginBirth,
        redeemedCount: 0,
        createdAt: new Date().toISOString(),
        visits: 0,
      }),
      name: loginName.trim(),
      m,
      d: loginBirth,
      visits: (existing?.visits || 0) + 1,
      lastLoginAt: new Date().toISOString(),
    };
    saveCustomer(nextUser);
    setLastMobile(m);
    setUser(nextUser);
    setCustomers(loadAllCustomers());
    setActivity(appendActivity(`${nextUser.name} (${nextUser.m}) signed in`, 'customer'));

    if (settings.welcomeVoiceEnabled) {
      playHotelChime();
    }
  };

  const handleSignOut = () => {
    setLastMobile(null);
    setUser(null);
    setActiveTab('vMenu');
    setLoginName('');
    setLoginMobile('');
    setLoginBirth('');
  };

  const handleUpsertCustomer = (
    customer: CustomerRecord,
    logMsg?: string,
    kind: ActivityEntry['kind'] = 'customer',
  ) => {
    saveCustomer(customer);
    setCustomers(loadAllCustomers());
    if (user && user.m === customer.m) {
      setUser(customer);
    }
    if (logMsg) {
      setActivity(appendActivity(logMsg, kind));
    }
  };

  const handleDeleteCustomer = (mobile: string, name: string) => {
    deleteCustomer(mobile);
    setCustomers(loadAllCustomers());
    if (user && user.m === mobile) {
      setUser(null);
    }
    setActivity(appendActivity(`Removed guest ${name}`, 'customer'));
  };

  const handleSaveMenu = (next: DishItem[], logMsg?: string) => {
    saveMenu(next);
    setMenu(next);
    if (logMsg) {
      setActivity(appendActivity(logMsg, 'menu'));
    }
  };

  const handleSaveSettings = (next: CafeSettings, logMsg?: string) => {
    saveSettings(next);
    setSettings(next);
    if (logMsg) {
      setActivity(appendActivity(logMsg, 'settings'));
    }
  };

  const handleImportBackup = (data: {
    menu?: DishItem[];
    customers?: CustomerRecord[];
    settings?: CafeSettings;
    analytics?: AnalyticsData;
  }) => {
    if (data.menu && data.menu.length > 0) {
      saveMenu(data.menu);
      setMenu(data.menu);
    }
    if (data.settings) {
      const merged: CafeSettings = {
        cafeName: data.settings.cafeName || settings.cafeName,
        staffPin: data.settings.staffPin || settings.staffPin,
        stampsRequired: data.settings.stampsRequired || settings.stampsRequired,
        whatsappCountryCode: data.settings.whatsappCountryCode || settings.whatsappCountryCode,
        offerBannerEnabled: Boolean(data.settings.offerBannerEnabled),
        offerBannerText: data.settings.offerBannerText || '',
        welcomeVoiceEnabled:
          typeof data.settings.welcomeVoiceEnabled === 'boolean'
            ? data.settings.welcomeVoiceEnabled
            : settings.welcomeVoiceEnabled,
      };
      saveSettings(merged);
      setSettings(merged);
    }
    if (data.customers) {
      data.customers.forEach((c) => {
        if (c && c.m && c.name) {
          saveCustomer(c);
        }
      });
      setCustomers(loadAllCustomers());
      if (user) {
        setUser(loadCustomer(user.m));
      }
    }
    if (data.analytics) {
      writeJSON('pista_analytics_v1', data.analytics);
      setAnalytics(loadAnalytics());
    }
    setActivity(appendActivity('Imported café backup', 'settings'));
  };

  const showRain = !adminOpen && (!user || activeTab === 'vMenu');
  const rainKinds = !user ? 'bun cheese leaf tomato' : activeDish?.fallKinds || 'bean';

  return (
    <>
      <IngredientRain fallKinds={rainKinds} hidden={!showRain} />

      {adminOpen ? (
        <AdminPanel
          menu={menu}
          customers={customers}
          currentUserMobile={user?.m ?? null}
          settings={settings}
          activity={activity}
          analytics={analytics}
          offerLogs={offerLogs}
          thumbs={thumbs}
          onClose={() => {
            setAdminOpen(false);
            setCustomers(loadAllCustomers());
            setAnalytics(loadAnalytics());
            if (user) {
              setUser(loadCustomer(user.m));
            }
          }}
          onSaveMenu={handleSaveMenu}
          onUpsertCustomer={handleUpsertCustomer}
          onDeleteCustomer={handleDeleteCustomer}
          onSaveSettings={handleSaveSettings}
          onClearActivity={() => {
            clearActivity();
            setActivity([]);
          }}
          onResetAnalytics={() => {
            setAnalytics(resetAnalytics());
            setActivity(appendActivity('Reset dish view analytics', 'settings'));
          }}
          onLogOffer={(customer, template, message) => {
            setOfferLogs(appendOfferLog(customer.name, customer.m, template, message));
            setActivity(
              appendActivity(`Sent "${template}" on WhatsApp to ${customer.name}`, 'offer'),
            );
          }}
          onClearOfferLogs={() => {
            clearOfferLogs();
            setOfferLogs([]);
          }}
          onImportBackup={handleImportBackup}
        />
      ) : !user ? (
        <div className="pista-login-wrap">
          <form className="pista-login" onSubmit={handleLogin}>
            <div className="pista-login-head">
              <h1>Welcome to {settings.cafeName}</h1>
              <p>Sign in to see the menu and collect coffee stamps.</p>
            </div>
            <label>
              Name
              <input
                required
                autoComplete="name"
                value={loginName}
                onChange={(e) => setLoginName(e.target.value)}
              />
            </label>
            <label>
              Mobile number
              <input
                required
                type="tel"
                inputMode="numeric"
                pattern="[6-9][0-9]{9}"
                title="10-digit mobile number"
                maxLength={10}
                value={loginMobile}
                onChange={(e) => setLoginMobile(e.target.value)}
              />
            </label>
            <label>
              Birth date
              <input
                required
                type="date"
                value={loginBirth}
                onChange={(e) => setLoginBirth(e.target.value)}
              />
            </label>
            <label className="pista-login-agree">
              <input type="checkbox" required />
              <span>I agree the café may save these details for rewards.</span>
            </label>
            <button type="submit" className="pista-btn full">
              Open menu
            </button>

            <div className="mt-5 flex justify-center">
              <button
                type="button"
                className="pista-btn-ghost inline-flex items-center gap-1.5"
                onClick={() => setAdminOpen(true)}
              >
                <ShieldCheck className="h-4 w-4 text-[var(--jam)]" />
                Admin panel
              </button>
            </div>
          </form>
        </div>
      ) : (
        <>
          <main className="pista-main">
            <div className="flex items-start justify-between gap-3">
              <h2 style={{marginTop: 0, marginBottom: 0}}>
                {isBirthdayToday(user.d)
                  ? `Happy birthday, ${user.name}! 🎂`
                  : `Hello, ${user.name}`}
              </h2>
              <button
                type="button"
                className="pista-btn-ghost mt-1 shrink-0 inline-flex items-center gap-1.5"
                onClick={() => setAdminOpen(true)}
              >
                <ShieldCheck className="h-4 w-4 text-[var(--jam)]" />
                Admin
              </button>
            </div>

            {settings.offerBannerEnabled && settings.offerBannerText && (
              <div className="mt-3 flex items-center gap-2 rounded-2xl border border-[#e9c77b] bg-[#1d3b2f] px-3.5 py-2.5 text-sm font-medium text-[#fff8ea] shadow-sm">
                <Megaphone className="h-4 w-4 shrink-0 text-[#e9c77b]" />
                <span>{settings.offerBannerText}</span>
              </div>
            )}

            <nav id="tabs">
              <button
                type="button"
                className={activeTab === 'vMenu' ? 'on' : ''}
                onClick={() => {
                  setActiveTab('vMenu');
                  window.dispatchEvent(new Event('resize'));
                  window.scrollTo(0, 0);
                }}
              >
                Menu
              </button>
              <button
                type="button"
                className={activeTab === 'vLoyal' ? 'on' : ''}
                onClick={() => {
                  setActiveTab('vLoyal');
                  window.scrollTo(0, 0);
                }}
              >
                Loyalty card
              </button>
            </nav>

            {activeTab === 'vMenu' && activeDish && (
              <section id="vMenu">
                <DishStage
                  dish={activeDish}
                  allDishes={menu}
                  onThumbnailsReady={handleThumbnailsReady}
                  stageRef={stageRef}
                />

                <h2>Menu</h2>
                <input
                  id="find"
                  className="pista-find"
                  type="search"
                  placeholder="Search dishes or ingredients"
                  aria-label="Search menu"
                  value={search}
                  onChange={(e) => handleSearchChange(e.target.value)}
                />

                <div className="pista-chips">
                  {(['All', ...CATEGORIES] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={c === cat ? 'on' : ''}
                      onClick={() => {
                        setCat(c);
                        setAnalytics(trackCategoryTap(c));
                        const ids = menu
                          .filter(
                            (d) =>
                              (c === 'All' || d.category === c) &&
                              `${d.name} ${d.ingredients}`
                                .toLowerCase()
                                .includes(search.trim().toLowerCase()),
                          )
                          .map((d) => d.id);
                        triggerShine(ids, 120);
                      }}
                    >
                      {c}
                    </button>
                  ))}
                </div>

                <div className="pista-list">
                  {filteredDishes.length === 0 ? (
                    <p>No dishes match. Try another word.</p>
                  ) : (
                    filteredDishes.map((d) => {
                      const wait = shineMap[d.id];
                      const isShining = wait !== undefined;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          className={`pista-dish ${d.id === activeDish.id ? 'on' : ''} ${
                            d.available ? '' : 'sold-out'
                          } ${isShining ? 'shine' : ''}`}
                          style={{
                            ['--t' as string]: TINT_MAP[d.category],
                            ...(isShining ? {['--wait' as string]: `${wait}ms`} : {}),
                          }}
                          onClick={() => handleSelectDish(d.id)}
                        >
                          {thumbs[d.id] ? (
                            <img src={thumbs[d.id]} alt="" />
                          ) : (
                            <div className="pista-dish-placeholder" aria-hidden="true" />
                          )}
                          <span>
                            {d.name}
                            <small>{d.description}</small>
                            <b>₹{d.price}</b>
                            <em>{d.available ? 'View in 3D' : 'Sold out'}</em>
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </section>
            )}

            {activeTab === 'vLoyal' && (
              <LoyaltyCard
                customer={user}
                settings={settings}
                onStampOrRedeem={(updated, message, kind) => {
                  handleUpsertCustomer(updated, `${updated.name}: ${message}`, kind);
                }}
              />
            )}

            <button type="button" className="pista-btn full" onClick={handleSignOut}>
              Sign out
            </button>
          </main>

          {activeTab === 'vMenu' && activeDish && (
            <VoiceAssistant
              dishes={menu}
              thumbs={thumbs}
              activeDishId={activeDish.id}
              onSelectDish={handleSelectDish}
              onQuery={(text) => setAnalytics(trackSearchQuery(text))}
            />
          )}
        </>
      )}
    </>
  );
}
