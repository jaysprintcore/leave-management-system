
FROM node:20-alpine

WORKDIR /app

# Prisma requires DATABASE_URL during generation
ENV DATABASE_URL="postgresql://postgres:Admin%40123456@localhost:5432/lms_db?schema=public"

COPY package*.json ./

COPY prisma ./prisma
COPY prisma.config.ts ./


RUN npm ci

COPY . .

EXPOSE 4000

CMD ["npm", "run", "dev"]
