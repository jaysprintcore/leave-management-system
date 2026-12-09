import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../../generated/prisma/client';
import { env } from '../config/env-config';

export class PrismaService {
  private static instance: PrismaService | null = null;
  private prismaClient: PrismaClient;

  private constructor() {
    // The PostgreSQL adapter owns the driver's connection pool. Reusing this
    // PrismaClient lets all requests in this Node process share that pool.
    const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });
    this.prismaClient = new PrismaClient({ adapter });
  }

  // Lazily create one service/client per Node process; callers reuse it.
  public static getInstance(): PrismaService {
    if (!this.instance) {
      this.instance = new PrismaService();
    }
    return this.instance;
  }

  // Provide access to the PrismaClient instance
  public get client(): PrismaClient {
    return this.prismaClient;
  }

  // Prisma disconnect also closes the adapter's PostgreSQL pool on shutdown.
  public async disconnect(): Promise<void> {
    await this.prismaClient.$disconnect();
  }
}
