# نِلِمّها — بناء من أرشيف المصدر المرفق في المستودع (بيئة Render / أي مستضيف حاويات)
FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends poppler-utils ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY nelimha-src.tar.gz /tmp/nelimha-src.tar.gz
RUN tar -xzf /tmp/nelimha-src.tar.gz -C /app && rm /tmp/nelimha-src.tar.gz
RUN npm install --no-audit --no-fund
RUN npm run build
ENV NODE_ENV=production
ENV PORT=8080
ENV OTP_SANDBOX=true
ENV DATABASE_PATH=/app/data/nelimha.db
ENV UPLOAD_DIR=/app/data/uploads
EXPOSE 8080
CMD ["sh","-c","node scripts/boot.mjs && npx next start -p ${PORT}"]
