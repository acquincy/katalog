# One image, three process types (KATALOG.md §13.2): web, worker, scheduler.
#   docker build -f infra/Dockerfile -t katalog .
#   docker run katalog pnpm start:web | pnpm start:worker | pnpm start:scheduler
# TODO(WP-19, G7): compile to dist/ instead of running tsx in production; PaaS blueprint (render.yaml / fly.toml).
FROM node:24-slim
ENV NODE_ENV=production TZ=UTC
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml .npmrc ./
RUN pnpm install --frozen-lockfile
COPY . .
USER node
EXPOSE 3000
CMD ["pnpm", "start:web"]
