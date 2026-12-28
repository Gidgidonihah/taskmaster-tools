FROM node:26-alpine AS build
WORKDIR /app
RUN npm install --global pnpm@12.31.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

FROM node:26-alpine
ENV NODE_ENV=production DATA_DIR=/data PORT=3000
WORKDIR /app
# The build output carries its own dependencies, so no node_modules is needed.
COPY --from=build /app/build build
COPY --from=build /app/package.json .
RUN mkdir /data && chown node:node /data
# The node user, by number, so that an orchestrator can check it is not root.
USER 1000:1000
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD ["node", "-e", "fetch('http://localhost:3000/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "build"]
