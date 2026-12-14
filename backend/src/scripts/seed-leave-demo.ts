import mongoose from "mongoose";
import { connectDb } from "../config/db.config";
import { Employee } from "../models/employee.model";
import { LeaveRequest } from "../models/leave-request.model";
import { LeaveType } from "../models/leave-type.model";
import { formatEmployeeId, nextSequence } from "../utils/sequence.util";

const demoEmail = "leave-demo@example.invalid";
const demoReason = "Demo request for testing leave approval";

async function run() {
  await connectDb();

  let employee = await Employee.findOne({ email: demoEmail });
  if (!employee) {
    employee = await Employee.create({
      employeeId: formatEmployeeId(await nextSequence("employeeId")),
      firstName: "Demo",
      lastName: "Employee",
      email: demoEmail,
      role: "manager",
      employmentStatus: "active",
      joiningDate: new Date(),
    });
  }

  let leaveType = await LeaveType.findOne({ isActive: true }).sort({ name: 1 });
  if (!leaveType) {
    leaveType = await LeaveType.findOneAndUpdate(
      { name: "Demo Leave" },
      { name: "Demo Leave", isPaid: true, isActive: true },
      { upsert: true, new: true, runValidators: true },
    );
  }

  const existing = await LeaveRequest.findOne({ employee: employee._id, reason: demoReason });
  if (existing) {
    console.log(`Demo leave request already exists (${existing.status}).`);
    return;
  }

  const startDate = new Date();
  startDate.setUTCHours(0, 0, 0, 0);
  startDate.setUTCDate(startDate.getUTCDate() + 1);
  const request = await LeaveRequest.create({
    employee: employee._id,
    leaveType: leaveType!._id,
    startDate,
    endDate: startDate,
    days: 1,
    reason: demoReason,
    status: "pending",
  });
  console.log(`Created pending demo leave request ${request._id} for ${employee.firstName} ${employee.lastName}.`);
}

run().catch((error) => {
  console.error("Could not seed demo leave request:", error.message);
  process.exitCode = 1;
}).finally(() => mongoose.disconnect());
