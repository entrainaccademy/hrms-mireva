import { DeviceToken } from "../models/device-token.model";
import { AccessRole } from "../models/access-role.model";
import { Employee } from "../models/employee.model";
import { SYSTEM_PERMISSIONS, type Permission } from "../types/permissions";
import { emitToEmployees } from "../realtime/socket";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const CHUNK_SIZE = 100;

function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
  return chunks;
}

export async function findEmployeeIdsWithPermission(permission: Permission): Promise<string[]> {
  const systemRoles = (Object.keys(SYSTEM_PERMISSIONS) as (keyof typeof SYSTEM_PERMISSIONS)[]).filter((role) => (SYSTEM_PERMISSIONS[role] as readonly Permission[]).includes(permission));
  const customRoleIds = await AccessRole.find({ permissions: permission }).distinct("_id");
  const ids = await Employee.find({
    employmentStatus: "active",
    $or: [
      { accessRole: { $exists: false }, role: { $in: systemRoles } },
      { accessRole: null, role: { $in: systemRoles } },
      { accessRole: { $in: customRoleIds } },
    ],
  }).distinct("_id");
  return ids.map(String);
}

export async function sendPushToEmployees(employeeIds: string[], notification: { title: string; body: string; data?: Record<string, unknown> }): Promise<void> {
  if (employeeIds.length === 0) return;
  const tokens = await DeviceToken.find({ employee: { $in: employeeIds } }).distinct("token");
  if (tokens.length === 0) return;

  const messages = tokens.map((to) => ({ to, title: notification.title, body: notification.body, data: notification.data ?? {} }));
  for (const batch of chunk(messages, CHUNK_SIZE)) {
    try {
      await fetch(EXPO_PUSH_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(batch),
        signal: AbortSignal.timeout(10000),
      });
    } catch {
      // Push delivery is best-effort; failures here must never break the triggering action.
    }
  }
}

/** Notifies employees on every live channel: the mobile app's Expo push, and the web app's Socket.IO `notification:new` event. */
export async function notifyEmployees(employeeIds: string[], notification: { title: string; body: string; data?: Record<string, unknown> }): Promise<void> {
  emitToEmployees(employeeIds, "notification:new", notification);
  await sendPushToEmployees(employeeIds, notification);
}
