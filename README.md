# Uptime Robot

## Run (needs Docker with Compose)

    docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build --watch

- API health check: http://localhost:3000/api/health
- Mailpit inbox: http://localhost:8025

## Work on the host

    npm install
    npx prisma generate
    npm run typecheck
