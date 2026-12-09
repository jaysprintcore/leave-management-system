import { z } from 'zod';

import { paginationSchema } from '../../../common/utils/pagination.util';

export const userListQuerySchema = paginationSchema.extend({
  sort: z.enum(['fullName', 'email', 'createdAt', 'isActive']).default('createdAt'),
  search: z.string().trim().min(1).max(120).optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform(value => value === 'true')
    .optional(),
  role: z.enum(['USER', 'ADMIN', 'ALL']).default('USER'),
});

export type UserListQuery = z.infer<typeof userListQuerySchema>;
