FROM node:26-alpine AS build
WORKDIR /app
RUN npm install --global pnpm@12.31.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

# The packages the built app loads at run time. Only sharp, which is not bundled.
FROM node:26-alpine AS packages
WORKDIR /app
RUN npm install --global pnpm@12.31.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN pnpm install --prod --frozen-lockfile --ignore-scripts

FROM node:26-alpine
# A photo from a phone is larger than the 512 kilobytes a form may have by default.
ENV NODE_ENV=production DATA_DIR=/data PORT=3000 BODY_SIZE_LIMIT=20M
WORKDIR /app
COPY --from=packages /app/node_modules node_modules
COPY --from=build /app/build build
COPY --from=build /app/package.json .
# The show's look and sounds. The scoreboard is plain and silent without them.
COPY --from=build /app/material material
RUN mkdir /data && chown node:node /data
# The node user, by number, so that an orchestrator can check it is not root.
USER 1000:1000
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD ["node", "-e", "fetch('http://localhost:3000/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "build"]
