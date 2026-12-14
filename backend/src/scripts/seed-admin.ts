import bcrypt from "bcryptjs";
import { connectDb } from "../config/db.config";
import { Employee } from "../models/employee.model";
import { formatEmployeeId, nextSequence } from "../utils/sequence.util";

const EMAIL = process.env.SEED_ADMIN_EMAIL ?? "admin@gmail.com";
const PASSWORD = process.env.SEED_ADMIN_PASSWORD;

async function run() {
  if (!PASSWORD) throw new Error("SEED_ADMIN_PASSWORD is not set");
  await connectDb();

  const existing = await Employee.findOne({
    $or: [{ email: EMAIL }, { email: "admin@mirevacafe.com" }],
    role: "super_admin",
  });
  if (existing) {
    existing.email = EMAIL;
    existing.passwordHash = await bcrypt.hash(PASSWORD, 10);
    existing.employmentStatus = "active";
    await existing.save();
    console.log(`Super admin updated: ${EMAIL}`);
    process.exit(0);
  }

  const seq = await nextSequence("employeeId");
  const passwordHash = await bcrypt.hash(PASSWORD, 10);

  await Employee.create({
    employeeId: formatEmployeeId(seq),
    firstName: "Super",
    lastName: "Admin",
    email: EMAIL,
    role: "super_admin",
    employmentStatus: "active",
    joiningDate: new Date(),
    passwordHash,
  });

  console.log(`Super admin created: ${EMAIL}`);
  process.exit(0);
}

run().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
