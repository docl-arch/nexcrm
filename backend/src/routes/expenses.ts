import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authMiddleware } from '../middleware/auth';
import { getTenantId, getTenantFilter } from '../utils/tenant';

const router = express.Router();
const prisma = new PrismaClient();

// Get all expenses
router.get('/', authMiddleware, async (req, res) => {
  try {
    const tenantId = getTenantId(req);
    const expenses = await prisma.expense.findMany({
      where: getTenantFilter(tenantId),
      orderBy: { date: 'desc' }
    });
    res.json(expenses);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch expenses' });
  }
});

// Create a new expense
router.post('/', authMiddleware, async (req, res) => {
  const { date, supplier, category, amount_net, tax_rate, receipt_url, notes, status } = req.body;
  try {
    const tenantId = req.body.tenant_id || getTenantId(req);
    const net = parseFloat(amount_net || 0);
    const tax = parseFloat(tax_rate || 19);
    const gross = net * (1 + tax / 100);

    const expense = await prisma.expense.create({
      data: {
        date: date ? new Date(date) : new Date(),
        supplier: supplier || 'Unbekannt',
        category: category || 'Sonstiges',
        amount_net: net,
        tax_rate: tax,
        amount_gross: gross,
        receipt_url,
        notes,
        status: status || 'bezahlt',
        tenant_id: tenantId
      }
    });
    res.status(201).json(expense);
  } catch (error: any) {
    console.error('Error creating expense:', error);
    res.status(500).json({ error: 'Failed to create expense' });
  }
});

// Delete expense
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    await prisma.expense.delete({
      where: { id: req.params.id }
    });
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete expense' });
  }
});

export default router;
