import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import path from 'path';
import fs from 'fs';

dotenv.config();

const app = express();
const port = process.env.PORT || 3001;

// Initialize Prisma Client
const basePrisma = new PrismaClient();
export const prisma = basePrisma.$extends({
  query: {
    customer: {
      async create({ args, query }) {
        if (!args.data.customer_number || args.data.customer_number.trim() === '') {
          const isLead = args.data.type === 'lead';
          const prefix = isLead ? 'LD' : 'KD';
          const count = await basePrisma.customer.count();
          let generated = `${prefix}-${10000 + count + 1}`;
          let exists = await basePrisma.customer.findFirst({ where: { customer_number: generated } });
          let retries = 0;
          while (exists && retries < 10) {
            generated = `${prefix}-${10000 + count + 1 + Math.floor(Math.random() * 1000)}`;
            exists = await basePrisma.customer.findFirst({ where: { customer_number: generated } });
            retries++;
          }
          args.data.customer_number = generated;
        }
        return query(args);
      }
    }
  }
});

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir);
}

// Serve uploaded files statically
app.use('/uploads', express.static(uploadsDir));

import customersRouter from './routes/customers';
import productsRouter from './routes/products';
import kanbanRouter from './routes/kanban';
import uploadsRouter from './routes/uploads';
import categoriesRouter from './routes/categories';
import webhooksRouter from './routes/webhooks';
import usersRouter from './routes/users';
import manufacturersRouter from './routes/manufacturers';
import backupRouter from './routes/backup';
import { authMiddleware } from './middleware/auth';
import procurementsRouter from './routes/procurements';
import salesRouter from './routes/sales';
import settingsRouter from './routes/settings';
import interactionsRouter from './routes/interactions';
import contractsRouter from './routes/contracts';
import quotesRouter from './routes/quotes';
import expensesRouter from './routes/expenses';
import mdrRouter from './routes/mdr';
import importShipmentsRouter from './routes/importShipments';
import importVkCalculationsRouter from './routes/importVkCalculations';
import contractModulesRouter from './routes/contractModules';

// Apply Auth Middleware to all API routes
app.use('/api', authMiddleware);

// Routes
app.use('/api/customers', customersRouter);
app.use('/api/products', productsRouter);
app.use('/api/kanban', kanbanRouter);
app.use('/api/uploads', uploadsRouter);
app.use('/api/categories', categoriesRouter);
app.use('/api/webhooks', webhooksRouter);
app.use('/api/users', usersRouter);
app.use('/api/manufacturers', manufacturersRouter);
app.use('/api/backup', backupRouter);
app.use('/api/procurements', procurementsRouter);
app.use('/api/sales', salesRouter);
app.use('/api/quotes', quotesRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/interactions', interactionsRouter);
app.use('/api/contracts', contractsRouter);
app.use('/api/contract-modules', contractModulesRouter);
app.use('/api/expenses', expensesRouter);
app.use('/api/mdr', mdrRouter);
app.use('/api/import-shipments', importShipmentsRouter);
app.use('/api/import-vk-calculations', importVkCalculationsRouter);
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Start Server
app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});
