import { Router } from 'express';
import { prisma } from '../index';

const router = Router();

// Get all categories
router.get('/', async (req, res) => {
  try {
    const categories = await prisma.category.findMany({
      orderBy: { name: 'asc' }
    });
    res.json(categories);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error fetching categories' });
  }
});

// Create a new category
router.post('/', async (req, res) => {
  try {
    const { name } = req.body;
    const trimmed = (name || '').trim();
    if (!trimmed) {
      return res.status(400).json({ error: 'Name ist erforderlich' });
    }
    const existing = await prisma.category.findFirst({
      where: { name: trimmed }
    });
    if (existing) {
      return res.status(400).json({ error: 'Eine Kategorie mit diesem Namen existiert bereits.' });
    }
    const category = await prisma.category.create({
      data: { name: trimmed }
    });
    res.json(category);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error creating category' });
  }
});

// Delete a category
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // Set category_id to null for products in this category to prevent foreign key errors
    await prisma.product.updateMany({
      where: { category_id: id },
      data: { category_id: null }
    });

    await prisma.category.delete({
      where: { id }
    });

    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error deleting category' });
  }
});

// Bulk delete categories
router.post('/bulk-delete', async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids)) {
      return res.status(400).json({ error: 'IDs must be an array' });
    }

    // Set category_id to null for products in these categories
    await prisma.product.updateMany({
      where: { category_id: { in: ids } },
      data: { category_id: null }
    });

    // Delete categories
    await prisma.category.deleteMany({
      where: { id: { in: ids } }
    });

    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error bulk deleting categories' });
  }
});

export default router;
