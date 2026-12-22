# syntax=docker/dockerfile:1
# Image de production de l'API : seul le backend tourne dans Docker (SETUP.md §6). Contexte de construction : la RACINE du dépôt.
#   docker compose --env-file infra/.env.production -f infra/docker-compose.prod.yml build
#
# Version : Node 26 LTS (la même que `.nvmrc`) sur Alpine 3.25.
ARG NODE_IMAGE=node:26.14.0-alpine3.25

# ───────── socle ─────────
FROM ${NODE_IMAGE} AS base
WORKDIR /app
# Correctifs de sécurité Alpine parus depuis la publication de l'image de base.
RUN apk upgrade --no-cache
ENV NPM_CONFIG_UPDATE_NOTIFIER=false NPM_CONFIG_FUND=false NPM_CONFIG_AUDIT=false

# ───────── manifestes seuls : l'installation reste en cache tant que les dépendances ne changent pas ─────────
FROM base AS manifests
COPY package.json package-lock.json ./
COPY packages/config/package.json packages/config/
COPY packages/contracts/package.json packages/contracts/
COPY packages/design-tokens/package.json packages/design-tokens/
COPY packages/i18n/package.json packages/i18n/
COPY packages/ui/package.json packages/ui/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/admin/package.json apps/admin/

# Dépendances de production de l'API seulement (sans outils de test ni de build).
# --ignore-scripts : le script `prepare` du dépôt (husky, build des paquets) n'a pas de sens ici.
FROM manifests AS deps-api
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev --ignore-scripts --workspace=apps/api

# ───────── construction ─────────
FROM manifests AS build
RUN --mount=type=cache,target=/root/.npm npm ci --ignore-scripts
COPY . .
RUN npm run build:packages && npm run build --workspace=apps/api

# ───────── API ─────────
FROM base AS api
ENV NODE_ENV=production
COPY --from=deps-api /app/ ./
COPY --from=build /app/packages/contracts/dist ./packages/contracts/dist
COPY --from=build /app/packages/i18n/dist ./packages/i18n/dist
COPY --from=build /app/packages/i18n/messages ./packages/i18n/messages
COPY --from=build /app/apps/api/dist ./apps/api/dist
# Les migrations sont lues depuis `src/db/migrations` (chemin relatif au code compilé).
COPY --from=build /app/apps/api/src/db/migrations ./apps/api/src/db/migrations
# Dossier des médias : un volume y est monté ; créé ici pour qu'il appartienne à l'utilisateur non root.
RUN mkdir -p apps/api/var/media && chown -R node:node apps/api/var
# Charge /app/config/.env (dossier du serveur monté en lecture seule) avant toute commande `node` : voir infra/docker-entrypoint.sh.
COPY --chmod=755 infra/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
COPY --chmod=755 infra/api-healthcheck.sh /usr/local/bin/api-healthcheck.sh
USER node
WORKDIR /app/apps/api
EXPOSE 4000
ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
CMD ["node", "--import", "./dist/instrument.js", "dist/server.js"]
