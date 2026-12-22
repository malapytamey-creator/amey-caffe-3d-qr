import {useMemo, useState} from 'react';
import {
  Cake,
  Check,
  Coffee,
  Copy,
  MessageCircle,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {CafeSettings, CustomerRecord, DishItem, OfferLogEntry} from '../types';
import {
  buildWhatsAppUrl,
  formatBirthday,
  isBirthdayThisMonth,
  isBirthdayToday,
} from '../utils/storage';

interface WhatsAppOffersTabProps {
  customers: CustomerRecord[];
  menu: DishItem[];
  topDish: DishItem | null;
  settings: CafeSettings;
  offerLogs: OfferLogEntry[];
  preselectedAudience?: 'all' | 'birthday_today' | 'birthday_month' | 'reward';
  preselectedTemplate?: string;
  onLogOffer: (customer: CustomerRecord, template: string, message: string) => void;
  onClearOfferLogs: () => void;
  onNotify: (msg: string) => void;
}

const TEMPLATES: {id: string; label: string; body: string}[] = [
  {
    id: 'birthday',
    label: 'Birthday special',
    body: 'Happy Birthday {name}! Celebrate at {cafe} today with 20% off your favorite {dish} + a complimentary sweet treat. Show this message at the counter!',
  },
  {
    id: 'reward',
    label: 'Free coffee ready',
    body: 'Hi {name}! Great news from {cafe} — you have collected {stamps} stamps and earned a FREE coffee. Visit us anytime to redeem it!',
  },
  {
    id: 'popular',
    label: 'Special dish offer',
    body: 'Hey {name}! Our most loved {dish} is waiting for you at {cafe}. Drop by today for a special 15% treat. Only {remaining} more visit(s) to your free coffee!',
  },
  {
    id: 'missyou',
    label: 'We miss you',
    body: 'Hi {name}, it has been a while since your last visit to {cafe}! Come back this week and earn double vibe points — you are {remaining} visit(s) away from a free coffee.',
  },
  {
    id: 'custom',
    label: 'Custom offer',
    body: 'Hi {name}, special offer at {cafe} today! Visit us soon.',
  },
];

export function WhatsAppOffersTab({
  customers,
  menu,
  topDish,
  settings,
  offerLogs,
  preselectedAudience = 'all',
  preselectedTemplate = 'popular',
  onLogOffer,
  onClearOfferLogs,
  onNotify,
}: WhatsAppOffersTabProps) {
  const [templateId, setTemplateId] = useState(preselectedTemplate);
  const [messageBody, setMessageBody] = useState(() => {
    const found = TEMPLATES.find((t) => t.id === preselectedTemplate) ?? TEMPLATES[2];
    return found.body;
  });
  const [selectedDishId, setSelectedDishId] = useState<string>(
    () => topDish?.id ?? menu[0]?.id ?? '',
  );
  const [audience, setAudience] = useState<'all' | 'birthday_today' | 'birthday_month' | 'reward'>(
    preselectedAudience,
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const req = settings.stampsRequired || 6;
  const featuredDish = menu.find((d) => d.id === selectedDishId) ?? topDish ?? menu[0];

  const recipients = useMemo(() => {
    return customers.filter((c) => {
      if (audience === 'birthday_today') return isBirthdayToday(c.d);
      if (audience === 'birthday_month') return isBirthdayThisMonth(c.d);
      if (audience === 'reward') return c.stamps >= req;
      return true;
    });
  }, [customers, audience, req]);

  const formatForCustomer = (c: CustomerRecord) => {
    const remaining = Math.max(0, req - c.stamps);
    return messageBody
      .replaceAll('{name}', c.name)
      .replaceAll('{cafe}', settings.cafeName)
      .replaceAll('{stamps}', String(c.stamps))
      .replaceAll('{remaining}', String(remaining))
      .replaceAll('{dish}', featuredDish?.name ?? 'special coffee');
  };

  const previewText = useMemo(() => {
    const sample = recipients[0] ?? customers[0] ?? {
      name: 'Aarav',
      m: '9876543210',
      d: '',
      stamps: 4,
    };
    return formatForCustomer(sample);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipients, customers, messageBody, featuredDish, settings.cafeName, req]);

  const handleCopy = async (text: string, id: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      onNotify(label);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      onNotify('Copy failed — please select and copy manually.');
    }
  };

  const insertVar = (token: string) => {
    setMessageBody((prev) => `${prev}${prev.endsWith(' ') || !prev ? '' : ' '}${token}`);
  };

  const activeTemplateLabel = TEMPLATES.find((t) => t.id === templateId)?.label ?? 'Custom offer';

  return (
    <div className="mt-5 space-y-4">
      {/* Composer Card */}
      <div className="rounded-3xl bg-white p-5 shadow-sm border border-black/5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-2xl font-bold text-[var(--ink)]">
              <MessageCircle className="h-5 w-5 text-[#1f8f4e]" />
              WhatsApp Offers & Notifications
            </h3>
            <p className="text-xs text-[var(--mute)]">
              Compose an offer and send it directly to guests via WhatsApp (+{settings.whatsappCountryCode}).
            </p>
          </div>
          {recipients.length > 0 && (
            <button
              type="button"
              onClick={() =>
                handleCopy(
                  recipients.map((r) => `+${settings.whatsappCountryCode}${r.m}`).join(', '),
                  'phones',
                  `Copied ${recipients.length} phone number(s)`,
                )
              }
              className="inline-flex items-center gap-1.5 rounded-full bg-black/5 px-3.5 py-2 text-xs font-semibold text-[var(--ink)] hover:bg-black/10 cursor-pointer"
            >
              {copiedId === 'phones' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              Copy all numbers
            </button>
          )}
        </div>

        {/* Template selector */}
        <div className="flex flex-wrap gap-2">
          {TEMPLATES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTemplateId(t.id);
                setMessageBody(t.body);
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                templateId === t.id
                  ? 'bg-[#1f8f4e] text-white shadow-sm'
                  : 'bg-black/5 text-[var(--ink)] hover:bg-black/10'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Audience & featured dish */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--ink)]">
              Send to audience
            </label>
            <select
              value={audience}
              onChange={(e) =>
                setAudience(
                  e.target.value as 'all' | 'birthday_today' | 'birthday_month' | 'reward',
                )
              }
              className="w-full rounded-xl border border-black/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#1f8f4e]"
            >
              <option value="all">All registered guests ({customers.length})</option>
              <option value="birthday_today">
                Birthdays today ({customers.filter((c) => isBirthdayToday(c.d)).length})
              </option>
              <option value="birthday_month">
                Birthdays this month ({customers.filter((c) => isBirthdayThisMonth(c.d)).length})
              </option>
              <option value="reward">
                Reward ready ({customers.filter((c) => c.stamps >= req).length})
              </option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--ink)]">
              Featured dish ({'{dish}'})
            </label>
            <select
              value={featuredDish?.id ?? ''}
              onChange={(e) => setSelectedDishId(e.target.value)}
              className="w-full rounded-xl border border-black/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#1f8f4e]"
            >
              {menu.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} (₹{d.price}){topDish?.id === d.id ? ' — Most viewed' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Message textarea */}
        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-[var(--ink)]">Offer message</label>
            <div className="flex flex-wrap gap-1">
              {['{name}', '{dish}', '{stamps}', '{remaining}', '{cafe}'].map((tok) => (
                <button
                  key={tok}
                  type="button"
                  onClick={() => insertVar(tok)}
                  className="rounded-md bg-[#eef9f1] px-2 py-0.5 text-[11px] font-semibold text-[#176c3a] hover:bg-[#d8f1df] cursor-pointer"
                >
                  +{tok}
                </button>
              ))}
            </div>
          </div>
          <textarea
            rows={3}
            value={messageBody}
            onChange={(e) => setMessageBody(e.target.value)}
            className="w-full rounded-2xl border border-black/15 p-3 text-sm outline-none focus:border-[#1f8f4e]"
          />
        </div>

        {/* WhatsApp live preview */}
        <div className="rounded-2xl bg-[#efeae2] p-3.5">
          <p className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-[#54656f]">
            <Sparkles className="h-3.5 w-3.5" />
            WhatsApp Preview
          </p>
          <div className="max-w-lg rounded-2xl rounded-tl-sm bg-[#d9fdd3] px-3.5 py-2.5 text-sm text-[#111b21] shadow-sm whitespace-pre-wrap">
            {previewText}
          </div>
          <div className="mt-2.5 flex justify-end">
            <button
              type="button"
              onClick={() => handleCopy(previewText, 'preview', 'Offer message copied')}
              className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#111b21] shadow-sm hover:bg-black/5 cursor-pointer"
            >
              {copiedId === 'preview' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              Copy preview text
            </button>
          </div>
        </div>
      </div>

      {/* Recipients List */}
      <div className="rounded-3xl bg-white p-5 shadow-sm border border-black/5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-bold text-[var(--ink)]">
            Recipients ({recipients.length})
          </h3>
          <span className="text-xs text-[var(--mute)]">Tap to open WhatsApp chat</span>
        </div>

        {recipients.length === 0 ? (
          <p className="rounded-2xl bg-black/[0.03] p-5 text-center text-sm text-[var(--mute)]">
            No guests match this audience filter yet.
          </p>
        ) : (
          <div className="space-y-2.5">
            {recipients.map((c) => {
              const personalized = formatForCustomer(c);
              const waUrl = buildWhatsAppUrl(c.m, personalized, settings.whatsappCountryCode);
              const bday = isBirthdayToday(c.d);
              const ready = c.stamps >= req;
              return (
                <div
                  key={c.m}
                  className="flex flex-col gap-2.5 rounded-2xl border border-black/5 bg-[#fafaf8] p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-serif text-lg font-bold text-[var(--ink)]">
                        {c.name}
                      </span>
                      {bday && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#ffc1da] px-2 py-0.5 text-[11px] font-semibold text-[#561536]">
                          <Cake className="h-3 w-3" /> Today
                        </span>
                      )}
                      {ready && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#1d3b2f] px-2 py-0.5 text-[11px] font-semibold text-[#e9c77b]">
                          <Coffee className="h-3 w-3" /> Reward ready
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--mute)]">
                      +{settings.whatsappCountryCode} {c.m} · Born {formatBirthday(c.d)} ·{' '}
                      {c.stamps}/{req} stamps
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(personalized, `copy-${c.m}`, `Copied offer for ${c.name}`)
                      }
                      className="rounded-full bg-black/5 p-2 text-[var(--ink)] hover:bg-black/10 cursor-pointer"
                      aria-label={`Copy message for ${c.name}`}
                      title="Copy message"
                    >
                      {copiedId === `copy-${c.m}` ? (
                        <Check className="h-4 w-4 text-emerald-700" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => onLogOffer(c, activeTemplateLabel, personalized)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#1f8f4e] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#197841]"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Send on WhatsApp
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Offer History */}
      <div className="rounded-3xl bg-white p-5 shadow-sm border border-black/5">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-bold text-[var(--ink)]">Sent offers log</h3>
          {offerLogs.length > 0 && (
            <button
              type="button"
              onClick={onClearOfferLogs}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--mute)] hover:text-red-600 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear log
            </button>
          )}
        </div>
        {offerLogs.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--mute)]">
            WhatsApp offers you send will be logged here for easy tracking.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-black/5">
            {offerLogs.slice(0, 10).map((log) => (
              <li key={log.id} className="py-2.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--ink)]">
                    {log.customerName}{' '}
                    <span className="font-normal text-xs text-[var(--mute)]">({log.mobile})</span>
                  </span>
                  <span className="text-xs text-[var(--mute)]">{log.time}</span>
                </div>
                <p className="text-xs text-[#1f8f4e] font-semibold">{log.template}</p>
                <p className="truncate text-xs text-[var(--mute)]">{log.message}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
