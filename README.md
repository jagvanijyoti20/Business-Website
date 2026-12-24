# ShopSphere — Full-Stack E-Commerce Website

A modern, responsive full-stack e-commerce platform inspired by **AJIO, Myntra, and Amazon**, built with:
- **Frontend:** React.js (Vite), JavaScript, Tailwind CSS
- **Backend:** Node.js, Express.js (REST API)
- **Database:** MySQL 8.0
- **Payments:** Razorpay (UPI, Cards, Net Banking) + Cash on Delivery (COD)
- **Notifications:** Nodemailer (Email) & MSG91/Twilio (SMS)
- **Invoices:** Automatic PDF tax invoices

## Folder Structure

```text
Business Website/
├── backend/     # Express REST API, auth, payments, emails, SMS, PDF invoices
├── frontend/    # React + Tailwind CSS storefront & Admin Dashboard
├── database/    # MySQL schema.sql & seed.sql scripts
├── .gitignore
└── README.md
```

## Prerequisites

1. **Node.js (v20 LTS or newer)** — https://nodejs.org
2. **MySQL Server 8.0** — already installed on this computer

## Quick Start (After Step 2–3 Are Complete)

### 1. Database Setup
```powershell
mysql -u root -p < database/schema.sql
mysql -u root -p < database/seed.sql
```

### 2. Backend Setup
```powershell
cd backend
copy .env.example .env
# Open .env and set your DB_PASSWORD and JWT_SECRET
npm install
npm run dev
```
Backend runs at: `http://localhost:5000`

### Existing database upgrade (for an existing ShopSphere database)
Run `mysql -u root -p shopsphere_db < database/migrations/001_passwordless_otp.sql`. Do not rerun `schema.sql` on a database containing real data: it drops and recreates tables.

### 3. Frontend Setup
```powershell
cd frontend
copy .env.example .env
npm install
npm run dev
```
Frontend runs at: `http://localhost:5173`

## Passwordless OTP authentication

### Sign-in flow
1. Select **Email OTP** or **Mobile OTP** on `/auth`.
2. Existing users enter their registered email/mobile. New users also enter their full name.
3. The backend generates a random six-digit code, stores only its bcrypt hash, and expires it after `OTP_EXPIRES_MINUTES` (5 minutes recommended).
4. After successful verification, the backend creates a customer account if needed, creates the user's cart, and returns a JWT session. Existing admin roles are retained.
5. Previous OTPs are invalidated when a new one is requested; five incorrect attempts consume the code. Authentication endpoints are rate-limited.

### Local setup and testing
- In `backend/.env`, set `NODE_ENV=development`, database credentials, and a long random `JWT_SECRET`.
- For testing without external services, leave `SMTP_USER` and `SMTP_PASS` empty and set `SMS_PROVIDER=console`. Start the backend and request an OTP; find it in the backend terminal (and the development-only preview on the page).
- To test an existing seeded admin account, request an OTP for `admin@shopsphere.com` or its seeded mobile number. The account remains an admin.
- To test a new customer, use an email/mobile not already in `users` and enter a name. The account is inserted only after OTP verification.
- Configure SMTP credentials for real email delivery. Configure MSG91 or Twilio credentials and a matching provider template for real SMS delivery. Console delivery is blocked in production.

### Upgrade an existing database
Back up the database, then run `mysql -u root -p shopsphere_db < database/migrations/001_passwordless_otp.sql`. This migration makes email/password hash nullable and adds the `auth` OTP purpose without dropping customer/order data. Do **not** rerun `database/schema.sql` on an existing database: that initial-install script drops and recreates tables.

### Run the application
- Backend: `cd backend`, `npm install`, `npm run dev`.
- Frontend: `cd frontend`, `npm install`, `npm run dev`. Copy `.env.example` to `.env` in each folder and set `VITE_API_URL=http://localhost:5000/api` for the frontend.
- Before deployment: run `npm run build` in `frontend`, configure real email/SMS providers, set `NODE_ENV=production`, use a strong unique JWT secret, and serve the frontend over HTTPS. Never expose provider credentials in frontend environment variables.
## Build Progress
- [x] Step 1: Project setup, folder structure & architecture
- [ ] Step 2: Install Node.js & project dependencies
- [ ] Step 3: MySQL database schema & seed data
- [ ] Step 4: Authentication & OTP verification APIs
- [ ] Step 5: Products, categories, filters & reviews APIs
- [ ] Step 6: Cart, wishlist, coupons, orders, Razorpay, refunds & notifications
- [ ] Step 7: React + Tailwind storefront UI
- [ ] Step 8: Admin dashboard & sales analytics
- [ ] Step 9: End-to-end testing, security & deployment guide
