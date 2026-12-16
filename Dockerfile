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
# البناء لازم ينجح، وإلا الصورة بتطلع من غير .next والتشغيل بيفشل بـ 502.
# قاعدة بيانات مؤقتة معزولة عشان البناء ما يتقفلش على ملف قاعدة التشغيل.
RUN DATABASE_PATH=/tmp/build/nelimha.db npm run build
# قاعدة البيانات التجريبية تُبنى داخل الصورة حتى تصل جاهزة عند أول تشغيل
ENV DATABASE_PATH=/app/data/nelimha.db
ENV UPLOAD_DIR=/app/data/uploads
RUN npx --yes tsx scripts/seed.ts
EXPOSE 8080
CMD ["sh", "-c", "node scripts/boot.mjs && npx next start -p ${PORT}"]
