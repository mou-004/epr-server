import express from "express";
import jwt, { type SignOptions } from "jsonwebtoken";
import { protect, type AuthRequest } from "../middleware/auth";
import { AppError } from "../middleware/error";
import { User } from "../models/User";
import { asyncHandler } from "../utils/asyncHandler";

const router = express.Router();

const signToken = (id: string) => {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new AppError("JWT_SECRET is missing", 500);
  }

  const options: SignOptions = {
    expiresIn: (process.env.JWT_EXPIRES_IN || "7d") as SignOptions["expiresIn"],
  };

  return jwt.sign({ id }, secret, options);
};

const sanitizeUser = (user: any) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
});

router.post(
  "/register",
  asyncHandler(async (req, res) => {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      throw new AppError("Name, email and password are required", 400);
    }

    if (password.length < 6) {
      throw new AppError("Password must be at least 6 characters", 400);
    }

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      throw new AppError("User already exists with this email", 400);
    }

    const user = await User.create({ name, email, password });

    res.status(201).json({
      user: sanitizeUser(user),
      token: signToken(user.id),
    });
  })
);

router.post(
  "/login",
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
      throw new AppError("Email and password are required", 400);
    }

    const user = await User.findOne({ email }).select("+password");

    if (!user || !(await user.matchPassword(password))) {
      throw new AppError("Invalid email or password", 401);
    }

    res.json({
      user: sanitizeUser(user),
      token: signToken(user.id),
    });
  })
);

router.get(
  "/me",
  protect,
  asyncHandler(async (req: AuthRequest, res) => {
    res.json({ user: req.user });
  })
);

export default router;
