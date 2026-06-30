# Project-19
Shelfsense
[README.md](https://github.com/user-attachments/files/29510808/README.md)


# Shelfsense

An e-commerce storefront with AI-powered, personalized product recommendations — built with **Next.js (App Router)**, **MongoDB**, **TensorFlow.js**, and **Stripe**.

The product catalog is fixed, but the *order* the storefront shows things in is not: every view, cart-add, and purchase is logged as a weighted implicit signal, a small neural matrix-factorization model trains on that signal offline, and the storefront ranks the catalog per-user by embedding similarity at request time.

## Features

- **Product catalog** — 40 products across 10 categories, filterable and searchable.
- **AI-powered recommendations** — a trained recommender ranks the catalog per user; logged-out visitors see a popularity fallback.
- **Cart & checkout** — client-side cart, Stripe Checkout for payment, webhook-driven order confirmation.
- **User accounts & order history** — email/password auth (JWT in an httpOnly cookie), profile page with past orders.
- **Full training pipeline** — `ml/train.js` trains a TensorFlow.js model and saves both a portable model artifact and per-product embeddings.

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 14 (App Router, Route Handlers) |
| Database | MongoDB via Mongoose |
| ML | TensorFlow.js (`@tensorflow/tfjs`) — neural matrix factorization |
| Payments | Stripe Checkout + webhooks |
| Styling | Tailwind CSS |
| Auth | JWT in an httpOnly cookie, bcrypt password hashing |
| Client state | Zustand (in-memory cart) |

## How the recommender works

```
views / cart-adds / purchases  →  interactions collection (lib/track.js)
                                          │
                                          ▼
                         ml/train.js  (run offline / on a schedule)
                         ├─ blends in synthetic shoppers (ml/data.js) so the
                         │  model has signal even on day one
                         ├─ trains a 2-tower embedding model:
                         │    user_embedding · item_embedding → sigmoid → affinity
                         ├─ saves ml/models/recommender/  (model.json + weights.bin)
                         ├─ saves ml/models/item-embeddings.json
                         └─ writes the learned vector onto each Product.embedding
                                          │
                                          ▼
                    lib/recommend.js  (runs on every request, no TF needed)
                    ├─ builds a "user vector": weighted average of the
                    │  embeddings of everything that user has interacted with
                    ├─ ranks all products by cosine similarity to that vector
                    ├─ applies a light per-category diversity pass
                    └─ falls back to favoriteCategories + popularity for
                       brand-new ("cold start") users
```

Splitting training (TensorFlow, offline, in `ml/`) from inference (plain array math, online, in `lib/recommend.js`) is deliberate: the request path never has to load TensorFlow at all, which keeps `/api/recommendations` fast.

Implicit signal weights (`lib/track.js`): `view = 1`, `add_to_cart = 3`, `purchase = 8`.

## Project structure

```
app/
  page.js                    Home: hero + recommendation rail + filterable catalog
  product/[slug]/page.js     Product detail page
  cart/page.js                Cart + Stripe checkout trigger
  login/, register/, profile/ Auth pages, order history
  checkout/success/page.js   Post-payment confirmation
  api/
    auth/{register,login,logout,me}/route.js
    products/route.js, products/[slug]/route.js
    recommendations/route.js  ← the AI recommendation endpoint
    track/route.js             Logs add_to_cart events from the client
    checkout/route.js          Creates a Stripe Checkout session
    webhook/stripe/route.js    Confirms payment, logs purchase interactions
    orders/route.js, orders/by-session/[sessionId]/route.js
components/         Navbar, ProductCard, RecommendationRail
lib/                 db connection, auth, cart store, recommender, stripe, formatting
models/              User, Product, Order, Interaction (Mongoose schemas)
ml/
  data.js             Synthetic interaction generator
  train.js            Training script — run with `npm run train`
  models/             Written by train.js (gitignored, generated)
scripts/
  seed.js             Seeds the catalog + a demo user — run with `npm run seed`
```

## Getting started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

```bash
cp .env.example .env.local
```

Fill in:

- `MONGODB_URI` — a local `mongod` instance or a free MongoDB Atlas cluster.
- `JWT_SECRET` — any long random string.
- `STRIPE_SECRET_KEY` / `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` — from your [Stripe test-mode dashboard](https://dashboard.stripe.com/test/apikeys).
- `STRIPE_WEBHOOK_SECRET` — from `stripe listen` (see below) or your Stripe webhook endpoint settings.

### 3. Seed the database

```bash
npm run seed
```

This populates the `products` collection (40 items) and a demo account: **demo@shelfsense.app / password123**.

### 4. Train the recommender

```bash
npm run train
```

This generates synthetic shopper interactions, trains the matrix-factorization model, and writes embeddings onto every product. Re-run it any time after real traffic accumulates (e.g. nightly via a cron job or scheduled task) — it automatically blends in real interactions alongside the synthetic baseline.

### 5. Run the app

```bash
npm run dev
```

Visit `http://localhost:3000`.

### 6. Test Stripe payments locally

In a second terminal, forward webhook events to your dev server:

```bash
stripe listen --forward-to localhost:3000/api/webhook/stripe
```

Copy the `whsec_...` value it prints into `STRIPE_WEBHOOK_SECRET` in `.env.local` and restart `npm run dev`. Use Stripe's [test card `4242 4242 4242 4242`](https://docs.stripe.com/testing) (any future expiry, any CVC) to complete a purchase.

## Extending this project

- **Multi-vendor support** — add a `Vendor` model, a `vendor` ref on `Product`, and a vendor-scoped dashboard for managing listings and viewing payouts.
- **Advanced analytics** — the `interactions` collection already has everything needed for funnels (view → cart → purchase) and cohort analysis; a simple aggregation pipeline + chart page would surface it.
- **Custom recommendation algorithms** — `ml/train.js` is intentionally a single, readable file. Swap matrix factorization for a two-tower model with content features (price, tags) concatenated into the item tower, or add a re-ranking step that boosts in-stock / high-margin items.
- **Real interaction volume** — once the store has organic traffic, drop the synthetic-shopper blend in `ml/train.js` (or lower its weight) so the model trains purely on real behavior.

## Notes

- The cart is kept in memory (Zustand) rather than `localStorage`, so it resets on a hard refresh — swap in a server-persisted `Cart` collection if you want it to survive across sessions/devices.
- All prices are stored in cents (Stripe's `unit_amount` convention) and formatted with `Intl.NumberFormat` in `lib/format.js`.
- `ml/models/` and `node_modules/` are gitignored; run `npm install` and `npm run train` after cloning.
