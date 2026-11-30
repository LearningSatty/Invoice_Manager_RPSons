# Invoice_Manager_RPSons

A full-stack Tax Invoice Bill generator built with **React (frontend)** and **Node.js/Express (backend)**, using **Supabase** as the database and **pdfkit** for PDF download.

## Features

- **Sellers / Firm management**
  - Create/manage seller firm with: Firm Name, Address, City, Pincode, Phone, GSTIN, Email, State, PAN Number, FSSAI License No.
  - Seller details are used dynamically in the invoice PDF header (replaces hardcoded values)
- **Item catalog**
  - Manage item name, unique item code, HSN/SAC, unit, quantity per unit, item price, brand, and company
  - Search by item name or code on the invoice form to fill the matching item details and price
- **Trade Information section**
  - Create/manage buyers with Billing address & Shipping address
  - Buyer fields: GSTIN, PAN No, CIN No, TIN No, email, phone
  - Select billing & shipping address while creating a bill
  - Invoice date + Invoice No. (auto-generated, numeric; editable with validation)
  - PO Number (required)
- **Order Details section**
  - Add items: quantity, item name, item code, HSN/SAC, unit, price/unit
  - Auto-calculates amount, sub-total, tax (18%), total
- **Invoice number validation**
  - Numeric only
  - Warns if the invoice number is lower than the highest existing number; only duplicate numbers are blocked
- **Role-based login**
  - Admin and Supplier accounts sign in with a username and password
  - The bootstrapped Super Admin has full application access; Admins manage users and application data
  - Suppliers can create, edit, view, and download invoices
- **PDF download / print** for each saved invoice
- Sample invoice layout matches the provided reference (SHUBHAM TRADERS)

## Project Structure

```
InvoiceManager/
├── server/                 # Node.js + Express backend
│   ├── index.js            # API routes + PDF generation
│   ├── package.json
│   ├── .env.development.example
│   └── .env.production.example
├── client/                 # React + Vite frontend
│   ├── src/
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   ├── App.css
│   │   ├── lib/supabase.js
│   │   ├── components/     # Navbar, HomePage, BuyersPage, SellersPage, ItemsPage, CreateInvoicePage, InvoicesPage
│   │   └── ...
│   ├── package.json
│   ├── .env.development.example
│   └── .env.production.example
├── database/
│   └── schema.sql          # Supabase SQL schema
└── README.md
```

## Prerequisites

- Node.js (v18+) and npm
- A Supabase project: `https://ijeafbhiqsnllouehvgh.supabase.co`

## Setup

### 1. Database (Supabase)

1. Go to your Supabase project SQL Editor:
   https://app.supabase.com/project/ijeafbhiqsnllouehvgh/sql
