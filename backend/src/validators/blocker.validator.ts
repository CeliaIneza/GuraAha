import { z } from "zod";
import {
  isValidInternationalPhone,
  isValidRwandaNationalId,
  isValidStrictEmail,
} from "../utils/validators";

export const applyForBlockerSchema = z.object({
  fullName: z.string().trim().min(1, "Full name is required").max(200).optional(),
  phone: z
    .string()
    .trim()
    .min(8, "Please enter a valid phone number with country code (e.g. +250788123456)")
    .max(30)
    .refine(isValidInternationalPhone, {
      message: "Please enter a valid phone number with country code (e.g. +250 788 123 456 or +1 415 555 0199)",
    })
    .optional(),
  email: z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .refine((v) => !v || isValidStrictEmail(v), {
      message: "Please enter a valid email address (e.g. name@example.com)",
    }),
  nationalId: z
    .string()
    .trim()
    .min(1, "National ID is required")
    .max(50, "National ID is too long")
    .refine(isValidRwandaNationalId, {
      message: "Please enter a valid 16-digit Rwandan National ID (starts with 1, 2, or 3, e.g. 1199080012345001)",
    }),
  operatingLocationId: z.string().trim().optional().nullable(),
  areaText: z.string().trim().max(255).optional().nullable(),
  username: z.string().trim().min(3, "Username must be at least 3 characters").max(50).optional(),
  password: z.string().min(8, "Password must be at least 8 characters").optional(),
  agreementDocumentPath: z.string().trim().optional().nullable(),
});

export const rejectBlockerSchema = z.object({
  rejectionReason: z
    .string()
    .trim()
    .min(1, "Rejection reason is required")
    .max(1000, "Rejection reason should be simple and clear"),
});

export type ApplyForBlockerInput = z.infer<typeof applyForBlockerSchema>;
export type RejectBlockerInput = z.infer<typeof rejectBlockerSchema>;
