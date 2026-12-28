#!/bin/sh
# Runs every check on a machine that has Docker and no Node.
# The image's version has to match @playwright/test in package.json .
set -eu
cd "$(dirname "$0")/.."

docker run --rm -i hadolint/hadolint < Dockerfile
docker run --rm \
  -v "$PWD:/app" -v tm-tools-node-modules:/app/node_modules -w /app \
  mcr.microsoft.com/playwright:v1.66.1-noble \
  sh -c 'npm install --global --silent pnpm@12.31.0 && pnpm install --frozen-lockfile && pnpm check'
