import { Router } from 'express';
import { prisma } from '../index';

const router = Router();

// Get all manufacturers
router.get('/', async (req, res) => {
  try {
    const manufacturers = await prisma.manufacturer.findMany({
      orderBy: { name: 'asc' }
    });
    res.json(manufacturers);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error fetching manufacturers' });
  }
});

// Create a new manufacturer
router.post('/', async (req, res) => {
  try {
    const { name, contact_person, email, phone, address } = req.body;
    if (!name) {
      return res.status(400).json({ error: 'Name ist erforderlich' });
    }
    const manufacturer = await prisma.manufacturer.create({
      data: { name, contact_person, email, phone, address }
    });
    res.json(manufacturer);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error creating manufacturer' });
  }
});

// Delete a manufacturer
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await prisma.manufacturer.delete({
      where: { id }
    });
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error deleting manufacturer' });
  }
});

// Update a manufacturer
router.put('/:id', async (req, res) => {
  try {
    const { name, contact_person, email, phone, address } = req.body;
    const manufacturer = await prisma.manufacturer.update({
      where: { id: req.params.id },
      data: { name, contact_person, email, phone, address }
    });
    res.json(manufacturer);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error updating manufacturer' });
  }
});

export default router;