2. Paste and run the contents of `database/schema.sql`.
3. Obtain your **anon public key** and **service role key** from:
   Settings → API (https://app.supabase.com/project/ijeafbhiqsnllouehvgh/settings/api)

For an existing database, do not rerun `database/schema.sql`; it drops and recreates the tables. Apply the required SQL files from `database/migrations/` in the Supabase SQL Editor instead. For the item catalog, apply `20261129_add_item_catalog.sql`, `20261129_rename_item_catalog_quantity_per_unit.sql`, then `20261129_add_item_catalog_price.sql`. The buyer address phone fields require `20261126_add_buyer_address_phone.sql`. Apply `20261130_add_user_auth.sql` to enable login and restrict database access by role, then `20261201_add_super_admin_role.sql` to promote the first existing Admin and enable the Super Admin role.

### 2. Backend

```bash
cd server
cp .env.development.example .env.development
# Fill in development Supabase credentials and first-Admin bootstrap values.
npm install
npm run dev       # loads server/.env.development
```

For local production-mode testing, create `server/.env.production` from `.env.production.example` and run `npm start`. The production command loads `.env.production` and does not fall back to `.env` or `.env.development`. In hosted production, configure these same variables in the server deployment environment instead of committing env files.

The first account is created as Super Admin in Supabase Auth and its username/role are recorded in `app_users`. On an existing database, the Super Admin migration promotes the earliest-created Admin. Supabase Auth stores the password securely; the app does not store a plaintext password. After the server logs that it created the initial account, remove `INITIAL_ADMIN_USERNAME` and `INITIAL_ADMIN_PASSWORD` from the server environment. Admins can add further Admin and Supplier accounts from **Users**.

The backend requires `SUPABASE_SERVICE_ROLE_KEY` for protected database operations and account provisioning. Keep this key server-side only; never add it to the frontend environment.

### 3. Frontend

```bash
cd client
cp .env.development.example .env.development
# Fill in development Supabase URL and anon key.
npm install
npm run dev              # development mode + .env.development
npm run build            # production mode + .env.production
npm run build:development
npm run build:production
```

Before a production build, create `client/.env.production` from `.env.production.example` and enter the production Supabase URL and anon key. Vite embeds `VITE_*` values into the generated client at build time, so production hosting must receive the production Vite variables before running the build. Configure `VITE_API_BASE_URL` only when the API is hosted on another origin; leave it empty when API requests use same-origin routing. `VITE_API_PROXY_TARGET` controls the Vite development proxy and defaults to `http://localhost:5002`.

Use the same Supabase project in the client and server files for each mode. Development uses `.env.development` independently on both sides; production uses `.env.production` or the hosting provider's environment settings. The `.env.*` files are ignored by Git; only the `.example` templates are tracked.

### 4. Use the app

- Open http://localhost:5173
- **Sellers / Firm**: create your seller firm (Firm Name, GSTIN, PAN, FSSAI, Address, etc.)
- **Buyers**: create buyers with GSTIN/PAN/CIN/TIN and billing/shipping addresses
- **Items**: maintain the reusable catalog used to fill invoice item codes, HSN/SAC, and units
- **Create Invoice**: select seller firm, buyer, addresses, date, PO number; add order items; save
- **Invoices**: view saved invoices and **Download PDF**
- **Users** (Admin only): add accounts with the Admin or Supplier role

Suppliers have access only to **Create Invoice** and **Invoices**. They can read the buyer, seller, and item catalog details needed to prepare invoices, but cannot manage those records.

## API Endpoints (backend)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Health check |
| GET | `/api/auth/me` | Get current user profile |
| GET | `/api/auth/users` | List users (Admin only) |
| POST | `/api/auth/users` | Add an Admin or Supplier (Admin only) |
| GET | `/api/sellers` | List sellers |
| GET | `/api/sellers/:id` | Get seller detail |
| POST | `/api/sellers` | Create seller firm |
| PUT | `/api/sellers/:id` | Update seller firm |
| DELETE | `/api/sellers/:id` | Delete seller firm |
| GET | `/api/buyers` | List buyers |
| GET | `/api/buyers/:id` | Get buyer + addresses |
| POST | `/api/buyers` | Create buyer |
| PUT | `/api/buyers/:id` | Update buyer |
| DELETE | `/api/buyers/:id` | Delete buyer |
| POST | `/api/buyers/:id/addresses` | Add buyer address |
| GET | `/api/items` | List item catalog |
| POST | `/api/items` | Add catalog item |
| PUT | `/api/items/:id` | Update catalog item |
| DELETE | `/api/items/:id` | Delete catalog item |
| GET | `/api/invoices/next-number` | Next auto invoice number |
| GET | `/api/invoices/validate-number?number=123` | Validate invoice number |
| GET | `/api/invoices` | List invoices |
| GET | `/api/invoices/:id` | Get invoice detail |
| POST | `/api/invoices` | Create invoice |
| PUT | `/api/invoices/:id` | Update invoice |
| GET | `/api/invoices/:id/pdf` | Download invoice PDF |

## Notes

- Invoice numbers are **numeric only**. Existing invoice numbers cannot be reused; lower unused numbers display a client-side warning but can be saved.
- Tax is calculated at 18% automatically.
- PDF generation uses `pdfkit` and matches the sample layout (Tax Invoice, seller header, Bill To / Invoice Details / PO No, Ship To, item table, totals, authorised signature).
