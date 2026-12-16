# نِلِمّها — صورة تشغيل بسيطة (Node 22)
FROM node:22-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends poppler-utils ca-certificates curl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev || npm install --omit=dev
COPY . .
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=8080
ENV DATABASE_PATH=/app/data/nelimha.db
ENV UPLOAD_DIR=/app/data/uploads
# قاعدة بيانات تجريبية محلية للبناء فقط (التشغيل بيقرا من Turso)
RUN npx --yes tsx scripts/seed.ts
# البناء لازم ينجح، وإلا الصورة بتطلع من غير .next والتشغيل بيفشل بـ 502.
RUN TURSO_ENABLED=0 npm run build
EXPOSE 8080
CMD ["sh", "-c", "node scripts/boot.mjs && npx next start -p ${PORT}"]
