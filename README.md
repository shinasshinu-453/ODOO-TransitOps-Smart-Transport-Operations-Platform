# 🚚 TransitOps: Smart Transport Operations Platform

![TransitOps Banner](https://images.unsplash.com/photo-1519003722824-194d4455a60c?q=80&w=2000&auto=format&fit=crop)

<div align="center">
  <p><strong>A Next-Generation, Multi-Tenant SaaS Platform for Modern Logistics Fleets.</strong></p>
  <img alt="React" src="https://img.shields.io/badge/React-18-blue.svg">
  <img alt="Vite" src="https://img.shields.io/badge/Vite-5-purple.svg">
  <img alt="Node.js" src="https://img.shields.io/badge/Node.js-18+-green.svg">
  <img alt="Prisma" src="https://img.shields.io/badge/Prisma-ORM-black.svg">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-Strict-blue.svg">
</div>

---

## 📖 Overview

**TransitOps** is a comprehensive, enterprise-ready logistics platform built to digitize, monitor, and enforce business rules across a transport fleet. Built as a **Multi-Tenant SaaS**, it allows completely separate logistics companies to operate on the same infrastructure with 100% data isolation.

It moves beyond simple CRUD operations by surfacing real-time **operational KPIs**, enforcing **hard compliance rules** (like driver duty-hour limits), and providing highly specialized **Role-Based Dashboards**.

---

## ✨ Core Features & Capabilities

### 🏢 Multi-Tenancy & Data Isolation
- **Tenant Scoping:** Every database query is automatically intercepted and scoped to the user's `organizationId` via a custom Prisma Client Extension. Cross-tenant data leakage is structurally impossible.
- **Organization & Depot Hierarchy:** Organizations can partition their assets across multiple geographical Depots. 
- **Frictionless Onboarding:** 2-step organizational registration wizard with invite-code support and automatic workspace provisioning.

### 🛡️ Role-Based Access Control (RBAC) & Team Management
- **Team Management UI:** Fleet Managers can invite and create accounts for their Drivers, Safety Officers, and Financial Analysts directly from a dedicated dashboard interface.
- **Fleet Manager:** Full administrative overview, alert management (pending expenses, expiring docs, fuel anomalies), and dispatch control.
- **Driver:** Mobile-friendly view of current active trips, multi-stop progression timelines, and daily duty hour limits (max 12 hours).
- **Safety Officer:** Driver safety compliance, license expiry countdowns, and automated suspension flagging based on customizable thresholds.
- **Financial Analyst:** Real-time OPEX tracking, cost categorization (Fuel, Maintenance, Tolls), and top expensive vehicle metrics.

### 🛣️ Advanced Trip & Fleet Lifecycle
- **Multi-stop Routing:** Dispatch vehicles across sequenced routes. Tracks *Planned ETA* vs. *Actual Arrival* at every stop.
- **Proof of Delivery (PoD):** Capture electronic signatures and delivery photos upon trip completion.
- **Predictive Maintenance:** Automated maintenance due flagging based on Time and Odometer intervals (e.g., Service every 10,000 km or 6 months).
- **Compliance Enforcement:** Hard checks preventing the dispatch of retired vehicles, suspended drivers, or drivers who have exceeded their daily driving limit.

### ⛽ Cost & Expense Workflows
- **Fuel Anomaly Detection:** Intelligent flagging of fuel logs that deviate $>25\%$ from expected consumption based on the specific vehicle's efficiency type.
- **Expense Approval Chains:** Multi-tier expense approval workflows for costs exceeding organizational thresholds.
- **Document Vault:** Secure, local disk-based file uploads for compliance documents, licenses, and expense receipts.

---

## 🛠️ Architecture & Tech Stack

The platform is split into a cleanly separated Client/Server architecture connected via REST APIs.

### Frontend (Client)
- **Framework:** React.js 18 with Vite for lightning-fast HMR.
- **Language:** TypeScript for strict type safety.
- **Styling:** Tailwind CSS with a sleek, modern, glassmorphic UI design language.
- **Routing:** React Router DOM (v6) with Protected and Public route guards based on JWT state.
- **State Management:** React Context API for lightweight Auth & Organization state.

### Backend (Server)
- **Framework:** Node.js & Express.js.
- **Language:** TypeScript.
- **Database:** PostgreSQL 16 (Relational DB).
- **ORM:** Prisma (Schema-first modeling and migrations).
- **Validation:** Zod for strict runtime validation of all incoming API payloads.
- **Authentication:** JSON Web Tokens (JWT) & bcrypt for secure, stateless auth.
- **File Storage:** Multer for local disk storage (easily swappable for AWS S3).

### Testing & Quality Assurance
- **Framework:** Vitest + Supertest.
- **Coverage:** Comprehensive integration testing explicitly validating strict Tenant Data Isolation (proving Org A cannot read/write Org B data) and RBAC endpoint scopes.

---

## 📂 Project Structure

```text
transitops/
├── client/                     # React Frontend
│   ├── src/
│   │   ├── components/         # Reusable UI elements (DataTable, Modal, etc.)
│   │   ├── lib/                # API client (Axios wrapper) & utilities
│   │   ├── pages/              # Role-specific dashboards & CRUD pages
│   │   └── store/              # Auth context & state
│   └── tailwind.config.js      # Custom theme & colors
│
├── server/                     # Node.js/Express Backend
│   ├── prisma/
│   │   ├── schema.prisma       # Database schema & models
│   │   └── seed.ts             # Demo data generator
│   ├── src/
│   │   ├── lib/                # TenantPrisma, JWT, Storage, Audit utilities
│   │   ├── middleware/         # Auth & RBAC validation middleware
│   │   └── modules/            # Domain-driven routers (Auth, Vehicles, Trips, etc.)
│   └── tests/                  # Integration test suites
│
└── README.md
```

---

## 🚀 Getting Started (Local Development)

### 1. Prerequisites
Ensure you have **Node.js (v18+)** and **Docker** installed on your machine.

Start the PostgreSQL database container:
```bash
docker run -d --name transitops-pg \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=transitops \
  -p 5432:5432 postgres:16
```

### 2. Backend Setup
Open a terminal and navigate to the `server` directory:
```bash
cd server
npm install

# Push the database schema to PostgreSQL
npx prisma db push

# Seed the database with demo data (2 Organizations, Users, Vehicles, Trips)
npm run seed

# Start the backend development server (Runs on port 3001)
npm run dev
```

### 3. Frontend Setup
Open a new terminal window and navigate to the `client` directory:
```bash
cd client
npm install

# Start the frontend development server
npm run dev
```

The application will be available at **`http://localhost:5173`**.

---

## 🔑 Demo Credentials

The `npm run seed` command automatically creates demo accounts for **Kochi Logistics (Org 1)**. Use these to explore the different role perspectives:

| Role | Email | Password |
|------|-------|----------|
| **Fleet Manager (Admin)** | `fleet@transitops.com` | `password123` |
| **Driver** | `driver@transitops.com` | `password123` |
| **Safety Officer** | `safety@transitops.com` | `password123` |
| **Finance Analyst**| `finance@transitops.com` | `password123` |

*(To test strict multi-tenant isolation, log in as the Org 2 Admin: `fleet2@transitops.com` / `password123`)*

---

## 🧪 Running the Test Suite

To run the automated integration tests that verify Tenant Data Isolation and Role Scopes:

```bash
cd server
npm test
```

---

## 🔮 Future Enhancements
- [ ] Real-time GPS vehicle tracking via WebSocket integration.
- [ ] AWS S3 integration for scalable receipt and document storage.
- [ ] Push notifications for drivers (PWA features).
- [ ] Automated PDF Report Generation.

---
*Built with modern tooling for real-world logistics scaling.*
