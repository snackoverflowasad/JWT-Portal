import { apiClient } from './client';
import type { SignupData, LoginData, VerifyOtpData, AuthResponse } from '../types/api';

export const signup = async (data: SignupData): Promise<{ success: boolean; message: string }> => {
  return apiClient('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify(data),
  });
};

export const verifyOtp = async (data: VerifyOtpData): Promise<AuthResponse> => {
  return apiClient('/api/auth/verify-otp', {
    method: 'POST',
    body: JSON.stringify(data),
  });
};

export const login = async (data: LoginData): Promise<AuthResponse> => {
  return apiClient('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(data),
  });
};

export const resendOtp = async (email: string): Promise<{ success: boolean; message: string }> => {
  return apiClient('/api/auth/resend-otp', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
};
