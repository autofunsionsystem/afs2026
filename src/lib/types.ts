import { z } from 'zod';
import type { Timestamp } from 'firebase/firestore';

// Validation constants synchronized verbatim with firebase-blueprint.json
export const COMPANY_NAME_MAX = 200;
export const CONTACT_NAME_MAX = 160;
export const PHONE_MAX = 40;
export const ADDRESS_MAX = 400;
export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

export const customerCompanyFormSchema = z.object({
  company_name: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập tên công ty.')
    .max(COMPANY_NAME_MAX, `Tên công ty tối đa ${COMPANY_NAME_MAX} ký tự.`),
  contact_name: z
    .string()
    .trim()
    .max(CONTACT_NAME_MAX, `Người liên hệ tối đa ${CONTACT_NAME_MAX} ký tự.`)
    .default(''),
  phone: z
    .string()
    .trim()
    .max(PHONE_MAX, `Số điện thoại tối đa ${PHONE_MAX} ký tự.`)
    .default(''),
  address: z
    .string()
    .trim()
    .max(ADDRESS_MAX, `Địa chỉ tối đa ${ADDRESS_MAX} ký tự.`)
    .default(''),
});

export type CustomerCompanyFormValues = z.infer<typeof customerCompanyFormSchema>;

export interface CustomerCompany {
  id: string;
  company_name: string;
  contact_name: string;
  phone: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  ownerId: string;
  ownerEmail: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export const loginFormSchema = z.object({
  email: z.string().trim().email('Vui lòng nhập địa chỉ email hợp lệ.'),
  password: z.string().min(6, 'Mật khẩu cần tối thiểu 6 ký tự.'),
});

export const registerFormSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập họ và tên.')
    .max(120, 'Tên hiển thị tối đa 120 ký tự.'),
  email: z.string().trim().email('Vui lòng nhập địa chỉ email hợp lệ.'),
  password: z.string().min(6, 'Mật khẩu cần tối thiểu 6 ký tự.'),
  confirmPassword: z.string().min(6, 'Vui lòng xác nhận mật khẩu.'),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Mật khẩu xác nhận không khớp.',
  path: ['confirmPassword'],
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Vui lòng nhập địa chỉ email hợp lệ.'),
});

export const resetPasswordSchema = z.object({
  password: z.string().min(6, 'Mật khẩu mới cần tối thiểu 6 ký tự.'),
  confirmPassword: z.string().min(6, 'Vui lòng xác nhận mật khẩu mới.'),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Mật khẩu xác nhận không khớp.',
  path: ['confirmPassword'],
});
