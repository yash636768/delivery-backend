# Security Architecture & Hardening — UDMS

## 1. Security Defenses Implemented

### 1.1 Authentication & Token Rotation

- **Passwords:** Hashed with `bcryptjs` using 10 salt rounds. Plaintext passwords never persist or return in API responses.
- **Access Tokens:** Short-lived JWTs (15 minutes).
- **Refresh Tokens:** Stored as SHA-256 hashes with automatic rotation. Each refresh generates a new token while retaining the original family ID.
- **Reuse Detection:** If an already-revoked refresh token is submitted (indicating token theft), the entire token family is immediately revoked, terminating all sessions for that account.
- **Account Status Enforced:** Accounts marked `SUSPENDED` or `DEACTIVATED` are rejected by `authenticate` middleware even with valid JWT signatures.

### 1.2 Authorization & Broken Access Control Prevention

- Role-based access control (`authenticate`, `authorize(ROLES.ADMIN, ...)`).
- Strict ownership checks on every resource endpoint:
  - Customers can only read and mutate their own orders and addresses.
  - Riders can only update their own locations, availability, and assigned deliveries.
  - Room authorization on Socket.IO ensures tracking data is only accessible to the authorized customer, assigned rider, or admin.

### 1.3 Injection & Parameter Tampering Protections

- **Zod Validation:** All incoming request bodies, queries, and URL params are strictly validated and sanitized before reaching service methods.
- **Safe MongoDB Queries:** Raw client-supplied query operators (`$where`, `$gt`, etc.) are completely prohibited. All database queries use explicit key-value mappings.
- **Server-Authoritative Pricing:** Client-provided prices, subtotals, or delivery fee totals are never trusted. All calculations are performed on the server.

### 1.4 Rate Limiting & Denial of Service Mitigations

- `helmet`: Sets secure HTTP headers (`X-Frame-Options`, `X-Content-Type-Options`, `Strict-Transport-Security`, etc.).
- `cors`: Restricts allowed origins based on environment configuration.
- `express-rate-limit`:
  - General API: 300 requests per 15 minutes.
  - Auth routes: 20 attempts per 15 minutes.
  - Rider location updates: 60 updates per minute.
- Body Parser Limit: Capped at 1 MB to prevent memory-exhaustion payloads.

### 1.5 Sensitive Data Redaction & Auditing

- Pino logger redacts `password`, `token`, `authorization`, `otp`, `cookie`, and `refreshToken`.
- Administrative mutations (status updates, verifications, manual reassignments) write immutable entries into `AuditLog`.
