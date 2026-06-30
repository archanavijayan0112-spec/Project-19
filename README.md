# Project-19
Shelfsense
[README.md](https://github.com/user-attachments/files/29510720/README.md)
# Shelfsense

An e-commerce storefront with AI-powered, personalized product recommendations — built with **Next.js (App Router)**, an embedded JSON datastore, **TensorFlow.js**, and **Stripe** (with a built-in mock-payment fallback).

**This runs out of the box.** No MongoDB server, no Stripe account, no API keys required to try it — `npm install && npm run seed && npm run train && npm run dev` gets you a fully working storefront with real personalization and a real (simulated) checkout flow. Swap in real MongoDB and live Stripe keys when you're ready to deploy for real — both are drop-in upgrades, not rewrites.

The product catalog is fixed, but the *order* the storefront shows things in is not: every view, cart-add, and purchase is logged as a weighted implicit signal, a small neural matrix-factorization model trains on that signal, and the storefront ranks the catalog per-user by embedding similarity at request time.

## Try it in 4 commands

```bash
npm install
npm run seed     # populates the catalog + a demo account
npm run train    # trains the recommender (takes ~10 seconds)
npm run dev       # http://localhost:3000
```

Sign in with the seeded demo account: **demo@shelfsense.app / password123** — or register your own.

Add something to your cart, click "Checkout with Stripe" — since no Stripe key is configured, you'll land on a built-in mock payment page (pre-filled with a fake test card) instead of a real Stripe page. Click pay, and the order completes for real: it's marked paid, logged to your order history, and counted as a purchase signal for your recommendations the next time `npm run train` runs.

## Features

- **Product catalog** — 39 products across 10 categories, filterable and searchable.
- **AI-powered recommendations** — a trained recommender ranks the catalog per user; logged-out visitors see a popularity fallback.
- **Cart & checkout** — client-side cart, real Stripe Checkout if configured, otherwise a built-in mock payment flow that completes orders for real.
- **User accounts & order history** — email/password auth (JWT in an httpOnly cookie), profile page with past orders.
- **Full training pipeline** — `ml/train.js` trains a TensorFlow.js model and saves both a portable model artifact and per-product embeddings.
- **Zero external dependencies to run locally** — an embedded JSON-file datastore (`lib/db/store.js`) stands in for MongoDB with the same query shape (`find`, `findOne`, `.sort()`, `.populate()`, `.lean()`, `doc.save()`), so the rest of the codebase reads exactly like it's talking to real Mongoose.

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 14 (App Router, Route Handlers) |
| Database | Embedded JSON datastore by default; drop-in swap for MongoDB/Mongoose |
| ML | TensorFlow.js (`@tensorflow/tfjs`) — neural matrix factorization |
| Payments | Built-in mock checkout by default; drop-in swap for live Stripe Checkout + webhooks |
| Styling | Tailwind CSS |
| Auth | JWT in an httpOnly cookie, bcrypt password hashing |
| Client state | Zustand (in-memory cart) |

## How the recommender works

```
views / cart-adds / purchases  →  data/interactions.json (lib/track.js)
                                          │
                                          ▼
                         ml/train.js  (run offline / on a schedule)
                         ├─ blends in synthetic shoppers (ml/data.js) so the
                         │  model has signal even on day one
                         ├─ trains a 2-tower embedding model:
                         │    user_embedding · item_embedding → sigmoid → affinity
                         ├─ saves ml/models/recommender/  (model.json + weights.bin)
                         ├─ saves ml/models/item-embeddings.json
                         └─ writes the learned vector onto every product in
                            data/products.json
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

Re-run `npm run train` any time after real traffic accumulates — it automatically blends real interactions from `data/interactions.json` in alongside the synthetic baseline, with more weight as real data accumulates relative to the fixed synthetic set.

## Project structure

```
app/
  page.js                    Home: hero + recommendation rail + filterable catalog
  product/[slug]/page.js     Product detail page
  cart/page.js                Cart + checkout trigger
  login/, register/, profile/ Auth pages, order history
  checkout/success/page.js   Post-payment confirmation
  checkout/mock/[orderId]/   Built-in mock payment page (used when Stripe isn't configured)
  api/
    auth/{register,login,logout,me}/route.js
    products/route.js, products/[slug]/route.js
    recommendations/route.js  ← the AI recommendation endpoint
    track/route.js             Logs add_to_cart events from the client
    checkout/route.js          Creates a Stripe Checkout session, or a mock order
    checkout/mock/[orderId]/confirm/route.js   Confirms a mock payment
    webhook/stripe/route.js    Confirms real Stripe payments, logs purchase interactions
    orders/route.js, orders/[orderId]/route.js, orders/by-session/[sessionId]/route.js
components/         Navbar, ProductCard, RecommendationRail
lib/
  db/store.js          The embedded datastore (see below)
  auth.js, cart-store.js, recommend.js, stripe.js, track.js, format.js
models/              User, Product, Order, Interaction — thin wrappers around lib/db/store.js
ml/
  data.js             Synthetic interaction generator
  train.js            Training script — run with `npm run train`
  models/             Written by train.js (model.json + weights.bin, item-embeddings.json)
scripts/
  seed.js             Seeds the catalog + a demo user — run with `npm run seed`
data/                 Generated by seed.js/train.js — the embedded "database" (JSON files)
```

## Going to production

Two pieces are intentionally swappable, and the rest of the app doesn't need to change either way:

**Database.** `lib/db/store.js` implements a small subset of the Mongoose query API (`find`, `findOne`, `findById`, `.sort()`, `.limit()`, `.populate()`, `.lean()`, `.create()`, `doc.save()`) against JSON files on disk. To move to real MongoDB: install `mongoose`, turn `models/User.js` / `Product.js` / `Order.js` / `Interaction.js` into real Mongoose schemas (field shapes are documented as comments in each current file), and point `lib/mongodb.js`'s `connectDB()` at `mongoose.connect(process.env.MONGODB_URI)`. No route handler code changes, since they only ever call the same `find`/`create`/`.save()` shape.

**Payments.** `lib/stripe.js`'s `getStripe()` returns `null` until you set a real `STRIPE_SECRET_KEY` (starting with `sk_`) in `.env.local`, at which point `app/api/checkout/route.js` automatically switches from the mock flow to creating a real Stripe Checkout session, and `app/api/webhook/stripe/route.js` (already written, just needs a webhook listener) confirms payment instead of `app/api/checkout/mock/.../confirm`.

To test real Stripe locally once you have a key: run `stripe listen --forward-to localhost:3000/api/webhook/stripe` in a second terminal, copy the printed `whsec_...` into `STRIPE_WEBHOOK_SECRET`, restart `npm run dev`, and use Stripe's [test card `4242 4242 4242 4242`](https://docs.stripe.com/testing).

## Extending this project

- **Multi-vendor support** — add a `Vendor` model, a `vendor` ref on `Product`, and a vendor-scoped dashboard for managing listings and viewing payouts.
- **Advanced analytics** — `data/interactions.json` already has everything needed for funnels (view → cart → purchase) and cohort analysis; a simple aggregation + chart page would surface it.
- **Custom recommendation algorithms** — `ml/train.js` is intentionally a single, readable file. Swap matrix factorization for a two-tower model with content features (price, tags) concatenated into the item tower, or add a re-ranking step that boosts in-stock / high-margin items.

## Notes

- The cart is kept in memory (Zustand) rather than `localStorage`, so it resets on a hard refresh — swap in a server-persisted `Cart` collection if you want it to survive across sessions/devices.
- All prices are stored in cents (Stripe's `unit_amount` convention) and formatted with `Intl.NumberFormat` in `lib/format.js`.
- `ml/models/` and `data/` are real, generated files checked into this zip so the project works the moment you run `npm install && npm run dev` — re-run `npm run seed`/`npm run train` any time to reset or retrain.

