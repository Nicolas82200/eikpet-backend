# Image de production de l'API EikPet.
# Build multi-stage : on compile le TS puis on ne garde que le runtime.

# ---- Stage 1 : build ----
FROM node:20-slim AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci --include=dev

COPY . .
RUN npm run build

# ---- Stage 2 : production ----
FROM node:20-slim AS production
WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
RUN npm ci --omit=dev

COPY --from=builder /app/dist ./dist
# Les migrations sont jouees dans le conteneur (npm run migrate) : le script et
# les .sql doivent donc exister dans l'image de prod, pas seulement au build.
COPY migrations ./migrations
COPY scripts ./scripts

# Documents et photos uploades : monte sur un volume nomme (voir docker-compose).
# Les dossiers sont crees AVANT le chown pour que le volume herite du bon
# proprietaire a sa premiere creation, sinon nodeuser ne peut pas y ecrire.
RUN mkdir -p storage/documents storage/photos \
    && useradd --uid 1001 --create-home nodeuser \
    && chown -R nodeuser:nodeuser /app/storage

EXPOSE 3000
USER nodeuser

CMD ["node", "dist/main"]
