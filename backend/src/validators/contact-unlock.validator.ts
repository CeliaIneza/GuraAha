import { z } from 'zod';

export const initiateContactUnlockSchema = z.object({
  type: z.enum(['OWNER', 'BLOCKER']),
  phone: z.string().trim().min(8).max(30),
});
export type InitiateContactUnlockInput = z.infer<typeof initiateContactUnlockSchema>;