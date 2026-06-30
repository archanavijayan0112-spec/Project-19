'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useCart } from '@/lib/cart-store';
import { formatPrice } from '@/lib/format';

export default function CheckoutSuccessPage() {
  return (
    <Suspense fallback={null}>
      <SuccessContent />
    </Suspense>
  );
}

function SuccessContent() {
  const params = useSearchParams();
  const sessionId = params.get('session_id');
  const clear = useCart((s) => s.clear);
  const [order, setOrder] = useState(undefined);

  useEffect(() => {
    clear(); // payment succeeded — empty the local cart
    if (!sessionId) return;
    fetch(`/api/orders/by-session/${sessionId}`)
      .then((r) => r.json())
      .then((data) => setOrder(data.order || null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  return (
    <div className="mx-auto max-w-xl px-6 py-24 text-center">
      <span className="label-eyebrow">Order confirmed</span>
      <h1 className="mt-2 font-display text-4xl text-ink">Thank you.</h1>
      <p className="mt-3 text-ink/60">
        Your payment was processed by Stripe. This purchase has already been
        logged as a strong signal for your next batch of recommendations.
      </p>

      {order && (
        <div className="card-surface mt-8 p-6 text-left">
          <p className="font-mono text-xs uppercase tracking-wide text-ink/40">Order #{order._id.slice(-8)}</p>
          <ul className="mt-3 space-y-1 text-sm text-ink/70">
            {order.items.map((item, i) => (
              <li key={i}>{item.quantity}× {item.title}</li>
            ))}
          </ul>
          <p className="mt-3 font-mono text-ink">{formatPrice(order.subtotal)}</p>
        </div>
      )}

      <Link href="/" className="btn-primary mt-8 inline-flex">Continue shopping</Link>
    </div>
  );
}
