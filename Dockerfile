# syntax=docker/dockerfile:1
# Build context: frontend/rbs-web/
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
# Vite bakes these in at build time; empty API/hub URLs mean "same origin" (Nginx proxies /api and /hubs).
ARG VITE_API_URL=""
ARG VITE_HUB_URL=""
ARG VITE_DEFAULT_OUTLET_ID=""
ARG VITE_SENTRY_DSN=""
ENV VITE_API_URL=$VITE_API_URL VITE_HUB_URL=$VITE_HUB_URL VITE_DEFAULT_OUTLET_ID=$VITE_DEFAULT_OUTLET_ID VITE_SENTRY_DSN=$VITE_SENTRY_DSN
RUN npm run build

FROM nginx:1.29-alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
