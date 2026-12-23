import { Schema, model, models, Document } from "mongoose";

export interface IPurchaseDocument extends Document {
  buyerId: Schema.Types.ObjectId;
  gameId: Schema.Types.ObjectId;
  developerId: Schema.Types.ObjectId;

  transactionId: string;

  amount: number;
  currency: string;
  commission: number;
  developerShare: number;

  status: "paid" | "refunded";

  availableAt: Date;
  releasedAt?: Date | null;

  createdAt: Date;
  updatedAt: Date;
}

const PurchaseSchema = new Schema<IPurchaseDocument>(
  {
    buyerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    gameId: {
      type: Schema.Types.ObjectId,
      ref: "Game",
      required: true,
      index: true,
    },

    developerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    transactionId: {
      type: String,
      required: true,
      unique: true,
    },

    amount: {
      type: Number,
      required: true,
      min: 1,
    },

    currency: {
      type: String,
      required: true,
      default: "MIC",
      enum: ["MIC"],
    },

    commission: {
      type: Number,
      required: true,
      min: 0,
    },

    developerShare: {
      type: Number,
      required: true,
      min: 0,
    },

    status: {
      type: String,
      enum: ["paid", "refunded"],
      default: "paid",
      index: true,
    },

    availableAt: {
      type: Date,
      required: true,
      index: true,
    },

    releasedAt: {
      type: Date,
      default: null,
      index: true,
    },
  },
  {
    timestamps: true,
  },
);

// Bir foydalanuvchi bitta o'yinni faqat bir marta sotib oladi.
PurchaseSchema.index({ buyerId: 1, gameId: 1 }, { unique: true });

const Purchase =
  models.Purchase || model<IPurchaseDocument>("Purchase", PurchaseSchema);

export default Purchase;
