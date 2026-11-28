# Build context is this folder (site/). Public site only: no server, no secrets, no dataset.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY index.html vite.config.js ./
COPY public ./public
COPY src ./src
# Set these as Qovery build-time variables so the buttons point at the live world and the app link.
ARG VITE_WORLD_URL
ARG VITE_COMPANION_URL
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
