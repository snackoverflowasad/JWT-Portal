export interface User {
  _id: string;
  email: string;
  isVerified: boolean;
}

export interface SignupData {
  email: string;
  password?: string;
}

export interface LoginData {
  email: string;
  password?: string;
}

export interface VerifyOtpData {
  email: string;
  otp: string;
}

export interface AuthResponse {
  success: boolean;
  message?: string;
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    email: string;
    isVerified: boolean;
  };
}

export interface UserProfileResponse {
  success: boolean;
  user: User;
}
