import { model, Schema, Types } from "mongoose";

export interface NotificationStateDoc {
  employee: Types.ObjectId;
  key: string;
  readAt?: Date;
  dismissedAt?: Date;
}

const notificationStateSchema = new Schema<NotificationStateDoc>({
  employee: { type: Schema.Types.ObjectId, ref: "Employee", required: true },
  key: { type: String, required: true },
  readAt: Date,
  dismissedAt: Date,
});
notificationStateSchema.index({ employee: 1, key: 1 }, { unique: true });

export const NotificationState = model<NotificationStateDoc>("NotificationState", notificationStateSchema);
