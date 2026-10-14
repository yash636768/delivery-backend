# Production Deployment Guide — UDMS

## 1. Production Architecture Considerations

When scaling UDMS beyond a single server instance:

1. **Socket.IO Redis Adapter:** When clustering Node.js processes or running behind an ALB / reverse proxy, configure `@socket.io/redis-adapter` so room broadcasts reach sockets connected to different instances.
2. **MongoDB Replica Set:** For production deployments, deploy MongoDB as a replica set with a minimum of 3 nodes to support multi-document transactions and high availability.
3. **Persistent Background Jobs:** In multi-node deployments, use distributed locking (e.g., Redis Redlock or MongoDB JobLock collection) to ensure background jobs (`assignmentExpiry`, `scheduledOrders`) execute on only one node at a time.
4. **Reverse Proxy & TLS:** Place Nginx, Cloudflare, or AWS ALB in front of the application for SSL/TLS termination, HTTP/2 support, and DDoS protection.

---

## 2. Docker & Containerization Example

```dockerfile
FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .

FROM node:22-alpine
WORKDIR /app
COPY --from=builder /app /app
ENV NODE_ENV=production
EXPOSE 5000
CMD ["node", "src/server.js"]
```

---

## 3. Environment Checklist for Production

- Set `NODE_ENV=production`.
- Provide high-entropy secrets for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` (at least 64 random hex characters).
- Configure strict `CORS_ORIGINS` with verified frontend domain names.
- Adjust `LOG_LEVEL` to `info` or `warn`.
- Set `MOCK_PAYMENTS_ENABLED=false` when real payment gateway integration is activated.
