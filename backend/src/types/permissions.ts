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
  "VIEW_AUDIT_LOGS",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

// super_admin and hr_admin are both fully admin-level: same permissions, including MANAGE_ROLES.
// They don't self-serve leave requests or attendance swipes on the web app — that's done via the mobile app.
const adminPermissions = PERMISSIONS.filter((permission) => permission !== "REQUEST_LEAVE");

export const SYSTEM_PERMISSIONS = {
  super_admin: adminPermissions,
  hr_admin: adminPermissions,
  manager: ["VIEW_DASHBOARD", "VIEW_EMPLOYEES", "REQUEST_LEAVE"] as Permission[],
  accountant: ["VIEW_DASHBOARD", "VIEW_EMPLOYEES", "REQUEST_LEAVE", "MANAGE_PAYROLL", "MANAGE_PAYSLIPS"] as Permission[],
} satisfies Record<string, readonly Permission[]>;
