import { Agent, setGlobalDispatcher } from 'undici';
import dns from 'dns';

// Configure standard DNS resolvers
dns.setServers(['8.8.8.8', '1.1.1.1']);

// Override undici global dispatcher to respect dns.lookup
const undiciAgent = new Agent({
  connect: {
    lookup: (hostname, options, callback) => {
      dns.lookup(hostname, options, (err, address, family) => {
        callback(err, address, family);
      });
    }
  }
});
setGlobalDispatcher(undiciAgent);

import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import helmet from 'helmet';
import { connectDB } from './config/db.js';
import { initializePinecone } from './services/vectorService.js';
import meetingRoutes from './routes/meetingRoutes.js';
import authRoutes from './routes/authRoutes.js';
import { authMiddleware } from './middleware/authMiddleware.js';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Security Middlewares
app.use(helmet());
app.use(cors());
app.use(express.json());



// Connect Databases
connectDB().then(() => {
  initializePinecone();
});

// API Health / Status Check Endpoint
app.get('/api/status', (req, res) => {
  res.status(200).json({
    status: 'online',
    uptime: process.uptime(),
    timestamp: new Date(),
    service: 'MeetMinds Knowledge Backend'
  });
});

// Map routes
app.use('/api/auth', authRoutes);
app.use('/api/meetings', authMiddleware, meetingRoutes);

// Global Error Handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    message: 'Something went wrong!',
    error: process.env.NODE_ENV === 'development' ? err.message : {}
  });
});

// Start Server
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
