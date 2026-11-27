import jwt from 'jsonwebtoken';
import bcryptjs from 'bcryptjs';
import mongoose from 'mongoose';
import User from '../models/User.js';
import { validationResult } from 'express-validator';
import dotenv from 'dotenv';

dotenv.config();

const isDbConnected = () => mongoose.connection.readyState === 1;

// Fallback in-memory users storage for sandboxed/local runs
export let inMemoryUsers = [
  {
    _id: 'u1',
    name: 'Priya Mishra',
    email: 'priya@example.com',
    // hashed version of 'password123'
    password: '$2a$10$Ovk0FjB/bYv18m8d9Yl2Gex/zB7fG1.Xk.p00qSjWl7R6Vb4tUleG', 
    role: 'Member',
    createdAt: new Date().toISOString()
  }
];

// Helper to generate JWT token
const generateToken = (userId) => {
  const secret = process.env.JWT_SECRET || 'fallback_secret_key_123';
  return jwt.sign({ id: userId }, secret, { expiresIn: '7d' });
};

// Register User
export const register = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { name, email, password } = req.body;

  try {
    if (isDbConnected()) {
      // Check database
      const existingUser = await User.findOne({ email });
      if (existingUser) {
        return res.status(400).json({ message: 'User with this email already exists' });
      }

      const newUser = new User({ name, email, password });
      const savedUser = await newUser.save();

      const token = generateToken(savedUser._id);
      return res.status(201).json({
        token,
        user: {
          id: savedUser._id,
          name: savedUser.name,
          email: savedUser.email,
          role: savedUser.role
        }
      });
    } else {
      // Check in-memory store
      console.log('MongoDB not connected, processing register in In-Memory fallback');
      const existingUser = inMemoryUsers.find(u => u.email === email.toLowerCase());
      if (existingUser) {
        return res.status(400).json({ message: 'User with this email already exists (In-Memory)' });
      }

      // Hash password manually for in-memory store
      const salt = await bcryptjs.genSalt(10);
      const hashedPassword = await bcryptjs.hash(password, salt);

      const newUser = {
        _id: new mongoose.Types.ObjectId().toString(),
        name,
        email: email.toLowerCase(),
        password: hashedPassword,
        role: 'Member',
        createdAt: new Date().toISOString()
      };

      inMemoryUsers.push(newUser);
      const token = generateToken(newUser._id);
      return res.status(201).json({
        token,
        user: {
          id: newUser._id,
          name: newUser.name,
          email: newUser.email,
          role: newUser.role
        }
      });
    }
  } catch (error) {
    res.status(500).json({ message: 'Server registration error', error: error.message });
  }
};

// Login User
export const login = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { email, password } = req.body;

  try {
    if (isDbConnected()) {
      const user = await User.findOne({ email });
      if (!user) {
        return res.status(400).json({ message: 'Invalid credentials' });
      }

      const isMatch = await user.comparePassword(password);
      if (!isMatch) {
        return res.status(400).json({ message: 'Invalid credentials' });
      }

      const token = generateToken(user._id);
      return res.status(200).json({
        token,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role
        }
      });
    } else {
      console.log('MongoDB not connected, processing login in In-Memory fallback');
      const user = inMemoryUsers.find(u => u.email === email.toLowerCase());
      if (!user) {
        return res.status(400).json({ message: 'Invalid credentials (In-Memory)' });
      }

      const isMatch = await bcryptjs.compare(password, user.password);
      if (!isMatch) {
        return res.status(400).json({ message: 'Invalid credentials (In-Memory)' });
      }

      const token = generateToken(user._id);
      return res.status(200).json({
        token,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role
        }
      });
    }
  } catch (error) {
    res.status(500).json({ message: 'Server login error', error: error.message });
  }
};

// Get current user profile details (JWT Protected route test endpoint)
export const getProfile = async (req, res) => {
  try {
    const userId = req.user.id; // user object was injected by authMiddleware

    if (isDbConnected()) {
      const user = await User.findById(userId).select('-password');
      if (!user) return res.status(404).json({ message: 'User profile not found' });
      return res.status(200).json(user);
    } else {
      const user = inMemoryUsers.find(u => u._id === userId);
      if (!user) return res.status(404).json({ message: 'User profile not found (In-Memory)' });
      return res.status(200).json({
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      });
    }
  } catch (error) {
    res.status(500).json({ message: 'Server error retrieving profile', error: error.message });
  }
};

// Google OAuth Login
export const googleLogin = async (req, res) => {
  const { email, name } = req.body;
  if (!email || !name) {
    return res.status(400).json({ message: 'Email and name are required' });
  }

  try {
    if (isDbConnected()) {
      let user = await User.findOne({ email: email.toLowerCase() });
      if (!user) {
        // Register user automatically
        const salt = await bcryptjs.genSalt(10);
        const hashedPassword = await bcryptjs.hash(Math.random().toString(36), salt);
        user = new User({
          name,
          email: email.toLowerCase(),
          password: hashedPassword,
          role: 'Member'
        });
        await user.save();
      }
      const token = generateToken(user._id);
      return res.status(200).json({
        token,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role
        }
      });
    } else {
      console.log('MongoDB not connected, processing Google login in In-Memory fallback');
      let user = inMemoryUsers.find(u => u.email === email.toLowerCase());
      if (!user) {
        const salt = await bcryptjs.genSalt(10);
        const hashedPassword = await bcryptjs.hash(Math.random().toString(36), salt);
        user = {
          _id: new mongoose.Types.ObjectId().toString(),
          name,
          email: email.toLowerCase(),
          password: hashedPassword,
          role: 'Member',
          createdAt: new Date().toISOString()
        };
        inMemoryUsers.push(user);
      }
      const token = generateToken(user._id);
      return res.status(200).json({
        token,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role
        }
      });
    }
  } catch (error) {
    res.status(500).json({ message: 'Google authentication failed', error: error.message });
  }
};

