'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCart } from '@/lib/cart-store';
import { formatPrice } from '@/lib/format';
import { useCurrentUser } from '@/lib/use-current-user';

export default function CartPage() {
  const items = useCart((s) => s.items);
  const setQuantity = useCart((s) => s.setQuantity);
  const removeItem = useCart((s) => s.removeItem);
  const subtotal = useCart((s) => s.subtotal());
  const user = useCurrentUser();
  const router = useRouter();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleCheckout() {
    setError('');
    if (!user) {
      router.push('/login?next=/cart');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((i) => ({ productId: i.product._id, quantity: i.quantity })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Checkout failed.');
      window.location.href = data.url;
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-24 text-center">
        <h1 className="font-display text-3xl text-ink">Your cart is empty.</h1>
        <Link href="/" className="btn-primary mt-6 inline-flex">Back to shopping</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-6 py-12">
      <h1 className="font-display text-3xl text-ink">Your cart</h1>

      <div className="mt-8 divide-y divide-ink/10">
        {items.map(({ product, quantity }) => (
          <div key={product._id} className="flex items-center gap-4 py-5">
            <div className="relative h-20 w-20 flex-shrink-0 overflow-hidden rounded-sm bg-sand">
              <Image src={product.image} alt={product.title} fill className="object-cover" />
            </div>
            <div className="flex-1">
              <Link href={`/product/${product.slug}`} className="font-display text-lg text-ink hover:text-clay">
                {product.title}
              </Link>
              <p className="font-mono text-xs text-ink/50">{formatPrice(product.price)} each</p>
            </div>
            <div className="flex items-center rounded-sm border border-ink/20">
              <button onClick={() => setQuantity(product._id, quantity - 1)} className="px-2 py-1 text-ink/60 hover:text-ink">−</button>
              <span className="w-8 text-center font-mono text-sm">{quantity}</span>
              <button onClick={() => setQuantity(product._id, quantity + 1)} className="px-2 py-1 text-ink/60 hover:text-ink">+</button>
            </div>
            <span className="w-20 text-right font-mono text-sm">{formatPrice(product.price * quantity)}</span>
            <button onClick={() => removeItem(product._id)} className="text-xs text-ink/40 hover:text-clay">Remove</button>
          </div>
        ))}
      </div>

      <div className="mt-8 flex items-center justify-between border-t border-ink/10 pt-6">
        <span className="font-display text-xl text-ink">Subtotal</span>
        <span className="font-mono text-xl text-ink">{formatPrice(subtotal)}</span>
      </div>

      {error && <p className="mt-3 text-sm text-clay">{error}</p>}

      <button onClick={handleCheckout} disabled={loading} className="btn-primary mt-6 w-full disabled:opacity-50">
        {loading ? 'Redirecting to Stripe…' : user ? 'Checkout with Stripe' : 'Sign in to checkout'}
      </button>
    </div>
  );
}
