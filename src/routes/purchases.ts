import express from "express";
import mongoose, { type ClientSession } from "mongoose";
import { protect, type AuthRequest } from "../middleware/auth";
import { AppError } from "../middleware/error";
import { Product } from "../models/Product";
import { Purchase } from "../models/Purchase";
import { Supplier } from "../models/Supplier";
import { asyncHandler } from "../utils/asyncHandler";

const router = express.Router();
router.use(protect);

type PurchaseInputItem = {
  product: string;
  quantity: number;
  costPrice: number;
};

const normalizeItems = (items: PurchaseInputItem[]) => {
  if (!Array.isArray(items) || items.length === 0) throw new AppError("At least one purchase item is required", 400);

  return items.map((item) => {
    const quantity = Number(item.quantity);
    const costPrice = Number(item.costPrice);
    if (!item.product || quantity <= 0 || costPrice < 0) {
      throw new AppError("Each item needs product, quantity and cost price", 400);
    }
    return {
      product: item.product,
      quantity,
      costPrice,
      lineTotal: quantity * costPrice
    };
  });
};

const buildQuantityMap = (items: Array<{ product: unknown; quantity: number }>) => {
  const map = new Map<string, number>();
  for (const item of items) {
    const id = String(item.product);
    map.set(id, (map.get(id) || 0) + Number(item.quantity));
  }
  return map;
};

const applyPurchaseStockDelta = async (
  oldItems: Array<{ product: unknown; quantity: number }>,
  newItems: Array<{ product: unknown; quantity: number }>,
  session: ClientSession
) => {
  const oldMap = buildQuantityMap(oldItems);
  const newMap = buildQuantityMap(newItems);
  const productIds = new Set([...oldMap.keys(), ...newMap.keys()]);

  for (const productId of productIds) {
    const delta = (newMap.get(productId) || 0) - (oldMap.get(productId) || 0);
    if (delta === 0) continue;

    const product = await Product.findById(productId).session(session);
    if (!product) throw new AppError(`Product not found: ${productId}`, 404);
    if (Number(product.stock) + delta < 0) {
      throw new AppError(`Cannot reduce stock below zero for ${product.name}`, 400);
    }
    product.stock = Number(product.stock) + delta;
    await product.save({ session });
  }
};

router.get("/", asyncHandler(async (_req, res) => {
  const purchases = await Purchase.find()
    .populate("supplier", "name company phone")
    .populate("items.product", "name sku unit")
    .sort({ purchaseDate: -1, createdAt: -1 });
  res.json(purchases);
}));

router.get("/:id", asyncHandler(async (req, res) => {
  const purchase = await Purchase.findById(req.params.id)
    .populate("supplier", "name company phone address email")
    .populate("items.product", "name sku unit");
  if (!purchase) throw new AppError("Purchase not found", 404);
  res.json(purchase);
}));

router.post("/", asyncHandler(async (req: AuthRequest, res) => {
  const supplierExists = await Supplier.exists({ _id: req.body.supplier });
  if (!supplierExists) throw new AppError("Supplier not found", 404);

  const items = normalizeItems(req.body.items);
  const session = await mongoose.startSession();
  let createdId = "";

  try {
    await session.withTransaction(async () => {
      await applyPurchaseStockDelta([], items, session);
      const totalAmount = items.reduce((sum, item) => sum + item.lineTotal, 0);
      const [purchase] = await Purchase.create(
        [
          {
            supplier: req.body.supplier,
            referenceNo: req.body.referenceNo,
            purchaseDate: req.body.purchaseDate || new Date(),
            items,
            totalAmount,
            note: req.body.note,
            createdBy: req.user?.id
          }
        ],
        { session }
      );
      createdId = purchase.id;
    });
  } finally {
    await session.endSession();
  }

  const purchase = await Purchase.findById(createdId).populate("supplier", "name company").populate("items.product", "name sku unit");
  res.status(201).json(purchase);
}));

router.put("/:id", asyncHandler(async (req, res) => {
  const items = normalizeItems(req.body.items);
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const purchase = await Purchase.findById(req.params.id).session(session);
      if (!purchase) throw new AppError("Purchase not found", 404);

      await applyPurchaseStockDelta(purchase.items as any, items, session);
      purchase.supplier = req.body.supplier || purchase.supplier;
      purchase.referenceNo = req.body.referenceNo;
      purchase.purchaseDate = req.body.purchaseDate || purchase.purchaseDate;
      purchase.items = items as any;
      purchase.totalAmount = items.reduce((sum, item) => sum + item.lineTotal, 0);
      purchase.note = req.body.note;
      await purchase.save({ session });
    });
  } finally {
    await session.endSession();
  }

  const purchase = await Purchase.findById(req.params.id).populate("supplier", "name company").populate("items.product", "name sku unit");
  res.json(purchase);
}));

router.delete("/:id", asyncHandler(async (req, res) => {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const purchase = await Purchase.findById(req.params.id).session(session);
      if (!purchase) throw new AppError("Purchase not found", 404);
      await applyPurchaseStockDelta(purchase.items as any, [], session);
      await purchase.deleteOne({ session });
    });
  } finally {
    await session.endSession();
  }

  res.json({ message: "Purchase deleted and stock reversed" });
}));

export default router;
