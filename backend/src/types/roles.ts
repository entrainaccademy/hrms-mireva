export const ROLES = ["super_admin", "hr_admin", "manager", "accountant"] as const;
export type Role = (typeof ROLES)[number];
