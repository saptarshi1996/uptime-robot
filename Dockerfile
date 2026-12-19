FROM node:24 AS dev
# The ping command, used by ping monitors.
RUN apt-get update && apt-get install -y --no-install-recommends iputils-ping && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx prisma generate

FROM dev AS build
RUN npm run build

FROM build AS prod
ENV NODE_ENV=production
CMD ["node", "dist/main.js"]
