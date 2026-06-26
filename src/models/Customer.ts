import mongoose, { Schema } from "mongoose";

const customerSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    company: { type: String, trim: true },
    address: { type: String, trim: true },
    openingBalance: { type: Number, default: 0 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" }
  },
  { timestamps: true }
);

customerSchema.index({ name: "text", email: "text", phone: "text", company: "text" });

export const Customer = mongoose.model("Customer", customerSchema);
