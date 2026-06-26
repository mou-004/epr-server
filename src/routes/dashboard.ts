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

router.get("/", asyncHandler(async (_req, res) => {
  const [
    totalProducts,
    totalCustomers,
    totalSuppliers,
    totalPurchases,
    totalSales,
    revenueAgg,
    purchaseAgg,
    lowStockProducts,
    recentSales,
    recentPurchases
  ] = await Promise.all([
    Product.countDocuments(),
    Customer.countDocuments(),
    Supplier.countDocuments(),
    Purchase.countDocuments(),
    Sale.countDocuments(),
    Sale.aggregate([{ $group: { _id: null, revenue: { $sum: "$totalAmount" }, paid: { $sum: "$paidAmount" } } }]),
    Purchase.aggregate([{ $group: { _id: null, total: { $sum: "$totalAmount" } } }]),
    Product.find({ $expr: { $lte: ["$stock", "$minStock"] } }).limit(8).sort({ stock: 1 }),
    Sale.find().populate("customer", "name company").sort({ saleDate: -1, createdAt: -1 }).limit(5),
    Purchase.find().populate("supplier", "name company").sort({ purchaseDate: -1, createdAt: -1 }).limit(5)
  ]);

  res.json({
    stats: {
      totalProducts,
      totalCustomers,
      totalSuppliers,
      totalPurchases,
      totalSales,
      revenue: revenueAgg[0]?.revenue || 0,
      paidRevenue: revenueAgg[0]?.paid || 0,
      purchaseCost: purchaseAgg[0]?.total || 0
    },
    lowStockProducts,
    recentSales,
    recentPurchases
  });
}));

export default router;
