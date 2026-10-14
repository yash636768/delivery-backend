# Local Setup & Verification Guide — UDMS

## 1. Prerequisites

- **Node.js:** v20.0.0 or higher (current LTS v22 recommended).
- **MongoDB:** Local MongoDB community server running on `mongodb://127.0.0.1:27017` (or Docker).

---

## 2. Installation & Configuration

1. Clone or navigate to the project directory:

   ```bash
   cd "e:/delivery backend"
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Configure environment:
   Ensure `.env` exists (copied from `.env.example`).
   ```env
   NODE_ENV=development
   PORT=5000
   MONGODB_URI=mongodb://127.0.0.1:27017/delivery_management
   JWT_ACCESS_SECRET=dev_jwt_access_secret_super_secure_key_123456789!
   JWT_ACCESS_EXPIRES_IN=15m
   JWT_REFRESH_SECRET=dev_jwt_refresh_secret_super_secure_key_987654321!
   JWT_REFRESH_EXPIRES_IN=7d
   CORS_ORIGINS=http://localhost:3000,http://localhost:5173
   LOG_LEVEL=info
   DEFAULT_CURRENCY=INR
   DEFAULT_TIMEZONE=Asia/Kolkata
   DISPATCH_RADIUS_KM=5
   RIDER_LOCATION_MAX_AGE_SECONDS=120
   RIDER_OFFER_TTL_SECONDS=30
   MAX_ASSIGNMENT_ATTEMPTS=5
   TRACKING_HISTORY_INTERVAL_SECONDS=10
   MAX_ACTIVE_DELIVERIES_PER_RIDER=2
   MOCK_PAYMENTS_ENABLED=true
   ADMIN_DEFAULT_EMAIL=admin@udms.local
   ADMIN_DEFAULT_PASSWORD=AdminSecurePass123!
   ```

---

## 3. Database Initialization & Seeding

1. Create initial System Administrator:

   ```bash
   npm run create-admin
   ```

2. Seed development database with sample customer, riders, merchant, products, and addresses:

   ```bash
   npm run seed
   ```

3. (Optional) Run the simulated rider movement script:
   ```bash
   npm run simulate:rider
   ```

---

## 4. Running the Application

### Development Mode (with Nodemon):

```bash
npm run dev
```

### Production Mode:

```bash
npm start
```

### Verification Endpoints:

- Health check: `http://localhost:5000/api/v1/health`
- Readiness check: `http://localhost:5000/api/v1/ready`
- Interactive Swagger UI: `http://localhost:5000/api-docs`

---

## 5. Running Automated Tests

Run the complete test suite:

```bash
npm test
```

Generate test coverage report:

```bash
npm run test:coverage
```
