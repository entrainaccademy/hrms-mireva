import { Employee } from "../models/employee.model";

export async function isPhoneTaken(phone: string | undefined, excludeId?: string): Promise<boolean> {
  if (!phone) return false;
  const filter: Record<string, unknown> = { phone };
  if (excludeId) filter._id = { $ne: excludeId };
  return !!(await Employee.exists(filter));
}
