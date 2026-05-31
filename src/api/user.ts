import { apiClient } from './client';
import type { UserProfileResponse } from '../types/api';

export const fetchProfile = async (): Promise<UserProfileResponse> => {
  return apiClient('/api/users/profile');
};
