import express from "express";
import { protect } from "../middleware/auth";
import { Customer } from "../models/Customer";
import { Product } from "../models/Product";
import { Purchase } from "../models/Purchase";
import { Sale } from "../models/Sale";
import { Supplier } from "../models/Supplier";
import { asyncHandler } from "../utils/asyncHandler";

const router = express.Router();
router.use(protect);

const dateFilter = (field: string, start?: unknown, end?: unknown) => {
  const filter: Record<string, unknown> = {};
  const range: Record<string, Date> = {};
  if (typeof start === "string" && start) range.$gte = new Date(start);
  if (typeof end === "string" && end) range.$lte = new Date(end);
  if (Object.keys(range).length) filter[field] = range;
  return filter;
};

router.get("/products", asyncHandler(async (_req, res) => {
  const products = await Product.find().sort({ name: 1 });
  res.json({ title: "Product Report", data: products });
}));

router.get("/customers", asyncHandler(async (_req, res) => {
  const customers = await Customer.find().sort({ name: 1 });
  res.json({ title: "Customer Report", data: customers });
}));

router.get("/suppliers", asyncHandler(async (_req, res) => {
  const suppliers = await Supplier.find().sort({ name: 1 });
  res.json({ title: "Supplier Report", data: suppliers });
}));

router.get("/purchases", asyncHandler(async (req, res) => {
  const purchases = await Purchase.find(dateFilter("purchaseDate", req.query.start, req.query.end))
    .populate("supplier", "name company")
    .populate("items.product", "name sku")
    .sort({ purchaseDate: -1 });
  const total = purchases.reduce((sum, purchase) => sum + Number(purchase.totalAmount), 0);
  res.json({ title: "Purchase Report", total, data: purchases });
}));

router.get("/sales", asyncHandler(async (req, res) => {
  const sales = await Sale.find(dateFilter("saleDate", req.query.start, req.query.end))
    .populate("customer", "name company")
    .populate("items.product", "name sku")
    .sort({ saleDate: -1 });
  const total = sales.reduce((sum, sale) => sum + Number(sale.totalAmount), 0);
  const paid = sales.reduce((sum, sale) => sum + Number(sale.paidAmount), 0);
  res.json({ title: "Sales Report", total, paid, due: total - paid, data: sales });
}));

export default router;
