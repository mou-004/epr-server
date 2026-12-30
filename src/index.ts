
import dns from "node:dns";

dns.setServers(["8.8.8.8", "1.1.1.1"]);

import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";

import { connectDB } from "./config/db";
import { errorHandler, notFound } from "./middleware/error";

import authRoutes from "./routes/auth";
import customerRoutes from "./routes/customers";
import dashboardRoutes from "./routes/dashboard";
import productRoutes from "./routes/products";
import purchaseRoutes from "./routes/purchases";
import reportRoutes from "./routes/reports";
import saleRoutes from "./routes/sales";
import supplierRoutes from "./routes/suppliers";

dotenv.config();

const app = express();

const port = Number(process.env.PORT) || 5000;

// ========================================
// CORS CONFIGURATION
// ========================================

const allowedOrigins = [
  "https://epr-client.onrender.com",
  "http://localhost:5173"
];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(
        new Error(`CORS blocked origin: ${origin}`)
      );
    },
    credentials: true,
    methods: [
      "GET",
      "POST",
      "PUT",
      "PATCH",
      "DELETE",
      "OPTIONS"
    ],
    allowedHeaders: [
      "Content-Type",
      "Authorization"
    ]
  })
);

// ========================================
// MIDDLEWARE
// ========================================

app.use(helmet());

app.use(
  express.json({
    limit: "1mb"
  })
);

app.use(morgan("dev"));

// ========================================
// HEALTH CHECK
// ========================================

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    ok: true,
    service: "mini-erp-api",
    message: "ERP backend is running"
  });
});

// ========================================
// API ROUTES
// ========================================

app.use("/api/auth", authRoutes);

app.use("/api/dashboard", dashboardRoutes);

app.use("/api/products", productRoutes);

app.use("/api/customers", customerRoutes);

app.use("/api/suppliers", supplierRoutes);

app.use("/api/purchases", purchaseRoutes);

app.use("/api/sales", saleRoutes);

app.use("/api/reports", reportRoutes);

// ========================================
// ERROR HANDLING
// ========================================

app.use(notFound);

app.use(errorHandler);

// ========================================
// DATABASE CONNECTION & SERVER START
// ========================================

const startServer = async () => {
  try {
    await connectDB();

    app.listen(port, "0.0.0.0", () => {
      console.log(`ERP API running on port ${port}`);
      console.log("MongoDB connected successfully");
      console.log("Frontend:", "https://epr-client.onrender.com");
    });

  } catch (error) {
    console.error("Database connection failed:", error);
    process.exit(1);
  }
};

startServer();
