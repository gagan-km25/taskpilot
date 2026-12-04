# ---- Build stage ----
FROM node:22-alpine AS build

WORKDIR /src

# Cache dependencies: install from the lockfile only.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# ---- Run stage: serve the static bundle via Nginx ----
FROM nginx:1.27-alpine

COPY --from=build /src/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
