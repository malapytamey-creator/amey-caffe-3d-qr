import {useState} from 'react';
import type {CafeSettings, CustomerRecord} from '../types';

interface LoyaltyCardProps {
  customer: CustomerRecord;
  settings: CafeSettings;
  onStampOrRedeem: (
    updated: CustomerRecord,
    message: string,
    kind: 'stamp' | 'redeem',
  ) => void;
}

export function LoyaltyCard({customer, settings, onStampOrRedeem}: LoyaltyCardProps) {
  const [showPin, setShowPin] = useState(false);
  const [pin, setPin] = useState('');
  const [pinPlaceholder, setPinPlaceholder] = useState('Staff PIN, then tap the button again');
  const [msg, setMsg] = useState('');
  const [pressedIdx, setPressedIdx] = useState<number | null>(null);
  const [won, setWon] = useState(false);

  const req = settings.stampsRequired || 6;
  const n = Math.min(customer.stamps, req);
  const remaining = Math.max(0, req - n);

  const handleAction = () => {
    if (!showPin) {
      setShowPin(true);
      setMsg('');
      return;
    }
    if (pin !== settings.staffPin) {
      setPin('');
      setPinPlaceholder('Wrong PIN. Try again');
      return;
    }

    const today = new Date().toDateString();
    let updated: CustomerRecord = {...customer};
    let nextMsg = '';

    if (customer.stamps >= req) {
      updated = {
        ...customer,
        stamps: 0,
        redeemedCount: (customer.redeemedCount || 0) + 1,
      };
      nextMsg = 'Free coffee redeemed. A new card has started.';
      setWon(false);
      onStampOrRedeem(updated, nextMsg, 'redeem');
    } else if (customer.last === today) {
      nextMsg = 'Today’s visit is already stamped.';
      setMsg(nextMsg);
      return;
    } else {
      const nextStamps = customer.stamps + 1;
      updated = {...customer, stamps: nextStamps, last: today};
      nextMsg = 'Visit stamped.';
      setPressedIdx(nextStamps - 1);
      setTimeout(() => setPressedIdx(null), 600);
      if (nextStamps >= req) {
        setWon(true);
        setTimeout(() => setWon(false), 2000);
      }
      onStampOrRedeem(updated, nextMsg, 'stamp');
    }

    setMsg(nextMsg);
    setPin('');
    setPinPlaceholder('Staff PIN, then tap the button again');
  };

  return (
    <section id="vLoyal">
      <h2>Loyalty card</h2>
      <div id="loyal" className={won ? 'won' : ''}>
        <div className="top">
          <span>
            {settings.cafeName}
            <small>Coffee rewards</small>
          </span>
          <span id="count">
            {n}/{req}
          </span>
        </div>

        <div id="stamps">
          {Array.from({length: req}, (_, i) => (
            <i
              key={i}
              className={`${i < n ? 'got' : ''} ${pressedIdx === i ? 'press' : ''}`}
            >
              {i < n ? '☕' : i + 1}
            </i>
          ))}
        </div>

        <div id="bar">
          <u style={{width: `${(n / req) * 100}%`}} />
        </div>

        <b id="lt">
          {n >= req
            ? 'Your free coffee is ready'
            : `${remaining} more visit${remaining === 1 ? '' : 's'} for a free coffee`}
        </b>

        <div className="top who">
          <span id="who">{customer.name}</span>
          <span id="num">•••• {customer.m.slice(-4)}</span>
        </div>
      </div>

      <p className="pista-how">
        Get one stamp on each day you visit. {req} stamps earn a free coffee.
      </p>

      <button type="button" className="pista-btn full" onClick={handleAction}>
        {n >= req ? 'Staff: redeem free coffee' : 'Staff: stamp this visit'}
      </button>

      <div className="pista-err">
        {showPin && (
          <input
            type="password"
            inputMode="numeric"
            className="pista-pin-input"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder={pinPlaceholder}
            aria-label="Staff PIN"
          />
        )}
        {msg && <p className="mt-2 text-sm font-semibold">{msg}</p>}
      </div>
    </section>
  );
}
