FROM node:22-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci

FROM deps AS build
COPY prisma ./prisma
COPY prisma.config.ts ./
# dummy URL, only so prisma generate can load the config during build
RUN DATABASE_URL="postgresql://u:p@localhost:5432/db" npx prisma generate
COPY . .
ARG APP
RUN npx nest build ${APP} 

FROM deps AS prod-deps 
RUN npm prune --omit=dev

FROM node:22-alpine AS runtime
WORKDIR /app
ARG APP
ENV NODE_ENV=production
ENV APP=${APP}
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/generated ./generated
COPY package.json prisma.config.ts ./
COPY prisma ./prisma
USER node
CMD ["sh", "-c", "node dist/apps/${APP}/main.js"]