import dotenv from "dotenv";
import { connectDB } from "./config/db";
import { Customer } from "./models/Customer";
import { Product } from "./models/Product";
import { Supplier } from "./models/Supplier";
import { Purchase } from "./models/Purchase";
import { Sale } from "./models/Sale";
import { User } from "./models/User";

dotenv.config();

const seed = async () => {
  await connectDB();

  await Promise.all([
    User.deleteMany({}),
    Product.deleteMany({}),
    Customer.deleteMany({}),
    Supplier.deleteMany({}),
    Purchase.deleteMany({}),
    Sale.deleteMany({})
  ]);

  await Promise.all([Purchase.createCollection(), Sale.createCollection()]);

  const admin = await User.create({
    name: "ERP Admin",
    email: "admin@example.com",
    password: "password123",
    role: "admin"
  });

  await Product.insertMany([
    { name: "Wireless Mouse", sku: "WM-001", category: "Electronics", unit: "pcs", purchasePrice: 9, salePrice: 15, stock: 42, minStock: 10, createdBy: admin.id },
    { name: "Mechanical Keyboard", sku: "MK-002", category: "Electronics", unit: "pcs", purchasePrice: 45, salePrice: 70, stock: 18, minStock: 5, createdBy: admin.id },
    { name: "Office Chair", sku: "OC-003", category: "Furniture", unit: "pcs", purchasePrice: 80, salePrice: 125, stock: 9, minStock: 4, createdBy: admin.id },
    { name: "A4 Paper Box", sku: "PP-004", category: "Stationery", unit: "box", purchasePrice: 18, salePrice: 25, stock: 3, minStock: 6, createdBy: admin.id }
  ]);

  await Customer.insertMany([
    { name: "Rahim Traders", company: "Rahim Traders", email: "rahim@example.com", phone: "+8801700000001", address: "Dhaka", createdBy: admin.id },
    { name: "Nabila Enterprise", company: "Nabila Enterprise", email: "nabila@example.com", phone: "+8801700000002", address: "Chattogram", createdBy: admin.id }
  ]);

  await Supplier.insertMany([
    { name: "Global Supplies", company: "Global Supplies Ltd", email: "supply@example.com", phone: "+8801800000001", address: "Dhaka", createdBy: admin.id },
    { name: "Tech Source", company: "Tech Source BD", email: "techsource@example.com", phone: "+8801800000002", address: "Gazipur", createdBy: admin.id }
  ]);

  console.log("Seed completed. Login: admin@example.com / password123");
  process.exit(0);
};

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
