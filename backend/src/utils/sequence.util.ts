import { Counter } from "../models/counter.model";

export async function nextSequence(name: string): Promise<number> {
  const doc = await Counter.findByIdAndUpdate(
    name,
    { $inc: { seq: 1 } },
    { returnDocument: "after", upsert: true },
  );
  return doc!.seq;
}

export function formatEmployeeId(seq: number, prefix = "MIR"): string {
  return `${prefix}-${String(seq).padStart(4, "0")}`;
}
