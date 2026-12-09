import bcrypt from 'bcrypt';
import { z } from 'zod';

import { BCRYPT_SALT_ROUNDS } from '../src/common/constants/config.constants';
import { PrismaService } from '../src/common/database/prisma.config';

const adminSeedSchema = z.object({
  ADMIN_FULL_NAME: z.string().trim().min(2),
  ADMIN_EMAIL: z
    .string()
    .email()
    .transform(email => email.toLowerCase()),
  ADMIN_PASSWORD: z
    .string()
    .min(8)
    .max(20)
    .refine(password => /[A-Z]/.test(password))
    .refine(password => /[a-z]/.test(password))
    .refine(password => /[0-9]/.test(password))
    .refine(password => /[!@#$%^&*]/.test(password)),
});

async function seedAdmin(): Promise<void> {
  const parsed = adminSeedSchema.safeParse(process.env);
  if (!parsed.success) {
    const invalidFields = [...new Set(parsed.error.issues.map(issue => issue.path.join('.')))];
    throw new Error(`Invalid admin seed configuration: ${invalidFields.join(', ')}`);
  }

  const { ADMIN_EMAIL: email, ADMIN_FULL_NAME: fullName, ADMIN_PASSWORD: password } = parsed.data;
  const prisma = PrismaService.getInstance();

  try {
    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
    const existingUser = await prisma.client.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' }, deletedAt: null },
      select: { id: true },
    });

    const admin = existingUser
      ? await prisma.client.user.update({
          where: { id: existingUser.id },
          data: { email, fullName, passwordHash, role: 'ADMIN', isActive: true },
          select: { email: true },
        })
      : await prisma.client.user.create({
          data: { email, fullName, passwordHash, role: 'ADMIN' },
          select: { email: true },
        });

    console.info(`Admin account ${admin.email} is ready.`);
  } finally {
    await prisma.disconnect();
  }
}

seedAdmin().catch(error => {
  console.error('Failed to seed admin account:', error);
  process.exitCode = 1;
});
