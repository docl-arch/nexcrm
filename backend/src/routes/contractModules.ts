import express from 'express';
import { prisma } from '../index';

const router = express.Router();

export interface PlaceholderData {
  kunde?: {
    vorname?: string;
    nachname?: string;
    firma?: string;
    strasse?: string;
    plz?: string;
    ort?: string;
    land?: string;
    email?: string;
    telefon?: string;
    geburtsdatum?: string;
    kundennummer?: string;
  };
  geraet?: {
    bezeichnung?: string;
    modell?: string;
    menge?: string | number;
    zustand?: string;
    garantie?: string;
  };
  vertrag?: {
    nummer?: string;
    datum?: string;
    gesamtbetrag?: string;
    mwst_satz?: string;
    anzahlung?: string;
    anzahlung_faellig?: string;
    restbetrag?: string;
    ratenanzahl?: string | number;
    ratenbetrag?: string;
    erste_rate?: string;
    abschlussrate?: string;
  };
  buerge?: {
    vorname?: string;
    nachname?: string;
    adresse?: string;
    geburtsdatum?: string;
    telefon?: string;
    email?: string;
  };
  firma?: {
    name?: string;
    adresse?: string;
    iban?: string;
    bic?: string;
    email?: string;
  };
}

export function replacePlaceholders(template: string, data: PlaceholderData): string {
  let result = template;
  const flatMap: Record<string, string> = {
    // Kunde
    'kunde.vorname': data.kunde?.vorname || '',
    'kunde.nachname': data.kunde?.nachname || '',
    'kunde.firma': data.kunde?.firma || '',
    'kunde.strasse': data.kunde?.strasse || '',
    'kunde.plz': data.kunde?.plz || '',
    'kunde.ort': data.kunde?.ort || '',
    'kunde.land': data.kunde?.land || 'Deutschland',
    'kunde.email': data.kunde?.email || '',
    'kunde.telefon': data.kunde?.telefon || '',
    'kunde.geburtsdatum': data.kunde?.geburtsdatum || '',
    'kunde.kundennummer': data.kunde?.kundennummer || '',

    // Gerät
    'geraet.bezeichnung': data.geraet?.bezeichnung || '',
    'geraet.modell': data.geraet?.modell || data.geraet?.bezeichnung || '',
    'geraet.menge': String(data.geraet?.menge ?? 1),
    'geraet.zustand': data.geraet?.zustand || 'Neu / unbenutzt',
    'geraet.garantie': data.geraet?.garantie || '2 Jahre',

    // Vertrag
    'vertrag.nummer': data.vertrag?.nummer || '',
    'vertrag.datum': data.vertrag?.datum || new Date().toLocaleDateString('de-DE'),
    'vertrag.gesamtbetrag': data.vertrag?.gesamtbetrag || '0,00 €',
    'vertrag.mwst_satz': data.vertrag?.mwst_satz || '19',
    'vertrag.anzahlung': data.vertrag?.anzahlung || '0,00 €',
    'vertrag.anzahlung_faellig': data.vertrag?.anzahlung_faellig || 'sofort nach Vertragsschluss',
    'vertrag.restbetrag': data.vertrag?.restbetrag || '0,00 €',
    'vertrag.ratenanzahl': String(data.vertrag?.ratenanzahl ?? 12),
    'vertrag.ratenbetrag': data.vertrag?.ratenbetrag || '0,00 €',
    'vertrag.erste_rate': data.vertrag?.erste_rate || 'zum 1. des Folgemonats',
    'vertrag.abschlussrate': data.vertrag?.abschlussrate || data.vertrag?.ratenbetrag || '0,00 €',

    // Bürge
    'buerge.vorname': data.buerge?.vorname || '',
    'buerge.nachname': data.buerge?.nachname || '',
    'buerge.adresse': data.buerge?.adresse || '',
    'buerge.geburtsdatum': data.buerge?.geburtsdatum || '',
    'buerge.telefon': data.buerge?.telefon || '',
    'buerge.email': data.buerge?.email || '',

    // Firma
    'firma.name': data.firma?.name || 'DOC Laser GmbH',
    'firma.adresse': data.firma?.adresse || 'Auf dem Sand 34, 40721 Hilden',
    'firma.iban': data.firma?.iban || 'DE31 3004 0000 0106 7180 00',
    'firma.bic': data.firma?.bic || 'COBADEFFXXX',
    'firma.email': data.firma?.email || 'info@doclaser.de'
  };

  for (const [key, value] of Object.entries(flatMap)) {
    const regex = new RegExp(`{{\\s*${key}\\s*}}`, 'gi');
    result = result.replace(regex, value);
  }

  return result;
}

// GET all modules
router.get('/', async (req, res) => {
  try {
    const { contract_type, section } = req.query;
    const where: any = {};
    if (contract_type) where.contract_type = String(contract_type);
    if (section) where.section = String(section);

    const modules = await prisma.contractTemplateModule.findMany({
      where,
      orderBy: [
        { section: 'asc' },
        { sort_order: 'asc' }
      ],
      include: {
        _count: {
          select: { versions: true }
        }
      }
    });

    res.json(modules);
  } catch (error) {
    console.error('Error fetching contract modules:', error);
    res.status(500).json({ error: 'Failed to fetch contract modules' });
  }
});

