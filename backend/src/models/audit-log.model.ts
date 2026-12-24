import { Schema, model, Types } from "mongoose";

export interface AuditLogDoc {
  _id: Types.ObjectId;
  actor: Types.ObjectId;
  actorName: string;
  actorRole: string;
  action: string;
  category: string;
  targetType?: string;
  targetId?: string;
  targetLabel?: string;
  description: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const auditLogSchema = new Schema<AuditLogDoc>(
  {
    actor: { type: Schema.Types.ObjectId, ref: "Employee", required: true },
    actorName: { type: String, required: true },
    actorRole: { type: String, required: true },
    action: { type: String, required: true },
    category: { type: String, required: true },
    targetType: { type: String },
    targetId: { type: String },
    targetLabel: { type: String },
    description: { type: String, required: true },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ actor: 1, createdAt: -1 });
auditLogSchema.index({ category: 1, createdAt: -1 });

export const AuditLog = model<AuditLogDoc>("AuditLog", auditLogSchema);
