export type ComputerPermissionMode = 'review' | 'full';
export type ComputerPrivilegeLevel = 'elevated' | 'standard' | 'unknown';

export interface ComputerPermissionResponse {
  success: boolean;
  mode?: ComputerPermissionMode;
  error?: string;
}
