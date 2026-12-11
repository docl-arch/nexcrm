import { Router } from 'express';
import { prisma } from '../index';
import { getTenantId, getTenantFilter } from '../utils/tenant';

const router = Router();

// Get the main board (creating one if it doesn't exist)
router.get('/board', async (req, res) => {
  try {
    const tenantId = getTenantId(req);
    let board = await prisma.board.findFirst({
      where: getTenantFilter(tenantId),
      include: {
        columns: {
          include: {
            cards: { orderBy: { position_order: 'asc' } }
          },
          orderBy: { position_order: 'asc' }
        }
      }
    });

    if (!board) {
      board = await prisma.board.create({
        data: {
          name: tenantId === 'alexdelaser' ? 'AlexDeLaser Board' : 'Main Board',
          tenant_id: tenantId,
          columns: {
            create: [
              { title: 'To Do', position_order: 1 },
              { title: 'In Progress', position_order: 2 },
              { title: 'Done', position_order: 3 }
            ]
          }
        },
        include: {
          columns: {
            include: { cards: true }
          }
        }
      });
    }

    res.json(board);
  } catch (error) {
    res.status(500).json({ error: 'Error fetching board' });
  }
});

// Create a new card
router.post('/cards', async (req, res) => {
  try {
    const card = await prisma.card.create({
      data: req.body
    });
    res.json(card);
  } catch (error) {
    res.status(500).json({ error: 'Error creating card' });
  }
});

// Update a card (e.g., moving to a new column or changing position)
router.put('/cards/:id', async (req, res) => {
  try {
    const card = await prisma.card.update({
      where: { id: req.params.id },
      data: req.body
    });
    res.json(card);
  } catch (error) {
    res.status(500).json({ error: 'Error updating card' });
  }
});

// Delete a card
router.delete('/cards/:id', async (req, res) => {
  try {
    await prisma.card.delete({
      where: { id: req.params.id }
    });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Error deleting card' });
  }
});

export default router;
