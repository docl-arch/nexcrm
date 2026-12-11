import { Router } from 'express';
import { prisma } from '../index';
import { getTenantId } from '../utils/tenant';

const router = Router();

export const TENANT_SETTINGS_KEYS = [
  'briefkopf_company',
  'briefkopf_street',
  'briefkopf_city',
  'briefkopf_phone',
  'briefkopf_email',
  'briefkopf_website',
  'briefkopf_director',
  'briefkopf_register',
  'briefkopf_vat_id',
  'briefkopf_vatid',
  'briefkopf_tax_id',
  'briefkopf_taxid',
  'briefkopf_bank',
  'briefkopf_iban',
  'briefkopf_bic',
  'briefkopf_logo',
  'invoice_prefix',
  'invoice_next_number',
  'delivery_prefix',
  'delivery_next_number',
  'storno_prefix',
  'storno_next_number',
  'vk_margin_green_min',
  'vk_margin_yellow_min',
  'contract_terms_footer'
];

export const DOCLASER_DEFAULTS: Record<string, string> = {
  briefkopf_company: 'Doc Laser GmbH',
  briefkopf_street: 'Auf dem Sand 34',
  briefkopf_city: '40721 Hilden',
  briefkopf_phone: '02103 / 9165828',
  briefkopf_email: 'info@doclaser.de',
  briefkopf_website: 'www.doclaser.de',
  briefkopf_director: 'Ali Yavuz',
  briefkopf_register: 'HRB 33975 AG Wuppertal',
  briefkopf_vat_id: 'DE463746109',
  briefkopf_vatid: 'DE463746109',
  briefkopf_tax_id: '135/5718/',
  briefkopf_taxid: '135/5718/',
  briefkopf_bank: 'Commerzbank Düsseldorf',
  briefkopf_iban: 'DE31 3004 0000 0106 7180 00',
  briefkopf_bic: 'COBADEFFXXX',
  briefkopf_logo: '/uploads/1784901770049-460608071-Doclaser_Logo_.png',
  invoice_prefix: 'RE-',
  invoice_next_number: '1000',
  delivery_prefix: 'LS-',
  delivery_next_number: '1000',
  storno_prefix: 'SR-',
  storno_next_number: '1000',
  vk_margin_green_min: '40',
  vk_margin_yellow_min: '35',
  contract_terms_footer: 'Doc Laser GmbH • Auf dem Sand 34 • 40721 Hilden'
};

export const ALEXDELASER_DEFAULTS: Record<string, string> = {
  briefkopf_company: 'AlexDeLaser GmbH',
  briefkopf_street: 'Auf dem Sand 34',
  briefkopf_city: '40721 Hilden',
  briefkopf_phone: '02103 / 9165828',
  briefkopf_email: 'info@alexdelaser.de',
  briefkopf_website: 'www.alexdelaser.de',
  briefkopf_director: 'Geschäftsführung',
  briefkopf_register: '',
  briefkopf_vat_id: '',
  briefkopf_vatid: '',
  briefkopf_tax_id: '135/5718/',
  briefkopf_taxid: '135/5718/',
  briefkopf_bank: 'Commerzbank Düsseldorf',
  briefkopf_iban: 'DE31 3004 0000 0106 7180 00',
  briefkopf_bic: 'COBADEFFXXX',
  briefkopf_logo: '/uploads/1795005123776-361079413-Logo.webp',
  invoice_prefix: 'ADL-RE-',
  invoice_next_number: '1000',
  delivery_prefix: 'ADL-LS-',
  delivery_next_number: '1000',
  storno_prefix: 'ADL-SR-',
  storno_next_number: '1000',
  vk_margin_green_min: '40',
  vk_margin_yellow_min: '35',
  contract_terms_footer: 'AlexDeLaser GmbH • Auf dem Sand 34 • 40721 Hilden'
};

// Get all settings
router.get('/', async (req, res) => {
  try {
    const tenantId = getTenantId(req);
    const settings = await prisma.setting.findMany();
    // Convert array to object { key: value }
    const settingsMap = settings.reduce((acc, setting) => {
      acc[setting.key] = setting.value;
      return acc;
    }, {} as Record<string, string>);

    const defaults = tenantId === 'alexdelaser' ? ALEXDELASER_DEFAULTS : DOCLASER_DEFAULTS;
    const prefix = `${tenantId}_`;

    for (const k of TENANT_SETTINGS_KEYS) {
      if (settingsMap[prefix + k] !== undefined && settingsMap[prefix + k] !== '') {
        settingsMap[k] = settingsMap[prefix + k]!;
      } else if (tenantId === 'doclaser' && settingsMap[k] !== undefined && settingsMap[k] !== '' && !settingsMap[k]!.includes('AlexDeLaser') && !settingsMap[k]!.startsWith('ADL-')) {
        settingsMap[k] = settingsMap[k]!;
      } else if (defaults[k] !== undefined) {
        settingsMap[k] = defaults[k]!;
      }
    }

    res.json(settingsMap);
  } catch (error) {
    console.error('Error fetching settings:', error);
    res.status(500).json({ error: 'Failed to fetch settings' });
  }
});

// Upsert multiple settings
router.post('/', async (req, res) => {
  try {
    const tenantId = getTenantId(req);
    const updates = req.body; // Expecting an object { key1: val1, key2: val2 }
    
    if (typeof updates !== 'object' || updates === null) {
      return res.status(400).json({ error: 'Invalid payload' });
    }

    const transaction: any[] = [];
    const entries = Object.entries(updates);

    for (const [key, value] of entries) {
      const valStr = (value === null || value === undefined) ? '' : String(value);

      if (key.startsWith('alexdelaser_') || key.startsWith('doclaser_')) {
        transaction.push(
          prisma.setting.upsert({
            where: { key },
            update: { value: valStr },
            create: { key, value: valStr }
          })
        );
      } else if (TENANT_SETTINGS_KEYS.includes(key)) {
        const tenantKey = `${tenantId}_${key}`;
        transaction.push(
          prisma.setting.upsert({
            where: { key: tenantKey },
            update: { value: valStr },
            create: { key: tenantKey, value: valStr }
          })
        );
        if (tenantId === 'doclaser') {
          transaction.push(
            prisma.setting.upsert({
              where: { key },
              update: { value: valStr },
              create: { key, value: valStr }
            })
          );
        }
      } else {
        transaction.push(
          prisma.setting.upsert({
            where: { key },
            update: { value: valStr },
            create: { key, value: valStr }
          })
        );
      }
    }

    await prisma.$transaction(transaction);

    res.json({ success: true });
  } catch (error) {
    console.error('Error updating settings:', error);
    res.status(500).json({ error: 'Failed to update settings' });
  }
});

export default router;
