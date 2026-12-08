import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    // Only needed by commands that touch the database, not by `prisma generate`.
    url: process.env.DATABASE_URL ?? '',
  },
});
