# ---------- build stage ----------
FROM node:20-alpine AS build

WORKDIR /app

# Install dependencies from the lockfile first so the layer is cached until the
# package manifests change.
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm run build

# ---------- runtime stage ----------
FROM nginx:1.27-alpine AS runtime

# The API is reachable at http://backend:8000 inside the compose network; nginx
# proxies /api to it, so the bundle stays origin-relative.
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
    CMD wget --quiet --tries=1 --spider http://127.0.0.1/index.html || exit 1

CMD ["nginx", "-g", "daemon off;"]
