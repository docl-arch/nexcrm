import { Router } from 'express';
import { prisma } from '../index';

const router = Router();

// Get all settings
router.get('/', async (req, res) => {
  try {
    const settings = await prisma.setting.findMany();
    // Convert array to object { key: value }
    const settingsMap = settings.reduce((acc, setting) => {
      acc[setting.key] = setting.value;
      return acc;
    }, {} as Record<string, string>);
    
    res.json(settingsMap);
  } catch (error) {
    console.error('Error fetching settings:', error);
    res.status(500).json({ error: 'Failed to fetch settings' });
  }
});

// Upsert multiple settings
router.post('/', async (req, res) => {
  try {
    const updates = req.body; // Expecting an object { key1: val1, key2: val2 }
    
    if (typeof updates !== 'object' || updates === null) {
      return res.status(400).json({ error: 'Invalid payload' });
    }

    // Execute in a transaction to ensure all are updated
    const transaction = Object.entries(updates).map(([key, value]) => {
      const valStr = (value === null || value === undefined) ? '' : String(value);
      return prisma.setting.upsert({
        where: { key },
        update: { value: valStr },
        create: { key, value: valStr },
      });
    });

    await prisma.$transaction(transaction);

    res.json({ success: true });
  } catch (error) {
    console.error('Error updating settings:', error);
    res.status(500).json({ error: 'Failed to update settings' });
  }
});

export default router;
