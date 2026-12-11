import { Router } from 'express';
import { prisma } from '../index';
import { getTenantId, getTenantFilter } from '../utils/tenant';

const router = Router();

interface EcbRateCache {
  rate: number;
  date: string;
  source: string;
  fetchedAt: number;
}

let ecbRateCache: EcbRateCache | null = null;
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

async function fetchEcbUsdRate(): Promise<{ rate: number; date: string; source: string }> {
  if (ecbRateCache && Date.now() - ecbRateCache.fetchedAt < CACHE_TTL_MS) {
    return { rate: ecbRateCache.rate, date: ecbRateCache.date, source: ecbRateCache.source };
  }

  // 1. Primary: Frankfurter API (direct ECB reference rates)
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch('https://api.frankfurter.app/latest?from=EUR&to=USD', { signal: controller.signal });
    clearTimeout(timeout);
    if (res.ok) {
      const data: any = await res.json();
      const usd = Number(data?.rates?.USD);
      if (usd > 0) {
        const result = { rate: usd, date: String(data.date || new Date().toISOString().slice(0, 10)), source: 'EZB' };
        ecbRateCache = { ...result, fetchedAt: Date.now() };
        return result;
      }
    }
  } catch (err) {
    console.warn('Frankfurter ECB fetch failed, trying ECB XML:', (err as Error).message);
  }

  // 2. Secondary: Direct ECB daily XML feed
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch('https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml', { signal: controller.signal });
    clearTimeout(timeout);
    if (res.ok) {
      const xml = await res.text();
      const rateMatch = xml.match(/currency=['"]USD['"][^>]*rate=['"]([0-9.]+)['"]/i);
      const dateMatch = xml.match(/time=['"]([0-9]{4}-[0-9]{2}-[0-9]{2})['"]/i);
      if (rateMatch && Number(rateMatch[1]) > 0) {
        const result = {
          rate: Number(rateMatch[1]),
          date: dateMatch ? dateMatch[1] : new Date().toISOString().slice(0, 10),
          source: 'EZB'
        };
        ecbRateCache = { ...result, fetchedAt: Date.now() };
        return result;
      }
    }
  } catch (err) {
    console.warn('ECB XML fetch failed, trying exchangerate-api fallback:', (err as Error).message);
  }

  // 3. Tertiary fallback: exchangerate-api
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch('https://api.exchangerate-api.com/v4/latest/EUR', { signal: controller.signal });
    clearTimeout(timeout);
    if (res.ok) {
      const data: any = await res.json();
      const usd = Number(data?.rates?.USD);
      if (usd > 0) {
        const result = { rate: usd, date: String(data.date || new Date().toISOString().slice(0, 10)), source: 'Referenzkurs' };
        ecbRateCache = { ...result, fetchedAt: Date.now() };
        return result;
      }
    }
  } catch (err) {
    console.warn('All exchange rate fetches failed:', (err as Error).message);
  }

  throw new Error('EZB-Referenzkurs konnte aktuell nicht abgerufen werden.');
}

// Compute exact unrounded totals (matching frontend calculation engine)
function computeSummary(params: {
  ek_usd: number;
  exchange_rate: number;
  currency_buffer_pct: number;
  freight_eur: number;
  customs_rate_pct: number;
  other_costs_eur: number;
  target_margin_pct: number;
  vat_rate_pct: number;
  is_multi_device?: boolean;
  items_json?: string | null;
}) {
  const {
    ek_usd,
    exchange_rate,
    currency_buffer_pct,
    freight_eur,
    customs_rate_pct,
    other_costs_eur,
    target_margin_pct,
    vat_rate_pct,
    is_multi_device,
    items_json
  } = params;

  if (is_multi_device && items_json) {
    try {
      const parsed = JSON.parse(items_json);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const totalGoodsUsd = parsed.reduce((acc: number, it: any) => {
          const qty = Number(it.quantity) || 1;
          const unitUsd = Number(it.ek_usd) || 0;
          return acc + qty * unitUsd;
        }, 0);

        if (totalGoodsUsd > 0) {
          let sumEinstand = 0;
          let sumVkNetto = 0;
          let sumVkBrutto = 0;

          for (const it of parsed) {
            const qty = Math.max(1, Number(it.quantity) || 1);
            const unitUsd = Number(it.ek_usd) || 0;
            const posUsd = qty * unitUsd;
            const share = posUsd / totalGoodsUsd;
            const posFreight = freight_eur * share;
            const posOther = other_costs_eur * share;
            const itemCustoms = it.customs_rate_pct !== undefined && it.customs_rate_pct !== null && it.customs_rate_pct !== ''
              ? Number(it.customs_rate_pct)
              : customs_rate_pct;
            const itemMargin = it.target_margin_pct !== undefined && it.target_margin_pct !== null && it.target_margin_pct !== ''
              ? Number(it.target_margin_pct)
              : target_margin_pct;

            const geraetEur = posUsd / exchange_rate;
            const geraetMitPuffer = geraetEur * (1 + currency_buffer_pct / 100);
            const zollEur = (geraetMitPuffer + posFreight) * itemCustoms / 100;
            const einstand = geraetMitPuffer + posFreight + zollEur + posOther;
            const vkNetto = einstand / (1 - itemMargin / 100);
            const vkBrutto = vkNetto * (1 + vat_rate_pct / 100);

            sumEinstand += einstand;
            sumVkNetto += vkNetto;
            sumVkBrutto += vkBrutto;
          }

          return {
            einstand_eur: sumEinstand,
            vk_netto_eur: sumVkNetto,
            vk_brutto_eur: sumVkBrutto,
            rohertrag_eur: sumVkNetto - sumEinstand
          };
        }
      }
    } catch {
      // fall through to single device calculation
    }
  }

  const geraetEur = ek_usd / exchange_rate;
  const geraetMitPuffer = geraetEur * (1 + currency_buffer_pct / 100);
  const zollEur = (geraetMitPuffer + freight_eur) * customs_rate_pct / 100;
  const einstand = geraetMitPuffer + freight_eur + zollEur + other_costs_eur;
  const vkNetto = einstand / (1 - target_margin_pct / 100);
  const vkBrutto = vkNetto * (1 + vat_rate_pct / 100);
  const rohertrag = vkNetto - einstand;

  return {
    einstand_eur: einstand,
    vk_netto_eur: vkNetto,
    vk_brutto_eur: vkBrutto,
    rohertrag_eur: rohertrag
  };
}

