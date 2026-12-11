import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  Calculator,
  RefreshCw,
  Save,
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Settings as SettingsIcon,
  Layers,
  Box,
  Search,
  Copy,
  FolderOpen,
  Info
} from 'lucide-react';
import {
  parseGermanNumber,
  formatEur,
  formatUsd,
  formatPct,
  formatRate,
  formatNumberDe,
  calculateImportVk,
  calculateMultiDeviceImportVk,
  type AmpelThresholds,
  type MultiDeviceItemInput
} from '../utils/importVkCalc';

interface Product {
  id: string;
  name: string;
  sku: string;
  price: number;
  cost?: number;
}

interface Manufacturer {
  id: string;
  name: string;
}

interface Quote {
  id: string;
  quote_number: string;
  totalAmount: number;
  customer?: {
    id: string;
    company_name?: string | null;
    contact_person?: string | null;
  } | null;
}

interface SavedCalculation {
  id: string;
  name?: string | null;
  calc_date: string;
  product_id?: string | null;
  product?: { id: string; name: string; sku: string; price: number } | null;
  manufacturer_id?: string | null;
  manufacturer?: { id: string; name: string } | null;
  quote_id?: string | null;
  quote?: {
    id: string;
    quote_number: string;
    totalAmount: number;
    customer?: { id: string; company_name?: string | null; contact_person?: string | null } | null;
  } | null;
  ek_usd: number;
  exchange_rate: number;
  exchange_rate_source?: string | null;
  currency_buffer_pct: number;
  freight_eur: number;
  customs_rate_pct: number;
  other_costs_eur: number;
  target_margin_pct: number;
  offered_vk_net_eur?: number | null;
  vat_rate_pct: number;
  is_multi_device: boolean;
  items_json?: string | null;
  einstand_eur: number;
  vk_netto_eur: number;
  vk_brutto_eur: number;
  rohertrag_eur: number;
  notes?: string | null;
  createdAt: string;
}

