import express from "express";
import { protect, type AuthRequest } from "../middleware/auth";
import { AppError } from "../middleware/error";
import { Supplier } from "../models/Supplier";
import { asyncHandler } from "../utils/asyncHandler";

const router = express.Router();
router.use(protect);

router.get("/", asyncHandler(async (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q : "";
  const filter = q ? { $text: { $search: q } } : {};
  const suppliers = await Supplier.find(filter).sort({ createdAt: -1 });
  res.json(suppliers);
}));

router.post("/", asyncHandler(async (req: AuthRequest, res) => {
  const supplier = await Supplier.create({ ...req.body, createdBy: req.user?.id });
  res.status(201).json(supplier);
}));

router.get("/:id", asyncHandler(async (req, res) => {
  const supplier = await Supplier.findById(req.params.id);
  if (!supplier) throw new AppError("Supplier not found", 404);
  res.json(supplier);
}));

router.put("/:id", asyncHandler(async (req, res) => {
  const supplier = await Supplier.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!supplier) throw new AppError("Supplier not found", 404);
  res.json(supplier);
}));

router.delete("/:id", asyncHandler(async (req, res) => {
  const supplier = await Supplier.findByIdAndDelete(req.params.id);
  if (!supplier) throw new AppError("Supplier not found", 404);
  res.json({ message: "Supplier deleted" });
}));

export default router;