// GET /api/import-vk-calculations/ecb-rate
router.get('/ecb-rate', async (_req, res) => {
  try {
    const result = await fetchEcbUsdRate();
    res.json(result);
  } catch (error: any) {
    res.status(503).json({ error: error.message || 'EZB-Kurs nicht verfügbar' });
  }
});

// GET /api/import-vk-calculations
router.get('/', async (req, res) => {
  try {
    const tenantId = getTenantId(req);
    const list = await prisma.importVkCalculation.findMany({
      where: getTenantFilter(tenantId),
      include: {
        product: { select: { id: true, name: true, sku: true, price: true } },
        manufacturer: { select: { id: true, name: true } },
        quote: {
          select: {
            id: true,
            quote_number: true,
            totalAmount: true,
            customer: { select: { id: true, company_name: true, contact_person: true } }
          }
        }
      },
      orderBy: [{ calc_date: 'desc' }, { createdAt: 'desc' }]
    });
    res.json(list);
  } catch (error) {
    console.error('Error fetching import VK calculations:', error);
    res.status(500).json({ error: 'Fehler beim Laden der VK-Kalkulationen.' });
  }
});

// GET /api/import-vk-calculations/:id
router.get('/:id', async (req, res) => {
  try {
    const item = await prisma.importVkCalculation.findUnique({
      where: { id: req.params.id },
      include: {
        product: { select: { id: true, name: true, sku: true, price: true } },
        manufacturer: { select: { id: true, name: true } },
        quote: {
          select: {
            id: true,
            quote_number: true,
            totalAmount: true,
            customer: { select: { id: true, company_name: true, contact_person: true } }
          }
        }
      }
    });
    if (!item) return res.status(404).json({ error: 'Kalkulation nicht gefunden.' });
    res.json(item);
  } catch (error) {
    console.error('Error fetching import VK calculation:', error);
    res.status(500).json({ error: 'Fehler beim Laden der VK-Kalkulation.' });
  }
});

