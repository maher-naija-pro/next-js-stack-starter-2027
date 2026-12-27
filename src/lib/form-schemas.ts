import { z } from 'zod';

import type { Messages } from '@/i18n';

type Validation = Messages['validation'];

/** Client-side form schemas, built with the messages of the current language. */

const password = (t: Validation) => z.string().min(8, t.passwordMin);

const matchingPasswords = (t: Validation) => ({
  message: t.passwordMismatch,
  path: ['confirmPassword'],
});

export const createLoginSchema = (t: Validation) =>
  z.object({ email: z.email(t.emailInvalid), password: password(t) });

export const createRegisterSchema = (t: Validation) =>
  z
    .object({
      name: z.string().trim().min(2, t.nameMin),
      email: z.email(t.emailInvalid),
      password: password(t),
      confirmPassword: z.string().min(8, t.passwordConfirm),
    })
    .refine((data) => data.password === data.confirmPassword, matchingPasswords(t));

export const createForgotSchema = (t: Validation) => z.object({ email: z.email(t.emailInvalid) });

export const createResetSchema = (t: Validation) =>
  z
    .object({ password: password(t), confirmPassword: z.string().min(8, t.passwordConfirm) })
    .refine((data) => data.password === data.confirmPassword, matchingPasswords(t));

export const createProfileSchema = (t: Validation) =>
  z.object({ name: z.string().trim().min(2, t.nameMin) });

export const createPasswordSchema = (t: Validation) =>
  z
    .object({
      currentPassword: z.string().min(8, t.passwordCurrent),
      newPassword: password(t),
      confirmPassword: z.string().min(8, t.passwordConfirm),
    })
    .refine((data) => data.newPassword === data.confirmPassword, matchingPasswords(t));

export const createContactSchema = (t: Validation) =>
  z.object({ name: z.string().trim().min(2, t.nameMin), email: z.email(t.emailInvalid) });

export const createItemSchema = (t: Validation) =>
  z.object({
    title: z.string().trim().min(2, t.titleMin).max(120),
    description: z.string().trim().max(500).optional(),
  });
