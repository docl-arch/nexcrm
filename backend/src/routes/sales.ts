import { Router } from 'express';
import { prisma } from '../index';

const router = Router();

// Get all sales orders
router.get('/', async (req, res) => {
  try {
    const orders = await prisma.salesOrder.findMany({
      include: {
        customer: true,
        items: {
          include: {
            product: true
          }
        }
      },
      orderBy: { order_date: 'desc' }
    });
    res.json(orders);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error fetching sales orders' });
  }
});

// Create a new sales order
router.post('/', async (req, res) => {
  try {
    const { customer_id, status, items } = req.body;
    if (!customer_id || !items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Kunde und mindestens ein Produkt sind erforderlich.' });
    }

    // Calculate total amount
    let totalAmount = 0;
    for (const item of items) {
      totalAmount += parseFloat(item.unit_price) * parseInt(item.quantity);
    }

    // Create order and its items in a transaction
    const order = await prisma.$transaction(async (tx) => {
      // 1. Create order
      const newOrder = await tx.salesOrder.create({
        data: {
          customer_id,
          status: status || 'pending',
          totalAmount,
          items: {
            create: items.map((it: any) => ({
              product_id: it.product_id,
              quantity: parseInt(it.quantity),
              unit_price: parseFloat(it.unit_price)
            }))
          }
        },
        include: {
          customer: true,
          items: {
            include: {
              product: true
            }
          }
        }
      });

      // 2. Decrement product stocks (only if status is not cancelled)
      if (status !== 'storniert') {
        for (const item of items) {
          await tx.product.update({
            where: { id: item.product_id },
            data: {
              stock_quantity: {
                decrement: parseInt(item.quantity)
              }
            }
          });
        }
      }

      return newOrder;
    });

    res.json(order);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error creating sales order' });
  }
});

// Update sales order status or details
router.put('/:id', async (req, res) => {
  try {
    const { status } = req.body;
    const { id } = req.params;

    const oldOrder = await prisma.salesOrder.findUnique({
      where: { id },
      include: { items: true }
    });

    if (!oldOrder) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const updatedOrder = await prisma.$transaction(async (tx) => {
      const updated = await tx.salesOrder.update({
        where: { id },
        data: { status },
        include: {
          customer: true,
          items: {
            include: {
              product: true
            }
          }
        }
      });

      // Stock adjustment if status changed to cancelled ('storniert')
      if (status === 'storniert' && oldOrder.status !== 'storniert') {
        // Return stock
        for (const item of oldOrder.items) {
          await tx.product.update({
            where: { id: item.product_id },
            data: {
              stock_quantity: {
                increment: item.quantity
              }
            }
          });
        }
      } else if (oldOrder.status === 'storniert' && status !== 'storniert') {
        // Decrement stock again if reactivated
        for (const item of oldOrder.items) {
          await tx.product.update({
            where: { id: item.product_id },
            data: {
              stock_quantity: {
                decrement: item.quantity
              }
            }
          });
        }
      }

      return updated;
    });

    res.json(updatedOrder);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error updating sales order' });
  }
});

// Delete a sales order
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const oldOrder = await prisma.salesOrder.findUnique({
      where: { id },
      include: { items: true }
    });

    if (!oldOrder) {
      return res.status(404).json({ error: 'Order not found' });
    }

    await prisma.$transaction(async (tx) => {
      // Return stock if order was not cancelled
      if (oldOrder.status !== 'storniert') {
        for (const item of oldOrder.items) {
          await tx.product.update({
            where: { id: item.product_id },
            data: {
              stock_quantity: {
                increment: item.quantity
              }
            }
          });
        }
      }

      // Delete items and order
      await tx.salesOrderItem.deleteMany({
        where: { sales_order_id: id }
      });
      await tx.salesOrder.delete({
        where: { id }
      });
    });

    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error deleting sales order' });
  }
});

export default router;
