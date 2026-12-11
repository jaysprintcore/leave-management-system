
FROM node:20-alpine

WORKDIR /app

# Prisma requires DATABASE_URL during generation
ENV DATABASE_URL="postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@localhost:5432/${POSTGRES_DB}?schema=public"

COPY package*.json ./

COPY prisma ./prisma
COPY prisma.config.ts ./


RUN npm ci

COPY . .

EXPOSE 4000

CMD ["npm", "run", "dev"]