// GET single module with version history
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const moduleItem = await prisma.contractTemplateModule.findUnique({
      where: { id },
      include: {
        versions: {
          orderBy: { createdAt: 'desc' },
          take: 50
        }
      }
    });

    if (!moduleItem) {
      return res.status(404).json({ error: 'Module not found' });
    }

    res.json(moduleItem);
  } catch (error) {
    console.error('Error fetching module:', error);
    res.status(500).json({ error: 'Failed to fetch module' });
  }
});

// UPDATE module (Creates new version)
router.put('/:id', async (req: any, res) => {
  try {
    const { id } = req.params;
    const { title, content, is_active, sort_order, comment } = req.body;
    const userName = req.user?.name || req.user?.email || 'Administrator';

    const existing = await prisma.contractTemplateModule.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: 'Module not found' });
    }

    const contentChanged = content !== undefined && content !== existing.content;
    const nextVersion = contentChanged ? existing.version + 1 : existing.version;

    const updated = await prisma.$transaction(async (tx) => {
      if (contentChanged) {
        // Record version
        await tx.contractTemplateModuleVersion.create({
          data: {
            module_id: id,
            version: nextVersion,
            content: content,
            changed_by: userName,
            comment: comment || `Version ${nextVersion} aktualisiert`
          }
        });
      }

      return tx.contractTemplateModule.update({
        where: { id },
        data: {
          title: title !== undefined ? title : existing.title,
          content: content !== undefined ? content : existing.content,
          is_active: is_active !== undefined ? is_active : existing.is_active,
          sort_order: sort_order !== undefined ? sort_order : existing.sort_order,
          version: nextVersion,
          updated_by: userName
        },
        include: {
          versions: {
            orderBy: { createdAt: 'desc' },
            take: 20
          }
        }
      });
    });

    res.json(updated);
  } catch (error) {
    console.error('Error updating module:', error);
    res.status(500).json({ error: 'Failed to update module' });
  }
});

// RESET module to default template content
router.post('/:id/reset', async (req: any, res) => {
  try {
    const { id } = req.params;
    const userName = req.user?.name || req.user?.email || 'Administrator';

    const existing = await prisma.contractTemplateModule.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: 'Module not found' });
    }

    const nextVersion = existing.version + 1;

    const updated = await prisma.$transaction(async (tx) => {
      await tx.contractTemplateModuleVersion.create({
        data: {
          module_id: id,
          version: nextVersion,
          content: existing.default_content,
          changed_by: userName,
          comment: 'Auf Standard-Vorlage zurückgesetzt'
        }
      });

      return tx.contractTemplateModule.update({
        where: { id },
        data: {
          content: existing.default_content,
          version: nextVersion,
          updated_by: userName
        },
        include: {
          versions: {
            orderBy: { createdAt: 'desc' },
            take: 20
          }
        }
      });
    });

    res.json(updated);
  } catch (error) {
    console.error('Error resetting module:', error);
    res.status(500).json({ error: 'Failed to reset module' });
  }
});

// TOGGLE active state
router.post('/:id/toggle', async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await prisma.contractTemplateModule.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: 'Module not found' });
    }

    const updated = await prisma.contractTemplateModule.update({
      where: { id },
      data: { is_active: !existing.is_active }
    });

    res.json(updated);
  } catch (error) {
    console.error('Error toggling module:', error);
    res.status(500).json({ error: 'Failed to toggle module' });
  }
});

// PREVIEW rendered contract with placeholders resolved
router.post('/preview', async (req, res) => {
  try {
    const { contract_type = 'Ratenkaufvertrag', placeholder_data = {} } = req.body;

    let modules = await prisma.contractTemplateModule.findMany({
      where: {
        contract_type,
        is_active: true
      },
      orderBy: [
        { section: 'asc' },
        { sort_order: 'asc' }
      ]
    });

    if (modules.length === 0 && contract_type !== 'Ratenkaufvertrag') {
      modules = await prisma.contractTemplateModule.findMany({
        where: {
          contract_type: 'Ratenkaufvertrag',
          is_active: true
        },
        orderBy: [
          { section: 'asc' },
          { sort_order: 'asc' }
        ]
      });
    }

    const renderedModules = modules.map(m => {
      const rendered = replacePlaceholders(m.content, placeholder_data);
      // Find any unresolved {{...}} tags
      const unresolved = rendered.match(/{{\s*[\w\.]+\s*}}/g) || [];
      return {
        ...m,
        rendered_content: rendered,
        unresolved_placeholders: Array.from(new Set(unresolved))
      };
    });

    // Group by section
    const sections: Record<string, typeof renderedModules> = {};
    for (const m of renderedModules) {
      if (!sections[m.section]) sections[m.section] = [];
      sections[m.section].push(m);
    }

    res.json({
      contract_type,
      modules: renderedModules,
      sections
    });
  } catch (error) {
    console.error('Error generating preview:', error);
    res.status(500).json({ error: 'Failed to generate preview' });
  }
});

export default router;
