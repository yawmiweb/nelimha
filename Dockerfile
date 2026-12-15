# نِلِمّها — صورة تشغيل بسيطة (Node 22)
FROM node:22-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends poppler-utils && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev || npm install --omit=dev
COPY . .
ENV NODE_ENV=production
ENV PORT=8080
RUN npm run build || true
# قاعدة البيانات التجريبية تُبنى داخل الصورة حتى تصل جاهزة عند أول تشغيل
ENV DATABASE_PATH=/app/data/nelimha.db
ENV UPLOAD_DIR=/app/data/uploads
RUN npx --yes tsx scripts/seed.ts
EXPOSE 8080
CMD ["sh", "-c", "node scripts/boot.mjs && npx next start -p ${PORT}"]