// POST /api/import-vk-calculations
router.post('/', async (req, res) => {
  try {
    const tenantId = getTenantId(req);
    const body = req.body;

    const ek_usd = Number(body.ek_usd);
    const exchange_rate = Number(body.exchange_rate);
    const currency_buffer_pct = body.currency_buffer_pct !== undefined && body.currency_buffer_pct !== '' ? Number(body.currency_buffer_pct) : 3;
    const freight_eur = body.freight_eur !== undefined && body.freight_eur !== '' ? Number(body.freight_eur) : 0;
    const customs_rate_pct = body.customs_rate_pct !== undefined && body.customs_rate_pct !== '' ? Number(body.customs_rate_pct) : 0;
    const other_costs_eur = body.other_costs_eur !== undefined && body.other_costs_eur !== '' ? Number(body.other_costs_eur) : 0;
    const target_margin_pct = body.target_margin_pct !== undefined && body.target_margin_pct !== '' ? Number(body.target_margin_pct) : 40;
    const vat_rate_pct = body.vat_rate_pct !== undefined && body.vat_rate_pct !== '' ? Number(body.vat_rate_pct) : 19;
    const offered_vk_net_eur = body.offered_vk_net_eur !== undefined && body.offered_vk_net_eur !== null && body.offered_vk_net_eur !== ''
      ? Number(body.offered_vk_net_eur)
      : null;

    const is_multi_device = Boolean(body.is_multi_device);
    const items_json = body.items_json
      ? (typeof body.items_json === 'string' ? body.items_json : JSON.stringify(body.items_json))
      : null;

    if (!Number.isFinite(ek_usd) || ek_usd <= 0) {
      return res.status(400).json({ error: 'Einkaufspreis in USD muss größer als 0 sein.' });
    }
    if (!Number.isFinite(exchange_rate) || exchange_rate <= 0) {
      return res.status(400).json({ error: 'Wechselkurs muss größer als 0 sein.' });
    }
    if (!Number.isFinite(target_margin_pct) || target_margin_pct < 0 || target_margin_pct >= 100) {
      return res.status(400).json({ error: 'Wunschmarge muss zwischen 0 % und 99 % liegen.' });
    }
    if (offered_vk_net_eur !== null && (!Number.isFinite(offered_vk_net_eur) || offered_vk_net_eur <= 0)) {
      return res.status(400).json({ error: 'Angebotener Verkaufspreis muss größer als 0 sein.' });
    }

    const summary = computeSummary({
      ek_usd,
      exchange_rate,
      currency_buffer_pct,
      freight_eur,
      customs_rate_pct,
      other_costs_eur,
      target_margin_pct,
      vat_rate_pct,
      is_multi_device,
      items_json
    });

    const created = await prisma.importVkCalculation.create({
      data: {
        name: body.name || null,
        calc_date: body.calc_date ? new Date(body.calc_date) : new Date(),
        product_id: body.product_id || null,
        manufacturer_id: body.manufacturer_id || null,
        quote_id: body.quote_id || null,
        ek_usd,
        exchange_rate,
        exchange_rate_source: body.exchange_rate_source || 'Manuell',
        currency_buffer_pct,
        freight_eur,
        customs_rate_pct,
        other_costs_eur,
        target_margin_pct,
        offered_vk_net_eur,
        vat_rate_pct,
        is_multi_device,
        items_json,
        ...summary,
        notes: body.notes || null,
        tenant_id: body.tenant_id || tenantId
      },
      include: {
        product: { select: { id: true, name: true, sku: true, price: true } },
        manufacturer: { select: { id: true, name: true } },
        quote: {
          select: {
            id: true,
            quote_number: true,
            totalAmount: true,
            customer: { select: { id: true, company_name: true, contact_person: true } }
          }
        }
      }
    });

    res.status(201).json(created);
  } catch (error) {
    console.error('Error creating import VK calculation:', error);
    res.status(500).json({ error: 'Fehler beim Speichern der VK-Kalkulation.' });
  }
});

