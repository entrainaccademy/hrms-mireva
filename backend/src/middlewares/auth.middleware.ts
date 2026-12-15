import type { NextFunction, Request, Response } from "express";
import { verifyToken } from "../utils/jwt.util";
import type { Role } from "../types/roles";
import { Employee } from "../models/employee.model";
import { AccessRole } from "../models/access-role.model";
import { SYSTEM_PERMISSIONS, type Permission } from "../types/permissions";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: { employeeId: string; role: Role; permissions: readonly Permission[] };
    }
  }
}

export async function authenticate(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    res.status(401).json({ message: "Missing or invalid Authorization header" });
    return;
  }
  try {
    const payload = verifyToken(header.slice("Bearer ".length));
    const employee = await Employee.findById(payload.sub).select("role accessRole employmentStatus");
    if (!employee || employee.employmentStatus !== "active") {
      res.status(401).json({ message: "Account is inactive or unavailable" });
      return;
    }
    const customRole = employee.accessRole ? await AccessRole.findById(employee.accessRole) : null;
    req.auth = {
      employeeId: payload.sub,
      role: employee.role,
      permissions: customRole ? customRole.permissions as Permission[] : SYSTEM_PERMISSIONS[employee.role],
    };
    next();
  } catch {
    res.status(401).json({ message: "Invalid or expired token" });
  }
}

export function authorizePermission(permission: Permission) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.auth) { res.status(401).json({ message: "Not authenticated" }); return; }
    const impliedEmployeeView = permission === "VIEW_EMPLOYEES" && (req.auth.permissions.includes("MANAGE_EMPLOYEES") || req.auth.permissions.includes("MANAGE_ROLES"));
    if (!req.auth.permissions.includes(permission) && !impliedEmployeeView) {
      res.status(403).json({ message: "Insufficient permissions" });
      return;
    }
    next();
  };
}
