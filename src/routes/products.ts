import express from "express";
import { protect, type AuthRequest } from "../middleware/auth";
import { AppError } from "../middleware/error";
import { Product } from "../models/Product";
import { asyncHandler } from "../utils/asyncHandler";

const router = express.Router();
router.use(protect);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q : "";
    const filter = q ? { $text: { $search: q } } : {};
    const products = await Product.find(filter).sort({ createdAt: -1 });
    res.json(products);
  })
);

router.post(
  "/",
  asyncHandler(async (req: AuthRequest, res) => {
    const product = await Product.create({ ...req.body, createdBy: req.user?.id });
    res.status(201).json(product);
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const product = await Product.findById(req.params.id);
    if (!product) throw new AppError("Product not found", 404);
    res.json(product);
  })
);

router.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const product = await Product.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });
    if (!product) throw new AppError("Product not found", 404);
    res.json(product);
  })
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) throw new AppError("Product not found", 404);
    res.json({ message: "Product deleted" });
  })
);

export default router;
