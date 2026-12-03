import { PrismaClient } from '../../../generated/prisma/client';

export class UserRepository {
  private prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  async findUserByEmail(email: string) {
    return this.prisma.user.findFirst({
      where: {
        email: { equals: email, mode: 'insensitive' },
        deletedAt: null,
      },
      select: {
        id: true,
        passwordHash: true,
        role: true,
        isActive: true,
      },
    });
  }

  async findUserById(userId: string) {
    return this.prisma.user.findFirst({
      where: { id: userId, isActive: true, deletedAt: null },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
      },
    });
  }

  async createUser(data: { email: string; passwordHash: string; fullName: string }) {
    return this.prisma.user.create({
      data,
      select: {
        id: true,
        role: true,
      },
    });
  }
}
