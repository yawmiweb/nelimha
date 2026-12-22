# نِلِمّها — صورة تشغيل بسيطة (Node 22)
FROM node:22-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends poppler-utils ca-certificates curl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
# البناء محتاج أدوات التطوير (next + tailwind + tsx)، فالتثبيت هنا كامل.
# التثبيت الناقص (--omit=dev) بيسقط بناء CSS لأن @tailwindcss/postcss من devDependencies.
RUN npm ci || npm install
COPY . .
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=8080
ENV DATABASE_PATH=/app/data/nelimha.db
ENV UPLOAD_DIR=/app/data/uploads
# قاعدة بيانات محلية للبناء فقط (التشغيل بيقرا من Turso)
# المخطط الأول: seed بيعمل الجداول من schema.sql بس، وبعض الجداول والأعمدة بتتضاف في schema-sync.
RUN npx --yes tsx scripts/schema-sync.ts
RUN npx --yes tsx scripts/seed.ts
# البناء لازم ينجح، وإلا الصورة بتطلع من غير .next والتشغيل بيفشل بـ 502.
RUN TURSO_ENABLED=0 npm run build
EXPOSE 8080
# مفيش سكربت تشغيل بيعمل migrations: قاعدة البيانات بتتظبط بأوامر، والتشغيل مابيكتبش فيها.
# المطلوب بس مجلد الرفع يتعمل لو مش موجود.
CMD ["sh", "-c", "mkdir -p \"${UPLOAD_DIR}\" && npx next start -p ${PORT}"]
