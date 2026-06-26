import mongoose, { Schema } from "mongoose";

const purchaseItemSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    quantity: { type: Number, required: true, min: 1 },
    costPrice: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 }
  },
  { _id: false }
);

const purchaseSchema = new Schema(
  {
    supplier: { type: Schema.Types.ObjectId, ref: "Supplier", required: true },
    referenceNo: { type: String, trim: true },
    purchaseDate: { type: Date, default: Date.now },
    items: { type: [purchaseItemSchema], validate: [(v: unknown[]) => v.length > 0, "At least one item is required"] },
    totalAmount: { type: Number, required: true, min: 0 },
    note: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" }
  },
  { timestamps: true }
);

export const Purchase = mongoose.model("Purchase", purchaseSchema);
