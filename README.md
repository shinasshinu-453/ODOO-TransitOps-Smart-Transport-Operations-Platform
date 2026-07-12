# 🚚 TransitOps: Smart Transport Operations Platform

![TransitOps Banner](https://images.unsplash.com/photo-1519003722824-194d4455a60c?q=80&w=2000&auto=format&fit=crop)

**TransitOps** is a comprehensive, multi-tenant B2B SaaS platform designed to digitize and streamline logistics fleet operations. It enforces hard business rules, surfaces real-time operational KPIs, and provides dedicated role-based dashboards for Fleet Managers, Drivers, Safety Officers, and Financial Analysts.

---

## ✨ Key Features

### 🏢 Multi-Tenancy Architecture
- Fully isolated tenant data with dedicated **Organizations** and sub-partitioned **Depots**.
- Automatic scoping of all database operations using a customized Prisma Client extension.
- 2-step Organizational registration wizard with invite-code support.

### 🛡️ Role-Based Access Control (RBAC) & Team Management
- **Team Management UI**: Fleet Managers can invite and create accounts for their Drivers, Safety Officers, and Financial Analysts directly from a dedicated dashboard interface.
Dedicated dashboard interfaces and strict API boundaries for 4 distinct roles:
1. **Fleet Manager**: Full administrative overview, alert management (pending expenses, expiring docs, fuel anomalies), and dispatch control.
2. **Driver**: Mobile-friendly view of current active trips, multi-stop progression timelines, and daily duty hour limits.
3. **Safety Officer**: Driver safety compliance, license expiry countdowns, and automated suspension flagging.
4. **Financial Analyst**: Real-time OPEX tracking, cost categorization (Fuel, Maintenance, Tolls), and top expensive vehicle metrics.

### 🛣️ Advanced Trip & Fleet Management
- **Multi-stop Trips**: Dispatch vehicles across sequenced routes with real-time ETA vs. Actual arrival tracking.
- **Predictive Maintenance**: Automated maintenance due flagging based on Time and Odometer intervals (e.g., Service every 10,000 km or 6 months).
- **Compliance Enforcement**: Hard checks preventing the dispatch of retired vehicles, suspended drivers, or drivers exceeding their 12-hour daily duty limit.
- **Proof of Delivery (PoD)**: Capture electronic signatures and delivery photos upon trip completion.

### ⛽ Fuel & Expense Workflows
- **Anomaly Detection**: Intelligent flagging of fuel logs that deviate $>25\%$ from expected consumption based on vehicle efficiency types.
- **Approval Chains**: Multi-tier expense approval workflows for costs exceeding organizational thresholds.
- **Receipt Management**: Secure, local disk-based file uploads for compliance documents and expense receipts.

---

## 🛠️ Tech Stack

### Frontend
- **React.js 18** with **Vite** for lightning-fast HMR.
- **TypeScript** for strict type safety.
- **Tailwind CSS** + **shadcn/ui** inspired layout for a sleek, modern, glassmorphic UI.
- **Lucide React** for beautiful iconography.

### Backend
- **Node.js** & **Express.js** (TypeScript).
- **Prisma ORM** for schema-first database modeling and migrations.
- **PostgreSQL 16** as the robust relational database.
- **Zod** for strict runtime validation of all API inputs.
- **JSON Web Tokens (JWT)** for secure, stateless authentication.

### Testing & Quality
- **Vitest** + **Supertest** for comprehensive integration testing (validating strict tenant isolation and RBAC scopes).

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

# Push the database schema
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

The application will be available at `http://localhost:5173`.

---

## 🔑 Demo Credentials

The `npm run seed` command automatically creates demo accounts for **Kochi Logistics (Org 1)**:

| Role | Email | Password |
|------|-------|----------|
| **Fleet Manager** | `fleet@transitops.com` | `password123` |
| **Driver** | `driver@transitops.com` | `password123` |
| **Safety Officer** | `safety@transitops.com` | `password123` |
| **Finance Analyst**| `finance@transitops.com` | `password123` |

*(To test strict tenant isolation, use the Org 2 Fleet Manager: `fleet2@transitops.com` / `password123`)*

---

## 🧪 Testing

To run the automated test suite (verifying Tenant Data Isolation and Role Scopes):

```bash
cd server
npm test
```

---
*Built with modern tooling for real-world logistics scaling.*
