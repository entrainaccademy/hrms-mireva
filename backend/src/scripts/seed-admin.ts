import bcrypt from "bcryptjs";
import { connectDb } from "../config/db.config";
import { Employee } from "../models/employee.model";
import { formatEmployeeId, nextSequence } from "../utils/sequence.util";

const EMAIL = process.env.SEED_ADMIN_EMAIL ?? "admin@mirevacafe.com";
const PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "ChangeMe123!";

async function run() {
  await connectDb();

  const existing = await Employee.findOne({ email: EMAIL });
  if (existing) {
    console.log(`Super admin already exists: ${EMAIL}`);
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

  console.log(`Super admin created: ${EMAIL} / ${PASSWORD}`);
  process.exit(0);
}

run().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
