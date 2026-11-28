import mongoose, { Schema, Document, Model } from "mongoose";

export interface IPurchaseRequest extends Document {
  clerkId: string;
  username: string;
  email: string;
  adminNotifiedAt?: Date;

  packageId: string;
  credits: number;
  price: number;
  currency: "USD";

  status:
    | "waiting_telegram"
    | "telegram_verified"
    | "completed"
    | "cancelled"
    | "expired";

  telegramUserId?: string;
  telegramUsername?: string;

  startTokenHash: string;
  expiresAt: Date;

  createdAt: Date;
  updatedAt: Date;
}

const PurchaseRequestSchema = new Schema<IPurchaseRequest>(
  {
    clerkId: {
      type: String,
      required: true,
      index: true,
    },

    adminNotifiedAt: {
      type: Date,
      default: null,
    },

    username: {
      type: String,
      required: true,
    },

    email: {
      type: String,
      required: true,
    },

    packageId: {
      type: String,
      required: true,
    },

    credits: {
      type: Number,
      required: true,
      min: 1,
    },

    price: {
      type: Number,
      required: true,
      min: 0,
    },

    currency: {
      type: String,
      enum: ["USD"],
      default: "USD",
    },

    status: {
      type: String,
      enum: [
        "waiting_telegram",
        "telegram_verified",
        "completed",
        "cancelled",
        "expired",
      ],
      default: "waiting_telegram",
      index: true,
    },

    telegramUserId: {
      type: String,
      default: null,
    },

    telegramUsername: {
      type: String,
      default: null,
    },

    startTokenHash: {
      type: String,
      required: true,
      unique: true,
    },

    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
  },
);

const PurchaseRequest: Model<IPurchaseRequest> =
  mongoose.models.PurchaseRequest ||
  mongoose.model<IPurchaseRequest>("PurchaseRequest", PurchaseRequestSchema);

export default PurchaseRequest;
