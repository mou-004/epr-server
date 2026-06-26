import express from "express";
import mongoose, { type ClientSession } from "mongoose";
import { protect, type AuthRequest } from "../middleware/auth";
import { AppError } from "../middleware/error";
import { Customer } from "../models/Customer";
import { Product } from "../models/Product";
import { Sale } from "../models/Sale";
import { asyncHandler } from "../utils/asyncHandler";

const router = express.Router();
router.use(protect);

type SaleInputItem = {
  product: string;
  quantity: number;
  unitPrice: number;
};

const generateInvoiceNo = () => `INV-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(100000 + Math.random() * 900000)}`;

const normalizeItems = (items: SaleInputItem[]) => {
  if (!Array.isArray(items) || items.length === 0) throw new AppError("At least one sale item is required", 400);

  return items.map((item) => {
    const quantity = Number(item.quantity);
    const unitPrice = Number(item.unitPrice);
    if (!item.product || quantity <= 0 || unitPrice < 0) {
      throw new AppError("Each item needs product, quantity and unit price", 400);
    }
    return {
      product: item.product,
      quantity,
      unitPrice,
      lineTotal: quantity * unitPrice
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

const applySaleStockDelta = async (
  oldItems: Array<{ product: unknown; quantity: number }>,
  newItems: Array<{ product: unknown; quantity: number }>,
  session: ClientSession
) => {
  const oldMap = buildQuantityMap(oldItems);
  const newMap = buildQuantityMap(newItems);
  const productIds = new Set([...oldMap.keys(), ...newMap.keys()]);

  for (const productId of productIds) {
    const oldSold = oldMap.get(productId) || 0;
    const newSold = newMap.get(productId) || 0;
    const stockDelta = oldSold - newSold;
    if (stockDelta === 0) continue;

    const product = await Product.findById(productId).session(session);
    if (!product) throw new AppError(`Product not found: ${productId}`, 404);
    if (Number(product.stock) + stockDelta < 0) {
      throw new AppError(`Insufficient stock for ${product.name}. Available: ${product.stock}`, 400);
    }
    product.stock = Number(product.stock) + stockDelta;
    await product.save({ session });
  }
};

const paymentStatus = (paidAmount: number, totalAmount: number) => {
  if (paidAmount >= totalAmount) return "paid";
  if (paidAmount > 0) return "partial";
  return "unpaid";
};

router.get("/", asyncHandler(async (_req, res) => {
  const sales = await Sale.find()
    .populate("customer", "name company phone")
    .populate("items.product", "name sku unit")
    .sort({ saleDate: -1, createdAt: -1 });
  res.json(sales);
}));

router.get("/:id", asyncHandler(async (req, res) => {
  const sale = await Sale.findById(req.params.id)
    .populate("customer", "name company phone address email")
    .populate("items.product", "name sku unit salePrice");
  if (!sale) throw new AppError("Sale not found", 404);
  res.json(sale);
}));

router.post("/", asyncHandler(async (req: AuthRequest, res) => {
  const customerExists = await Customer.exists({ _id: req.body.customer });
  if (!customerExists) throw new AppError("Customer not found", 404);

  const items = normalizeItems(req.body.items);
  const session = await mongoose.startSession();
  let createdId = "";

  try {
    await session.withTransaction(async () => {
      await applySaleStockDelta([], items, session);
      const totalAmount = items.reduce((sum, item) => sum + item.lineTotal, 0);
      const paidAmount = Number(req.body.paidAmount || 0);
      const [sale] = await Sale.create(
        [
          {
            customer: req.body.customer,
            invoiceNo: req.body.invoiceNo || generateInvoiceNo(),
            saleDate: req.body.saleDate || new Date(),
            items,
            totalAmount,
            paidAmount,
            paymentStatus: paymentStatus(paidAmount, totalAmount),
            note: req.body.note,
            createdBy: req.user?.id
          }
        ],
        { session }
      );
      createdId = sale.id;
    });
  } finally {
    await session.endSession();
  }

  const sale = await Sale.findById(createdId).populate("customer", "name company").populate("items.product", "name sku unit");
  res.status(201).json(sale);
}));

router.put("/:id", asyncHandler(async (req, res) => {
  const items = normalizeItems(req.body.items);
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const sale = await Sale.findById(req.params.id).session(session);
      if (!sale) throw new AppError("Sale not found", 404);

      await applySaleStockDelta(sale.items as any, items, session);
      const totalAmount = items.reduce((sum, item) => sum + item.lineTotal, 0);
      const paidAmount = Number(req.body.paidAmount || 0);
      sale.customer = req.body.customer || sale.customer;
      sale.saleDate = req.body.saleDate || sale.saleDate;
      sale.items = items as any;
      sale.totalAmount = totalAmount;
      sale.paidAmount = paidAmount;
      sale.paymentStatus = paymentStatus(paidAmount, totalAmount);
      sale.note = req.body.note;
      await sale.save({ session });
    });
  } finally {
    await session.endSession();
  }

  const sale = await Sale.findById(req.params.id).populate("customer", "name company").populate("items.product", "name sku unit");
  res.json(sale);
}));

router.delete("/:id", asyncHandler(async (req, res) => {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const sale = await Sale.findById(req.params.id).session(session);
      if (!sale) throw new AppError("Sale not found", 404);
      await applySaleStockDelta(sale.items as any, [], session);
      await sale.deleteOne({ session });
    });
  } finally {
    await session.endSession();
  }

  res.json({ message: "Sale deleted and stock restored" });
}));

export default router;
