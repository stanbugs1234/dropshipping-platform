# Road-Pro Dropshipping Platform

A fully automated, cross-platform dropshipping application supporting Amazon, Best Buy, Walmart, eBay, and more.

## Features

- **Multi-Supplier Integration** — Amazon SP-API, Best Buy, Walmart Marketplace, eBay
- **Automated Price Monitoring** — Detects supplier price changes and auto-reprices listings
- **Inventory Sync** — Monitors stock levels, auto-lists/delists products based on availability
- **Order Auto-Fulfillment** — Automatically routes customer orders to the correct supplier
- **Order Tracking** — Pulls tracking updates from suppliers and updates order status
- **Profit Analytics** — Real-time dashboard with revenue, profit, margin, and supplier performance
- **Bulk Operations** — Bulk reprice, bulk list/delist products
- **JWT Authentication** — Secure role-based access (admin, manager, viewer)

## Stack

| Layer | Technology |
|-------|-----------|
| Backend | Node.js + Express + Sequelize (SQLite) |
| Frontend | React 18 + TypeScript + Vite + Tailwind CSS |
| Charts | Recharts |
| State | TanStack Query |
| Jobs | node-cron |

## Quick Start

```bash
# Install all dependencies
npm run install:all

# Copy and configure environment
cp backend/.env.example backend/.env
# Edit backend/.env with your API credentials

# Run both servers
npm run dev
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:3001

**Default login:** `admin@roadpro.com` / `Admin1234!`

## Supplier API Credentials

Configure in `backend/.env`:

| Supplier | Required Keys |
|----------|--------------|
| Amazon | `AMAZON_CLIENT_ID`, `AMAZON_CLIENT_SECRET`, `AMAZON_REFRESH_TOKEN` |
| Best Buy | `BESTBUY_API_KEY` |
| Walmart | `WALMART_CLIENT_ID`, `WALMART_CLIENT_SECRET` |
| eBay | `EBAY_APP_ID`, `EBAY_CERT_ID`, `EBAY_USER_TOKEN` |

## Automation Schedule

| Job | Default Interval | Description |
|-----|-----------------|-------------|
| Price Monitor | Every 30 min | Checks supplier prices, auto-reprices |
| Inventory Sync | Every 15 min | Syncs stock levels |
| Order Processor | Every 5 min | Fulfills confirmed orders |

Override via env vars: `PRICE_MONITOR_CRON`, `INVENTORY_SYNC_CRON`, `ORDER_PROCESSOR_CRON`

## API Endpoints

```
POST   /api/auth/login
GET    /api/suppliers
POST   /api/suppliers/:id/sync
GET    /api/products?search=&supplierId=&stockStatus=&page=
POST   /api/products/bulk/reprice
GET    /api/orders?status=&page=
POST   /api/orders/:id/fulfill
GET    /api/analytics/overview?days=30
GET    /api/analytics/revenue-chart
POST   /api/settings/jobs/run
```
