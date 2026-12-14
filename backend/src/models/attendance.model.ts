import { Schema, model, Types } from "mongoose";

interface AttendancePunch {
  at: Date;
  latitude: number;
  longitude: number;
  selfieUrl: string;
  distanceMeters: number;
  withinRadius: boolean;
  workplace?: Types.ObjectId;
  workplaceName?: string;
}

interface AttendanceCorrection {
  field: "checkIn" | "checkOut";
  previousValue?: Date;
  newValue: Date;
  reason: string;
  correctedBy: Types.ObjectId;
  correctedAt: Date;
}

export interface AttendanceDoc {
  _id: Types.ObjectId;
  employee: Types.ObjectId;
  date: Date;
  checkIn?: AttendancePunch;
  checkOut?: AttendancePunch;
  isLate: boolean;
  workingHours?: number;
  corrections: AttendanceCorrection[];
  createdAt: Date;
  updatedAt: Date;
}

const punchSchema = new Schema<AttendancePunch>(
  {
    at: { type: Date, required: true },
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true },
    selfieUrl: { type: String, required: true },
    distanceMeters: { type: Number, required: true },
    withinRadius: { type: Boolean, required: true },
    workplace: { type: Schema.Types.ObjectId, ref: "Workplace" },
    workplaceName: { type: String, trim: true },
  },
  { _id: false },
);

const correctionSchema = new Schema<AttendanceCorrection>(
  {
    field: { type: String, enum: ["checkIn", "checkOut"], required: true },
    previousValue: { type: Date },
    newValue: { type: Date, required: true },
    reason: { type: String, required: true, trim: true },
    correctedBy: { type: Schema.Types.ObjectId, ref: "Employee", required: true },
    correctedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const attendanceSchema = new Schema<AttendanceDoc>(
  {
    employee: { type: Schema.Types.ObjectId, ref: "Employee", required: true },
    date: { type: Date, required: true },
    checkIn: punchSchema,
    checkOut: punchSchema,
    isLate: { type: Boolean, default: false },
    workingHours: { type: Number, min: 0 },
    corrections: { type: [correctionSchema], default: [] },
  },
  { timestamps: true },
);

attendanceSchema.index({ employee: 1, date: 1 }, { unique: true });

export const Attendance = model<AttendanceDoc>("Attendance", attendanceSchema);
