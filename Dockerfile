# ============================================================
# Yantra Command — Stage 2A (v2.0.0) Multi-Stage Cloud Run Build
# Builds the Vite/React PWA and serves it behind Direct IAP
# with server-side Firestore sync (asia-south1).
# ============================================================

# --- Stage 1: Build Frontend PWA ---
FROM node:20-alpine AS frontend-builder
WORKDIR /app

COPY package.json ./
COPY package-lock.json* ./
RUN npm install

COPY . .
RUN npm run build

# --- Stage 2: Production Server (Cloud Run) ---
FROM node:20-alpine AS runtime
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080

# Install backend dependencies only
COPY server/package.json ./server/package.json
RUN cd server && npm install --omit=dev

# Copy backend server and compiled PWA dist
COPY server ./server
COPY --from=frontend-builder /app/dist ./dist

EXPOSE 8080
CMD ["node", "server/index.js"]
