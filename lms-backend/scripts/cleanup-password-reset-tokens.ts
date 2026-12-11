import { PrismaService } from '../src/common/database/prisma.config';

async function main(): Promise<void> {
  const prisma = PrismaService.getInstance().client;
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  try {
    const result = await prisma.passwordResetToken.deleteMany({
      where: {
        OR: [{ expiresAt: { lt: sevenDaysAgo } }, { usedAt: { lt: sevenDaysAgo } }],
      },
    });
    console.info(`Deleted ${result.count} old password reset token(s).`);
  } finally {
    await PrismaService.getInstance().disconnect();
  }
}

void main().catch((error: unknown) => {
  console.error('Password reset token cleanup failed.', error);
  process.exitCode = 1;
});