// PUT /api/import-vk-calculations/:id
router.put('/:id', async (req, res) => {
  try {
    const existing = await prisma.importVkCalculation.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ error: 'Kalkulation nicht gefunden.' });

    const body = req.body;
    const ek_usd = body.ek_usd !== undefined ? Number(body.ek_usd) : existing.ek_usd;
    const exchange_rate = body.exchange_rate !== undefined ? Number(body.exchange_rate) : existing.exchange_rate;
    const currency_buffer_pct = body.currency_buffer_pct !== undefined ? Number(body.currency_buffer_pct) : existing.currency_buffer_pct;
    const freight_eur = body.freight_eur !== undefined ? Number(body.freight_eur) : existing.freight_eur;
    const customs_rate_pct = body.customs_rate_pct !== undefined ? Number(body.customs_rate_pct) : existing.customs_rate_pct;
    const other_costs_eur = body.other_costs_eur !== undefined ? Number(body.other_costs_eur) : existing.other_costs_eur;
    const target_margin_pct = body.target_margin_pct !== undefined ? Number(body.target_margin_pct) : existing.target_margin_pct;
    const vat_rate_pct = body.vat_rate_pct !== undefined ? Number(body.vat_rate_pct) : existing.vat_rate_pct;
    const offered_vk_net_eur = body.offered_vk_net_eur !== undefined
      ? (body.offered_vk_net_eur === null || body.offered_vk_net_eur === '' ? null : Number(body.offered_vk_net_eur))
      : existing.offered_vk_net_eur;

    const is_multi_device = body.is_multi_device !== undefined ? Boolean(body.is_multi_device) : existing.is_multi_device;
    const items_json = body.items_json !== undefined
      ? (body.items_json ? (typeof body.items_json === 'string' ? body.items_json : JSON.stringify(body.items_json)) : null)
      : existing.items_json;

    if (!Number.isFinite(ek_usd) || ek_usd <= 0) {
      return res.status(400).json({ error: 'Einkaufspreis in USD muss größer als 0 sein.' });
    }
    if (!Number.isFinite(exchange_rate) || exchange_rate <= 0) {
      return res.status(400).json({ error: 'Wechselkurs muss größer als 0 sein.' });
    }
    if (!Number.isFinite(target_margin_pct) || target_margin_pct < 0 || target_margin_pct >= 100) {
      return res.status(400).json({ error: 'Wunschmarge muss zwischen 0 % und 99 % liegen.' });
    }
    if (offered_vk_net_eur !== null && (!Number.isFinite(offered_vk_net_eur) || offered_vk_net_eur <= 0)) {
      return res.status(400).json({ error: 'Angebotener Verkaufspreis muss größer als 0 sein.' });
    }

    const summary = computeSummary({
      ek_usd,
      exchange_rate,
      currency_buffer_pct,
      freight_eur,
      customs_rate_pct,
      other_costs_eur,
      target_margin_pct,
      vat_rate_pct,
      is_multi_device,
      items_json
    });

    const updated = await prisma.importVkCalculation.update({
      where: { id: req.params.id },
      data: {
        name: body.name !== undefined ? (body.name || null) : undefined,
        calc_date: body.calc_date ? new Date(body.calc_date) : undefined,
        product_id: body.product_id !== undefined ? (body.product_id || null) : undefined,
        manufacturer_id: body.manufacturer_id !== undefined ? (body.manufacturer_id || null) : undefined,
        quote_id: body.quote_id !== undefined ? (body.quote_id || null) : undefined,
        ek_usd,
        exchange_rate,
        exchange_rate_source: body.exchange_rate_source !== undefined ? body.exchange_rate_source : undefined,
        currency_buffer_pct,
        freight_eur,
        customs_rate_pct,
        other_costs_eur,
        target_margin_pct,
        offered_vk_net_eur,
        vat_rate_pct,
        is_multi_device,
        items_json,
        ...summary,
        notes: body.notes !== undefined ? (body.notes || null) : undefined
      },
      include: {
        product: { select: { id: true, name: true, sku: true, price: true } },
        manufacturer: { select: { id: true, name: true } },
        quote: {
          select: {
            id: true,
            quote_number: true,
            totalAmount: true,
            customer: { select: { id: true, company_name: true, contact_person: true } }
          }
        }
      }
    });

    res.json(updated);
  } catch (error) {
    console.error('Error updating import VK calculation:', error);
    res.status(500).json({ error: 'Fehler beim Aktualisieren der VK-Kalkulation.' });
  }
});

// DELETE /api/import-vk-calculations/:id
router.delete('/:id', async (req, res) => {
  try {
    await prisma.importVkCalculation.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting import VK calculation:', error);
    res.status(500).json({ error: 'Fehler beim Löschen der VK-Kalkulation.' });
  }
});

export default router;
