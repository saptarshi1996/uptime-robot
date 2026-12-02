FROM node:24 AS dev
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx prisma generate

FROM dev AS build
RUN npm run build

FROM build AS prod
ENV NODE_ENV=production
CMD ["node", "dist/server.js"]