function makeEmptyMultiItem(index: number): MultiDeviceItemInput {
  return {
    id: `pos-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    productId: '',
    name: `Gerät ${index}`,
    quantity: '1',
    ekUsd: '',
    customsRatePct: '',
    targetMarginPct: '',
    offeredVkNetEur: ''
  };
}

const ImportVkCalculation = () => {
  const navigate = useNavigate();

  // Reference data
  const [products, setProducts] = useState<Product[]>([]);
  const [manufacturers, setManufacturers] = useState<Manufacturer[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [savedCalculations, setSavedCalculations] = useState<SavedCalculation[]>([]);
  const [loadingSaved, setLoadingSaved] = useState(true);

  // Configurable traffic light thresholds from Settings
  const [thresholds, setThresholds] = useState<AmpelThresholds>({ greenMin: 40, yellowMin: 35 });

  // ECB rate status
  const [ecbLoading, setEcbLoading] = useState(false);
  const [ecbInfo, setEcbInfo] = useState<{ rate: number; date: string; source: string } | null>(null);
  const [ecbError, setEcbError] = useState<string | null>(null);

  // Active editing ID (null = new)
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Metadata & Links
  const [calcName, setCalcName] = useState('');
  const [calcDate, setCalcDate] = useState(new Date().toISOString().slice(0, 10));
  const [productId, setProductId] = useState('');
  const [manufacturerId, setManufacturerId] = useState('');
  const [quoteId, setQuoteId] = useState('');
  const [notes, setNotes] = useState('');

  // Mode: Single vs Multi-device shipment
  const [isMultiDevice, setIsMultiDevice] = useState(false);

  // Core inputs as strings (German number inputs)
  const [ekUsdStr, setEkUsdStr] = useState('');
  const [exchangeRateStr, setExchangeRateStr] = useState('1,0845');
  const [exchangeRateSource, setExchangeRateSource] = useState('Standard');
  const [currencyBufferStr, setCurrencyBufferStr] = useState('3');
  const [freightEurStr, setFreightEurStr] = useState('0');
  const [customsRateStr, setCustomsRateStr] = useState('0');
  const [otherCostsEurStr, setOtherCostsEurStr] = useState('0');
  const [targetMarginStr, setTargetMarginStr] = useState('40');
  const [offeredVkNetStr, setOfferedVkNetStr] = useState('');
  const [vatRateStr, setVatRateStr] = useState('19');

  // Multi-device positions
  const [multiItems, setMultiItems] = useState<MultiDeviceItemInput[]>([makeEmptyMultiItem(1)]);

  // History search
  const [historySearch, setHistorySearch] = useState('');

  const fetchEcbRate = async (applyToInput: boolean) => {
    setEcbLoading(true);
    setEcbError(null);
    try {
      const { data } = await axios.get('/api/import-vk-calculations/ecb-rate');
      if (data && Number(data.rate) > 0) {
        setEcbInfo({ rate: Number(data.rate), date: data.date, source: data.source || 'EZB' });
        if (applyToInput) {
          setExchangeRateStr(formatRate(Number(data.rate)));
          setExchangeRateSource(`${data.source || 'EZB'} (${data.date})`);
        }
      }
    } catch (err: any) {
      setEcbError(err?.response?.data?.error || 'EZB-Kurs derzeit nicht abrufbar');
    } finally {
      setEcbLoading(false);
    }
  };

  const fetchAllData = async () => {
    setLoadingSaved(true);
    try {
      const [prodRes, manRes, quoteRes, settingsRes, calcRes] = await Promise.all([
        axios.get('/api/products'),
        axios.get('/api/manufacturers'),
        axios.get('/api/quotes'),
        axios.get('/api/settings'),
        axios.get('/api/import-vk-calculations')
      ]);
      setProducts(
        (prodRes.data || []).sort((a: Product, b: Product) =>
          (a.name || '').localeCompare(b.name || '', 'de', { sensitivity: 'base' })
        )
      );
      setManufacturers(manRes.data || []);
      setQuotes(quoteRes.data || []);
      setSavedCalculations(calcRes.data || []);

      const s = settingsRes.data || {};
      const gMin = parseGermanNumber(String(s.vk_margin_green_min ?? '40'), false);
      const yMin = parseGermanNumber(String(s.vk_margin_yellow_min ?? '35'), false);
      setThresholds({
        greenMin: gMin !== null && gMin > 0 && gMin < 100 ? gMin : 40,
        yellowMin: yMin !== null && yMin >= 0 && yMin < (gMin ?? 40) ? yMin : 35
      });
    } catch (err) {
      console.error('Error loading VK calculation dependencies:', err);
    } finally {
      setLoadingSaved(false);
    }
  };

  useEffect(() => {
    fetchAllData();
    fetchEcbRate(true);
  }, []);

  // Validation of every single input field (strict — invalid fields are flagged instead of silently miscalculating)
  const validation = useMemo(() => {
    const errors: Record<string, string> = {};

    const ekUsd = parseGermanNumber(ekUsdStr, true);
    if (!isMultiDevice) {
      if (!ekUsdStr.trim()) {
        errors.ekUsd = 'Pflichtfeld (> 0 USD)';
      } else if (ekUsd === null || ekUsd <= 0) {
        errors.ekUsd = 'Ungültiger Betrag (muss > 0 sein)';
      }
    }

    const exchangeRate = parseGermanNumber(exchangeRateStr, false);
    if (!exchangeRateStr.trim()) {
      errors.exchangeRate = 'Pflichtfeld (> 0)';
    } else if (exchangeRate === null || exchangeRate <= 0) {
      errors.exchangeRate = 'Ungültiger Kurs (muss > 0 sein)';
    }

    const currencyBuffer = parseGermanNumber(currencyBufferStr, false);
    if (currencyBuffer === null || currencyBuffer < 0 || currencyBuffer > 100) {
      errors.currencyBuffer = 'Ungültig (0 bis 100 %)';
    }

    const freightEur = parseGermanNumber(freightEurStr, true);
    if (freightEur === null || freightEur < 0) {
      errors.freightEur = 'Ungültiger Betrag (≥ 0 €)';
    }

    const customsRate = parseGermanNumber(customsRateStr, false);
    if (customsRate === null || customsRate < 0 || customsRate >= 100) {
      errors.customsRate = 'Ungültig (0 bis < 100 %)';
    }

    const otherCostsEur = parseGermanNumber(otherCostsEurStr, true);
    if (otherCostsEur === null || otherCostsEur < 0) {
      errors.otherCostsEur = 'Ungültiger Betrag (≥ 0 €)';
    }

    const targetMargin = parseGermanNumber(targetMarginStr, false);
    if (!targetMarginStr.trim()) {
      errors.targetMargin = 'Pflichtfeld (0 bis 99 %)';
    } else if (targetMargin === null || targetMargin < 0 || targetMargin > 99) {
      errors.targetMargin = 'Erlaubt: 0 bis 99 % (Marge ≥ 100 % nicht möglich)';
    }

    let offeredVkNet: number | null = null;
    if (offeredVkNetStr.trim() !== '') {
      const parsedOffer = parseGermanNumber(offeredVkNetStr, true);
      if (parsedOffer === null || parsedOffer <= 0) {
        errors.offeredVkNet = 'Ungültiger Betrag (muss > 0 € sein)';
      } else {
        offeredVkNet = parsedOffer;
      }
    }

    const vatRate = parseGermanNumber(vatRateStr, false);
    if (vatRate === null || vatRate < 0 || vatRate > 100) {
      errors.vatRate = 'Ungültig (0 bis 100 %)';
    }

    // Multi-device item validation
    const itemErrors: Record<string, Record<string, string>> = {};
    const parsedMultiItems: Array<{
      id: string;
      name: string;
      productId?: string;
      quantity: number;
      unitEkUsd: number;
      customsRatePct?: number | null;
      targetMarginPct?: number | null;
      offeredVkNetEur?: number | null;
    }> = [];

    if (isMultiDevice) {
      if (multiItems.length === 0) {
        errors.multiItems = 'Mindestens eine Position erforderlich';
      }
      multiItems.forEach(item => {
        const ie: Record<string, string> = {};
        const qty = parseGermanNumber(item.quantity, false);
        if (qty === null || !Number.isInteger(qty) || qty < 1) {
          ie.quantity = 'Ganzzahl ≥ 1';
        }
        const unitEk = parseGermanNumber(item.ekUsd, true);
        if (!item.ekUsd.trim() || unitEk === null || unitEk <= 0) {
          ie.ekUsd = '> 0 USD';
        }
        let itemCustoms: number | null = null;
        if (item.customsRatePct.trim() !== '') {
          const c = parseGermanNumber(item.customsRatePct, false);
          if (c === null || c < 0 || c >= 100) {
            ie.customsRatePct = '0–99,99 %';
          } else {
            itemCustoms = c;
          }
        }
        let itemMargin: number | null = null;
        if (item.targetMarginPct.trim() !== '') {
          const m = parseGermanNumber(item.targetMarginPct, false);
          if (m === null || m < 0 || m > 99) {
            ie.targetMarginPct = '0–99 %';
          } else {
            itemMargin = m;
          }
        }
        let itemOffer: number | null = null;
        if (item.offeredVkNetEur.trim() !== '') {
          const o = parseGermanNumber(item.offeredVkNetEur, true);
          if (o === null || o <= 0) {
            ie.offeredVkNetEur = '> 0 €';
          } else {
            itemOffer = o;
          }
        }

        if (Object.keys(ie).length > 0) {
          itemErrors[item.id] = ie;
        } else {
          parsedMultiItems.push({
            id: item.id,
            name: item.name.trim() || 'Gerät',
            productId: item.productId || undefined,
            quantity: qty!,
            unitEkUsd: unitEk!,
            customsRatePct: itemCustoms,
            targetMarginPct: itemMargin,
            offeredVkNetEur: itemOffer
          });
        }
      });
    }

    const hasErrors = Object.keys(errors).length > 0 || Object.keys(itemErrors).length > 0;

    return {
      errors,
      itemErrors,
      hasErrors,
      values: {
        ekUsd,
        exchangeRate,
        currencyBuffer,
        freightEur,
        customsRate,
        otherCostsEur,
        targetMargin,
        offeredVkNet,
        vatRate,
        parsedMultiItems
      }
    };
  }, [
    ekUsdStr,
    exchangeRateStr,
    currencyBufferStr,
    freightEurStr,
    customsRateStr,
    otherCostsEurStr,
    targetMarginStr,
    offeredVkNetStr,
    vatRateStr,
    isMultiDevice,
    multiItems
  ]);

  // Live single-device calculation (unrounded internally)
  const singleResult = useMemo(() => {
    if (isMultiDevice || validation.hasErrors) return null;
    const v = validation.values;
    if (
      v.ekUsd === null ||
      v.exchangeRate === null ||
      v.currencyBuffer === null ||
      v.freightEur === null ||
      v.customsRate === null ||
      v.otherCostsEur === null ||
      v.targetMargin === null ||
      v.vatRate === null
    ) {
      return null;
    }
    return calculateImportVk(
      {
        ekUsd: v.ekUsd,
        exchangeRate: v.exchangeRate,
        currencyBufferPct: v.currencyBuffer,
        freightEur: v.freightEur,
        customsRatePct: v.customsRate,
        otherCostsEur: v.otherCostsEur,
        targetMarginPct: v.targetMargin,
        offeredVkNetEur: v.offeredVkNet,
        vatRatePct: v.vatRate
      },
      thresholds
    );
  }, [isMultiDevice, validation, thresholds]);

  // Live multi-device calculation
  const multiResult = useMemo(() => {
    if (!isMultiDevice || validation.hasErrors) return null;
    const v = validation.values;
    if (
      v.exchangeRate === null ||
      v.currencyBuffer === null ||
      v.freightEur === null ||
      v.customsRate === null ||
      v.otherCostsEur === null ||
      v.targetMargin === null ||
      v.vatRate === null
    ) {
      return null;
    }
    return calculateMultiDeviceImportVk(
      {
        exchangeRate: v.exchangeRate,
        currencyBufferPct: v.currencyBuffer,
        totalFreightEur: v.freightEur,
        globalCustomsRatePct: v.customsRate,
        totalOtherCostsEur: v.otherCostsEur,
        globalTargetMarginPct: v.targetMargin,
        vatRatePct: v.vatRate,
        items: v.parsedMultiItems
      },
      thresholds
    );
  }, [isMultiDevice, validation, thresholds]);

  const handleToggleMode = (nextMulti: boolean) => {
    if (nextMulti === isMultiDevice) return;
    if (nextMulti) {
      // Carry over current single device into position 1 if empty
      const selectedProd = products.find(p => p.id === productId);
      setMultiItems(prev => {
        if (prev.length === 1 && !prev[0].ekUsd.trim() && ekUsdStr.trim()) {
          return [
            {
              ...prev[0],
              productId: productId || '',
              name: selectedProd ? selectedProd.name : (calcName.trim() || 'Gerät 1'),
              ekUsd: ekUsdStr,
              offeredVkNetEur: offeredVkNetStr
            }
          ];
        }
        return prev;
      });
    } else {
      // Carry over position 1 EK USD back to single mode if empty
      if (!ekUsdStr.trim() && multiItems[0]?.ekUsd.trim()) {
        setEkUsdStr(multiItems[0].ekUsd);
      }
    }
    setIsMultiDevice(nextMulti);
  };

  const handleReset = () => {
    setEditingId(null);
    setCalcName('');
    setCalcDate(new Date().toISOString().slice(0, 10));
    setProductId('');
    setManufacturerId('');
    setQuoteId('');
    setNotes('');
    setIsMultiDevice(false);
    setEkUsdStr('');
    if (ecbInfo) {
      setExchangeRateStr(formatRate(ecbInfo.rate));
      setExchangeRateSource(`${ecbInfo.source} (${ecbInfo.date})`);
    } else {
      setExchangeRateStr('1,0845');
      setExchangeRateSource('Standard');
    }
    setCurrencyBufferStr('3');
    setFreightEurStr('0');
    setCustomsRateStr('0');
    setOtherCostsEurStr('0');
    setTargetMarginStr('40');
    setOfferedVkNetStr('');
    setVatRateStr('19');
    setMultiItems([makeEmptyMultiItem(1)]);
    setSaveMessage(null);
  };

  const handleSave = async () => {
    setSaveMessage(null);
    if (validation.hasErrors) {
      setSaveMessage({ type: 'error', text: 'Bitte korrigieren Sie die rot markierten Eingabefelder vor dem Speichern.' });
      return;
    }

    const v = validation.values;
    const totalEkUsd = isMultiDevice
      ? v.parsedMultiItems.reduce((s, it) => s + it.quantity * it.unitEkUsd, 0)
      : v.ekUsd!;

    const selectedProd = products.find(p => p.id === productId);
    const autoName =
      calcName.trim() ||
      (selectedProd
        ? `VK-Kalkulation ${selectedProd.name}`
        : isMultiDevice
          ? `Import-Lieferung (${v.parsedMultiItems.length} Positionen)`
          : `VK-Kalkulation ${formatUsd(totalEkUsd)}`);

    const serializedItems = isMultiDevice
      ? JSON.stringify(
          v.parsedMultiItems.map(it => ({
            id: it.id,
            productId: it.productId || '',
            name: it.name,
            quantity: it.quantity,
            ek_usd: it.unitEkUsd,
            customs_rate_pct: it.customsRatePct ?? '',
            target_margin_pct: it.targetMarginPct ?? '',
            offered_vk_net_eur: it.offeredVkNetEur ?? ''
          }))
        )
      : null;

    const payload = {
      name: autoName,
      calc_date: calcDate,
      product_id: productId || null,
      manufacturer_id: manufacturerId || null,
      quote_id: quoteId || null,
      ek_usd: totalEkUsd,
      exchange_rate: v.exchangeRate!,
      exchange_rate_source: exchangeRateSource || 'Manuell',
      currency_buffer_pct: v.currencyBuffer!,
      freight_eur: v.freightEur!,
      customs_rate_pct: v.customsRate!,
      other_costs_eur: v.otherCostsEur!,
      target_margin_pct: v.targetMargin!,
      offered_vk_net_eur: isMultiDevice ? null : v.offeredVkNet,
      vat_rate_pct: v.vatRate!,
      is_multi_device: isMultiDevice,
      items_json: serializedItems,
      notes: notes.trim() || null
    };

    setSaving(true);
    try {
      if (editingId) {
        const { data } = await axios.put(`/api/import-vk-calculations/${editingId}`, payload);
        setSavedCalculations(prev => prev.map(item => (item.id === editingId ? data : item)));
        setSaveMessage({ type: 'success', text: 'Kalkulation erfolgreich aktualisiert.' });
      } else {
        const { data } = await axios.post('/api/import-vk-calculations', payload);
        setEditingId(data.id);
        setCalcName(data.name || autoName);
        setSavedCalculations(prev => [data, ...prev]);
        setSaveMessage({ type: 'success', text: 'Kalkulation erfolgreich gespeichert.' });
      }
      setTimeout(() => setSaveMessage(null), 4000);
    } catch (err: any) {
      setSaveMessage({
        type: 'error',
        text: err?.response?.data?.error || 'Fehler beim Speichern der Kalkulation.'
      });
    } finally {
      setSaving(false);
    }
  };

  const handleLoadCalculation = (calc: SavedCalculation, asCopy = false) => {
    setEditingId(asCopy ? null : calc.id);
    setCalcName(asCopy ? `${calc.name || 'Kalkulation'} (Kopie)` : (calc.name || ''));
    setCalcDate(asCopy ? new Date().toISOString().slice(0, 10) : (calc.calc_date ? calc.calc_date.slice(0, 10) : new Date().toISOString().slice(0, 10)));
    setProductId(calc.product_id || '');
    setManufacturerId(calc.manufacturer_id || '');
    setQuoteId(calc.quote_id || '');
    setNotes(calc.notes || '');

    setEkUsdStr(formatNumberDe(calc.ek_usd, 2));
    setExchangeRateStr(formatRate(calc.exchange_rate));
    setExchangeRateSource(calc.exchange_rate_source || 'Gespeichert');
    setCurrencyBufferStr(formatNumberDe(calc.currency_buffer_pct, 2).replace(/,00$/, ''));
    setFreightEurStr(formatNumberDe(calc.freight_eur, 2).replace(/,00$/, ''));
    setCustomsRateStr(formatNumberDe(calc.customs_rate_pct, 2).replace(/,00$/, ''));
    setOtherCostsEurStr(formatNumberDe(calc.other_costs_eur, 2).replace(/,00$/, ''));
    setTargetMarginStr(formatNumberDe(calc.target_margin_pct, 2).replace(/,00$/, ''));
    setOfferedVkNetStr(
      calc.offered_vk_net_eur !== null && calc.offered_vk_net_eur !== undefined
        ? formatNumberDe(calc.offered_vk_net_eur, 2).replace(/,00$/, '')
        : ''
    );
    setVatRateStr(formatNumberDe(calc.vat_rate_pct, 2).replace(/,00$/, ''));

    setIsMultiDevice(Boolean(calc.is_multi_device));
    if (calc.is_multi_device && calc.items_json) {
      try {
        const parsed = JSON.parse(calc.items_json);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMultiItems(
            parsed.map((it: any, idx: number) => ({
              id: it.id || `pos-${idx}-${Date.now()}`,
              productId: it.productId || '',
              name: it.name || `Gerät ${idx + 1}`,
              quantity: String(it.quantity ?? 1),
              ekUsd: it.ek_usd !== undefined ? formatNumberDe(Number(it.ek_usd), 2).replace(/,00$/, '') : '',
              customsRatePct: it.customs_rate_pct !== '' && it.customs_rate_pct !== undefined && it.customs_rate_pct !== null
                ? formatNumberDe(Number(it.customs_rate_pct), 2).replace(/,00$/, '')
                : '',
              targetMarginPct: it.target_margin_pct !== '' && it.target_margin_pct !== undefined && it.target_margin_pct !== null
                ? formatNumberDe(Number(it.target_margin_pct), 2).replace(/,00$/, '')
                : '',
              offeredVkNetEur: it.offered_vk_net_eur !== '' && it.offered_vk_net_eur !== undefined && it.offered_vk_net_eur !== null
                ? formatNumberDe(Number(it.offered_vk_net_eur), 2).replace(/,00$/, '')
                : ''
            }))
          );
        }
      } catch {
        setMultiItems([makeEmptyMultiItem(1)]);
      }
    } else {
      setMultiItems([makeEmptyMultiItem(1)]);
    }

    setSaveMessage({
      type: 'success',
      text: asCopy ? 'Kalkulation als neue Kopie geladen.' : 'Gespeicherte Kalkulation geladen.'
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteCalculation = async (id: string) => {
    if (!confirm('Möchten Sie diese gespeicherte VK-Kalkulation wirklich löschen?')) return;
    try {
      await axios.delete(`/api/import-vk-calculations/${id}`);
      setSavedCalculations(prev => prev.filter(c => c.id !== id));
      if (editingId === id) {
        setEditingId(null);
      }
    } catch (err) {
      alert('Fehler beim Löschen der Kalkulation.');
    }
  };

  const updateMultiItem = (id: string, field: keyof MultiDeviceItemInput, value: string) => {
    setMultiItems(prev =>
      prev.map(it => {
        if (it.id !== id) return it;
        const updated = { ...it, [field]: value };
        if (field === 'productId' && value) {
          const p = products.find(pr => pr.id === value);
          if (p) updated.name = p.name;
        }
        return updated;
      })
    );
  };

  const filteredSaved = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    if (!q) return savedCalculations;
    return savedCalculations.filter(c => {
      const hay = [
        c.name,
        c.product?.name,
        c.product?.sku,
        c.manufacturer?.name,
        c.quote?.quote_number,
        c.quote?.customer?.company_name,
        c.quote?.customer?.contact_person,
        c.notes
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [savedCalculations, historySearch]);

  const getAmpelStyle = (ampel: 'green' | 'yellow' | 'red') => {
    if (ampel === 'green') {
      return {
        bg: 'rgba(16, 185, 129, 0.14)',
        border: 'rgba(16, 185, 129, 0.45)',
        color: '#10b981',
        dot: '#10b981'
      };
    }
    if (ampel === 'yellow') {
      return {
        bg: 'rgba(245, 158, 11, 0.16)',
        border: 'rgba(245, 158, 11, 0.5)',
        color: '#f59e0b',
        dot: '#f59e0b'
      };
    }
    return {
      bg: 'rgba(239, 68, 68, 0.15)',
      border: 'rgba(239, 68, 68, 0.5)',
      color: '#ef4444',
      dot: '#ef4444'
    };
  };

  const inputStyle = (hasErr?: boolean) => ({
    borderColor: hasErr ? 'var(--danger)' : undefined,
    boxShadow: hasErr ? '0 0 0 2px rgba(239, 68, 68, 0.25)' : undefined
  });

  const selectedQuote = quotes.find(q => q.id === quoteId);

  return (
    <div style={{ paddingBottom: '48px' }}>
      {/* Page Header */}
      <div
        className="page-header"
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px', marginBottom: '22px' }}
      >
        <div>
          <h1 className="page-title" style={{ fontSize: '24px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '10px', margin: 0 }}>
            <Calculator className="text-accent" size={28} />
            VK-Kalkulation Import
          </h1>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '5px', marginBottom: 0 }}>
            Verkaufspreis-, Einstands- und Margenkalkulation für USD-Importgeräte. Alle Beträge sind <strong>netto in Euro</strong>, sofern nicht anders angegeben.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          {/* Mode Toggle */}
          <div
            style={{
              display: 'inline-flex',
              background: 'rgba(255, 255, 255, 0.04)',
              border: '1px solid var(--border-color)',
              borderRadius: '8px',
              padding: '3px',
              gap: '3px'
            }}
          >
            <button
              type="button"
              onClick={() => handleToggleMode(false)}
              style={{
                padding: '6px 12px',
                fontSize: '12px',
                fontWeight: !isMultiDevice ? 600 : 400,
                borderRadius: '6px',
                border: 'none',
                background: !isMultiDevice ? 'var(--accent-primary)' : 'transparent',
                color: !isMultiDevice ? '#fff' : 'var(--text-secondary)',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <Box size={14} /> Einzelgerät
            </button>
            <button
              type="button"
              onClick={() => handleToggleMode(true)}
              style={{
                padding: '6px 12px',
                fontSize: '12px',
                fontWeight: isMultiDevice ? 600 : 400,
                borderRadius: '6px',
                border: 'none',
                background: isMultiDevice ? 'var(--accent-primary)' : 'transparent',
                color: isMultiDevice ? '#fff' : 'var(--text-secondary)',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <Layers size={14} /> Mehrere Geräte (Lieferung)
            </button>
          </div>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleReset}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}
          >
            <Plus size={15} /> Neu
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSave}
            disabled={saving || validation.hasErrors}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}
          >
            <Save size={15} /> {saving ? 'Speichert...' : editingId ? 'Aktualisieren' : 'Kalkulation speichern'}
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {saveMessage && (
        <div
          style={{
            marginBottom: '18px',
            padding: '12px 16px',
            borderRadius: '8px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            fontSize: '13px',
            fontWeight: 500,
            background: saveMessage.type === 'success' ? 'rgba(16, 185, 129, 0.14)' : 'rgba(239, 68, 68, 0.14)',
            border: `1px solid ${saveMessage.type === 'success' ? 'rgba(16, 185, 129, 0.4)' : 'rgba(239, 68, 68, 0.4)'}`,
            color: saveMessage.type === 'success' ? '#10b981' : '#ef4444'
          }}
        >
          {saveMessage.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{saveMessage.text}</span>
        </div>
      )}

      {/* Main 2-Column Workspace */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(360px, 1.05fr) minmax(380px, 1.15fr)', gap: '20px', alignItems: 'start' }}>
        {/* LEFT COLUMN: Inputs & Linking */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {/* Eingabefelder Card */}
          <div className="card" style={{ padding: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
              <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>
                {isMultiDevice ? 'Lieferungs- & Kalkulationsparameter' : 'Kalkulations-Eingaben'}
              </h2>
              {editingId && (
                <span style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '999px', background: 'rgba(59, 130, 246, 0.15)', color: 'var(--accent-primary)', fontWeight: 600 }}>
                  Gespeicherte Kalkulation aktiv
                </span>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
              {/* Einkaufspreis USD (only in Single Mode) */}
              {!isMultiDevice && (
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '5px' }}>
                    Einkaufspreis in USD *
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type="text"
                      inputMode="decimal"
                      className="form-control"
                      placeholder="z. B. 7.100"
                      value={ekUsdStr}
                      onChange={e => setEkUsdStr(e.target.value)}
                      style={{ ...inputStyle(Boolean(validation.errors.ekUsd)), paddingRight: '46px' }}
                    />
                    <span style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 600 }}>
                      USD
                    </span>
                  </div>
                  {validation.errors.ekUsd && (
                    <div style={{ fontSize: '11px', color: 'var(--danger)', marginTop: '4px' }}>{validation.errors.ekUsd}</div>
                  )}
                </div>
              )}

              {/* Wechselkurs USD je 1 EUR */}
              <div className="form-group" style={{ marginBottom: 0, gridColumn: isMultiDevice ? '1 / -1' : undefined }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px', gap: '6px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 600, margin: 0 }}>
                    Wechselkurs (USD je 1 EUR) *
                  </label>
                  <button
                    type="button"
                    onClick={() => fetchEcbRate(true)}
                    disabled={ecbLoading}
                    style={{
                      background: 'rgba(59, 130, 246, 0.12)',
                      border: '1px solid rgba(59, 130, 246, 0.3)',
                      color: 'var(--accent-primary)',
                      borderRadius: '5px',
                      padding: '2px 7px',
                      fontSize: '10.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                    title="Aktuellen EZB-Referenzkurs (USD je 1 EUR) laden"
                  >
                    <RefreshCw size={11} className={ecbLoading ? 'spin' : ''} /> EZB-Kurs
                  </button>
                </div>
                <input
                  type="text"
                  inputMode="decimal"
                  className="form-control"
                  placeholder="z. B. 1,0845"
                  value={exchangeRateStr}
                  onChange={e => {
                    setExchangeRateStr(e.target.value);
                    setExchangeRateSource('Manuell');
                  }}
                  style={inputStyle(Boolean(validation.errors.exchangeRate))}
                />
                {validation.errors.exchangeRate ? (
                  <div style={{ fontSize: '11px', color: 'var(--danger)', marginTop: '4px' }}>{validation.errors.exchangeRate}</div>
                ) : (
                  <div style={{ fontSize: '10.5px', color: 'var(--text-secondary)', marginTop: '3px' }}>
                    Quelle: {exchangeRateSource}
                    {ecbError ? ` • ${ecbError}` : ecbInfo ? ` (EZB ${ecbInfo.date}: ${formatRate(ecbInfo.rate)})` : ''}
                  </div>
                )}
              </div>

              {/* Kurspuffer % */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '5px' }}>
                  Kurspuffer in %
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="text"
                    inputMode="decimal"
                    className="form-control"
                    placeholder="3"
                    value={currencyBufferStr}
                    onChange={e => setCurrencyBufferStr(e.target.value)}
                    style={{ ...inputStyle(Boolean(validation.errors.currencyBuffer)), paddingRight: '30px' }}
                  />
                  <span style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600 }}>
                    %
                  </span>
                </div>
                {validation.errors.currencyBuffer && (
                  <div style={{ fontSize: '11px', color: 'var(--danger)', marginTop: '4px' }}>{validation.errors.currencyBuffer}</div>
                )}
              </div>

              {/* Fracht und Versicherung in EUR */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '5px' }}>
                  {isMultiDevice ? 'Fracht & Versicherung gesamt (EUR)' : 'Fracht & Versicherung in EUR'}
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="text"
                    inputMode="decimal"
                    className="form-control"
                    placeholder="0"
                    value={freightEurStr}
                    onChange={e => setFreightEurStr(e.target.value)}
                    style={{ ...inputStyle(Boolean(validation.errors.freightEur)), paddingRight: '30px' }}
                  />
                  <span style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600 }}>
                    €
                  </span>
                </div>
                {validation.errors.freightEur && (
                  <div style={{ fontSize: '11px', color: 'var(--danger)', marginTop: '4px' }}>{validation.errors.freightEur}</div>
                )}
              </div>

              {/* Zollsatz in % */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '5px' }}>
                  Zollsatz in % {isMultiDevice && '(Standard)'}
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="text"
                    inputMode="decimal"
                    className="form-control"
                    placeholder="0"
                    value={customsRateStr}
                    onChange={e => setCustomsRateStr(e.target.value)}
                    style={{ ...inputStyle(Boolean(validation.errors.customsRate)), paddingRight: '30px' }}
                  />
                  <span style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600 }}>
                    %
                  </span>
                </div>
                {validation.errors.customsRate && (
                  <div style={{ fontSize: '11px', color: 'var(--danger)', marginTop: '4px' }}>{validation.errors.customsRate}</div>
                )}
              </div>

              {/* Sonstige Kosten in EUR */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '5px' }}>
                  {isMultiDevice ? 'Sonstige Kosten gesamt (EUR)' : 'Sonstige Kosten in EUR'}
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="text"
                    inputMode="decimal"
                    className="form-control"
                    placeholder="0"
                    value={otherCostsEurStr}
                    onChange={e => setOtherCostsEurStr(e.target.value)}
                    style={{ ...inputStyle(Boolean(validation.errors.otherCostsEur)), paddingRight: '30px' }}
                  />
                  <span style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600 }}>
                    €
                  </span>
                </div>
                <div style={{ fontSize: '10.5px', color: validation.errors.otherCostsEur ? 'var(--danger)' : 'var(--text-secondary)', marginTop: '3px' }}>
                  {validation.errors.otherCostsEur || 'z. B. Verzollungsgebühr, Speditionspauschale'}
                </div>
              </div>

              {/* Wunschmarge in % */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '5px' }}>
                  Wunschmarge in % * (0–99)
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="text"
                    inputMode="decimal"
                    className="form-control"
                    placeholder="40"
                    value={targetMarginStr}
                    onChange={e => setTargetMarginStr(e.target.value)}
                    style={{ ...inputStyle(Boolean(validation.errors.targetMargin)), paddingRight: '30px' }}
                  />
                  <span style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600 }}>
                    %
                  </span>
                </div>
                {validation.errors.targetMargin && (
                  <div style={{ fontSize: '11px', color: 'var(--danger)', marginTop: '4px' }}>{validation.errors.targetMargin}</div>
                )}
              </div>

              {/* Umsatzsteuersatz in % */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '5px' }}>
                  Umsatzsteuersatz in %
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="text"
                    inputMode="decimal"
                    className="form-control"
                    placeholder="19"
                    value={vatRateStr}
                    onChange={e => setVatRateStr(e.target.value)}
                    style={{ ...inputStyle(Boolean(validation.errors.vatRate)), paddingRight: '30px' }}
                  />
                  <span style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600 }}>
                    %
                  </span>
                </div>
                {validation.errors.vatRate && (
                  <div style={{ fontSize: '11px', color: 'var(--danger)', marginTop: '4px' }}>{validation.errors.vatRate}</div>
                )}
              </div>

              {/* Angebotener Verkaufspreis netto in EUR (Single Mode) */}
              {!isMultiDevice && (
                <div className="form-group" style={{ marginBottom: 0, gridColumn: '1 / -1' }}>
                  <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '5px' }}>
                    Angebotener Verkaufspreis netto in EUR (optional, für Margenprüfung)
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type="text"
                      inputMode="decimal"
                      className="form-control"
                      placeholder="z. B. 13.520"
                      value={offeredVkNetStr}
                      onChange={e => setOfferedVkNetStr(e.target.value)}
                      style={{ ...inputStyle(Boolean(validation.errors.offeredVkNet)), paddingRight: '30px' }}
                    />
                    <span style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600 }}>
                      €
                    </span>
                  </div>
                  {validation.errors.offeredVkNet && (
                    <div style={{ fontSize: '11px', color: 'var(--danger)', marginTop: '4px' }}>{validation.errors.offeredVkNet}</div>
                  )}
                </div>
              )}
            </div>

            {/* Info Banner: Einfuhrumsatzsteuer & Marge */}
            <div
              style={{
                marginTop: '16px',
                padding: '10px 12px',
                borderRadius: '8px',
                background: 'rgba(59, 130, 246, 0.08)',
                border: '1px solid rgba(59, 130, 246, 0.22)',
                fontSize: '11.5px',
                color: 'var(--text-secondary)',
                display: 'flex',
                gap: '8px',
                alignItems: 'flex-start',
                lineHeight: 1.45
              }}
            >
              <Info size={15} style={{ color: 'var(--accent-primary)', flexShrink: 0, marginTop: '1px' }} />
              <div>
                <strong>Hinweis:</strong> Die Einfuhrumsatzsteuer wird <strong>nicht</strong> eingerechnet, da sie als Vorsteuer erstattet wird.
                Die Marge wird auf den Verkaufspreis gerechnet (<code>VK netto = Einstand / (1 − Marge)</code>), nicht als Aufschlag auf den Einstand.
              </div>
            </div>
          </div>

          {/* Multi-Device Positions Card */}
          {isMultiDevice && (
            <div className="card" style={{ padding: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700 }}>Gerätepositionen dieser Lieferung</h3>
                  <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                    Fracht und Sonstige Kosten werden automatisch anteilig nach Warenwert (USD) verteilt.
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setMultiItems(prev => [...prev, makeEmptyMultiItem(prev.length + 1)])}
                  style={{ padding: '6px 10px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                >
                  <Plus size={14} /> Position
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {multiItems.map((it, idx) => {
                  const ie = validation.itemErrors[it.id] || {};
                  return (
                    <div
                      key={it.id}
                      style={{
                        padding: '12px',
                        borderRadius: '8px',
                        background: 'rgba(255,255,255,0.03)',
                        border: `1px solid ${Object.keys(ie).length > 0 ? 'var(--danger)' : 'var(--border-color)'}`
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <strong style={{ fontSize: '12px', color: 'var(--accent-primary)' }}>Position {idx + 1}</strong>
                        {multiItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setMultiItems(prev => prev.filter(p => p.id !== it.id))}
                            style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', padding: '2px' }}
                            title="Position entfernen"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1.3fr', gap: '8px', marginBottom: '8px' }}>
                        <select
                          className="form-control"
                          value={it.productId || ''}
                          onChange={e => updateMultiItem(it.id, 'productId', e.target.value)}
                          style={{ fontSize: '12px', padding: '6px 8px' }}
                        >
                          <option value="">-- Artikel verknüpfen (optional) --</option>
                          {products.map(p => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.sku})
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          className="form-control"
                          placeholder="Bezeichnung"
                          value={it.name}
                          onChange={e => updateMultiItem(it.id, 'name', e.target.value)}
                          style={{ fontSize: '12px', padding: '6px 8px' }}
                        />
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '0.7fr 1.1fr 0.9fr 0.9fr 1.1fr', gap: '8px' }}>
                        <div>
                          <label style={{ fontSize: '10.5px', color: 'var(--text-secondary)', display: 'block', marginBottom: '2px' }}>Menge</label>
                          <input
                            type="text"
                            className="form-control"
                            value={it.quantity}
                            onChange={e => updateMultiItem(it.id, 'quantity', e.target.value)}
                            style={{ ...inputStyle(Boolean(ie.quantity)), fontSize: '12px', padding: '6px 8px' }}
                          />
                        </div>
                        <div>
                          <label style={{ fontSize: '10.5px', color: 'var(--text-secondary)', display: 'block', marginBottom: '2px' }}>EK USD / Stk. *</label>
                          <input
                            type="text"
                            className="form-control"
                            placeholder="z. B. 7.100"
                            value={it.ekUsd}
                            onChange={e => updateMultiItem(it.id, 'ekUsd', e.target.value)}
                            style={{ ...inputStyle(Boolean(ie.ekUsd)), fontSize: '12px', padding: '6px 8px' }}
                          />
                        </div>
                        <div>
                          <label style={{ fontSize: '10.5px', color: 'var(--text-secondary)', display: 'block', marginBottom: '2px' }}>Zoll %</label>
                          <input
                            type="text"
                            className="form-control"
                            placeholder={customsRateStr || '0'}
                            value={it.customsRatePct}
                            onChange={e => updateMultiItem(it.id, 'customsRatePct', e.target.value)}
                            style={{ ...inputStyle(Boolean(ie.customsRatePct)), fontSize: '12px', padding: '6px 8px' }}
                          />
                        </div>
                        <div>
                          <label style={{ fontSize: '10.5px', color: 'var(--text-secondary)', display: 'block', marginBottom: '2px' }}>Marge %</label>
                          <input
                            type="text"
                            className="form-control"
                            placeholder={targetMarginStr || '40'}
                            value={it.targetMarginPct}
                            onChange={e => updateMultiItem(it.id, 'targetMarginPct', e.target.value)}
                            style={{ ...inputStyle(Boolean(ie.targetMarginPct)), fontSize: '12px', padding: '6px 8px' }}
                          />
                        </div>
                        <div>
                          <label style={{ fontSize: '10.5px', color: 'var(--text-secondary)', display: 'block', marginBottom: '2px' }}>Angebot € / Stk.</label>
                          <input
                            type="text"
                            className="form-control"
                            placeholder="optional"
                            value={it.offeredVkNetEur}
                            onChange={e => updateMultiItem(it.id, 'offeredVkNetEur', e.target.value)}
                            style={{ ...inputStyle(Boolean(ie.offeredVkNetEur)), fontSize: '12px', padding: '6px 8px' }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Verknüpfungen & Dokumentation Card */}
          <div className="card" style={{ padding: '20px' }}>
            <h3 style={{ margin: '0 0 14px 0', fontSize: '15px', fontWeight: 700, borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>
              Verknüpfung & Speicherung (Nachvollziehbarkeit)
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '12px', marginBottom: '12px' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>Bezeichnung</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="z. B. Lumiéra X1 Import Q4"
                  value={calcName}
                  onChange={e => setCalcName(e.target.value)}
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>Kalkulationsdatum</label>
                <input
                  type="date"
                  className="form-control"
                  value={calcDate}
                  onChange={e => setCalcDate(e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>Artikel verknüpfen</label>
                <select className="form-control" value={productId} onChange={e => setProductId(e.target.value)}>
                  <option value="">-- Kein Artikel --</option>
                  {products.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sku})
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>Lieferant / Hersteller</label>
                <select className="form-control" value={manufacturerId} onChange={e => setManufacturerId(e.target.value)}>
                  <option value="">-- Kein Lieferant --</option>
                  {manufacturers.map(m => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <label style={{ fontSize: '12px', fontWeight: 600, margin: 0 }}>Kundenangebot verknüpfen</label>
                {selectedQuote && !isMultiDevice && selectedQuote.totalAmount > 0 && (
                  <button
                    type="button"
                    onClick={() => setOfferedVkNetStr(formatNumberDe(selectedQuote.totalAmount, 2))}
                    style={{
                      background: 'rgba(16, 185, 129, 0.14)',
                      border: '1px solid rgba(16, 185, 129, 0.35)',
                      color: 'var(--success)',
                      borderRadius: '5px',
                      padding: '2px 8px',
                      fontSize: '11px',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    Angebots-Netto ({formatEur(selectedQuote.totalAmount)}) übernehmen
                  </button>
                )}
              </div>
              <select className="form-control" value={quoteId} onChange={e => setQuoteId(e.target.value)}>
                <option value="">-- Kein Kundenangebot --</option>
                {quotes.map(q => {
                  const custLabel = q.customer?.company_name || q.customer?.contact_person || 'Kunde';
                  return (
                    <option key={q.id} value={q.id}>
                      {q.quote_number} – {custLabel} ({formatEur(q.totalAmount)} netto)
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>Notizen</label>
              <textarea
                className="form-control"
                rows={2}
                placeholder="Optionale Bemerkungen zu Kurs, Spedition oder Kundenangebot..."
                value={notes}
                onChange={e => setNotes(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Live Results, Offer Check, Margin Table */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {validation.hasErrors ? (
            <div
              className="card"
              style={{
                padding: '28px 20px',
                textAlign: 'center',
                border: '1px solid rgba(239, 68, 68, 0.4)',
                background: 'rgba(239, 68, 68, 0.06)'
              }}
            >
              <AlertCircle size={36} style={{ color: 'var(--danger)', marginBottom: '10px' }} />
              <h3 style={{ margin: '0 0 6px 0', fontSize: '16px', color: 'var(--danger)' }}>
                Eingaben prüfen
              </h3>
              <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>
                Bitte füllen Sie alle Pflichtfelder gültig aus (EK USD &gt; 0, Wechselkurs &gt; 0, Wunschmarge 0–99 %).
                Die Kalkulation wird sofort live berechnet, sobald alle Werte gültig sind.
              </p>
            </div>
          ) : !isMultiDevice && singleResult ? (
            <>
              {/* Ergebnis-Übersicht */}
              <div className="card" style={{ padding: '20px' }}>
                <h2 style={{ margin: '0 0 14px 0', fontSize: '16px', fontWeight: 700, borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
                  Ergebnis der VK-Kalkulation
                </h2>

                {/* Highlight KPI Row */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', marginBottom: '18px' }}>
                  <div
                    style={{
                      padding: '14px',
                      borderRadius: '10px',
                      background: 'rgba(59, 130, 246, 0.1)',
                      border: '1px solid rgba(59, 130, 246, 0.35)'
                    }}
                  >
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                      VK netto ({formatPct(validation.values.targetMargin!, 0)})
                    </div>
                    <div style={{ fontSize: '21px', fontWeight: 800, color: 'var(--accent-primary)', marginTop: '4px' }}>
                      {formatEur(singleResult.vkNetto)}
                    </div>
                  </div>
                  <div
                    style={{
                      padding: '14px',
                      borderRadius: '10px',
                      background: 'rgba(255, 255, 255, 0.04)',
                      border: '1px solid var(--border-color)'
                    }}
                  >
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                      VK brutto (inkl. {formatPct(validation.values.vatRate!, 0)} USt)
                    </div>
                    <div style={{ fontSize: '21px', fontWeight: 800, color: 'var(--text-primary)', marginTop: '4px' }}>
                      {formatEur(singleResult.vkBrutto)}
                    </div>
                  </div>
                  <div
                    style={{
                      padding: '14px',
                      borderRadius: '10px',
                      background: 'rgba(16, 185, 129, 0.1)',
                      border: '1px solid rgba(16, 185, 129, 0.35)'
                    }}
                  >
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                      Rohertrag netto
                    </div>
                    <div style={{ fontSize: '21px', fontWeight: 800, color: 'var(--success)', marginTop: '4px' }}>
                      {formatEur(singleResult.rohertrag)}
                    </div>
                  </div>
                </div>

                {/* Detailed Breakdown Table */}
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13.5px' }}>
                  <tbody>
                    <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                      <td style={{ padding: '8px 4px', color: 'var(--text-secondary)' }}>
                        Gerät in EUR <span style={{ fontSize: '11.5px' }}>({formatUsd(validation.values.ekUsd!)} ÷ {formatRate(validation.values.exchangeRate!)})</span>
                      </td>
                      <td style={{ padding: '8px 4px', textAlign: 'right', fontWeight: 600 }}>
                        {formatEur(singleResult.geraetEur)}
                      </td>
                    </tr>
                    <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                      <td style={{ padding: '8px 4px', color: 'var(--text-secondary)' }}>
                        Gerät inkl. Kurspuffer <span style={{ fontSize: '11.5px' }}>(+{formatPct(validation.values.currencyBuffer!, 2)} = +{formatEur(singleResult.geraetMitPuffer - singleResult.geraetEur)})</span>
                      </td>
                      <td style={{ padding: '8px 4px', textAlign: 'right', fontWeight: 600 }}>
                        {formatEur(singleResult.geraetMitPuffer)}
                      </td>
                    </tr>
                    <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                      <td style={{ padding: '8px 4px', color: 'var(--text-secondary)' }}>Fracht und Versicherung</td>
                      <td style={{ padding: '8px 4px', textAlign: 'right', fontWeight: 600 }}>
                        {formatEur(singleResult.freightEur)}
                      </td>
                    </tr>
                    <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                      <td style={{ padding: '8px 4px', color: 'var(--text-secondary)' }}>
                        Zoll <span style={{ fontSize: '11.5px' }}>({formatPct(validation.values.customsRate!, 2)} auf Gerät inkl. Puffer + Fracht)</span>
                      </td>
                      <td style={{ padding: '8px 4px', textAlign: 'right', fontWeight: 600 }}>
                        {formatEur(singleResult.zollEur)}
                      </td>
                    </tr>
                    <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                      <td style={{ padding: '8px 4px', color: 'var(--text-secondary)' }}>Sonstige Kosten</td>
                      <td style={{ padding: '8px 4px', textAlign: 'right', fontWeight: 600 }}>
                        {formatEur(singleResult.otherCostsEur)}
                      </td>
                    </tr>
                    <tr style={{ borderBottom: '2px solid var(--border-color)', background: 'rgba(255,255,255,0.03)' }}>
                      <td style={{ padding: '10px 6px', fontWeight: 700, fontSize: '14px' }}>Einstand (netto)</td>
                      <td style={{ padding: '10px 6px', textAlign: 'right', fontWeight: 800, fontSize: '15px' }}>
                        {formatEur(singleResult.einstand)}
                      </td>
                    </tr>
                    <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                      <td style={{ padding: '9px 6px', fontWeight: 600, color: 'var(--accent-primary)' }}>
                        VK netto (Wunschmarge {formatPct(validation.values.targetMargin!, 2)})
                      </td>
                      <td style={{ padding: '9px 6px', textAlign: 'right', fontWeight: 700, color: 'var(--accent-primary)' }}>
                        {formatEur(singleResult.vkNetto)}
                      </td>
                    </tr>
                    <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                      <td style={{ padding: '9px 6px', color: 'var(--text-secondary)' }}>
                        VK brutto (inkl. {formatPct(validation.values.vatRate!, 2)} USt)
                      </td>
                      <td style={{ padding: '9px 6px', textAlign: 'right', fontWeight: 600 }}>
                        {formatEur(singleResult.vkBrutto)}
                      </td>
                    </tr>
                    <tr>
                      <td style={{ padding: '9px 6px', fontWeight: 600, color: 'var(--success)' }}>Rohertrag (netto)</td>
                      <td style={{ padding: '9px 6px', textAlign: 'right', fontWeight: 700, color: 'var(--success)' }}>
                        {formatEur(singleResult.rohertrag)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Angebotsprüfung (wenn Angebotener VK eingegeben) */}
              {singleResult.offerCheck && (() => {
                const oc = singleResult.offerCheck;
                const ampel = getAmpelStyle(oc.ampel);
                return (
                  <div
                    className="card"
                    style={{
                      padding: '20px',
                      border: `1.5px solid ${ampel.border}`,
                      background: ampel.bg
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span
                          style={{
                            width: '14px',
                            height: '14px',
                            borderRadius: '50%',
                            background: ampel.dot,
                            boxShadow: `0 0 10px ${ampel.dot}`,
                            display: 'inline-block'
                          }}
                        />
                        <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>
                          Angebotsprüfung: {formatEur(oc.offeredVkNetEur)} netto
                        </h3>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span
                          style={{
                            padding: '4px 12px',
                            borderRadius: '999px',
                            fontSize: '12px',
                            fontWeight: 700,
                            background: ampel.dot,
                            color: oc.ampel === 'yellow' ? '#0f172a' : '#fff'
                          }}
                        >
                          Ampel: {oc.ampelLabel}
                        </span>
                        <button
                          type="button"
                          onClick={() => navigate('/settings')}
                          title={`Ampel-Schwellen in Einstellungen ändern (Grün ≥ ${thresholds.greenMin} %, Gelb ≥ ${thresholds.yellowMin} %)`}
                          style={{
                            background: 'rgba(255,255,255,0.08)',
                            border: '1px solid var(--border-color)',
                            color: 'var(--text-secondary)',
                            borderRadius: '6px',
                            padding: '5px 7px',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center'
                          }}
                        >
                          <SettingsIcon size={13} />
                        </button>
                      </div>
                    </div>

                    {/* Negative Rohertrag Warning */}
                    {oc.isBelowCost && (
                      <div
                        style={{
                          marginBottom: '14px',
                          padding: '12px 14px',
                          borderRadius: '8px',
                          background: 'rgba(239, 68, 68, 0.22)',
                          border: '1.5px solid #ef4444',
                          color: '#fecaca',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '10px',
                          fontWeight: 700,
                          fontSize: '13.5px'
                        }}
                      >
                        <AlertTriangle size={20} style={{ color: '#ef4444', flexShrink: 0 }} />
                        <span>WARNUNG: Verkauf unter Einstand! (Verlust von {formatEur(Math.abs(oc.rohertragAngebot))})</span>
                      </div>
                    )}

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
                      <div style={{ padding: '12px', borderRadius: '8px', background: 'rgba(15, 23, 42, 0.35)', border: '1px solid rgba(255,255,255,0.08)' }}>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Rohertrag Angebot</div>
                        <div style={{ fontSize: '18px', fontWeight: 700, color: oc.isBelowCost ? '#ef4444' : 'var(--text-primary)', marginTop: '3px' }}>
                          {formatEur(oc.rohertragAngebot)}
                        </div>
                      </div>
                      <div style={{ padding: '12px', borderRadius: '8px', background: 'rgba(15, 23, 42, 0.35)', border: '1px solid rgba(255,255,255,0.08)' }}>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Marge Angebot (auf VK)</div>
                        <div style={{ fontSize: '18px', fontWeight: 700, color: ampel.color, marginTop: '3px' }}>
                          {formatPct(oc.margeAngebotPct, 2)}
                        </div>
                      </div>
                      <div style={{ padding: '12px', borderRadius: '8px', background: 'rgba(15, 23, 42, 0.35)', border: '1px solid rgba(255,255,255,0.08)' }}>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Aufschlag (auf Einstand)</div>
                        <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)', marginTop: '3px' }}>
                          {formatPct(oc.aufschlagPct, 2)}
                        </div>
                      </div>
                    </div>

                    <div style={{ marginTop: '10px', fontSize: '11px', color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                      <span>
                        Schwellenwerte: Grün ≥ {formatPct(thresholds.greenMin, 0)} („Gut“) • Gelb {formatPct(thresholds.yellowMin, 0)} bis &lt; {formatPct(thresholds.greenMin, 0)} („Knapp“) • Rot &lt; {formatPct(thresholds.yellowMin, 0)} („Zu niedrig“)
                      </span>
                    </div>
                  </div>
                );
              })()}

              {/* Margentabelle (30, 35, 40, 45, 50 %) */}
              <div className="card" style={{ padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700 }}>
                    Margentabelle (30 % – 50 %)
                  </h3>
                  <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                    Zeile anklicken, um Wunschmarge zu setzen
                  </span>
                </div>

                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)', fontSize: '11.5px', textTransform: 'uppercase' }}>
                        <th style={{ padding: '8px 10px', textAlign: 'left' }}>Marge</th>
                        <th style={{ padding: '8px 10px', textAlign: 'right' }}>VK netto</th>
                        <th style={{ padding: '8px 10px', textAlign: 'right' }}>VK brutto</th>
                        <th style={{ padding: '8px 10px', textAlign: 'right' }}>Rohertrag</th>
                      </tr>
                    </thead>
                    <tbody>
                      {singleResult.marginTable.map(row => (
                        <tr
                          key={row.marginPct}
                          onClick={() => setTargetMarginStr(formatNumberDe(row.marginPct, 2).replace(/,00$/, ''))}
                          style={{
                            cursor: 'pointer',
                            borderBottom: '1px solid rgba(255,255,255,0.05)',
                            background: row.isTarget ? 'rgba(59, 130, 246, 0.16)' : 'transparent',
                            fontWeight: row.isTarget ? 700 : 400,
                            transition: 'background 0.15s ease'
                          }}
                        >
                          <td style={{ padding: '10px', color: row.isTarget ? 'var(--accent-primary)' : 'var(--text-primary)' }}>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                              <span>{formatPct(row.marginPct, row.marginPct % 1 === 0 ? 0 : 2)}</span>
                              {row.isTarget && (
                                <span
                                  style={{
                                    fontSize: '10px',
                                    padding: '2px 7px',
                                    borderRadius: '999px',
                                    background: 'var(--accent-primary)',
                                    color: '#fff',
                                    fontWeight: 700
                                  }}
                                >
                                  Wunschmarge
                                </span>
                              )}
                            </div>
                          </td>
                          <td style={{ padding: '10px', textAlign: 'right' }}>{formatEur(row.vkNetto)}</td>
                          <td style={{ padding: '10px', textAlign: 'right', color: 'var(--text-secondary)' }}>{formatEur(row.vkBrutto)}</td>
                          <td style={{ padding: '10px', textAlign: 'right', color: 'var(--success)' }}>{formatEur(row.rohertrag)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : isMultiDevice && multiResult ? (
            /* MULTI-DEVICE RESULTS */
            <>
              <div className="card" style={{ padding: '20px' }}>
                <h2 style={{ margin: '0 0 14px 0', fontSize: '16px', fontWeight: 700, borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
                  Gesamtergebnis Lieferung ({multiResult.items.length} Positionen)
                </h2>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px', marginBottom: '16px' }}>
                  <div style={{ padding: '12px', borderRadius: '8px', background: 'rgba(255,255,255,0.04)', border: '1px solid var(--border-color)' }}>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Einstand gesamt</div>
                    <div style={{ fontSize: '16px', fontWeight: 700, marginTop: '3px' }}>{formatEur(multiResult.totalEinstand)}</div>
                  </div>
                  <div style={{ padding: '12px', borderRadius: '8px', background: 'rgba(59, 130, 246, 0.1)', border: '1px solid rgba(59, 130, 246, 0.35)' }}>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>VK netto gesamt</div>
                    <div style={{ fontSize: '16px', fontWeight: 800, color: 'var(--accent-primary)', marginTop: '3px' }}>{formatEur(multiResult.totalVkNetto)}</div>
                  </div>
                  <div style={{ padding: '12px', borderRadius: '8px', background: 'rgba(255,255,255,0.04)', border: '1px solid var(--border-color)' }}>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>VK brutto gesamt</div>
                    <div style={{ fontSize: '16px', fontWeight: 700, marginTop: '3px' }}>{formatEur(multiResult.totalVkBrutto)}</div>
                  </div>
                  <div style={{ padding: '12px', borderRadius: '8px', background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.35)' }}>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Rohertrag ({formatPct(multiResult.weightedMarginPct, 1)})</div>
                    <div style={{ fontSize: '16px', fontWeight: 800, color: 'var(--success)', marginTop: '3px' }}>{formatEur(multiResult.totalRohertrag)}</div>
                  </div>
                </div>

                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)', fontSize: '11px' }}>
                        <th style={{ padding: '8px 6px', textAlign: 'left' }}>Position</th>
                        <th style={{ padding: '8px 6px', textAlign: 'right' }}>Anteil</th>
                        <th style={{ padding: '8px 6px', textAlign: 'right' }}>Fracht+Sonst./Stk.</th>
                        <th style={{ padding: '8px 6px', textAlign: 'right' }}>Zoll/Stk.</th>
                        <th style={{ padding: '8px 6px', textAlign: 'right' }}>Einstand/Stk.</th>
                        <th style={{ padding: '8px 6px', textAlign: 'right' }}>VK netto/Stk.</th>
                        <th style={{ padding: '8px 6px', textAlign: 'right' }}>VK brutto/Stk.</th>
                        <th style={{ padding: '8px 6px', textAlign: 'right' }}>Rohertrag/Stk.</th>
                      </tr>
                    </thead>
                    <tbody>
                      {multiResult.items.map(r => {
                        const oc = r.unitResult.offerCheck;
                        const ocStyle = oc ? getAmpelStyle(oc.ampel) : null;
                        return (
                          <tr key={r.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                            <td style={{ padding: '9px 6px' }}>
                              <div style={{ fontWeight: 600 }}>{r.quantity}x {r.name}</div>
                              <div style={{ fontSize: '10.5px', color: 'var(--text-secondary)' }}>
                                {formatUsd(r.unitEkUsd)} / Stk. ({formatEur(r.unitResult.geraetMitPuffer)} inkl. Puffer)
                              </div>
                              {oc && ocStyle && (
                                <div style={{ marginTop: '4px', display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '10.5px', padding: '2px 7px', borderRadius: '999px', background: ocStyle.bg, border: `1px solid ${ocStyle.border}`, color: ocStyle.color, fontWeight: 600 }}>
                                  Angebot {formatEur(oc.offeredVkNetEur)}: Marge {formatPct(oc.margeAngebotPct, 1)} ({oc.ampelLabel})
                                  {oc.isBelowCost && ' – UNTER EINSTAND!'}
                                </div>
                              )}
                            </td>
                            <td style={{ padding: '9px 6px', textAlign: 'right', color: 'var(--text-secondary)' }}>
                              {formatPct(r.valueSharePct, 1)}
                            </td>
                            <td style={{ padding: '9px 6px', textAlign: 'right' }}>
                              {formatEur(r.allocatedFreightUnit + r.allocatedOtherUnit)}
                            </td>
                            <td style={{ padding: '9px 6px', textAlign: 'right' }}>{formatEur(r.unitResult.zollEur)}</td>
                            <td style={{ padding: '9px 6px', textAlign: 'right', fontWeight: 600 }}>{formatEur(r.unitResult.einstand)}</td>
                            <td style={{ padding: '9px 6px', textAlign: 'right', fontWeight: 700, color: 'var(--accent-primary)' }}>{formatEur(r.unitResult.vkNetto)}</td>
                            <td style={{ padding: '9px 6px', textAlign: 'right', color: 'var(--text-secondary)' }}>{formatEur(r.unitResult.vkBrutto)}</td>
                            <td style={{ padding: '9px 6px', textAlign: 'right', fontWeight: 600, color: 'var(--success)' }}>{formatEur(r.unitResult.rohertrag)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : null}
        </div>
      </div>

      {/* Saved Calculations Table */}
      <div className="card" style={{ padding: '20px', marginTop: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>Gespeicherte VK-Kalkulationen</h2>
            <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
              Alle Eingaben, Datum und Wechselkurs bleiben revisionssicher nachvollziehbar.
            </div>
          </div>
          <div style={{ position: 'relative', minWidth: '240px' }}>
            <Search size={15} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
            <input
              type="text"
              className="form-control"
              placeholder="Suchen nach Artikel, Lieferant, Angebot..."
              value={historySearch}
              onChange={e => setHistorySearch(e.target.value)}
              style={{ paddingLeft: '32px', fontSize: '12.5px' }}
            />
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)', textAlign: 'left' }}>
                <th style={{ padding: '10px 8px' }}>Datum</th>
                <th style={{ padding: '10px 8px' }}>Bezeichnung / Verknüpfungen</th>
                <th style={{ padding: '10px 8px', textAlign: 'right' }}>EK (USD) &amp; Kurs</th>
                <th style={{ padding: '10px 8px', textAlign: 'right' }}>Einstand</th>
                <th style={{ padding: '10px 8px', textAlign: 'right' }}>VK netto (Marge)</th>
                <th style={{ padding: '10px 8px', textAlign: 'right' }}>Angebotsprüfung</th>
                <th style={{ padding: '10px 8px', textAlign: 'center' }}>Aktionen</th>
              </tr>
            </thead>
            <tbody>
              {loadingSaved ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-secondary)' }}>
                    Lade gespeicherte Kalkulationen...
                  </td>
                </tr>
              ) : filteredSaved.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-secondary)' }}>
                    Noch keine gespeicherten VK-Kalkulationen vorhanden.
                  </td>
                </tr>
              ) : (
                filteredSaved.map(calc => {
                  let offerBadge = null;
                  if (calc.offered_vk_net_eur && calc.offered_vk_net_eur > 0) {
                    const margin = ((calc.offered_vk_net_eur - calc.einstand_eur) / calc.offered_vk_net_eur) * 100;
                    const ampelKey: 'green' | 'yellow' | 'red' =
                      margin >= thresholds.greenMin ? 'green' : margin >= thresholds.yellowMin ? 'yellow' : 'red';
                    const st = getAmpelStyle(ampelKey);
                    offerBadge = (
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px' }}>
                        <span style={{ fontWeight: 600 }}>{formatEur(calc.offered_vk_net_eur)}</span>
                        <span
                          style={{
                            fontSize: '10.5px',
                            padding: '1px 7px',
                            borderRadius: '999px',
                            background: st.bg,
                            border: `1px solid ${st.border}`,
                            color: st.color,
                            fontWeight: 600
                          }}
                        >
                          {formatPct(margin, 1)} ({ampelKey === 'green' ? 'Gut' : ampelKey === 'yellow' ? 'Knapp' : 'Zu niedrig'})
                        </span>
                      </div>
                    );
                  }

                  return (
                    <tr
                      key={calc.id}
                      style={{
                        borderBottom: '1px solid rgba(255,255,255,0.05)',
                        background: editingId === calc.id ? 'rgba(59, 130, 246, 0.08)' : undefined
                      }}
                    >
                      <td style={{ padding: '10px 8px', whiteSpace: 'nowrap' }}>
                        {new Date(calc.calc_date).toLocaleDateString('de-DE')}
                      </td>
                      <td style={{ padding: '10px 8px' }}>
                        <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span>{calc.name || 'VK-Kalkulation'}</span>
                          {calc.is_multi_device && (
                            <span style={{ fontSize: '10px', padding: '1px 6px', borderRadius: '4px', background: 'rgba(168, 85, 247, 0.15)', color: '#c084fc', fontWeight: 600 }}>
                              Lieferung
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '2px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                          {calc.product && <span>Artikel: {calc.product.name}</span>}
                          {calc.manufacturer && <span>Lieferant: {calc.manufacturer.name}</span>}
                          {calc.quote && <span>Angebot: {calc.quote.quote_number}</span>}
                        </div>
                      </td>
                      <td style={{ padding: '10px 8px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div style={{ fontWeight: 600 }}>{formatUsd(calc.ek_usd)}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                          Kurs {formatRate(calc.exchange_rate)} {calc.exchange_rate_source ? `(${calc.exchange_rate_source})` : ''}
                        </div>
                      </td>
                      <td style={{ padding: '10px 8px', textAlign: 'right', fontWeight: 600, whiteSpace: 'nowrap' }}>
                        {formatEur(calc.einstand_eur)}
                      </td>
                      <td style={{ padding: '10px 8px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div style={{ fontWeight: 700, color: 'var(--accent-primary)' }}>{formatEur(calc.vk_netto_eur)}</div>
                        <div style={{ fontSize: '11px', color: 'var(--success)' }}>
                          Marge {formatPct(calc.target_margin_pct, 1)} • +{formatEur(calc.rohertrag_eur)}
                        </div>
                      </td>
                      <td style={{ padding: '10px 8px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        {offerBadge || <span style={{ color: 'var(--text-secondary)', fontSize: '11.5px' }}>–</span>}
                      </td>
                      <td style={{ padding: '10px 8px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', gap: '6px' }}>
                          <button
                            type="button"
                            className="btn-icon"
                            onClick={() => handleLoadCalculation(calc, false)}
                            title="Kalkulation laden / bearbeiten"
                            style={{ width: '28px', height: '28px', padding: 0, borderRadius: '6px', background: 'rgba(59, 130, 246, 0.14)', color: 'var(--accent-primary)', border: 'none', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                          >
                            <FolderOpen size={14} />
                          </button>
                          <button
                            type="button"
                            className="btn-icon"
                            onClick={() => handleLoadCalculation(calc, true)}
                            title="Als Kopie laden"
                            style={{ width: '28px', height: '28px', padding: 0, borderRadius: '6px', background: 'rgba(148, 163, 184, 0.14)', color: 'var(--text-primary)', border: 'none', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                          >
                            <Copy size={14} />
                          </button>
                          <button
                            type="button"
                            className="btn-icon"
                            onClick={() => handleDeleteCalculation(calc.id)}
                            title="Kalkulation löschen"
                            style={{ width: '28px', height: '28px', padding: 0, borderRadius: '6px', background: 'rgba(239, 68, 68, 0.12)', color: 'var(--danger)', border: 'none', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default ImportVkCalculation;
