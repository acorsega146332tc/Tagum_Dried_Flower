# ORDRI-BLOOM — Tagum Dried Flower

A React + Supabase web application starter based on the uploaded **ORDRI-BLOOM: Development of a Web-Based Flower Shop Ordering and Management System** proposal.

## Included modules

### Customer
- Account registration and login (Supabase Auth)
- Special occasion bouquet catalog with occasion filters and search
- Separate wedding request form
- **Customize order** button in the order summary: flower colors, wrapper paper color, ribbons (red / blue / yellow satin) and add-ons (bobo balloons with inner balloon colors, foil balloons with a text message)
- Wedding bouquets choose a style (cascade / round) and flower categories; big bouquets choose flower categories, wrapper, ribbons and add-ons
- Automatic estimated price calculation from the selected option prices (re-validated on the server)
- Order summary, quantity adjustment, pickup or delivery selection, and order submission (delivery requires an address)
- My Orders and in-site notifications
- Selectable FAQ chatbox with predefined answers

### Owner / Admin
- Dedicated admin workspace with sidebar navigation: Dashboard, Orders, Customers, Bouquet products, Customization options, Chatbox FAQs, Shop settings
- Dashboard with pending/approved order counts, product count and total order value
- Shop availability toggle (blocks new orders when switched off)
- Order queue with status filters, search and Approve / Disapprove review
- Customer account list (name, mobile, Facebook link, role, join date)
- Bouquet product management with search, add/edit/delete and availability status
- Customization option and price management with category filters: add, edit, rename, price and remove options in every group (Flower Color, Wrapper, Ribbon, Add-ons, Flower Category, Bouquet Style)
- FAQ question and response management
- Shop settings editor: shop name, contact number, Facebook link and address (used in order approval notifications)

The proposal excludes online payment and delivery tracking. The application does not add those features: the customer only states whether the order is for pickup or delivery (delivery needs an address), and the owner still delivers or coordinates it manually. The application does not automatically approve orders: an owner must review each pending request.

## Requirements
- Node.js 20 or newer (required by @supabase/supabase-js 2.x)
- A Supabase project

## Run locally

1. Open this folder in Visual Studio Code.
2. Install dependencies:

   ```bash
   npm install
   ```

3. Create a `.env` file by copying `.env.example`.
4. Add your Supabase Project URL and anon/public key:

   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
   ```

5. In Supabase, open **SQL Editor**, paste and run `supabase/schema.sql`.

   > **Already have a database?** `schema.sql` is idempotent and safe to re-run, so running it again upgrades an existing project in place. Alternatively run the individual `supabase/migration_*.sql` files in numeric order (finish with `supabase/migration_10_bouquet_customization.sql` — without it the website cannot submit orders, because the `place_order` function now takes the pickup/delivery arguments).
6. In Supabase **Authentication → URL Configuration**, set the local Site URL to `http://localhost:5173` while developing. Add your deployed website URL later.
7. Start the website:

   ```bash
   npm run dev
   ```

8. Open the local URL printed by Vite (normally `http://localhost:5173`).

## Create the Owner/Admin account

1. Register an account through the website using the owner's email address.
2. In Supabase, open **Authentication → Users** and copy that user's UUID.
3. Run this command in the Supabase SQL Editor, replacing the UUID:

   ```sql
   update public.profiles
   set role = 'admin'
   where id = 'PASTE-OWNER-USER-UUID-HERE';
   ```

4. Log out and log back in. Open the admin workspace from **Admin** in the top navigation (or the account menu).

New registrations are always assigned the `customer` role by a database trigger. Do not expose the Supabase `service_role` key in the React app. Only the anon/public key belongs in `.env`.

## Add bouquet products

After signing in as the admin, open **Bouquet products** from the Admin Dashboard and add the shop's real product names, descriptions, prices, occasion categories, and image URLs. The sample photographs in the interface are visual placeholders; replace them with images approved by Tagum Dried Flower. You can use publicly accessible image URLs. The `bouquet-images` Supabase Storage bucket and admin-only upload policies are created by the SQL script for future upload integration.

## Database tables

| Table | Purpose |
|---|---|
| `profiles` | Customer and admin details, mobile number, Facebook link, role |
| `products` | Pre-made bouquet catalog |
| `customization_options` | Dried flower, ribbon, wrapper, and add-on choices and prices |
| `orders` | Submitted special occasion, wedding, or custom requests and approval status |
| `order_items` | Items, quantities, price snapshots, and customization details per order |
| `shop_settings` | Shop name, order availability, contact details, address |
| `notifications` | Customer order-status notifications |
| `chatbot_faqs` | Predefined inquiry questions and responses |

Row Level Security (RLS) policies are included in `supabase/schema.sql`. Customers can read their own orders and notifications; admins can manage the shop catalog and review orders. Product and FAQ data needed by the public catalog/chatbox are readable by visitors.

## Notes and implementation boundaries

- The proposal's in-site customer notifications are implemented. The proposal also contains a draft SMS idea and a Semaphore API reference, but its scope and feature descriptions are inconsistent about whether SMS is required. This starter does **not** claim SMS delivery is configured. An SMS provider account/API key and an Edge Function or secure server endpoint would be needed before enabling SMS.
- The sample customization prices (₱300 / ₱350 / ₱400 for flower quantities and sample ribbon pricing) are examples stated in the proposal, not verified shop prices. The owner should confirm and update every price before accepting real orders.
- The automatic price shown for custom bouquets is an estimate from selected options. The owner still reviews the request.
- Wedding budget is captured as a request detail and is not a final quotation.
- Payment arrangements and further coordination happen directly between the customer and owner after approval.
- Set the real shop contact number, Facebook URL, and address in `shop_settings` before launch.
- Configure Supabase Auth email confirmation and production redirect URLs before public deployment.

## Troubleshooting

**"Failed to fetch" on login or Create account** — the app cannot reach your Supabase project. Check `.env`:

- `VITE_SUPABASE_URL` must be your full project URL, e.g. `https://YOUR_PROJECT_REF.supabase.co`. The bare `https://supabase.co` domain does not work and causes this error.
- `VITE_SUPABASE_ANON_KEY` must be the exact anon/publishable key from **Project Settings → API** (keys are case-sensitive).
- Vite only reads `.env` when it starts. After any change, stop the dev server (`Ctrl+C`) and run `npm run dev` again.

**"Your profile is not ready" after logging in** — the account has no row in `public.profiles`. This happens for users you created manually in Supabase before running the schema. Run `supabase/backfill_profiles.sql` in the SQL Editor.

## Build for deployment

```bash
npm run build
```

Deploy the generated `dist/` folder to a static hosting provider (for example, Vercel or Netlify), and set the same two `VITE_SUPABASE_*` environment variables in the hosting dashboard.
