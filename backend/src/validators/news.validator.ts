import { z } from "zod";
import { isValidInternationalPhone, isValidStrictEmail } from "../utils/validators";

export const publishNewsSchema = z.object({
  topic: z.string().min(1).max(50),
  titleRw: z.string().max(255).optional().nullable(),
  titleEn: z.string().max(255).optional().nullable(),
  titleFr: z.string().max(255).optional().nullable(),
  summary: z.string().min(5),
  bodyRw: z.string().optional().nullable(),
  bodyEn: z.string().optional().nullable(),
  bodyFr: z.string().optional().nullable(),
  imageUrl: z.string().url().optional().nullable(),
  readTime: z.string().max(20).optional(),
  targetDistricts: z.array(z.string()).optional().nullable(),
  channels: z.array(z.enum(['IN_APP', 'EMAIL', 'SMS', 'WHATSAPP', 'NEWS_PAGE'])).optional(),
  audience: z.enum(['Everyone', 'Alert subscribers only', 'VIP subscribers only', 'Blockers only', 'Brokers only']).optional(),
}).refine((data) => Boolean(data.titleRw || data.titleEn || data.titleFr || data.summary), {
  message: "At least one title language or summary is required",
  path: ["titleEn"],
});

export type PublishNewsInput = z.infer<typeof publishNewsSchema>;

export const subscribeAlertsSchema = z
  .object({
    name: z.string().trim().max(150).optional().nullable(),
    phone: z
      .string()
      .trim()
      .max(30)
      .optional()
      .nullable()
      .or(z.literal(""))
      .refine((v) => !v || isValidInternationalPhone(v), {
        message: "Please enter a valid phone number with country code (e.g. +250 788 123 456 or +1 415 555 0199)",
      }),
    email: z
      .string()
      .trim()
      .optional()
      .nullable()
      .or(z.literal(""))
      .refine((v) => !v || isValidStrictEmail(v), {
        message: "Please enter a valid email address (e.g. name@example.com)",
      }),
    topics: z.array(z.string()).optional(),
    districts: z.array(z.string()).optional().nullable(),
    channel: z.enum(['in_app', 'email', 'sms', 'whatsapp', 'IN_APP', 'EMAIL', 'SMS', 'WHATSAPP']).optional(),
    channels: z.array(z.enum(['IN_APP', 'EMAIL', 'SMS', 'WHATSAPP'])).optional(),
  })
  .refine((data) => Boolean((data.phone && data.phone.trim()) || (data.email && data.email.trim())), {
    message: "Please provide a valid email address (or phone number).",
    path: ["email"],
  });

export type SubscribeAlertsInput = z.infer<typeof subscribeAlertsSchema>;
