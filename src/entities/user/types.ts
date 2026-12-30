export type UserRole = 'admin' | 'client';
export type UserStatus = 'active' | 'suspended';

export interface UserProfile {
  uid: string;
  email: string;
  maskedEmail: string;
  displayName: string;
  photoURL: string | null;
  role: UserRole;
  status: UserStatus;
  orderCount: number;
  totalSpentCents: number;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
}

export interface MemberDirectoryEntry {
  uid: string;
  displayName: string;
  photoURL: string | null;
  maskedEmail: string;
  email?: string;
  role: UserRole;
  status: UserStatus;
  orderCount: number;
  totalSpentCents?: number;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
}
