import { Request } from 'express';

export const VALID_TENANTS = [
  { id: 'doclaser', name: 'Doc Laser GmbH' },
  { id: 'alexdelaser', name: 'AlexDeLaser GmbH' }
] as const;

export type TenantId = 'doclaser' | 'alexdelaser';

export const getTenantId = (req: Request): string => {
  const headerTenant = req.headers['x-tenant-id'];
  if (headerTenant && typeof headerTenant === 'string' && headerTenant.trim()) {
    const clean = headerTenant.trim().toLowerCase();
    if (VALID_TENANTS.some(t => t.id === clean)) {
      return clean;
    }
  }
  const queryTenant = req.query?.tenant_id || req.query?.tenant;
  if (queryTenant && typeof queryTenant === 'string' && queryTenant.trim()) {
    const clean = queryTenant.trim().toLowerCase();
    if (VALID_TENANTS.some(t => t.id === clean)) {
      return clean;
    }
  }
  return 'doclaser';
};

export const getTenantFilter = (tenantId: string) => {
  if (tenantId === 'doclaser') {
    return {
      OR: [
        { tenant_id: 'doclaser' },
        { tenant_id: null }
      ]
    };
  }
  return { tenant_id: tenantId };
};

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
  contract_terms_footer: 'AlexDeLaser GmbH • Auf dem Sand 34 • 40721 Hilden'
};

export async function getEffectiveTenantSettings(prisma: any, tenantId: string = 'doclaser'): Promise<Record<string, string>> {
  const allSettings = await prisma.setting.findMany();
  const settingsMap = allSettings.reduce((acc: any, s: any) => {
    acc[s.key] = s.value;
    return acc;
  }, {} as Record<string, string>);

  const cleanTenant = tenantId === 'alexdelaser' ? 'alexdelaser' : 'doclaser';
  const defaults = cleanTenant === 'alexdelaser' ? ALEXDELASER_DEFAULTS : DOCLASER_DEFAULTS;
  const prefix = `${cleanTenant}_`;

  for (const k of TENANT_SETTINGS_KEYS) {
    if (settingsMap[prefix + k] !== undefined && settingsMap[prefix + k] !== '') {
      settingsMap[k] = settingsMap[prefix + k];
    } else if (cleanTenant === 'doclaser' && settingsMap[k] !== undefined && settingsMap[k] !== '' && !settingsMap[k].includes('AlexDeLaser') && !settingsMap[k].startsWith('ADL-')) {
      settingsMap[k] = settingsMap[k];
    } else if (defaults[k] !== undefined) {
      settingsMap[k] = defaults[k];
    }
  }

  return settingsMap;
}

