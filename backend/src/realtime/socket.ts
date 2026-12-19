import type { Server as HttpServer } from "http";
import { Server, type Socket } from "socket.io";
import { verifyToken } from "../utils/jwt.util";
import { Employee } from "../models/employee.model";
import { AccessRole } from "../models/access-role.model";
import { SYSTEM_PERMISSIONS, type Permission } from "../types/permissions";
import { env } from "../config/env.config";

interface SocketAuthData {
  employeeId: string;
  permissions: readonly Permission[];
}

let io: Server | null = null;

function employeeRoom(employeeId: string) {
  return `employee:${employeeId}`;
}

function permissionRoom(permission: Permission) {
  return `permission:${permission}`;
}

export function initSocket(server: HttpServer): Server {
  io = new Server(server, {
    cors: { origin: env.corsOrigin, credentials: true },
  });

  io.use(async (socket, next) => {
    try {
      const authToken = socket.handshake.auth?.token as string | undefined;
      const headerToken = socket.handshake.headers.authorization?.startsWith("Bearer ")
        ? socket.handshake.headers.authorization.slice("Bearer ".length)
        : undefined;
      const token = authToken ?? headerToken;
      if (!token) {
        next(new Error("Missing auth token"));
        return;
      }
      const payload = verifyToken(token);
      const employee = await Employee.findById(payload.sub).select("role accessRole employmentStatus");
      if (!employee || employee.employmentStatus !== "active") {
        next(new Error("Account is inactive or unavailable"));
        return;
      }
      const customRole = employee.accessRole ? await AccessRole.findById(employee.accessRole) : null;
      const permissions = customRole ? (customRole.permissions as Permission[]) : SYSTEM_PERMISSIONS[employee.role];
      socket.data.employeeId = payload.sub;
      socket.data.permissions = permissions;
      next();
    } catch {
      next(new Error("Invalid or expired token"));
    }
  });

  io.on("connection", (socket: Socket) => {
    const { employeeId, permissions } = socket.data as SocketAuthData;
    socket.join(employeeRoom(employeeId));
    for (const permission of permissions) socket.join(permissionRoom(permission));
  });

  return io;
}

export function emitToEmployee(employeeId: string, event: string, payload: unknown) {
  io?.to(employeeRoom(employeeId)).emit(event, payload);
}

export function emitToEmployees(employeeIds: string[], event: string, payload: unknown) {
  if (employeeIds.length === 0) return;
  io?.to(employeeIds.map(employeeRoom)).emit(event, payload);
}

export function emitToPermission(permission: Permission, event: string, payload: unknown) {
  io?.to(permissionRoom(permission)).emit(event, payload);
}
