import { z } from "zod";
import {
    isValidInternationalPhone,
    isValidStrictEmail,
} from "../utils/validators";

export const registerSchema = z.object({
    phone: z
        .string()
        .trim()
        .min(8, "Please enter a valid phone number with country code (e.g. +250788123456 or +14155550199)")
        .max(30)
        .refine(isValidInternationalPhone, {
            message: "Please enter a valid phone number with country code (e.g. +250 788 123 456 or +1 415 555 0199)",
        }),
    email: z
        .string()
        .trim()
        .optional()
        .or(z.literal(""))
        .refine((v) => !v || isValidStrictEmail(v), {
            message: "Please enter a valid email address (e.g. name@example.com)",
        }),
    username: z.string().trim().min(3).max(50).optional(),
    password: z.string().min(8, "Password must be at least 8 characters long"),
    firstName: z.string().trim().min(1, "First name is required").max(100),
    lastName: z.string().trim().min(1, "Last name is required").max(100),
});

export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z
    .object({
        identifier: z.string().trim().min(1).optional(),
        username: z.string().trim().min(1).optional(),
        phone: z.string().trim().min(1).optional(),
        email: z.string().trim().min(1).optional(),
        password: z.string().min(1),
    })
    .refine(
        (data) =>
            Boolean(data.identifier) ||
            Boolean(data.username) ||
            Boolean(data.phone) ||
            Boolean(data.email),
        {
            message: "Username, phone, or email is required",
            path: ["identifier"],
        }
    );

export type LoginInput = z.infer<typeof loginSchema>;

export const refreshTokenSchema = z.object({
    refreshToken: z.string().min(10),
});

export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;

export const logoutSchema = z.object({
    refreshToken: z.string().optional(),
});

export type LogoutInput = z.infer<typeof logoutSchema>;

export const createAdminSchema = registerSchema;
export type CreateAdminInput = RegisterInput;

export const verifyCodeSchema = z.object({
    code: z.string().trim().min(4).max(10),
});

export type VerifyCodeInput = z.infer<typeof verifyCodeSchema>;

export const forgotPasswordSchema = z.object({
    email: z.string().trim().min(1).optional(),
    identifier: z.string().trim().min(1).optional(),
});

export const resetPasswordSchema = z.preprocess(
    (val: any) => {
        if (val && typeof val === "object" && val.token && typeof val.token === "object") {
            return {
                token: val.token.token,
                password: val.token.password ?? val.password,
            };
        }
        return val;
    },
    z.object({
        token: z.string().trim().min(1),
        password: z.string().min(8),
    })
);