import express from 'express';
import { body } from 'express-validator';
import { register, login, getProfile, googleLogin } from '../controllers/authController.js';
import { authMiddleware } from '../middleware/authMiddleware.js';

const router = express.Router();

// Register router mapping
router.post(
  '/register',
  [
    body('name', 'Name is required').notEmpty().trim(),
    body('email', 'Please provide a valid email address').isEmail().toLowerCase(),
    body('password', 'Password must be at least 6 characters').isLength({ min: 6 })
  ],
  register
);

// Login router mapping
router.post(
  '/login',
  [
    body('email', 'Please provide a valid email address').isEmail().toLowerCase(),
    body('password', 'Password is required').notEmpty()
  ],
  login
);

// Google Sign-In mapping
router.post('/google', googleLogin);

// Profile detail router mapping (protected)
router.get('/profile', authMiddleware, getProfile);

export default router;
