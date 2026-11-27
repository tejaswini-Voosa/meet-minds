import jwt from 'jsonwebtoken';
import { createClerkClient } from '@clerk/backend';
import dotenv from 'dotenv';

dotenv.config();

const clerkSecretKey = process.env.CLERK_SECRET_KEY;
let clerkClient = null;

if (clerkSecretKey && clerkSecretKey !== 'YOUR_CLERK_SECRET_KEY') {
  try {
    clerkClient = createClerkClient({ secretKey: clerkSecretKey });
    console.log('Clerk Backend client initialized successfully.');
  } catch (err) {
    console.error('Failed to initialize Clerk client:', err.message);
  }
}

export const authMiddleware = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  const token = authHeader?.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'No authorization token, access denied' });
  }

  // 1. Try Clerk verification if Clerk secret key is configured
  if (clerkClient) {
    try {
      const sessionClaims = await clerkClient.verifyToken(token);
      req.user = { id: sessionClaims.sub }; // Clerk user ID (e.g. user_2d...)
      return next();
    } catch (clerkError) {
      console.log('Clerk verification failed, trying local JWT fallback...', clerkError.message);
    }
  }

  // 2. Local JWT fallback
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret_key_123');
    req.user = decoded; // decoded contains { id: userId }
    next();
  } catch (error) {
    res.status(401).json({ message: 'Authorization token is invalid or expired', error: error.message });
  }
};
