import 'dotenv/config';
import { faker } from '@faker-js/faker';

import { auth } from '../src/lib/auth';
import { prisma } from '../src/lib/prisma';

async function ensureUser(params: {
  email: string;
  password: string;
  name: string;
  role: 'user' | 'admin';
}) {
  const existing = await prisma.user.findUnique({ where: { email: params.email } });
  if (existing) {
    return prisma.user.update({
      where: { id: existing.id },
      data: { role: params.role, emailVerified: true },
    });
  }

  // Goes through Better Auth's internals rather than sign-up, which would send a verification email.
  const { internalAdapter, password } = await auth.$context;
  const user = await internalAdapter.createUser(
    { email: params.email, name: params.name, emailVerified: true, role: params.role },
    { method: 'seed' },
  );
  await internalAdapter.linkAccount({
    userId: user.id,
    accountId: user.id,
    providerId: 'credential',
    password: await password.hash(params.password),
  });
  return prisma.user.findUniqueOrThrow({ where: { id: user.id } });
}

async function ensureOrganization(ownerId: string, memberId: string) {
  const slug = 'acme';
  const existing = await prisma.organization.findUnique({ where: { slug } });
  if (existing) return existing;

  const now = new Date();
  return prisma.organization.create({
    data: {
      id: faker.string.alphanumeric(32),
      name: 'Acme',
      slug,
      createdAt: now,
      members: {
        create: [
          { id: faker.string.alphanumeric(32), userId: ownerId, role: 'owner', createdAt: now },
          { id: faker.string.alphanumeric(32), userId: memberId, role: 'member', createdAt: now },
        ],
      },
      items: {
        create: [
          { title: 'Invite your teammates', userId: ownerId, status: 'IN_PROGRESS' },
          { title: 'Choose a plan for the organization', userId: ownerId },
        ],
      },
    },
  });
}

async function main() {
  const demoUser = await ensureUser({
    email: 'demo@example.com',
    password: 'DemoPassword123!',
    name: 'Demo User',
    role: 'user',
  });

  const adminUser = await ensureUser({
    email: 'admin@example.com',
    password: 'AdminPassword123!',
    name: 'Admin User',
    role: 'admin',
  });

  await ensureOrganization(demoUser.id, adminUser.id);

  const existingItems = await prisma.item.count({
    where: { userId: demoUser.id, organizationId: null },
  });
  if (existingItems === 0) {
    await prisma.item.createMany({
      data: [
        {
          title: 'Configure production secrets',
          description: 'Generate BETTER_AUTH_SECRET and set POSTGRES_PASSWORD before deploying.',
          status: 'DONE',
          userId: demoUser.id,
        },
        {
          title: 'Customize site branding',
          description: 'Update src/config/site.ts or run pnpm init:project.',
          status: 'IN_PROGRESS',
          userId: demoUser.id,
        },
        {
          title: 'Add your first domain model',
          description: 'Extend prisma/schema.prisma and wire a typed Server Action.',
          status: 'TODO',
          userId: demoUser.id,
        },
        // Enough rows to see pagination, spread over the last days for the activity chart.
        ...Array.from({ length: 21 }, () => ({
          title: faker.hacker.phrase().slice(0, 120),
          description: faker.lorem.sentence(),
          status: faker.helpers.arrayElement(['TODO', 'IN_PROGRESS', 'DONE'] as const),
          userId: demoUser.id,
          createdAt: faker.date.recent({ days: 13 }),
        })),
      ],
    });
  }

  console.log(`Seeded demo user:  ${demoUser.email} / DemoPassword123!`);
  console.log(`Seeded admin user: ${adminUser.email} / AdminPassword123!`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
