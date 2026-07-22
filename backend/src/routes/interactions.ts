import { Router } from 'express';
import { prisma } from '../index';

const router = Router();

// Create a new interaction (note/comment) for a customer/lead
router.post('/', async (req, res) => {
  try {
    const { customer_id, type, notes } = req.body;
    const interaction = await prisma.interaction.create({
      data: {
        customer_id,
        type: type || 'comment',
        notes
      }
    });
    res.json(interaction);
  } catch (error) {
    console.error('Error creating interaction:', error);
    res.status(500).json({ error: 'Error creating interaction' });
  }
});

// Delete an interaction
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await prisma.interaction.delete({
      where: { id }
    });
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting interaction:', error);
    res.status(500).json({ error: 'Error deleting interaction' });
  }
});

export default router;
