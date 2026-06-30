'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { formatPrice } from '@/lib/format';

export default function MockCheckoutPage() {
  const { orderId } = useParams();
  const router = useRouter();
  const [order, setOrder] = useState(undefined);
  const [paying, setPaying] = useState(false);
  const [card, setCard] = useState({ number: '4242 4242 4242 4242', expiry: '12/30', cvc: '123' });

  useEffect(() => {
    fetch(`/api/orders/${orderId}`)
      .then((r) => r.json())
      .then((data) => setOrder(data.order || null));
  }, [orderId]);

  async function handlePay(e) {
    e.preventDefault();
    setPaying(true);
    try {
      const res = await fetch(`/api/checkout/mock/${orderId}/confirm`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Payment failed.');
      router.push(`/checkout/success?session_id=${data.sessionId}`);
    } catch {
      setPaying(false);
    }
  }

  if (order === undefined) {
    return <div className="mx-auto max-w-md px-6 py-24 text-center text-ink/40">Loading order…</div>;
  }
  if (order === null) {
    return <div className="mx-auto max-w-md px-6 py-24 text-center text-ink/60">Order not found.</div>;
  }

  return (
    <div className="mx-auto max-w-md px-6 py-16">
      <span className="label-eyebrow">Simulated payment</span>
      <h1 className="mt-1 font-display text-3xl text-ink">Pay {formatPrice(order.subtotal)}</h1>
      <p className="mt-2 text-sm text-ink/60">
        No Stripe key is configured, so this is a built-in mock payment form —
        it completes the order locally without contacting a real card
        network. Add a Stripe test key to <code className="font-mono text-xs">.env.local</code> to
        use real Stripe Checkout instead.
      </p>

      <div className="card-surface mt-6 p-5">
        <ul className="space-y-1 text-sm text-ink/70">
          {order.items.map((item, i) => (
            <li key={i} className="flex justify-between">
              <span>{item.quantity}× {item.title}</span>
              <span className="font-mono">{formatPrice(item.price * item.quantity)}</span>
            </li>
          ))}
        </ul>
      </div>

      <form onSubmit={handlePay} className="mt-6 space-y-4">
        <Field label="Card number" value={card.number} onChange={(v) => setCard({ ...card, number: v })} />
        <div className="flex gap-4">
          <Field label="Expiry" value={card.expiry} onChange={(v) => setCard({ ...card, expiry: v })} />
          <Field label="CVC" value={card.cvc} onChange={(v) => setCard({ ...card, cvc: v })} />
        </div>
        <button disabled={paying} className="btn-primary w-full disabled:opacity-50">
          {paying ? 'Processing…' : `Pay ${formatPrice(order.subtotal)}`}
        </button>
      </form>
    </div>
  );
}

function Field({ label, value, onChange }) {
  return (
    <label className="block flex-1">
      <span className="label-eyebrow">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-sm border border-ink/15 bg-white px-3 py-2 font-mono text-sm outline-none focus:border-clay"
      />
    </label>
  );
}
