import {useEffect, useRef, useState} from 'react';
import {Mic, MicOff, Send, Volume2, VolumeX, X} from 'lucide-react';
import {TINT_MAP} from '../data/defaultMenu';
import type {DishItem} from '../types';

interface VoiceAssistantProps {
  dishes: DishItem[];
  thumbs: Record<string, string>;
  activeDishId: string;
  onSelectDish: (dishId: string) => void;
  onQuery?: (text: string) => void;
}

interface SpeechRecInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: {results: ArrayLike<ArrayLike<{transcript: string}>>}) => void) | null;
  onerror: (() => void) | null;
  onnomatch: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecInstance;

const INTENT_RULES: {key: string; label: string; pattern: RegExp}[] = [
  {
    key: 'spicy',
    label: 'spicy',
    pattern: /\b(spic\w*|teekh\w*|tikh\w*|mirch\w*|fiery|chill\w*|peri|hot spice|tangy|masala)\b/,
  },
  {
    key: 'sweet',
    label: 'sweet',
    pattern: /\b(sweet\w*|meeth\w*|mith\w*|dessert\w*|sugar\w*|cake\w*|donut\w*)\b/,
  },
  {
    key: 'cold',
    label: 'cold',
    pattern: /\b(cold|thand\w*|chill\w*|iced|ice cream|cool\w*|shake\w*)\b/,
  },
  {
    key: 'hot',
    label: 'hot',
    pattern: /\b(hot|garam|warm)\b/,
  },
  {
    key: 'coffee',
    label: 'coffee',
    pattern: /\b(coffee|espresso|cappuccino|latte|caffeine)\b/,
  },
  {
    key: 'tea',
    label: 'tea',
    pattern: /\b(tea|chai)\b/,
  },
  {
    key: 'drink',
    label: 'drink',
    pattern: /\b(drink\w*|beverage\w*|thirst\w*|pyaas\w*|water|juice|shake\w*|refresh\w*)\b/,
  },
  {
    key: 'chocolate',
    label: 'chocolate',
    pattern: /\b(choco\w*|cocoa|dark chocolate)\b/,
  },
  {
    key: 'mango',
    label: 'mango',
    pattern: /\b(mango|alphonso|aam)\b/,
  },
  {
    key: 'cheese',
    label: 'cheesy',
    pattern: /\b(chees\w*|cheddar|mozzarella)\b/,
  },
  {
    key: 'crispy',
    label: 'crispy',
    pattern: /\b(crisp\w*|crunch\w*|fries|fry|potato)\b/,
  },
  {
    key: 'snack',
    label: 'snack',
    pattern: /\b(snack\w*|light|side|nasta|starter|quick bite)\b/,
  },
  {
    key: 'meal',
    label: 'meal',
    pattern: /\b(meal\w*|hungry|lunch|dinner|bhook\w*|filling|heavy|burger\w*|pizza\w*)\b/,
  },
  {
    key: 'veg',
    label: 'veg',
    pattern: /\b(veg|vegetarian|meatless|no meat)\b/,
  },
  {
    key: 'nonveg',
    label: 'non-veg',
    pattern: /\b(nonveg|non-veg|non veg|meat|grilled patty)\b/,
  },
];

const QUICK_PROMPTS = [
  'Spicy items',
  'Something sweet',
  'Cold drinks',
  'Cheesy meal',
  'Under ₹180',
  'Hot tea or coffee',
];

const STOP_WORDS = new Set([
  'i',
  'am',
  'want',
  'would',
  'like',
  'some',
  'something',
  'to',
  'eat',
  'have',
  'with',
  'give',
  'me',
  'show',
  'list',
  'all',
  'please',
  'find',
  'what',
  'is',
  'are',
  'in',
  'the',
  'menu',
  'available',
  'for',
  'a',
  'an',
  'and',
  'or',
  'my',
  'need',
  'feel',
  'feeling',
  'looking',
  'get',
  'can',
  'you',
  'suggest',
  'items',
  'item',
  'dish',
  'dishes',
  'food',
  'water',
  'under',
  'below',
  'less',
  'than',
  'within',
  'upto',
  'rs',
  'rupees',
]);

function getSpeechCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function VoiceAssistant({
  dishes,
  thumbs,
  activeDishId,
  onSelectDish,
  onQuery,
}: VoiceAssistantProps) {
  const [open, setOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [lastHeard, setLastHeard] = useState('');
  const [say, setSay] = useState(
    'Tap the mic or a quick option below, and tell me what you feel like eating.',
  );
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<DishItem[]>([]);
  const [lastReply, setLastReply] = useState('');

  const recRef = useRef<SpeechRecInstance | null>(null);
  const timeoutRef = useRef<number | null>(null);

  const clearListenTimer = () => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  const stopSpeaking = () => {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  };

  const speak = (text: string) => {
    if (!voiceEnabled || typeof window === 'undefined' || !window.speechSynthesis) return;
    try {
      window.speechSynthesis.cancel();
      if (typeof window.speechSynthesis.resume === 'function') {
        window.speechSynthesis.resume();
      }
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'en-IN';
      utter.rate = 0.98;
      window.speechSynthesis.speak(utter);
    } catch {
      // iOS/WebView may block autoplay speech outside direct user tap
    }
  };

  const stopListening = () => {
    clearListenTimer();
    try {
      recRef.current?.stop();
    } catch {
      // ignore
    }
    recRef.current = null;
    setListening(false);
  };

  useEffect(() => {
    return () => {
      stopListening();
      stopSpeaking();
    };
  }, []);

  const answer = (rawText: string) => {
    const cleaned = rawText.trim();
    if (!cleaned) return;
    onQuery?.(cleaned);
    setLastHeard(cleaned);

    const q = cleaned
      .toLowerCase()
      .replace(/non[ -]?veg\w*/g, 'nonveg')
      .replace(/[?!.,]/g, ' ');

    const availableDishes = dishes.filter((d) => d.available);

    // Price cap detection
    const maxMatch = q.match(/(?:under|below|less than|within|upto|up to)\D*(\d+)/);
    const maxPrice = maxMatch
      ? Number(maxMatch[1])
      : /\b(cheap|budget|affordable)\b/.test(q)
        ? 160
        : Infinity;
    const minPrice = /\b(premium|expensive)\b/.test(q) ? 250 : 0;

    // Show entire menu
    if (/\b(show all|full menu|everything|all items|what do you have)\b/.test(q)) {
      const reply = availableDishes.length
        ? `Here are all ${availableDishes.length} available dishes: ${availableDishes
            .map((d) => d.name)
            .join(', ')}.`
        : 'All items are currently sold out.';
      setHits(availableDishes);
      setSay(reply);
      setLastReply(reply);
      speak(reply);
      return;
    }

    // Surprise / popular recommendation
    if (/\b(surprise|recommend|best|popular|anything|chef)\b/.test(q)) {
      const picks = availableDishes.slice(0, 3);
      const reply = picks.length
        ? `You might love ${picks.map((d) => d.name).join(', ')}. Tap any dish to view it in 3D!`
        : 'All items are currently sold out.';
      setHits(picks);
      setSay(reply);
      setLastReply(reply);
      speak(reply);
      return;
    }

    // Detect intents (avoid letting "spicy" trigger "hot" temperature, or speech-to-text "water" dilute food/taste queries)
    const hasTasteOrFoodIntent = INTENT_RULES.some(
      (r) =>
        ['spicy', 'sweet', 'cheese', 'chocolate', 'crispy', 'snack', 'meal'].includes(r.key) &&
        r.pattern.test(q),
    );
    const matchedIntents = INTENT_RULES.filter((rule) => {
      if (rule.key === 'hot' && /\bhot spice\b/.test(q)) return false;
      if (
        rule.key === 'drink' &&
        hasTasteOrFoodIntent &&
        !/\b(drink\w*|beverage\w*|thirst\w*|pyaas\w*|juice|shake\w*|refresh\w*)\b/.test(q)
      ) {
        return false;
      }
      return rule.pattern.test(q);
    });

    // Meaningful raw keywords for dish names / ingredients (e.g. "margherita", "ginger", "basil", "oregano")
    const rawWords = q
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !STOP_WORDS.has(w) && !/^\d+$/.test(w));

    const scoreDish = (d: DishItem) => {
      const haystack = `${d.name} ${d.category} ${d.tags} ${d.description} ${d.ingredients}`
        .toLowerCase()
        .replace(/non[ -]?veg\w*/g, 'nonveg');
      const tokenSet = new Set(d.tags.toLowerCase().split(/\s+/));

      let intentHits = 0;
      const matchedLabels: string[] = [];
      matchedIntents.forEach((intent) => {
        const directMatch =
          intent.key === 'veg'
            ? tokenSet.has('veg') && !tokenSet.has('nonveg')
            : intent.key === 'nonveg'
              ? tokenSet.has('nonveg')
              : intent.key === 'drink'
                ? d.category === 'Drinks' || d.category === 'Coffee' || tokenSet.has('drink')
                : intent.key === 'coffee'
                  ? d.category === 'Coffee' || tokenSet.has('coffee') || haystack.includes('coffee')
                  : intent.key === 'tea'
                    ? tokenSet.has('tea') || haystack.includes('chai') || haystack.includes('tea')
                    : intent.key === 'spicy'
                      ? tokenSet.has('spicy') ||
                        /\b(spic|peri|chilli|chili|fiery|masala|pepper)\b/.test(haystack)
                      : intent.key === 'sweet'
                        ? d.category === 'Desserts' ||
                          tokenSet.has('sweet') ||
                          haystack.includes('sweet')
                        : tokenSet.has(intent.key) || intent.pattern.test(haystack);

        if (directMatch) {
          intentHits += 1;
          matchedLabels.push(intent.label);
        }
      });

      let wordHits = 0;
      rawWords.forEach((w) => {
        if (haystack.includes(w)) {
          wordHits += 1;
        }
      });

      const exactNameHit = q.includes(d.name.toLowerCase());
      return {
        dish: d,
        intentHits,
        wordHits,
        exactNameHit,
        matchedLabels,
        total: intentHits * 3 + wordHits * 2 + (exactNameHit ? 6 : 0),
      };
    };

    const pricedAvailable = availableDishes.filter(
      (d) => d.price <= maxPrice && d.price >= minPrice,
    );
    const scored = pricedAvailable.map(scoreDish);

    // 1. Strict match: matches ALL detected intents (if any) or name/keyword
    let results: typeof scored = [];
    let isPartialFallback = false;

    if (matchedIntents.length > 0) {
      results = scored.filter((s) => s.intentHits === matchedIntents.length);
      if (results.length === 0) {
        // Fallback: match ANY detected intent or word (e.g., "spicy water" -> lists all spicy items!)
        results = scored.filter((s) => s.intentHits > 0 || s.wordHits > 0 || s.exactNameHit);
        if (results.length > 0) {
          isPartialFallback = true;
        }
      }
    } else if (rawWords.length > 0) {
      results = scored.filter((s) => s.wordHits > 0 || s.exactNameHit);
    } else if (maxPrice < Infinity || minPrice > 0) {
      results = scored;
    }

    results.sort((a, b) => b.total - a.total || a.dish.price - b.dish.price);
    const finalDishes = results.map((r) => r.dish);

    // Check if an exact requested dish exists but is sold out
    let reply = '';
    if (finalDishes.length === 0) {
      const soldOutMatch = dishes.find(
        (d) =>
          !d.available &&
          (q.includes(d.name.toLowerCase()) ||
            rawWords.some((w) => d.name.toLowerCase().includes(w))),
      );
      if (soldOutMatch) {
        reply = `${soldOutMatch.name} is currently sold out. Try asking for something spicy, sweet, cold, or cheesy instead.`;
      } else {
        reply =
          'I could not find a matching dish right now. Try saying “spicy items”, “something sweet”, “cold drinks”, or “under 200”.';
      }
    } else if (isPartialFallback) {
      const matchedText = Array.from(
        new Set(results.flatMap((r) => r.matchedLabels)),
      ).join(', ');
      reply = `Showing the closest available${matchedText ? ` ${matchedText}` : ''} match${
        finalDishes.length === 1 ? '' : 'es'
      }: ${finalDishes.map((d) => d.name).join(', ')}.`;
    } else if (matchedIntents.length > 0) {
      const label = matchedIntents.map((i) => i.label).join(' ');
      reply = `Here ${finalDishes.length === 1 ? 'is' : 'are'} ${finalDishes.length} available ${label} option${
        finalDishes.length === 1 ? '' : 's'
      }: ${finalDishes.map((d) => d.name).join(', ')}.`;
    } else if (maxPrice < Infinity) {
      reply = `Found ${finalDishes.length} dish${
        finalDishes.length === 1 ? '' : 'es'
      } under ₹${maxPrice}: ${finalDishes.map((d) => d.name).join(', ')}.`;
    } else {
      reply = `You can try ${finalDishes.map((d) => d.name).join(', ')}.`;
    }

    setHits(finalDishes);
    setSay(reply);
    setLastReply(reply);
    speak(reply);
  };

  const startListening = () => {
    stopSpeaking();
    const SR = getSpeechCtor();
    if (!SR) {
      setListening(false);
      setSay(
        'Voice recognition is not supported in this browser. Tap a quick option or type below instead.',
      );
      return;
    }

    stopListening();
    const rec = new SR();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    recRef.current = rec;
    setListening(true);
    setSay('Listening… Tell me what you want to eat, like “spicy items” or “cold coffee”.');

    rec.onresult = (e) => {
      clearListenTimer();
      const transcript = e.results?.[0]?.[0]?.transcript;
      setListening(false);
      recRef.current = null;
      if (transcript) {
        answer(transcript);
      }
    };
    rec.onerror = rec.onnomatch = () => {
      clearListenTimer();
      setListening(false);
      recRef.current = null;
      setSay('I could not catch that. Tap the mic to try again, or pick a quick option below.');
    };
    rec.onend = () => {
      clearListenTimer();
      setListening(false);
      recRef.current = null;
    };

    try {
      rec.start();
      // Safety timeout so iOS Safari / restricted WebViews never hang on "Listening…"
      timeoutRef.current = window.setTimeout(() => {
        if (recRef.current === rec) {
          stopListening();
          setSay(
            'I did not hear anything. Tap “Tap to speak” again, choose a quick option, or type below.',
          );
        }
      }, 8500);
    } catch {
      clearListenTimer();
      setListening(false);
      recRef.current = null;
      setSay('Microphone is unavailable right now. Tap a quick option or type below.');
    }
  };

  const togglePanel = () => {
    if (open) {
      stopListening();
      stopSpeaking();
      setOpen(false);
      return;
    }
    setOpen(true);
    // Start listening automatically when the guest opens the voice guide
    startListening();
  };

  return (
    <>
      {/* Classical floating Voice Guide button */}
      <button
        id="mic"
        type="button"
        className={listening ? 'listening' : ''}
        onClick={togglePanel}
        aria-expanded={open}
        aria-label={open ? 'Close Voice Guide' : 'Open Voice Guide to find dishes'}
      >
        <span className="mic-badge">{open ? <X size={18} /> : <Mic size={18} />}</span>
        <span className="mic-copy">
          <strong>{open ? 'Close Guide' : listening ? 'Listening…' : 'Voice Guide'}</strong>
          <small>{open ? 'Back to menu' : 'Tap & ask to eat'}</small>
        </span>
      </button>

      {open && (
        <div className="pista-va" role="dialog" aria-label="Voice menu guide">
          {/* Header */}
          <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#e9c77b]/50">
            <div>
              <h3 className="text-2xl font-bold text-[#1d3b2f]">Voice Menu Guide</h3>
              <p className="text-xs text-[#5c6460]">
                Speak or type a craving — I’ll list matching dishes right away.
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const next = !voiceEnabled;
                  setVoiceEnabled(next);
                  if (!next) stopSpeaking();
                }}
                className="rounded-full bg-[#f4efe4] p-2 text-[#1d3b2f] hover:bg-[#e8decb] cursor-pointer"
                title={voiceEnabled ? 'Mute voice replies' : 'Turn on voice replies'}
                aria-label={voiceEnabled ? 'Mute voice replies' : 'Turn on voice replies'}
              >
                {voiceEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
              </button>
              <button
                type="button"
                onClick={togglePanel}
                className="rounded-full bg-[#f4efe4] p-2 text-[#1d3b2f] hover:bg-[#e8decb] cursor-pointer"
                aria-label="Close voice guide"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Primary tap-to-speak button */}
          <button
            type="button"
            onClick={listening ? stopListening : startListening}
            className={`mt-3 w-full inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition cursor-pointer ${
              listening
                ? 'bg-[#b83227] text-white shadow-md'
                : 'bg-[#1d3b2f] text-[#fff8ea] border border-[#e9c77b] hover:opacity-95'
            }`}
          >
            {listening ? <MicOff size={16} /> : <Mic size={16} className="text-[#e9c77b]" />}
            {listening ? 'Stop listening' : 'Tap to speak your craving'}
          </button>

          {/* Response bubble */}
          <div className="mt-3 rounded-2xl bg-[#f4efe4] px-3.5 py-2.5 text-sm text-[#1f2922]">
            {lastHeard && (
              <p className="mb-1 text-xs font-semibold text-[#6b5b45]">
                You asked: “{lastHeard}”
              </p>
            )}
            <p aria-live="polite" className="leading-snug">
              {say}
            </p>
            {lastReply && voiceEnabled && (
              <button
                type="button"
                onClick={() => speak(lastReply)}
                className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[#1d3b2f] underline cursor-pointer"
              >
                <Volume2 size={12} />
                Speak again
              </button>
            )}
          </div>

          {/* Quick one-tap suggestion chips */}
          <div className="mt-3">
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#6b5b45]">
              Quick examples
            </p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => {
                    stopListening();
                    answer(prompt);
                  }}
                  className="rounded-full bg-white border border-[#e9c77b] px-3 py-1 text-xs font-semibold text-[#1d3b2f] hover:bg-[#fff6df] cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          {/* Matching dishes */}
          {hits.length > 0 && (
            <div className="pista-list mt-3">
              {hits.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  className={`pista-dish ${d.id === activeDishId ? 'on' : ''}`}
                  style={{['--t' as string]: TINT_MAP[d.category]}}
                  onClick={() => {
                    onSelectDish(d.id);
                    stopListening();
                    setOpen(false);
                  }}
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
                    <em>View in 3D</em>
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Type fallback */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (query.trim()) {
                stopListening();
                answer(query.trim());
                setQuery('');
              }
            }}
          >
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Or type: spicy items, under 200..."
              aria-label="Type what you want to eat"
            />
            <button
              type="submit"
              className="pista-btn shrink-0 inline-flex items-center gap-1.5"
              aria-label="Find dishes"
            >
              <Send size={14} />
              Find
            </button>
          </form>
        </div>
      )}
    </>
  );
}
