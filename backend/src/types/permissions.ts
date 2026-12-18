export const PERMISSIONS = [
  "VIEW_DASHBOARD",
  "VIEW_EMPLOYEES",
  "MANAGE_EMPLOYEES",
  "MANAGE_DESIGNATIONS",
  "MANAGE_DEPARTMENTS",
  "MANAGE_ATTENDANCE",
  "MANAGE_SHIFTS",
  "REQUEST_LEAVE",
  "MANAGE_LEAVE_TYPES",
  "APPROVE_LEAVE",
  "MANAGE_PAYROLL",
  "MANAGE_PAYSLIPS",
  "MANAGE_ROLES",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const SYSTEM_PERMISSIONS = {
  super_admin: PERMISSIONS,
  hr_admin: PERMISSIONS.filter((permission) => permission !== "MANAGE_ROLES"),
  manager: ["VIEW_DASHBOARD", "VIEW_EMPLOYEES", "REQUEST_LEAVE"] as Permission[],
  accountant: ["VIEW_DASHBOARD", "VIEW_EMPLOYEES", "REQUEST_LEAVE", "MANAGE_PAYROLL", "MANAGE_PAYSLIPS"] as Permission[],
} satisfies Record<string, readonly Permission[]>;
