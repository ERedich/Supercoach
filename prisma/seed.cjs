// prisma/seed.cjs
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs'); // CJS import works reliably on Windows
const prisma = new PrismaClient();

async function main() {
  const demoTeamId = process.env.DEMO_TEAM_ID || '000000000000000000000000';

  await prisma.team.upsert({
    where: { id: demoTeamId },
    update: { name: 'Demo Team' },
    create: { id: demoTeamId, name: 'Demo Team' },
  });

  const email = 'coach@example.com';
  const passwordHash = await bcrypt.hash('password123', 10);

  const coach = await prisma.user.upsert({
    where: { email },
    update: { firstName: 'Coach', lastName: 'Demo' },
    create: {
      email,
      passwordHash,
      firstName: 'Coach',
      lastName: 'Demo',
    },
  });

  await prisma.teamMembership.upsert({
    where: { teamId_userId: { teamId: demoTeamId, userId: coach.id } },
    update: { role: 'coach' },
    create: { teamId: demoTeamId, userId: coach.id, role: 'coach' },
  });

  console.log('Seed complete. Login with coach@example.com / password123');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
