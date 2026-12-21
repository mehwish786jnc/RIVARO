import { z } from 'zod';

export const LoginSchema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
});
export type LoginValues = z.infer<typeof LoginSchema>;

export const SignupSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Enter your name').max(120),
    email: z.string().email('Enter a valid email'),
    password: z
      .string()
      .min(8, 'At least 8 characters')
      .max(72, 'Too long'),
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });
export type SignupValues = z.infer<typeof SignupSchema>;

export const ForgotSchema = z.object({
  email: z.string().email('Enter a valid email'),
});
export type ForgotValues = z.infer<typeof ForgotSchema>;

export const ResetSchema = z
  .object({
    password: z.string().min(8, 'At least 8 characters').max(72),
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });
export type ResetValues = z.infer<typeof ResetSchema>;
