import { Schema, model, Types } from "mongoose";

interface AttendancePunch {
  at: Date;
  source?: "gps" | "manual";
  latitude?: number;
  longitude?: number;
  distanceMeters?: number;
  withinRadius?: boolean;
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
  shift?: Types.ObjectId;
  shiftName?: string;
  corrections: AttendanceCorrection[];
  createdAt: Date;
  updatedAt: Date;
}

const punchSchema = new Schema<AttendancePunch>(
  {
    at: { type: Date, required: true },
    source: { type: String, enum: ["gps", "manual"], default: "gps" },
    latitude: { type: Number },
    longitude: { type: Number },
    distanceMeters: { type: Number },
    withinRadius: { type: Boolean },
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
    shift: { type: Schema.Types.ObjectId, ref: "Shift" },
    shiftName: { type: String, trim: true },
    corrections: { type: [correctionSchema], default: [] },
  },
  { timestamps: true },
);

attendanceSchema.index({ employee: 1, date: 1 }, { unique: true });

export const Attendance = model<AttendanceDoc>("Attendance", attendanceSchema);
