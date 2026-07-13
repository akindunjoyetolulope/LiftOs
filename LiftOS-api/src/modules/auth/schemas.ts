import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  deviceId: z.string().optional(),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  deviceId: z.string().optional(),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(20),
  deviceId: z.string().optional(),
});

export const logoutSchema = z.object({
  refreshToken: z.string().min(20).optional(),
  revokeAll: z.boolean().optional(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email(),
});
