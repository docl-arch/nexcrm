import { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { Plus, Search, X, Trash2, Printer, ArrowUp, ArrowDown, FileText, CheckCircle, Clock, AlertCircle, ShoppingCart, Eye, Edit, Send } from 'lucide-react';
import { useTableSort } from '../hooks/useTableSort';
import { useTenant } from '../context/TenantContext';

interface Product {
  id: string;
  name: string;
  price: number;
  sku: string;
  description?: string;
}

interface Customer {
  id: string;
  company_name?: string;
  contact_person: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  phone?: string;
  street?: string;
  zip?: string;
  city?: string;
  salutation?: string;
  customer_number?: string;
  country_code?: string;
  type: string;
  createdAt?: string;
}

interface QuoteItem {
  id?: string;
  product_id?: string | null;
  product?: Product;
  description: string;
  warranty_period?: string | null;
  quantity: number;
  unit_price: number;
  total: number;
}

interface Quote {
  id: string;
  quote_number: string;
  customer_id: string;
  customer: Customer;
  quote_date: string;
  valid_until?: string | null;
  status: string;
  totalAmount: number;
  tax_rate: number;
  notes?: string | null;
  items: QuoteItem[];
  createdAt: string;
}

interface ItemInput {
  product_id: string;
  description: string;
  warranty_period: string;
  quantity: number;
  unit_price: number;
  discount_percent?: number;
}

const formatCurrency = (val: number | string | null | undefined) => {
  const num = Math.round(((Number(val) || 0) + Number.EPSILON) * 100) / 100;
  return new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(num);
};

export function Quotes() {
  const { activeTenant } = useTenant();
  const brandColor = activeTenant === 'doclaser' ? '#00BAED' : '#a855f7';

  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [companySettings, setCompanySettings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modals
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingQuote, setEditingQuote] = useState<Quote | null>(null);
  const [printQuote, setPrintQuote] = useState<Quote | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  
  const handlePrintQuote = (q: Quote) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Bitte erlauben Sie Popups für diese Website, um die Druckansicht zu öffnen.');
      return;
    }

    const cPhone = companySettings?.briefkopf_phone || companySettings?.company_phone || '';
    const cLogo = companyLogo ? `<img src="${companyLogo}" alt="Logo" style="max-height: 55px; max-width: 200px; object-fit: contain; margin-bottom: 6px;" />` : `<img src="/logo.png" alt="Logo" style="height: 48px; object-fit: contain; margin-bottom: 6px;" />`;
    const cName = companyName || '';
    const cAddr = companyFullAddress || '';
    const cEmail = companyEmail || '';
    const cWeb = companyWebsite || '';
    
    const cust = q.customer || {};
    const custNum = cust.customer_number ? `<div><strong>Kunden-Nr.:</strong> ${cust.customer_number}</div>` : '';
    const validUntil = q.valid_until ? `<div><strong>Gültig bis:</strong> ${formatDate(q.valid_until)}</div>` : '';
    
    let contactInfo = '';
    if(cust.phone) contactInfo += `<div style="font-size: 11px; color: #64748b; margin-top: 6px;">Tel: ${cust.phone}</div>`;
    if(cust.email) contactInfo += `<div style="font-size: 11px; color: #64748b;">E-Mail: ${cust.email}</div>`;

    const itemsHtml = q.items.map((it, idx) => {
      const pImg = it.product?.image_url ? `<img src="${it.product.image_url}" alt="Produkt" style="width: 46px; height: 46px; object-fit: contain; border-radius: 4px; border: 1px solid #cbd5e1; background: #ffffff; padding: 2px; display: block; margin: 0 auto;" />` : `<div style="width: 42px; height: 42px; border-radius: 4px; border: 1px dashed #cbd5e1; background: #f8fafc; display: flex; align-items: center; justify-content: center; color: #cbd5e1; font-size: 11px; margin: 0 auto;">—</div>`;
      
      const skuHtml = it.product?.sku ? `<div style="font-size: 11px; color: #64748b;">Art-Nr: ${it.product.sku}</div>` : '';
      
      const origTotal = Math.round(((it.unit_price * it.quantity) + Number.EPSILON) * 100) / 100;
      const lineDiscAmt = Math.round((Math.max(0, origTotal - (it.total != null ? it.total : origTotal)) + Number.EPSILON) * 100) / 100;
      const lineDiscPct = origTotal > 0 ? ((lineDiscAmt / origTotal) * 100) : 0;
      const discountHtml = lineDiscAmt > 0.009 ? `
        <div style="font-size: 11px; color: #dc2626; margin-top: 4px;">
          <strong>Rabatt:</strong> -${formatCurrency(lineDiscAmt)} (${lineDiscPct.toFixed(2).replace('.', ',')} %)
        </div>
      ` : '';
      
      return `<tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 12px; text-align: center; color: #64748b; vertical-align: middle;">${idx + 1}</td>
        <td style="padding: 6px 8px; text-align: center; vertical-align: middle;">${pImg}</td>
        <td style="padding: 12px; vertical-align: middle;">
          <div style="font-weight: 600; color: #0f172a;">${it.description || ''}</div>
          ${skuHtml}
          ${discountHtml}
          ${it.warranty_period ? `<div style="font-size: 11px; color: #334155; margin-top: 4px;"><strong>Gewährleistung:</strong> ${it.warranty_period.replace(/^(gewährleistung|laufzeit der gewährleistung|garantie):?\s*/i, '')}</div>` : ''}
          ${it.product?.description ? `<div style="font-size: 11px; color: #64748b; margin-top: 4px; white-space: pre-wrap;">${it.product.description}</div>` : ''}
          ${it.product?.scope_of_delivery ? `<div style="font-size: 11px; color: #64748b; margin-top: 4px; white-space: pre-wrap;"><strong>Lieferumfang:</strong> ${it.product.scope_of_delivery}</div>` : ''}
        </td>
        <td style="padding: 12px; text-align: center; vertical-align: middle;">${it.quantity}</td>
        <td style="padding: 12px; text-align: right; vertical-align: middle;">${formatCurrency(it.unit_price)}</td>
        <td style="padding: 12px; text-align: right; font-weight: 600; vertical-align: middle;">${formatCurrency(it.total)}</td>
      </tr>`;
    }).join('');

    const origItemsSum = Math.round((q.items.reduce((sum, item) => sum + (item.unit_price * item.quantity), 0) + Number.EPSILON) * 100) / 100;
    const itemsSum = Math.round((q.items.reduce((sum, item) => sum + (item.total != null ? item.total : (item.unit_price * item.quantity)), 0) + Number.EPSILON) * 100) / 100;
    const itemDiscountsSum = Math.round((Math.max(0, origItemsSum - itemsSum) + Number.EPSILON) * 100) / 100;
    const overallDiscount = Math.round((Math.max(0, itemsSum - q.totalAmount) + Number.EPSILON) * 100) / 100;
    const totalDiscountAmt = Math.round((Math.max(0, origItemsSum - q.totalAmount) + Number.EPSILON) * 100) / 100;
    const totalDiscountPct = origItemsSum > 0 ? (totalDiscountAmt / origItemsSum) * 100 : 0;
    const overallDiscountPct = itemsSum > 0 ? (overallDiscount / itemsSum) * 100 : 0;

    const netAfterDiscount = Math.round(((Number(q.totalAmount) || 0) + Number.EPSILON) * 100) / 100;
    const taxAmt = Math.round(((netAfterDiscount * ((q.tax_rate || 19) / 100)) + Number.EPSILON) * 100) / 100;
    const grossTotal = Math.round(((netAfterDiscount + taxAmt) + Number.EPSILON) * 100) / 100;

    const htmlContent = `<!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>Angebot_${q.quote_number}</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
          * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Inter', Arial, sans-serif; }
          body { background: #ffffff; color: #0f172a; padding: 20px; font-size: 13px; line-height: 1.5; }
          @page { size: A4 portrait; margin: 12mm 15mm; }
          @media print { body { padding: 0; } }
        </style>
      </head>
      <body>
        <div style="width: 100%; max-width: 800px; margin: 0 auto;">
          <div style="display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid ${brandColor}; padding-bottom: 20px; margin-bottom: 32px;">
            <div>
              ${cLogo}
              <div style="font-weight: 700; font-size: 18px; color: #0f172a;">${cName}</div>
              <div style="font-size: 11px; color: #64748b; margin-top: 2px;">${cAddr}</div>
              <div style="font-size: 11px; color: #64748b;">
                ${cPhone ? 'Tel: ' + cPhone : ''} ${cPhone && (cEmail || cWeb) ? '· ' : ''}
                ${cEmail ? 'E-Mail: ' + cEmail : ''} ${cEmail && cWeb ? '· ' : ''}
                ${cWeb ? 'Web: ' + cWeb : ''}
              </div>
            </div>
            <div style="text-align: right;">
              <h1 style="font-size: 26px; font-weight: 800; color: ${brandColor}; margin: 0; text-transform: uppercase; letter-spacing: 1px;">ANGEBOT</h1>
              <div style="margin-top: 8px; font-size: 12px;">
                <div><strong>Angebot-Nr.:</strong> ${q.quote_number}</div>
                <div><strong>Datum:</strong> ${formatDate(q.quote_date)}</div>
                ${validUntil}
                ${custNum}
              </div>
            </div>
          </div>

          <div style="margin-bottom: 36px; width: 360px; background: #f8fafc; padding: 16px; border-radius: 8px; border-left: 4px solid ${brandColor};">
            <div style="font-size: 9px; text-transform: uppercase; color: #94a3b8; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; margin-bottom: 8px; letter-spacing: 0.5px;">
              ${cName} ${cAddr ? '· ' + cAddr : ''}
            </div>
            <div style="font-size: 10px; text-transform: uppercase; color: #64748b; margin-bottom: 4px; font-weight: 600;">Empfänger</div>
            ${cust.salutation ? `<div style="font-size: 13px; color: #334155;">${cust.salutation}</div>` : ''}
            ${cust.company_name ? `<div style="font-weight: 700; font-size: 14px; color: #0f172a;">${cust.company_name}</div>` : ''}
            <div style="font-weight: ${cust.company_name ? 500 : 700}; font-size: 13px; color: #0f172a;">
              ${cust.first_name || ''} ${cust.last_name || cust.contact_person || ''}
            </div>
            ${cust.street ? `<div style="font-size: 13px; color: #334155;">${cust.street}</div>` : ''}
            ${cust.zip || cust.city ? `<div style="font-size: 13px; font-weight: 600; color: #0f172a;">${cust.country_code ? `${cust.country_code}-` : ''}${cust.zip || ''} ${cust.city || ''}</div>` : ''}
            ${!cust.street && cust.address ? `<div style="font-size: 13px; color: #334155; white-space: pre-line; margin-top: 2px;">${cust.address}</div>` : ''}
            ${contactInfo}
          </div>

          <div style="margin-bottom: 24px;">
            <div style="font-weight: 600; font-size: 15px; margin-bottom: 8px; color: #0f172a;">Sehr geehrte Damen und Herren,</div>
            <p style="margin: 0; color: #334155;">${q.notes || 'vielen Dank für Ihr Interesse und das angenehme Gespräch. Gerne unterbreiten wir Ihnen nachfolgendes Angebot:'}</p>
          </div>

          <table style="width: 100%; border-collapse: collapse; margin-bottom: 32px;">
            <thead>
              <tr style="background: #f1f5f9; border-bottom: 2px solid ${brandColor}; color: ${brandColor}; font-size: 11px; text-transform: uppercase;">
                <th style="padding: 10px 12px; text-align: center; width: 40px;">Pos.</th>
                <th style="padding: 10px 12px; text-align: center; width: 64px;">Bild</th>
                <th style="padding: 10px 12px; text-align: left;">Bezeichnung / Beschreibung</th>
                <th style="padding: 10px 12px; text-align: center; width: 70px;">Menge</th>
                <th style="padding: 10px 12px; text-align: right; width: 110px;">Einzelpreis</th>
                <th style="padding: 10px 12px; text-align: right; width: 110px;">Gesamtpreis</th>
              </tr>
            </thead>
            <tbody>
              ${itemsHtml}
            </tbody>
          </table>

          <div style="display: flex; justify-content: flex-end; margin-bottom: 40px;">
            <div style="width: 320px; background: #f8fafc; padding: 16px; border-radius: 8px; border: 1px solid #e2e8f0;">
              <div style="display: flex; justify-content: space-between; padding-bottom: 6px; font-size: 12px;">
                <span>Netto Zwischensumme:</span>
                <span>${formatCurrency(totalDiscountAmt > 0.009 ? origItemsSum : itemsSum)}</span>
              </div>
              ${totalDiscountAmt > 0.009 ? (
                itemDiscountsSum > 0.009 && overallDiscount > 0.009 ? `
                <div style="display: flex; justify-content: space-between; padding-bottom: 4px; font-size: 12px; color: #dc2626;">
                  <span>Positionsrabatte:</span>
                  <span>- ${formatCurrency(itemDiscountsSum)}</span>
                </div>
                <div style="display: flex; justify-content: space-between; padding-bottom: 4px; font-size: 12px; color: #dc2626;">
                  <span>Zusatzrabatt (${overallDiscountPct.toFixed(2).replace('.', ',')} %):</span>
                  <span>- ${formatCurrency(overallDiscount)}</span>
                </div>
                <div style="display: flex; justify-content: space-between; padding-bottom: 6px; font-size: 12px; color: #dc2626; font-weight: 600;">
                  <span>Gesamtrabatt (${totalDiscountPct.toFixed(2).replace('.', ',')} %):</span>
                  <span>- ${formatCurrency(totalDiscountAmt)}</span>
                </div>
                ` : `
                <div style="display: flex; justify-content: space-between; padding-bottom: 6px; font-size: 12px; color: #dc2626;">
                  <span>Rabatt (${totalDiscountPct.toFixed(2).replace('.', ',')} %):</span>
                  <span>- ${formatCurrency(totalDiscountAmt)}</span>
                </div>
                `
              ) + `
              <div style="display: flex; justify-content: space-between; padding-bottom: 6px; font-size: 12px; font-weight: 600;">
                <span>Netto nach Rabatt:</span>
                <span>${formatCurrency(netAfterDiscount)}</span>
              </div>
              ` : ''}
              <div style="display: flex; justify-content: space-between; padding-bottom: 8px; font-size: 12px; border-bottom: 1px solid #cbd5e1;">
                <span>zzgl. ${q.tax_rate || 19}% MwSt.:</span>
                <span>${formatCurrency(taxAmt)}</span>
              </div>
              <div style="display: flex; justify-content: space-between; padding-top: 8px; font-size: 15px; font-weight: 700; color: #0f172a;">
                <span>Gesamtbetrag (brutto):</span>
                <span style="color: ${brandColor};">${formatCurrency(grossTotal)}</span>
              </div>
            </div>
          </div>

          <div style="margin-top: 60px; border-top: 1px solid #e2e8f0; padding-top: 20px; font-size: 11px; color: #64748b;">
            <div style="margin-bottom: 16px;">Wir freuen uns auf Ihre Bestätigung. Bei Fragen stehen wir Ihnen jederzeit gerne zur Verfügung.</div>
            <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 16px;">
              <div>
                <strong style="color: #0f172a;">${companyName || ''}</strong><br />
                ${companyStreet ? companyStreet + '<br />' : ''}
                ${companyCity ? companyCity + '<br />' : ''}
                ${companyEmail ? 'E-Mail: ' + companyEmail + '<br />' : ''}
                ${companyWebsite ? 'Web: ' + companyWebsite : ''}
              </div>
              <div>
                <strong style="color: #0f172a;">Bankverbindung:</strong><br />
                ${companyBank ? 'Bank: ' + companyBank + '<br />' : ''}
                ${companyIban ? 'IBAN: ' + companyIban + '<br />' : ''}
                ${companyBic ? 'BIC: ' + companyBic : ''}
              </div>
              <div>
                <strong style="color: #0f172a;">Rechtliche Angaben:</strong><br />
                ${companyDirector ? 'Geschäftsführung: ' + companyDirector + '<br />' : ''}
                ${companyRegister ? 'Register: ' + companyRegister + '<br />' : ''}
                ${companyVatId ? 'USt-IdNr.: ' + companyVatId + '<br />' : ''}
                ${companyTaxId ? 'St.-Nr.: ' + companyTaxId : ''}
              </div>
            </div>
          </div>
        </div>
        <script>
          window.onload = function() {
            setTimeout(function() {
              window.focus();
              window.print();
            }, 500);
          };
        </script>
      </body>
    </html>`;

    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
  };

  const handlePrintQuoteDirectly = () => {
    window.print();
  };

  // Form State
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [quoteNumber, setQuoteNumber] = useState('');
  const [quoteDate, setQuoteDate] = useState(new Date().toISOString().split('T')[0]);
  const [validUntil, setValidUntil] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().split('T')[0];
  });
  const [status, setStatus] = useState('Entwurf');
  const [taxRate, setTaxRate] = useState(19);
  const [notes, setNotes] = useState('Vielen Dank für Ihre Anfrage. Wir bieten Ihnen freibleibend an:');
  const [overallDiscountPercent, setOverallDiscountPercent] = useState<number>(0);
  const [overallDiscountAmount, setOverallDiscountAmount] = useState<number>(0);
  const [itemInputs, setItemInputs] = useState<ItemInput[]>([
    { product_id: '', description: '', warranty_period: '', quantity: 1, unit_price: 0, discount_percent: 0, discount_amount: 0 }
  ]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [quotesRes, customersRes, productsRes, settingsRes] = await Promise.all([
        axios.get('/api/quotes'),
        axios.get('/api/customers'),
        axios.get('/api/products'),
        axios.get('/api/settings').catch(() => ({ data: {} }))
      ]);
      setQuotes(quotesRes.data || []);
      setCustomers(customersRes.data || []);
      const sortedProds = [...(productsRes.data || [])].sort((a, b) => (a.name || '').localeCompare(b.name || '', 'de', { sensitivity: 'base' }));
      setProducts(sortedProds);
      setCompanySettings(settingsRes.data || {});
    } catch (err) {
      console.error('Fehler beim Laden der Daten:', err);
      setError('Fehler beim Laden der Daten.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Sort hook
  const { items: sortedQuotes, requestSort, sortConfig } = useTableSort<Quote>(quotes);

  const getSortIcon = (name: keyof Quote) => {
    if (sortConfig.key !== name) return null;
    return sortConfig.direction === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />;
  };

  const newestCustomerId = useMemo(() => {
    const nonLeads = customers.filter(c => c.type !== 'lead');
    if (nonLeads.length === 0) return null;
    let newest = nonLeads[0];
    for (const c of nonLeads) {
      if (!c.createdAt) continue;
      if (!newest.createdAt || new Date(c.createdAt).getTime() > new Date(newest.createdAt).getTime()) {
        newest = c;
      }
    }
    return newest.id;
  }, [customers]);

  const availableCustomers = useMemo(() => {
    const nonLeads = customers.filter(c => c.type !== 'lead' || (editingQuote && c.id === selectedCustomerId));
    return [...nonLeads].sort((a, b) => {
      const nameA = (a.company_name || a.contact_person || `${a.first_name || ''} ${a.last_name || ''}`.trim() || '').toLowerCase();
      const nameB = (b.company_name || b.contact_person || `${b.first_name || ''} ${b.last_name || ''}`.trim() || '').toLowerCase();
      return nameA.localeCompare(nameB, 'de', { sensitivity: 'base' });
    });
  }, [customers, editingQuote, selectedCustomerId]);

  const resetForm = () => {
    setSelectedCustomerId('');
    setQuoteNumber('');
    setQuoteDate(new Date().toISOString().split('T')[0]);
    const d = new Date();
    d.setDate(d.getDate() + 30);
    setValidUntil(d.toISOString().split('T')[0]);
    setStatus('Entwurf');
    setTaxRate(19);
    setNotes('Vielen Dank für Ihre Anfrage. Wir bieten Ihnen freibleibend an:');
    setOverallDiscountPercent(0);
    setOverallDiscountAmount(0);
    setItemInputs([{ product_id: '', description: '', warranty_period: '', quantity: 1, unit_price: 0, discount_percent: 0, discount_amount: 0 }]);
    setEditingQuote(null);
    setError(null);
  };

  const handleOpenCreateModal = () => {
    resetForm();
    setIsCreateModalOpen(true);
  };

  const handleOpenEditModal = (q: Quote) => {
    setEditingQuote(q);
    setSelectedCustomerId(q.customer_id);
    setQuoteNumber(q.quote_number);
    setQuoteDate(q.quote_date ? q.quote_date.split('T')[0] : new Date().toISOString().split('T')[0]);
    setValidUntil(q.valid_until ? q.valid_until.split('T')[0] : '');
    setStatus(q.status);
    setTaxRate(q.tax_rate ?? 19);
    setNotes(q.notes || '');

    const loadedItems = q.items.map(it => {
      const uPrice = Math.round(((it.unit_price || 0) + Number.EPSILON) * 100) / 100;
      const origTotal = Math.round(((uPrice * it.quantity) + Number.EPSILON) * 100) / 100;
      const itemDiscAmt = Math.round((Math.max(0, origTotal - (it.total != null ? it.total : origTotal)) + Number.EPSILON) * 100) / 100;
      const itemDiscPerUnit = it.quantity > 0 ? Math.round(((itemDiscAmt / it.quantity) + Number.EPSILON) * 100) / 100 : 0;
      const itemDiscPct = origTotal > 0 ? Math.round((((itemDiscAmt / origTotal) * 100) + Number.EPSILON) * 100) / 100 : 0;
      return {
        product_id: it.product_id || '',
        description: it.description || (it.product?.name || 'Position'),
        warranty_period: it.warranty_period || '',
        quantity: it.quantity,
        unit_price: uPrice,
        discount_percent: itemDiscPct,
        discount_amount: itemDiscPerUnit
      };
    });

    const itemsSum = Math.round((q.items.reduce((sum, item) => sum + (item.total != null ? item.total : (item.unit_price * item.quantity)), 0) + Number.EPSILON) * 100) / 100;
    const discAmt = Math.round((Math.max(0, itemsSum - q.totalAmount) + Number.EPSILON) * 100) / 100;
    const discPct = itemsSum > 0 ? Math.round((((discAmt / itemsSum) * 100) + Number.EPSILON) * 100) / 100 : 0;

    setOverallDiscountAmount(discAmt);
    setOverallDiscountPercent(discPct);
    setItemInputs(loadedItems);
    setIsCreateModalOpen(true);
  };

  const handleAddItemRow = () => {
    setItemInputs(prev => [...prev, { product_id: '', description: '', warranty_period: '', quantity: 1, unit_price: 0, discount_percent: 0, discount_amount: 0 }]);
  };

  const handleRemoveItemRow = (index: number) => {
    if (itemInputs.length === 1) return;
    setItemInputs(prev => prev.filter((_, i) => i !== index));
  };

  const handleItemProductChange = (index: number, productId: string) => {
    const prod = products.find(p => p.id === productId);
    setItemInputs(prev => {
      const next = [...prev];
      if (prod) {
        next[index] = {
          ...next[index],
          product_id: productId,
          description: prod.name + (prod.description ? ` (${prod.description})` : ''),
          unit_price: prod.price,
          discount_percent: 0,
          discount_amount: 0
        };
      } else {
        next[index] = {
          ...next[index],
          product_id: '',
          description: '',
          unit_price: 0,
          discount_percent: 0,
          discount_amount: 0
        };
      }
      return next;
    });
  };

  const handleItemFieldChange = (index: number, field: keyof ItemInput, value: any) => {
    setItemInputs(prev => {
      const next = [...prev];
      next[index] = {
        ...next[index],
        [field]: value
      };
      return next;
    });
  };

  const handleItemDiscountPercentChange = (index: number, pct: number) => {
    setItemInputs(prev => {
      const next = [...prev];
      const item = next[index];
      const uPrice = Math.round(((Number(item.unit_price) || 0) + Number.EPSILON) * 100) / 100;
      const roundedPct = Math.round((Number(pct) || 0) * 100) / 100;
      const amt = Math.round(((uPrice * (roundedPct / 100)) + Number.EPSILON) * 100) / 100;
      next[index] = {
        ...item,
        discount_percent: roundedPct,
        discount_amount: amt
      };
      return next;
    });
  };

  const handleItemDiscountAmountChange = (index: number, amt: number) => {
    setItemInputs(prev => {
      const next = [...prev];
      const item = next[index];
      const uPrice = Math.round(((Number(item.unit_price) || 0) + Number.EPSILON) * 100) / 100;
      const roundedAmt = Math.round(((Number(amt) || 0) + Number.EPSILON) * 100) / 100;
      const pct = uPrice > 0 ? Math.round((((roundedAmt / uPrice) * 100) + Number.EPSILON) * 100) / 100 : 0;
      next[index] = {
        ...item,
        discount_percent: pct,
        discount_amount: roundedAmt
      };
      return next;
    });
  };

  const calculateSubtotal = () => {
    const raw = itemInputs.reduce((sum, item) => {
      const qty = parseInt(String(item.quantity)) || 0;
      const price = Math.round(((parseFloat(String(item.unit_price)) || 0) + Number.EPSILON) * 100) / 100;
      const discAmt = Math.round(((parseFloat(String(item.discount_amount)) || 0) + Number.EPSILON) * 100) / 100;
      const effectivePrice = Math.max(0, price - discAmt);
      return sum + (qty * effectivePrice);
    }, 0);
    return Math.round((raw + Number.EPSILON) * 100) / 100;
  };

  const handleOverallDiscountPercentChange = (pct: number) => {
    const roundedPct = Math.round((Number(pct) || 0) * 100) / 100;
    setOverallDiscountPercent(roundedPct);
    const sub = calculateSubtotal();
    const amt = sub > 0 ? Math.round(((sub * (roundedPct / 100)) + Number.EPSILON) * 100) / 100 : 0;
    setOverallDiscountAmount(amt);
  };

  const handleOverallDiscountAmountChange = (amt: number) => {
    const roundedAmt = Math.round(((Number(amt) || 0) + Number.EPSILON) * 100) / 100;
    setOverallDiscountAmount(roundedAmt);
    const sub = calculateSubtotal();
    const pct = sub > 0 ? Math.round((((roundedAmt / sub) * 100) + Number.EPSILON) * 100) / 100 : 0;
    setOverallDiscountPercent(pct);
  };

  const handleSaveQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!selectedCustomerId) {
      setError('Bitte wählen Sie einen Kunden aus.');
      return;
    }
    const validItems = itemInputs.filter(it => it.description.trim() !== '' || it.product_id);
    if (validItems.length === 0) {
      setError('Bitte fügen Sie mindestens eine gültige Position hinzu.');
      return;
    }

    const subtotal = calculateSubtotal();
    const roundedOverall = Math.round(((Number(overallDiscountAmount) || 0) + Number.EPSILON) * 100) / 100;
    const netTotalAfterDiscount = Math.round((Math.max(0, subtotal - roundedOverall) + Number.EPSILON) * 100) / 100;

    setSubmitting(true);
    try {
      const payload = {
        customer_id: selectedCustomerId,
        quote_number: quoteNumber,
        quote_date: quoteDate,
        valid_until: validUntil,
        status,
        tax_rate: taxRate,
        notes,
        total_amount: netTotalAfterDiscount,
        items: validItems.map(it => {
          const qty = parseInt(String(it.quantity)) || 1;
          const price = Math.round(((parseFloat(String(it.unit_price)) || 0) + Number.EPSILON) * 100) / 100;
          const discAmt = Math.round(((parseFloat(String(it.discount_amount)) || 0) + Number.EPSILON) * 100) / 100;
          const lineTotal = Math.round(((qty * Math.max(0, price - discAmt)) + Number.EPSILON) * 100) / 100;
          return {
            product_id: it.product_id,
            description: it.description,
            warranty_period: it.warranty_period,
            quantity: qty,
            unit_price: price,
            total: lineTotal
          };
        })
      };

      if (editingQuote) {
        await axios.put(`/api/quotes/${editingQuote.id}`, payload);
      } else {
        await axios.post('/api/quotes', payload);
      }

      setIsCreateModalOpen(false);
      resetForm();
      fetchData();
    } catch (err: any) {
      console.error('Fehler beim Speichern des Angebots:', err);
      setError(err.response?.data?.error || 'Fehler beim Speichern des Angebots.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteQuote = async (id: string) => {
    if (!window.confirm('Möchten Sie dieses Angebot wirklich löschen?')) return;
    try {
      await axios.delete(`/api/quotes/${id}`);
      fetchData();
    } catch (err) {
      console.error('Fehler beim Löschen des Angebots:', err);
      alert('Fehler beim Löschen des Angebots.');
    }
  };

  const handleStatusChange = async (q: Quote, newStatus: string) => {
    try {
      await axios.put(`/api/quotes/${q.id}`, { status: newStatus });
      fetchData();
    } catch (err) {
      console.error('Fehler beim Ändern des Status:', err);
    }
  };

  const handleConvertToOrder = async (q: Quote) => {
    if (!window.confirm(`Angebot ${q.quote_number} in eine Bestellung (Verkauf) umwandeln? Das Angebot wird als "Angenommen" markiert und Lagerbestände aktualisiert.`)) {
      return;
    }
    try {
      await axios.post(`/api/quotes/${q.id}/convert-to-order`);
      alert(`Angebot ${q.quote_number} wurde erfolgreich in eine Bestellung umgewandelt!`);
      fetchData();
    } catch (err: any) {
      console.error('Fehler beim Umwandeln:', err);
      alert(err.response?.data?.error || 'Fehler beim Umwandeln in eine Bestellung.');
    }
  };

  // Filtered quotes
  const filteredQuotes = (sortedQuotes || quotes || []).filter(q => {
    if (!q) return false;
    const custName = q.customer?.company_name || `${q.customer?.first_name || ''} ${q.customer?.last_name || ''}`.trim() || q.customer?.contact_person || '';
    const search = searchQuery || '';
    const matchSearch =
      (q.quote_number && q.quote_number.toLowerCase().includes(search.toLowerCase())) ||
      custName.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === 'all' || q.status === statusFilter;
    return matchSearch && matchStatus;
  });

  // Top stats
  const totalVolume = quotes.reduce((sum, q) => sum + q.totalAmount, 0);
  const openCount = quotes.filter(q => q.status === 'Entwurf' || q.status === 'Versendet').length;
  const acceptedCount = quotes.filter(q => q.status === 'Angenommen').length;

  const getStatusBadge = (st: string) => {
    switch (st) {
      case 'Angenommen':
        return <span className="badge badge-success" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><CheckCircle size={12} /> Angenommen</span>;
      case 'Versendet':
        return <span className="badge badge-warning" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><Send size={12} /> Versendet</span>;
      case 'Abgelehnt':
        return <span className="badge badge-danger" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><AlertCircle size={12} /> Abgelehnt</span>;
      case 'Storniert':
        return <span className="badge" style={{ background: 'rgba(148, 163, 184, 0.2)', color: '#94a3b8' }}>Storniert</span>;
      default:
        return <span className="badge" style={{ background: 'rgba(59, 130, 246, 0.2)', color: '#60a5fa' }}><Clock size={12} /> Entwurf</span>;
    }
  };

  // Briefkopf settings helper values
  const companyName = companySettings.briefkopf_company || companySettings.company_name || 'Doc Laser GmbH';
  const companyStreet = companySettings.briefkopf_street || companySettings.company_address?.split('\n')[0] || '';
  const companyCity = companySettings.briefkopf_city || companySettings.company_address?.split('\n')[1] || '';
  const companyFullAddress = [companyStreet, companyCity].filter(Boolean).join(', ') || companySettings.company_address || '';
  const companyEmail = companySettings.briefkopf_email || companySettings.company_email || '';
  const companyWebsite = companySettings.briefkopf_website || companySettings.company_website || '';
  const companyLogo = companySettings.briefkopf_logo || companySettings.company_logo || null;
  const companyDirector = companySettings.briefkopf_director || companySettings.director || '';
  const companyRegister = companySettings.briefkopf_register || companySettings.hrb || '';
  const companyVatId = companySettings.briefkopf_vat_id || companySettings.tax_id || '';
  const companyTaxId = companySettings.briefkopf_tax_id || '';
  const companyBank = companySettings.briefkopf_bank || companySettings.bank_name || '';
  const companyIban = companySettings.briefkopf_iban || companySettings.bank_iban || '';
  const companyBic = companySettings.briefkopf_bic || companySettings.bank_bic || '';

  const formatDate = (dStr?: string | null) => {
    if (!dStr) return '-';
    return new Date(dStr).toLocaleDateString('de-DE');
  };

  return (
    <div>
      {/* Header */}
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h1 className="page-title" style={{ fontSize: '24px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '10px' }}>
            <FileText className="text-accent" size={28} /> Angebote
          </h1>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Erstellen, verwalten und drucken Sie Ihre Verkaufsangebote.
          </p>
        </div>
        <button className="btn btn-primary" onClick={handleOpenCreateModal} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Plus size={18} />
          Neues Angebot erstellen
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid-3" style={{ gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '24px' }}>
        <div className="card" style={{ padding: '20px' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Angebote Gesamt</div>
          <div style={{ fontSize: '24px', fontWeight: 700, marginTop: '8px' }}>{quotes.length}</div>
        </div>
        <div className="card" style={{ padding: '20px' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Offen / Versendet</div>
          <div style={{ fontSize: '24px', fontWeight: 700, marginTop: '8px', color: '#60a5fa' }}>{openCount}</div>
        </div>
        <div className="card" style={{ padding: '20px' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Angenommen</div>
          <div style={{ fontSize: '24px', fontWeight: 700, marginTop: '8px', color: 'var(--success)' }}>{acceptedCount}</div>
        </div>
        <div className="card" style={{ padding: '20px' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Gesamtvolumen</div>
          <div style={{ fontSize: '24px', fontWeight: 700, marginTop: '8px', color: 'var(--accent-primary)' }}>
            {formatCurrency(totalVolume)}
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="card" style={{ padding: '16px', marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: '280px' }}>
          <div style={{ position: 'relative', width: '100%' }}>
            <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
            <input
              type="text"
              className="form-control"
              placeholder="Nach Angebot-Nr. oder Kunde suchen..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              style={{ paddingLeft: '36px' }}
            />
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Status:</span>
          <select
            className="form-control"
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            style={{ width: '160px' }}
          >
            <option value="all">Alle Angebote</option>
            <option value="Entwurf">Entwurf</option>
            <option value="Versendet">Versendet</option>
            <option value="Angenommen">Angenommen</option>
            <option value="Abgelehnt">Abgelehnt</option>
            <option value="Storniert">Storniert</option>
          </select>
        </div>
      </div>

      {/* Quotes Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-responsive">
          <table className="table" style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: 'rgba(255, 255, 255, 0.02)', borderBottom: '1px solid var(--border-color)' }}>
                <th style={{ padding: '14px 16px', textAlign: 'left', cursor: 'pointer' }} onClick={() => requestSort('quote_number')}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    Angebot-Nr. {getSortIcon('quote_number')}
                  </div>
                </th>
                <th style={{ padding: '14px 16px', textAlign: 'left' }}>Kunde</th>
                <th style={{ padding: '14px 16px', textAlign: 'left', cursor: 'pointer' }} onClick={() => requestSort('quote_date')}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    Datum {getSortIcon('quote_date')}
                  </div>
                </th>
                <th style={{ padding: '14px 16px', textAlign: 'left' }}>Gültig bis</th>
                <th style={{ padding: '14px 16px', textAlign: 'left', cursor: 'pointer' }} onClick={() => requestSort('status')}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    Status {getSortIcon('status')}
                  </div>
                </th>
                <th style={{ padding: '14px 16px', textAlign: 'right', cursor: 'pointer' }} onClick={() => requestSort('totalAmount')}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'flex-end' }}>
                    Gesamtbetrag (netto) {getSortIcon('totalAmount')}
                  </div>
                </th>
                <th style={{ padding: '14px 16px', textAlign: 'center' }}>Aktionen</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '32px', color: 'var(--text-secondary)' }}>
                    Lade Angebote...
                  </td>
                </tr>
              ) : filteredQuotes.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '32px', color: 'var(--text-secondary)' }}>
                    Keine Angebote gefunden.
                  </td>
                </tr>
              ) : (
                filteredQuotes.map(q => {
                  const custName = q.customer
                    ? q.customer.company_name || `${q.customer.first_name || ''} ${q.customer.last_name || ''}`.trim() || q.customer.contact_person
                    : 'Unbekannter Kunde';

                  return (
                    <tr key={q.id} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
                      <td style={{ padding: '14px 16px', fontWeight: 600, color: 'var(--accent-primary)' }}>
                        {q.quote_number}
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <div style={{ fontWeight: 500 }}>{custName}</div>
                        {q.customer?.email && <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{q.customer.email}</div>}
                      </td>
                      <td style={{ padding: '14px 16px', fontSize: '13px' }}>{formatDate(q.quote_date)}</td>
                      <td style={{ padding: '14px 16px', fontSize: '13px', color: 'var(--text-secondary)' }}>{formatDate(q.valid_until)}</td>
                      <td style={{ padding: '14px 16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          {getStatusBadge(q.status)}
                          <select
                            value={q.status}
                            onChange={e => handleStatusChange(q, e.target.value)}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: 'var(--text-secondary)',
                              fontSize: '11px',
                              cursor: 'pointer',
                              padding: '2px'
                            }}
                          >
                            <option value="Entwurf" style={{ background: '#1e293b' }}>Entwurf</option>
                            <option value="Versendet" style={{ background: '#1e293b' }}>Versendet</option>
                            <option value="Angenommen" style={{ background: '#1e293b' }}>Angenommen</option>
                            <option value="Abgelehnt" style={{ background: '#1e293b' }}>Abgelehnt</option>
                            <option value="Storniert" style={{ background: '#1e293b' }}>Storniert</option>
                          </select>
                        </div>
                      </td>
                      <td style={{ padding: '14px 16px', textAlign: 'right', fontWeight: 600 }}>
                        {formatCurrency(q.totalAmount)}
                      </td>
                      <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                          <button
                            className="btn btn-secondary"
                            onClick={() => handlePrintQuote(q)}
                            title="Angebot vorschauen & als PDF drucken"
                            style={{ padding: '6px 10px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                          >
                            <Printer size={14} /> PDF
                          </button>
                          
                          {q.status !== 'Angenommen' && (
                            <button
                              className="btn btn-secondary"
                              onClick={() => handleConvertToOrder(q)}
                              title="In Bestellung umwandeln"
                              style={{ padding: '6px 10px', fontSize: '12px', color: 'var(--success)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                            >
                              <ShoppingCart size={14} /> Umwandeln
                            </button>
                          )}

                          <button
                            className="btn btn-secondary"
                            onClick={() => handleOpenEditModal(q)}
                            title="Angebot bearbeiten"
                            style={{ padding: '6px 10px', fontSize: '12px' }}
                          >
                            <Edit size={14} />
                          </button>
                          <button
                            className="btn btn-secondary"
                            onClick={() => handleDeleteQuote(q.id)}
                            title="Angebot löschen"
                            style={{ padding: '6px 10px', fontSize: '12px', color: 'var(--danger)' }}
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

      {/* CREATE / EDIT MODAL */}
      {isCreateModalOpen && createPortal(
        <div className="modal-backdrop" style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0, 0, 0, 0.92)', backdropFilter: 'blur(4px)',
          display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '20px'
        }}>
          <div className="modal-content" style={{
            width: '100%', maxWidth: '1020px', maxHeight: '90vh', overflowY: 'auto',
            background: '#0f172a', color: '#f8fafc', borderRadius: '16px', border: '1px solid #334155',
            boxShadow: '0 25px 60px rgba(0, 0, 0, 0.35)', padding: '28px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '1px solid #334155', paddingBottom: '16px' }}>
              <h2 style={{ fontSize: '20px', fontWeight: 700, margin: 0, color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FileText color="#00b8ec" size={24} />
                {editingQuote ? `Angebot bearbeiten (${editingQuote.quote_number})` : 'Neues Angebot erstellen'}
              </h2>
              <button onClick={() => setIsCreateModalOpen(false)} style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer' }}>
                <X size={22} />
              </button>
            </div>

            {error && (
              <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', color: '#991b1b', padding: '12px', borderRadius: '8px', marginBottom: '16px', fontSize: '13px' }}>
                {error}
              </div>
            )}

            <form onSubmit={handleSaveQuote}>
              <div className="grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                <div className="form-group">
                  <label className="form-label" style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>Kunde *</label>
                  <select
                    className="form-control"
                    value={selectedCustomerId}
                    onChange={e => setSelectedCustomerId(e.target.value)}
                    style={{ background: '#ffffff', color: '#0f172a', border: '1px solid #cbd5e1' }}
                    required
                  >
                    <option value="" style={{ background: '#ffffff', color: '#0f172a' }}>-- Kunden auswählen --</option>
                    {availableCustomers.map(c => {
                      const isNewest = c.id === newestCustomerId;
                      const contact = c.contact_person || `${c.first_name || ''} ${c.last_name || ''}`.trim();
                      const label = c.company_name ? (contact ? `${c.company_name} (${contact})` : c.company_name) : (contact || 'Kunde');
                      return (
                        <option
                          key={c.id}
                          value={c.id}
                          style={{
                            background: '#ffffff',
                            color: '#0f172a',
                            fontWeight: isNewest ? 'bold' : 'normal',
                          }}
                          className={isNewest ? 'font-bold' : ''}
                        >
                          {label}{isNewest ? ' (Neu)' : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>Angebotsnummer (optional)</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Wird automatisch generiert (z.B. ANG-2026-1001)"
                    value={quoteNumber}
                    onChange={e => setQuoteNumber(e.target.value)}
                    style={{ background: '#ffffff', color: '#0f172a', border: '1px solid #cbd5e1' }}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>Angebotsdatum</label>
                  <input
                    type="date"
                    className="form-control"
                    value={quoteDate}
                    onChange={e => setQuoteDate(e.target.value)}
                    style={{ background: '#ffffff', color: '#0f172a', border: '1px solid #cbd5e1' }}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>Gültig bis</label>
                  <input
                    type="date"
                    className="form-control"
                    value={validUntil}
                    onChange={e => setValidUntil(e.target.value)}
                    style={{ background: '#ffffff', color: '#0f172a', border: '1px solid #cbd5e1' }}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>Status</label>
                  <select
                    className="form-control"
                    value={status}
                    onChange={e => setStatus(e.target.value)}
                    style={{ background: '#ffffff', color: '#0f172a', border: '1px solid #cbd5e1' }}
                  >
                    <option value="Entwurf" style={{ background: '#ffffff', color: '#0f172a' }}>Entwurf</option>
                    <option value="Versendet" style={{ background: '#ffffff', color: '#0f172a' }}>Versendet</option>
                    <option value="Angenommen" style={{ background: '#ffffff', color: '#0f172a' }}>Angenommen</option>
                    <option value="Abgelehnt" style={{ background: '#ffffff', color: '#0f172a' }}>Abgelehnt</option>
                    <option value="Storniert" style={{ background: '#ffffff', color: '#0f172a' }}>Storniert</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>Mehrwertsteuer (%)</label>
                  <input
                    type="number"
                    className="form-control"
                    value={taxRate}
                    onChange={e => setTaxRate(parseFloat(e.target.value) || 0)}
                    style={{ background: '#ffffff', color: '#0f172a', border: '1px solid #cbd5e1' }}
                  />
                </div>
              </div>

              {/* Items Section */}
              <div style={{ marginTop: '24px', marginBottom: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <h3 style={{ fontSize: '15px', fontWeight: 600, margin: 0, color: '#0f172a' }}>Positionen / Produkte</h3>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleAddItemRow}
                    style={{ fontSize: '12px', padding: '6px 12px', display: 'flex', alignItems: 'center', gap: '4px', background: '#e2e8f0', color: '#0f172a', border: '1px solid #cbd5e1' }}
                  >
                    <Plus size={14} /> Position hinzufügen
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', overflowX: 'auto', paddingBottom: '6px' }}>
                  {itemInputs.map((item, idx) => {
                    const uPrice = Math.round(((parseFloat(String(item.unit_price)) || 0) + Number.EPSILON) * 100) / 100;
                    const discAmt = Math.round(((parseFloat(String(item.discount_amount)) || 0) + Number.EPSILON) * 100) / 100;
                    const qty = parseInt(String(item.quantity)) || 0;
                    const lineTotal = Math.round(((qty * Math.max(0, uPrice - discAmt)) + Number.EPSILON) * 100) / 100;

                    return (
                      <div 
                        key={idx} 
                        style={{ 
                          padding: '12px', 
                          background: '#ffffff', 
                          border: '1px solid #e2e8f0', 
                          borderRadius: '10px', 
                          display: 'grid', 
                          gridTemplateColumns: 'minmax(130px, 1.2fr) minmax(140px, 1.5fr) 105px 55px 75px 70px 75px 90px 30px', 
                          gap: '8px', 
                          alignItems: 'center', 
                          boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
                          minWidth: '820px'
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <label style={{ fontSize: '11px', color: '#475569', display: 'block', marginBottom: '4px', fontWeight: 600 }}>Produkt</label>
                          <select
                            className="form-control"
                            value={item.product_id}
                            onChange={e => handleItemProductChange(idx, e.target.value)}
                            style={{ width: '100%', minWidth: 0, boxSizing: 'border-box', fontSize: '11px', background: '#f8fafc', color: '#0f172a', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '5px 6px' }}
                          >
                            <option value="" style={{ background: '#ffffff', color: '#0f172a' }}>-- Manuell --</option>
                            {products.map(p => (
                              <option key={p.id} value={p.id} style={{ background: '#ffffff', color: '#0f172a' }}>{p.name} ({formatCurrency(p.price)})</option>
                            ))}
                          </select>
                        </div>

                        <div style={{ minWidth: 0 }}>
                          <label style={{ fontSize: '11px', color: '#475569', display: 'block', marginBottom: '4px', fontWeight: 600 }}>Beschreibung *</label>
                          <input
                            type="text"
                            className="form-control"
                            placeholder="Beschreibung"
                            value={item.description}
                            onChange={e => handleItemFieldChange(idx, 'description', e.target.value)}
                            style={{ width: '100%', minWidth: 0, boxSizing: 'border-box', fontSize: '11px', background: '#f8fafc', color: '#0f172a', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '5px 6px' }}
                            required
                          />
                        </div>

                        <div style={{ minWidth: 0 }}>
                          <label style={{ fontSize: '11px', color: '#475569', display: 'block', marginBottom: '4px', fontWeight: 600 }} title="Laufzeit der Gewährleistung">Gewährleistung</label>
                          <input
                            type="text"
                            list={`warranty-options-${idx}`}
                            className="form-control"
                            placeholder="z.B. 24 Monate"
                            value={item.warranty_period || ''}
                            onChange={e => handleItemFieldChange(idx, 'warranty_period', e.target.value)}
                            style={{ width: '100%', minWidth: 0, boxSizing: 'border-box', fontSize: '11px', background: '#f8fafc', color: '#0f172a', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '5px 6px' }}
                          />
                          <datalist id={`warranty-options-${idx}`}>
                            <option value="12 Monate" />
                            <option value="24 Monate" />
                            <option value="36 Monate" />
                            <option value="48 Monate" />
                            <option value="60 Monate" />
                            <option value="ohne Gewährleistung" />
                          </datalist>
                        </div>

                        <div style={{ minWidth: 0 }}>
                          <label style={{ fontSize: '11px', color: '#475569', display: 'block', marginBottom: '4px', fontWeight: 600 }}>Menge</label>
                          <input
                            type="number"
                            min="1"
                            className="form-control"
                            value={item.quantity}
                            onChange={e => handleItemFieldChange(idx, 'quantity', parseInt(e.target.value) || 1)}
                            style={{ width: '100%', minWidth: 0, boxSizing: 'border-box', fontSize: '11px', background: '#f8fafc', color: '#0f172a', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '5px 4px', textAlign: 'center' }}
                            required
                          />
                        </div>

                        <div style={{ minWidth: 0 }}>
                          <label style={{ fontSize: '11px', color: '#475569', display: 'block', marginBottom: '4px', fontWeight: 600 }}>Preis (€)</label>
                          <input
                            type="number"
                            step="0.01"
                            className="form-control"
                            value={item.unit_price}
                            onChange={e => handleItemFieldChange(idx, 'unit_price', parseFloat(e.target.value) || 0)}
                            style={{ width: '100%', minWidth: 0, boxSizing: 'border-box', fontSize: '11px', background: '#f8fafc', color: '#0f172a', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '5px 4px', textAlign: 'right' }}
                            required
                          />
                        </div>

                        <div style={{ minWidth: 0 }}>
                          <label style={{ fontSize: '11px', color: '#475569', display: 'block', marginBottom: '4px', fontWeight: 600 }}>Rabatt (%)</label>
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            max="100"
                            placeholder="0"
                            className="form-control"
                            value={item.discount_percent || ''}
                            onChange={e => handleItemDiscountPercentChange(idx, parseFloat(e.target.value) || 0)}
                            style={{ width: '100%', minWidth: 0, boxSizing: 'border-box', fontSize: '11px', background: '#f8fafc', color: '#0f172a', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '5px 4px', textAlign: 'right' }}
                          />
                        </div>

                        <div style={{ minWidth: 0 }}>
                          <label style={{ fontSize: '11px', color: '#475569', display: 'block', marginBottom: '4px', fontWeight: 600 }}>Rabatt (€)</label>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="0.00"
                            className="form-control"
                            value={item.discount_amount || ''}
                            onChange={e => handleItemDiscountAmountChange(idx, parseFloat(e.target.value) || 0)}
                            style={{ width: '100%', minWidth: 0, boxSizing: 'border-box', fontSize: '11px', background: '#f8fafc', color: '#0f172a', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '5px 4px', textAlign: 'right' }}
                          />
                        </div>

                        <div style={{ minWidth: 0, textAlign: 'right' }}>
                          <label style={{ fontSize: '11px', color: '#475569', display: 'block', marginBottom: '4px', fontWeight: 600, textAlign: 'right' }}>Gesamt</label>
                          <div style={{ fontSize: '12px', fontWeight: 700, color: '#0284c7', paddingTop: '6px', whiteSpace: 'nowrap', textAlign: 'right' }}>
                            {formatCurrency(lineTotal)}
                          </div>
                        </div>

                        <div style={{ textAlign: 'right', paddingTop: '16px' }}>
                          <button
                            type="button"
                            onClick={() => handleRemoveItemRow(idx)}
                            disabled={itemInputs.length === 1}
                            style={{ background: 'none', border: 'none', color: itemInputs.length === 1 ? '#94a3b8' : '#ef4444', cursor: itemInputs.length === 1 ? 'not-allowed' : 'pointer' }}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Subtotals & Calculations */}
              <div style={{ padding: '18px', background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '10px', marginBottom: '20px', boxShadow: '0 2px 4px rgba(0,0,0,0.04)' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'flex-end', fontSize: '13px', color: '#334155' }}>
                  <div>Netto Zwischensumme: <strong>{formatCurrency(calculateSubtotal())}</strong></div>
                  
                  {/* Gesamtrabatt Inputs */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: '#f8fafc', padding: '6px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', margin: '4px 0' }}>
                    <span style={{ fontWeight: 600, color: '#475569', fontSize: '12px' }}>Gesamtrabatt:</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max="100"
                        placeholder="0"
                        value={overallDiscountPercent || ''}
                        onChange={e => handleOverallDiscountPercentChange(parseFloat(e.target.value) || 0)}
                        style={{ width: '65px', padding: '3px 6px', fontSize: '12px', background: '#ffffff', color: '#0f172a', border: '1px solid #cbd5e1', borderRadius: '4px', textAlign: 'right' }}
                      />
                      <span style={{ fontSize: '12px', color: '#64748b' }}>%</span>
                    </div>
                    <span style={{ color: '#94a3b8' }}>oder</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        value={overallDiscountAmount || ''}
                        onChange={e => handleOverallDiscountAmountChange(parseFloat(e.target.value) || 0)}
                        style={{ width: '85px', padding: '3px 6px', fontSize: '12px', background: '#ffffff', color: '#0f172a', border: '1px solid #cbd5e1', borderRadius: '4px', textAlign: 'right' }}
                      />
                      <span style={{ fontSize: '12px', color: '#64748b' }}>€</span>
                    </div>
                  </div>

                  {overallDiscountAmount > 0 && (
                    <>
                      <div style={{ color: '#dc2626' }}>
                        Abzüglich Rabatt ({overallDiscountPercent.toFixed(2).replace('.', ',')} %): <strong>- {formatCurrency(overallDiscountAmount)}</strong>
                      </div>
                      <div style={{ fontWeight: 600, color: '#0f172a', borderTop: '1px dashed #cbd5e1', paddingTop: '4px' }}>
                        Netto nach Rabatt: {formatCurrency(Math.max(0, calculateSubtotal() - overallDiscountAmount))}
                      </div>
                    </>
                  )}

                  <div>zzgl. {taxRate}% MwSt.: <strong>{formatCurrency(Math.max(0, calculateSubtotal() - overallDiscountAmount) * (taxRate / 100))}</strong></div>
                  
                  <div style={{ fontSize: '16px', fontWeight: 700, color: '#00b8ec', borderTop: '2px solid #cbd5e1', paddingTop: '8px', marginTop: '4px' }}>
                    Gesamtbetrag (brutto): {formatCurrency(Math.max(0, calculateSubtotal() - overallDiscountAmount) * (1 + taxRate / 100))}
                  </div>
                </div>
              </div>

              {/* Notes */}
              <div className="form-group" style={{ marginBottom: '24px' }}>
                <label className="form-label" style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>Anmerkungen / Bedingungen</label>
                <textarea
                  className="form-control"
                  rows={3}
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="z.B. Lieferzeit, Zahlungsbedingungen..."
                  style={{ background: '#ffffff', color: '#0f172a', border: '1px solid #cbd5e1' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', borderTop: '1px solid #e2e8f0', paddingTop: '16px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setIsCreateModalOpen(false)}
                  style={{ background: '#e2e8f0', color: '#0f172a', border: '1px solid #cbd5e1' }}
                >
                  Abbrechen
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={submitting}
                  style={{ background: '#00b8ec', color: '#ffffff', border: 'none' }}
                >
                  {submitting ? 'Speichere...' : (editingQuote ? 'Angebot aktualisieren' : 'Angebot erstellen')}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* PRINTABLE PDF MODAL / OVERLAY */}
      {false && createPortal(
        <div className="print-modal-overlay" style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.9)', backdropFilter: 'blur(10px)',
          display: 'flex', flexDirection: 'column', alignItems: 'center', zIndex: 2000, padding: '20px', overflowY: 'auto'
        }}>
          {/* Action Bar (hidden on print) */}
          <div className="no-print" style={{
            width: '100%', maxWidth: '800px', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            background: 'var(--bg-card)', padding: '16px 24px', borderRadius: '12px', marginBottom: '20px',
            border: '1px solid var(--border-color)', boxShadow: '0 10px 25px rgba(0, 0, 0, 0.5)'
          }}>
            <div style={{ fontWeight: 600, fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Printer size={20} className="text-accent" /> PDF Vorschau: {printQuote.quote_number}
            </div>
            <div style={{ display: 'flex', gap: '12px' }}>
              <button
                className="btn btn-primary"
                onClick={handlePrintQuoteDirectly}
                style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#00b8ec', color: '#ffffff' }}
              >
                <Printer size={16} /> PDF drucken / herunterladen
              </button>
              <button
                className="btn btn-secondary"
                onClick={() => setPrintQuote(null)}
              >
                Schließen
              </button>
            </div>
          </div>

          {/* Printable Document A4 Sheet */}
          <div id="printable-quote" className="quote-paper" style={{
            width: '800px', minHeight: '1050px', background: '#ffffff', color: '#1e293b',
            padding: '48px', borderRadius: '4px', boxShadow: '0 20px 40px rgba(0, 0, 0, 0.3)',
            fontFamily: "'Inter', Arial, sans-serif", fontSize: '13px', lineHeight: 1.5, position: 'relative'
          }}>
            {/* Header: Company Info & Logo */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: `2px solid ${brandColor}`, paddingBottom: '20px', marginBottom: '32px' }}>
              <div>
                {companyLogo ? (
                  <img src={companyLogo} alt="Logo" style={{ maxHeight: '55px', maxWidth: '200px', objectFit: 'contain', marginBottom: '6px' }} />
                ) : (
                  <img src="/logo.png" alt="Logo" style={{ height: '48px', objectFit: 'contain', marginBottom: '6px' }} />
                )}
                <div style={{ fontWeight: 700, fontSize: '18px', color: '#0f172a' }}>
                  {companyName}
                </div>
                {companyFullAddress && (
                  <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                    {companyFullAddress}
                  </div>
                )}
                {(companyPhone || companyEmail || companyWebsite) && (
                  <div style={{ fontSize: '11px', color: '#64748b' }}>
                    {companyPhone && `Tel: ${companyPhone}`} {companyPhone && (companyEmail || companyWebsite) ? '· ' : ''}
                    {companyEmail && `E-Mail: ${companyEmail}`} {companyEmail && companyWebsite ? '· ' : ''}
                    {companyWebsite && `Web: ${companyWebsite}`}
                  </div>
                )}
              </div>

              <div style={{ textAlign: 'right' }}>
                <h1 style={{ fontSize: '26px', fontWeight: 800, color: brandColor, margin: 0, textTransform: 'uppercase', letterSpacing: '1px' }}>
                  ANGEBOT
                </h1>
                <div style={{ marginTop: '8px', fontSize: '12px' }}>
                  <div><strong>Angebot-Nr.:</strong> {printQuote.quote_number}</div>
                  <div><strong>Datum:</strong> {formatDate(printQuote.quote_date)}</div>
                  {printQuote.valid_until && <div><strong>Gültig bis:</strong> {formatDate(printQuote.valid_until)}</div>}
                  {printQuote.customer?.customer_number && <div><strong>Kunden-Nr.:</strong> {printQuote.customer.customer_number}</div>}
                </div>
              </div>
            </div>

            {/* Recipient Address Block */}
            <div style={{ marginBottom: '36px', width: '360px', background: '#f8fafc', padding: '16px', borderRadius: '8px', borderLeft: `4px solid ${brandColor}` }}>
              <div style={{ fontSize: '9px', textTransform: 'uppercase', color: '#94a3b8', borderBottom: '1px solid #e2e8f0', paddingBottom: '4px', marginBottom: '8px', letterSpacing: '0.5px' }}>
                {companyName} {companyFullAddress ? `· ${companyFullAddress}` : ''}
              </div>

              <div style={{ fontSize: '10px', textTransform: 'uppercase', color: '#64748b', marginBottom: '4px', fontWeight: 600 }}>Empfänger</div>

              {printQuote.customer?.salutation && (
                <div style={{ fontSize: '13px', color: '#334155' }}>{printQuote.customer.salutation}</div>
              )}

              {printQuote.customer?.company_name && (
                <div style={{ fontWeight: 700, fontSize: '14px', color: '#0f172a' }}>{printQuote.customer.company_name}</div>
              )}

              <div style={{ fontWeight: printQuote.customer?.company_name ? 500 : 700, fontSize: '13px', color: '#0f172a' }}>
                {printQuote.customer?.first_name || ''} {printQuote.customer?.last_name || printQuote.customer?.contact_person || ''}
              </div>

              {printQuote.customer?.street && <div style={{ fontSize: '13px', color: '#334155' }}>{printQuote.customer.street}</div>}

              {(printQuote.customer?.zip || printQuote.customer?.city) && (
                <div style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a' }}>
                  {printQuote.customer?.country_code ? `${printQuote.customer.country_code}-` : ''}{printQuote.customer?.zip || ''} {printQuote.customer?.city || ''}
                </div>
              )}

              {!printQuote.customer?.street && printQuote.customer?.address && (
                <div style={{ fontSize: '13px', color: '#334155', whiteSpace: 'pre-line', marginTop: '2px' }}>
                  {printQuote.customer.address}
                </div>
              )}

              {printQuote.customer?.phone && (
                <div style={{ fontSize: '11px', color: '#64748b', marginTop: '6px' }}>Tel: {printQuote.customer.phone}</div>
              )}
              {printQuote.customer?.email && (
                <div style={{ fontSize: '11px', color: '#64748b' }}>E-Mail: {printQuote.customer.email}</div>
              )}
            </div>

            {/* Introductory Text */}
            <div style={{ marginBottom: '24px' }}>
              <div style={{ fontWeight: 600, fontSize: '15px', marginBottom: '8px', color: '#0f172a' }}>
                Sehr geehrte Damen und Herren,
              </div>
              <p style={{ margin: 0, color: '#334155' }}>
                {printQuote.notes || 'vielen Dank für Ihr Interesse und das angenehme Gespräch. Gerne unterbreiten wir Ihnen nachfolgendes Angebot:'}
              </p>
            </div>

            {/* Items Table */}
            <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '32px' }}>
              <thead>
                <tr style={{ background: '#f1f5f9', borderBottom: `2px solid ${brandColor}`, color: brandColor, fontSize: '11px', textTransform: 'uppercase' }}>
                  <th style={{ padding: '10px 12px', textAlign: 'center', width: '40px' }}>Pos.</th>
                  <th style={{ padding: '10px 12px', textAlign: 'center', width: '64px' }}>Bild</th>
                  <th style={{ padding: '10px 12px', textAlign: 'left' }}>Bezeichnung / Beschreibung</th>
                  <th style={{ padding: '10px 12px', textAlign: 'center', width: '70px' }}>Menge</th>
                  <th style={{ padding: '10px 12px', textAlign: 'right', width: '110px' }}>Einzelpreis</th>
                  <th style={{ padding: '10px 12px', textAlign: 'right', width: '110px' }}>Gesamtpreis</th>
                </tr>
              </thead>
              <tbody>
                {printQuote.items.map((it, idx) => {
                  const pImg = it.product?.image_url;
                  return (
                    <tr key={idx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '12px', textAlign: 'center', color: '#64748b', verticalAlign: 'middle' }}>{idx + 1}</td>
                      <td style={{ padding: '6px 8px', textAlign: 'center', verticalAlign: 'middle' }}>
                        {pImg ? (
                          <img 
                            src={pImg} 
                            alt={it.description || 'Produkt'} 
                            style={{ 
                              width: '46px', 
                              height: '46px', 
                              objectFit: 'contain', 
                              borderRadius: '4px',
                              border: '1px solid #cbd5e1',
                              background: '#ffffff',
                              padding: '2px',
                              display: 'block',
                              margin: '0 auto'
                            }} 
                          />
                        ) : (
                          <div style={{
                            width: '42px',
                            height: '42px',
                            borderRadius: '4px',
                            border: '1px dashed #cbd5e1',
                            background: '#f8fafc',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#cbd5e1',
                            fontSize: '11px',
                            margin: '0 auto'
                          }}>
                            —
                          </div>
                        )}
                      </td>
                      <td style={{ padding: '12px', verticalAlign: 'middle' }}>
                        <div style={{ fontWeight: 600, color: '#0f172a' }}>{it.description}</div>
                        {it.product?.sku && <div style={{ fontSize: '11px', color: '#64748b' }}>Art-Nr: {it.product.sku}</div>}
                        {(() => {
                          const origTotal = Math.round(((it.unit_price * it.quantity) + Number.EPSILON) * 100) / 100;
                          const lineDiscAmt = Math.round((Math.max(0, origTotal - (it.total != null ? it.total : origTotal)) + Number.EPSILON) * 100) / 100;
                          const lineDiscPct = origTotal > 0 ? ((lineDiscAmt / origTotal) * 100) : 0;
                          if (lineDiscAmt <= 0.009) return null;
                          return (
                            <div style={{ fontSize: '11px', color: '#dc2626', marginTop: '4px' }}>
                              <strong>Rabatt:</strong> -{formatCurrency(lineDiscAmt)} (${lineDiscPct.toFixed(2).replace('.', ',')} %)
                            </div>
                          );
                        })()}
                        {it.warranty_period && (
                          <div style={{ fontSize: '11px', color: '#334155', marginTop: '4px' }}>
                            <strong>Gewährleistung:</strong> {it.warranty_period.replace(/^(gewährleistung|laufzeit der gewährleistung|garantie):?\s*/i, '')}
                          </div>
                        )}
                        {it.product?.description && <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px', whiteSpace: 'pre-wrap' }}>{it.product.description}</div>}
                        {it.product?.scope_of_delivery && <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px', whiteSpace: 'pre-wrap' }}><strong>Lieferumfang:</strong> {it.product.scope_of_delivery}</div>}
                      </td>
                      <td style={{ padding: '12px', textAlign: 'center', verticalAlign: 'middle' }}>{it.quantity}</td>
                      <td style={{ padding: '12px', textAlign: 'right', verticalAlign: 'middle' }}>{formatCurrency(it.unit_price)}</td>
                      <td style={{ padding: '12px', textAlign: 'right', fontWeight: 600, verticalAlign: 'middle' }}>{formatCurrency(it.total)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Sums Calculation */}
            {(() => {
              const origItemsSum = Math.round((printQuote.items.reduce((sum, item) => sum + (item.unit_price * item.quantity), 0) + Number.EPSILON) * 100) / 100;
              const itemsSum = Math.round((printQuote.items.reduce((sum, item) => sum + (item.total != null ? item.total : (item.unit_price * item.quantity)), 0) + Number.EPSILON) * 100) / 100;
              const itemDiscountsSum = Math.round((Math.max(0, origItemsSum - itemsSum) + Number.EPSILON) * 100) / 100;
              const overallDiscount = Math.round((Math.max(0, itemsSum - printQuote.totalAmount) + Number.EPSILON) * 100) / 100;
              const totalDiscountAmt = Math.round((Math.max(0, origItemsSum - printQuote.totalAmount) + Number.EPSILON) * 100) / 100;
              const totalDiscountPct = origItemsSum > 0 ? (totalDiscountAmt / origItemsSum) * 100 : 0;
              const overallDiscountPct = itemsSum > 0 ? (overallDiscount / itemsSum) * 100 : 0;
              const taxAmt = Math.round((printQuote.totalAmount * ((printQuote.tax_rate || 19) / 100) + Number.EPSILON) * 100) / 100;
              const grossTotal = Math.round((printQuote.totalAmount + taxAmt + Number.EPSILON) * 100) / 100;

              return (
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '40px' }}>
                  <div style={{ width: '320px', background: '#f8fafc', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '6px', fontSize: '12px' }}>
                      <span>Netto Zwischensumme:</span>
                      <span>{formatCurrency(totalDiscountAmt > 0.009 ? origItemsSum : itemsSum)}</span>
                    </div>
                    {totalDiscountAmt > 0.009 && (
                      <>
                        {itemDiscountsSum > 0.009 && overallDiscount > 0.009 ? (
                          <>
                            <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '4px', fontSize: '12px', color: '#dc2626' }}>
                              <span>Positionsrabatte:</span>
                              <span>- {formatCurrency(itemDiscountsSum)}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '4px', fontSize: '12px', color: '#dc2626' }}>
                              <span>Zusatzrabatt ({overallDiscountPct.toFixed(2).replace('.', ',')} %):</span>
                              <span>- {formatCurrency(overallDiscount)}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '6px', fontSize: '12px', color: '#dc2626', fontWeight: 600 }}>
                              <span>Gesamtrabatt ({totalDiscountPct.toFixed(2).replace('.', ',')} %):</span>
                              <span>- {formatCurrency(totalDiscountAmt)}</span>
                            </div>
                          </>
                        ) : (
                          <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '6px', fontSize: '12px', color: '#dc2626' }}>
                            <span>Rabatt ({totalDiscountPct.toFixed(2).replace('.', ',')} %):</span>
                            <span>- {formatCurrency(totalDiscountAmt)}</span>
                          </div>
                        )}
                        <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '6px', fontSize: '12px', fontWeight: 600 }}>
                          <span>Netto nach Rabatt:</span>
                          <span>{formatCurrency(printQuote.totalAmount)}</span>
                        </div>
                      </>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px', fontSize: '12px', borderBottom: '1px solid #cbd5e1' }}>
                      <span>zzgl. {printQuote.tax_rate || 19}% MwSt.:</span>
                      <span>{formatCurrency(taxAmt)}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '8px', fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>
                      <span>Gesamtbetrag (brutto):</span>
                      <span style={{ color: brandColor }}>{formatCurrency(grossTotal)}</span>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Footer / Terms */}
            <div style={{ marginTop: 'auto', borderTop: '1px solid #e2e8f0', paddingTop: '20px', fontSize: '11px', color: '#64748b' }}>
              <div style={{ marginBottom: '16px' }}>
                Wir freuen uns auf Ihre Bestätigung. Bei Fragen stehen wir Ihnen jederzeit gerne zur Verfügung.
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' }}>
                <div>
                  <strong style={{ color: '#0f172a' }}>{companyName}</strong><br />
                  {companyStreet && <span>{companyStreet}<br /></span>}
                  {companyCity && <span>{companyCity}<br /></span>}
                  {companyEmail && <span>E-Mail: {companyEmail}<br /></span>}
                  {companyWebsite && <span>Web: {companyWebsite}</span>}
                </div>
                <div>
                  <strong style={{ color: '#0f172a' }}>Bankverbindung:</strong><br />
                  {companyBank && <span>Bank: {companyBank}<br /></span>}
                  {companyIban && <span>IBAN: {companyIban}<br /></span>}
                  {companyBic && <span>BIC: {companyBic}</span>}
                </div>
                <div>
                  <strong style={{ color: '#0f172a' }}>Rechtliche Angaben:</strong><br />
                  {companyDirector && <span>Geschäftsführung: {companyDirector}<br /></span>}
                  {companyRegister && <span>Register: {companyRegister}<br /></span>}
                  {companyVatId && <span>USt-IdNr.: {companyVatId}<br /></span>}
                  {companyTaxId && <span>St.-Nr.: {companyTaxId}</span>}
                </div>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Print CSS Rules */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm 15mm;
          }
          html, body {
            background: #ffffff !important;
            color: #000000 !important;
            margin: 0 !important;
            padding: 0 !important;
            height: auto !important;
            overflow: visible !important;
          }
          body * {
            visibility: hidden !important;
          }
          .print-modal-overlay,
          .print-modal-overlay *,
          #printable-quote,
          #printable-quote * {
            visibility: visible !important;
          }
          .print-modal-overlay {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            height: auto !important;
            background: #ffffff !important;
            color: #000000 !important;
            padding: 0 !important;
            margin: 0 !important;
            box-shadow: none !important;
            backdrop-filter: none !important;
            display: block !important;
          }
          .no-print {
            display: none !important;
          }
          #printable-quote {
            box-shadow: none !important;
            border: none !important;
            width: 100% !important;
            padding: 0 !important;
            margin: 0 !important;
            border-radius: 0 !important;
            background: #ffffff !important;
            color: #000000 !important;
          }
        }
      `}</style>
    </div>
  );
}

export default Quotes;
