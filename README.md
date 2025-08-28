# Supercoach (Next.js + Postgres + Prisma + Iron Session + PWA + Capacitor)
Quickstart:
1) docker compose up -d
2) cp .env.example .env  # set SESSION_PASSWORD
3) npm i && npx prisma generate && npm run prisma:migrate -- --name init && npm run prisma:seed
4) npm run dev  # http://localhost:3000
Seed user: coach@example.com / password123
