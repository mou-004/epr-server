import express from "express";
import { protect, type AuthRequest } from "../middleware/auth";
import { AppError } from "../middleware/error";
import { Customer } from "../models/Customer";
import { asyncHandler } from "../utils/asyncHandler";

const router = express.Router();
router.use(protect);

router.get("/", asyncHandler(async (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q : "";
  const filter = q ? { $text: { $search: q } } : {};
  const customers = await Customer.find(filter).sort({ createdAt: -1 });
  res.json(customers);
}));

router.post("/", asyncHandler(async (req: AuthRequest, res) => {
  const customer = await Customer.create({ ...req.body, createdBy: req.user?.id });
  res.status(201).json(customer);
}));

router.get("/:id", asyncHandler(async (req, res) => {
  const customer = await Customer.findById(req.params.id);
  if (!customer) throw new AppError("Customer not found", 404);
  res.json(customer);
}));

router.put("/:id", asyncHandler(async (req, res) => {
  const customer = await Customer.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!customer) throw new AppError("Customer not found", 404);
  res.json(customer);
}));

router.delete("/:id", asyncHandler(async (req, res) => {
  const customer = await Customer.findByIdAndDelete(req.params.id);
  if (!customer) throw new AppError("Customer not found", 404);
  res.json({ message: "Customer deleted" });
}));

export default router;
