import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { 
  Calculator, 
  Package, 
  Calendar, 
  DollarSign, 
  Percent, 
  Printer, 
  Copy, 
  Check, 
  ArrowRight, 
  FileSpreadsheet, 
  User, 
  Info,
  Clock,
  Sparkles,
  ShoppingBag
} from 'lucide-react';

interface Product {
  id: string;
  name: string;
  price: number;
  sku: string;
  image_url?: string;
  description?: string;
}

interface Customer {
  id: string;
  company_name?: string;
  contact_person: string;
  street?: string;
  zip?: string;
  city?: string;
  country_code?: string;
}

export default function FinancingCalculator() {
  const navigate = useNavigate();

  // Master Data
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);

  // Selections & Inputs
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [customProductName, setCustomProductName] = useState<string>('');
  const [sellingPrice, setSellingPrice] = useState<number>(0);
  const [processingFee, setProcessingFee] = useState<number>(90); // Default: 90€ standard fee
  const [downPayment, setDownPayment] = useState<number>(0);
  const [selectedMonths, setSelectedMonths] = useState<number>(12); // Default: 12 months
  const [customMonthsInput, setCustomMonthsInput] = useState<string>('12');
  const [interestRate, setInterestRate] = useState<number>(0); // Default 0% (0%-Finanzierung)
  const [isGrossPrice, setIsGrossPrice] = useState<boolean>(true); // Gross vs Net
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

  // Standard predefined terms
  const STANDARD_TERMS = [6, 12, 18, 24, 36];

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [prodRes, custRes] = await Promise.all([
          axios.get('/api/products'),
          axios.get('/api/customers')
        ]);
        setProducts(prodRes.data || []);
        setCustomers(custRes.data || []);
      } catch (err) {
        console.error('Error loading master data for financing calculator:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // When product is selected, pre-fill price
  const handleProductChange = (productId: string) => {
    setSelectedProductId(productId);
    const prod = products.find(p => p.id === productId);
    if (prod) {
      setCustomProductName(prod.name);
      setSellingPrice(Number(prod.price) || 0);
    } else {
      setCustomProductName('');
      setSellingPrice(0);
    }
  };

  // When a quick-term button is clicked
  const handleTermSelect = (months: number) => {
    setSelectedMonths(months);
    setCustomMonthsInput(String(months));
  };

  // When custom months input changes
  const handleCustomMonthsChange = (val: string) => {
    setCustomMonthsInput(val);
    const parsed = parseInt(val, 10);
    if (!isNaN(parsed) && parsed > 0) {
      setSelectedMonths(parsed);
    }
  };

  // Calculation logic
  const calculation = useMemo(() => {
    const vk = Math.max(0, Number(sellingPrice) || 0);
    const fee = Math.max(0, Number(processingFee) || 0);
    const down = Math.max(0, Number(downPayment) || 0);
    const months = Math.max(1, selectedMonths || 1);
    const annualInterest = Math.max(0, Number(interestRate) || 0);

    // Total financing principal = Selling Price + Standard Fee
    const grossTotalWithoutInterest = vk + fee;
    // Financed base = (Price + Fee) - Down Payment
    const financedPrincipal = Math.max(0, grossTotalWithoutInterest - down);

    let monthlyRate = 0;
    let totalInterest = 0;
    let totalCost = 0;

    if (annualInterest === 0) {
      // 0% Financing
      monthlyRate = financedPrincipal / months;
      totalCost = grossTotalWithoutInterest;
    } else {
      // Standard monthly annuity calculation
      const monthlyRatePct = (annualInterest / 100) / 12;
      monthlyRate = (financedPrincipal * monthlyRatePct * Math.pow(1 + monthlyRatePct, months)) / 
                    (Math.pow(1 + monthlyRatePct, months) - 1);
      totalCost = down + (monthlyRate * months);
      totalInterest = totalCost - grossTotalWithoutInterest;
    }

    // Net and VAT breakdown
    const netPrice = isGrossPrice ? (vk / 1.19) : vk;
    const vatPrice = isGrossPrice ? (vk - netPrice) : (vk * 0.19);

    return {
      sellingPrice: vk,
      netPrice,
      vatPrice,
      processingFee: fee,
      downPayment: down,
      financedPrincipal,
      monthlyRate,
      totalInterest,
      totalCost,
      months
    };
  }, [sellingPrice, processingFee, downPayment, selectedMonths, interestRate, isGrossPrice]);

  // Comparison matrix for all standard terms
  const comparisonMatrix = useMemo(() => {
    const vk = Math.max(0, Number(sellingPrice) || 0);
    const fee = Math.max(0, Number(processingFee) || 0);
    const down = Math.max(0, Number(downPayment) || 0);
    const annualInterest = Math.max(0, Number(interestRate) || 0);
    const baseFinanced = Math.max(0, (vk + fee) - down);

    return [6, 12, 18, 24, 36, 48].map(m => {
      let rate = 0;
      let total = 0;
      if (annualInterest === 0) {
        rate = baseFinanced / m;
        total = vk + fee;
      } else {
        const monthlyRatePct = (annualInterest / 100) / 12;
        rate = (baseFinanced * monthlyRatePct * Math.pow(1 + monthlyRatePct, m)) / 
               (Math.pow(1 + monthlyRatePct, m) - 1);
        total = down + (rate * m);
      }
      return {
        months: m,
        monthlyRate: rate,
        totalCost: total,
        fee
      };
    });
  }, [sellingPrice, processingFee, downPayment, interestRate]);

  // Copy calculation text to clipboard
  const handleCopySummary = () => {
    const activeProd = products.find(p => p.id === selectedProductId);
    const prodName = activeProd ? activeProd.name : (customProductName || 'Medizintechnisches Gerät');
    
    const text = 
`Finanzierungsangebot für: ${prodName}
VK-Preis: €${calculation.sellingPrice.toFixed(2)} ${isGrossPrice ? '(inkl. MwSt.)' : '(netto)'}
Standard-Bearbeitungsgebühr: €${calculation.processingFee.toFixed(2)}
Anzahlung: €${calculation.downPayment.toFixed(2)}
Gesamtfinanzierungsbetrag: €${calculation.totalCost.toFixed(2)}
Laufzeit: ${calculation.months} Monate
Monatliche Rate: €${calculation.monthlyRate.toFixed(2)} / Monat
Zinssatz: ${interestRate.toFixed(1)}% p.a.`;

    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  // Print financing proposal (DIN A4)
  const handlePrint = async () => {
    let settings: Record<string, string> = {};
    try {
      const { data } = await axios.get('/api/settings');
      settings = data;
    } catch (e) {
      console.error(e);
    }

    const companyName = settings.briefkopf_company || 'Doc Laser GmbH';
    const street = settings.briefkopf_street || 'Auf dem Sand 34';
    const city = settings.briefkopf_city || '40721 Hilden';
    const phone = settings.briefkopf_phone || '02103 / 9165828';
    const email = settings.briefkopf_email || 'info@doclaser.de';
    const website = settings.briefkopf_website || 'www.doclaser.de';
    const iban = settings.briefkopf_iban || 'DE31 3004 0000 0106 7180 00';
    const bic = settings.briefkopf_bic || 'COBADEFFXXX';
    const bank = settings.briefkopf_bank || 'Sparkasse';
    const vatid = settings.briefkopf_vatid || 'DE123456789';
    const logoUrl = settings.briefkopf_logo || '';

    // Convert logo to Base64 so it prints reliably in the new window
    let logoBase64 = '';
    const logoCandidates = [
      logoUrl,
      '/uploads/1784901770049-460608071-Doclaser_Logo_.png',
      '/doclaser_logo_new.png',
      '/logo.png'
    ].filter(Boolean);

    for (const cand of logoCandidates) {
      if (!cand) continue;
      try {
        const fullUrl = cand.startsWith('http') ? cand : `${window.location.origin}${cand.startsWith('/') ? '' : '/'}${cand}`;
        const res = await fetch(fullUrl);
        if (res.ok) {
          const blob = await res.blob();
          logoBase64 = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result as string);
            reader.readAsDataURL(blob);
          });
          if (logoBase64) break;
        }
      } catch (err) {
        console.warn('Could not load logo candidate for print:', cand, err);
      }
    }

    const selectedCust = customers.find(c => c.id === selectedCustomerId);
    const activeProd = products.find(p => p.id === selectedProductId);
    const prodTitle = activeProd ? activeProd.name : (customProductName || 'Medizinisches Lasersystem');
    const sku = activeProd?.sku || '';

    const printWin = window.open('', '_blank');
    if (!printWin) return;

    // Build installment rows
    const installmentRows = comparisonMatrix.map(item => `
      <tr style="${item.months === selectedMonths ? 'background: #eff6ff; font-weight: bold;' : ''}">
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0;">${item.months} Monate ${item.months === selectedMonths ? '<span style="color: #0284c7; font-size: 11px;">(Gewählt)</span>' : ''}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; text-align: right; color: #0284c7; font-size: 14px;">€ ${item.monthlyRate.toFixed(2)}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; text-align: right;">€ ${calculation.downPayment.toFixed(2)}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; text-align: right;">€ ${item.fee.toFixed(2)}</td>
        <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; text-align: right;">€ ${item.totalCost.toFixed(2)}</td>
      </tr>
    `).join('');

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <base href="${window.location.origin}/">
        <title>Finanzierungsangebot - ${prodTitle}</title>
        <style>
          @page { size: A4; margin: 20mm; }
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          body { font-family: 'Inter', system-ui, -apple-system, sans-serif; color: #0f172a; margin: 0; padding: 20px; font-size: 12px; line-height: 1.5; }
          .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0284c7; padding-bottom: 20px; margin-bottom: 30px; }
          .logo-container { margin-bottom: 12px; }
          .logo-container img { max-height: 48px; max-width: 220px; object-fit: contain; display: block; }
          .title { font-size: 24px; font-weight: 800; color: #0f172a; margin-bottom: 4px; }
          .subtitle { font-size: 13px; color: #64748b; }
          .grid-2 { display: flex; justify-content: space-between; gap: 40px; margin-bottom: 30px; }
          .card-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin-bottom: 25px; }
          .highlight-rate { background: #eff6ff; border: 2px solid #0284c7; border-radius: 8px; padding: 20px; text-align: center; margin: 25px 0; }
          .table { width: 100%; border-collapse: collapse; margin-top: 15px; }
          .table th { background: #f1f5f9; padding: 10px; text-align: left; font-size: 11px; text-transform: uppercase; color: #475569; border-bottom: 2px solid #cbd5e1; }
          .footer { margin-top: 50px; padding-top: 20px; border-top: 1px solid #e2e8f0; font-size: 10px; color: #64748b; display: flex; justify-content: space-between; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="logo-container">
              ${logoBase64 
                ? `<img src="${logoBase64}" alt="DOC LASER Logo"/>` 
                : (logoUrl 
                    ? `<img src="${logoUrl.startsWith('http') ? logoUrl : (window.location.origin + logoUrl)}" alt="Logo"/>` 
                    : `<div style="font-size: 24px; font-weight: 800; color: #0284c7; letter-spacing: 1px;">${companyName}</div>`
                  )
              }
            </div>
            <div class="title">Finanzierungsangebot & Ratenkalkulation</div>
            <div class="subtitle">Unverbindliches Ratenangebot für Praxis- und Medizintechnik</div>
          </div>
          <div style="text-align: right; font-size: 11px; color: #64748b;">
            <strong>${companyName}</strong><br/>
            ${street}<br/>
            ${city}<br/>
            Tel: ${phone}<br/>
            E-Mail: ${email}<br/>
            Datum: ${new Date().toLocaleDateString('de-DE')}
          </div>
        </div>

        ${selectedCust ? `
          <div style="margin-bottom: 25px; padding: 14px; background: #f8fafc; border-radius: 6px; border-left: 4px solid #0284c7;">
            <div style="font-size: 10px; text-transform: uppercase; color: #64748b; font-weight: 600;">Empfänger / Praxis</div>
            <div style="font-size: 14px; font-weight: 700; color: #0f172a; margin-top: 2px;">${selectedCust.company_name || selectedCust.contact_person}</div>
            <div style="font-size: 12px; color: #334155;">${selectedCust.street || ''}, ${selectedCust.zip || ''} ${selectedCust.city || ''}</div>
          </div>
        ` : ''}

        <div class="card-box">
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 6px 0; color: #64748b; width: 40%;">Ausgewähltes Produkt:</td>
              <td style="padding: 6px 0; font-weight: 700; font-size: 14px; color: #0f172a;">${prodTitle} ${sku ? `(Art.-Nr. ${sku})` : ''}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #64748b;">Verkaufspreis (VK-Preis):</td>
              <td style="padding: 6px 0; font-weight: 600;">€ ${calculation.sellingPrice.toFixed(2)} ${isGrossPrice ? '(brutto inkl. 19% MwSt.)' : '(netto zzgl. 19% MwSt.)'}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #64748b;">Standard-Bearbeitungsgebühr:</td>
              <td style="padding: 6px 0; font-weight: 600;">€ ${calculation.processingFee.toFixed(2)}</td>
            </tr>
            ${calculation.downPayment > 0 ? `
              <tr>
                <td style="padding: 6px 0; color: #64748b;">Vereinbarte Anzahlung:</td>
                <td style="padding: 6px 0; font-weight: 600; color: #16a34a;">- € ${calculation.downPayment.toFixed(2)}</td>
              </tr>
            ` : ''}
            <tr>
              <td style="padding: 6px 0; color: #64748b;">Finanzierungszinssatz:</td>
              <td style="padding: 6px 0; font-weight: 600;">${interestRate > 0 ? `${interestRate.toFixed(1)}% p.a.` : '0,0% Aktions-Finanzierung'}</td>
            </tr>
          </table>
        </div>

        <div class="highlight-rate">
          <div style="font-size: 12px; text-transform: uppercase; color: #0284c7; font-weight: 700; letter-spacing: 0.5px;">Ihre Wunsch-Laufzeit</div>
          <div style="font-size: 32px; font-weight: 900; color: #0284c7; margin: 4px 0;">€ ${calculation.monthlyRate.toFixed(2)} <span style="font-size: 16px; font-weight: 500; color: #64748b;">/ Monat</span></div>
          <div style="font-size: 13px; color: #334155; font-weight: 600;">über ${calculation.months} Monate · Gesamtbetrag: € ${calculation.totalCost.toFixed(2)} (inkl. 90 € Gebühr)</div>
        </div>

        <h3 style="font-size: 14px; font-weight: 700; margin: 25px 0 10px 0; border-bottom: 1px solid #cbd5e1; padding-bottom: 6px;">
          Laufzeit-Vergleichstabelle (Übersicht alternativer Raten)
        </h3>
        <table class="table">
          <thead>
            <tr>
              <th>Laufzeit</th>
              <th style="text-align: right;">Monatliche Rate</th>
              <th style="text-align: right;">Anzahlung</th>
              <th style="text-align: right;">Bearbeitungsgebühr</th>
              <th style="text-align: right;">Gesamtbetrag</th>
            </tr>
          </thead>
          <tbody>
            ${installmentRows}
          </tbody>
        </table>

        <div style="margin-top: 40px; padding: 15px; background: #fafafa; border: 1px dashed #cbd5e1; border-radius: 6px; font-size: 11px; color: #64748b;">
          <strong>Hinweise:</strong> Dieses Finanzierungsangebot ist freibleibend und unverbindlich. Die Standard-Bearbeitungsgebühr in Höhe von 90,00 € ist in den Gesamtkosten enthalten. Vorbehaltlich einer Bonitätsprüfung.
        </div>

        <div style="display: flex; justify-content: space-between; margin-top: 60px;">
          <div style="width: 40%; border-top: 1px solid #0f172a; padding-top: 6px; text-align: center;">
            Ort, Datum
          </div>
          <div style="width: 50%; border-top: 1px solid #0f172a; padding-top: 6px; text-align: center;">
            Unterschrift Auftraggeber / Stempel
          </div>
        </div>

        <div class="footer">
          <div>${companyName} · ${street} · ${city}</div>
          <div>Bank: ${bank} · IBAN: ${iban} · BIC: ${bic}</div>
          <div>USt-IdNr.: ${vatid} · Web: ${website}</div>
        </div>

        <script>
          function doPrint() {
            window.focus();
            window.print();
          }
          if (document.readyState === 'complete') {
            setTimeout(doPrint, 250);
          } else {
            window.addEventListener('load', function() {
              setTimeout(doPrint, 250);
            });
          }
        </script>
      </body>
      </html>
    `;

    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Calculator size={28} color="var(--accent-primary)" />
            Finanzierungsrechner
          </h1>
          <p style={{ margin: '4px 0 0 0', color: 'var(--text-secondary)', fontSize: '13px' }}>
            Berechnung individueller Monatsraten (6, 12, 18, 24, 36 Monate) inklusive 90 € Standard-Bearbeitungsgebühr
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <button 
            className="btn btn-secondary" 
            onClick={handleCopySummary}
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            {copied ? <Check size={16} color="var(--success)" /> : <Copy size={16} />}
            {copied ? 'Kopiert!' : 'Berechnung kopieren'}
          </button>
          
          <button 
            className="btn btn-primary" 
            onClick={handlePrint}
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            <Printer size={16} />
            Finanzierungsangebot drucken
          </button>
        </div>
      </div>

      {/* Main Grid: Inputs Left (60%) & Highlight Results Right (40%) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '24px', alignItems: 'start' }}>
        
        {/* LEFT COLUMN: PARAMETER CONFIGURATION */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* Card 1: Product Selection & Price */}
          <div className="card" style={{ padding: '24px' }}>
            <h3 style={{ margin: '0 0 16px 0', fontSize: '16px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Package size={18} color="var(--accent-primary)" />
              1. Produktauswahl & Verkaufspreis
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '6px', color: 'var(--text-secondary)' }}>
                  ERP-Produkt auswählen (optional):
                </label>
                <select 
                  className="form-control"
                  value={selectedProductId}
                  onChange={e => handleProductChange(e.target.value)}
                  style={{ width: '100%', height: '42px' }}
                >
                  <option value="">-- Manuelle Produkteingabe / Eigenes Angebot --</option>
                  {products.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} {p.sku ? `(Art.-Nr. ${p.sku})` : ''} - €{Number(p.price).toFixed(2)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '6px', color: 'var(--text-secondary)' }}>
                  Produktbezeichnung / Freitext:
                </label>
                <input 
                  type="text"
                  className="form-control"
                  placeholder="z.B. 4W Zeus KI Diodenlaser oder Medizintechnik-Paket"
                  value={customProductName}
                  onChange={e => setCustomProductName(e.target.value)}
                  style={{ width: '100%', height: '40px' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '6px', color: 'var(--text-secondary)' }}>
                    Verkaufspreis (VK-Preis in €) *bearbeitbar*:
                  </label>
                  <div style={{ position: 'relative' }}>
                    <span style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', fontWeight: 700, color: 'var(--text-secondary)' }}>€</span>
                    <input 
                      type="number"
                      step="0.01"
                      className="form-control"
                      value={sellingPrice || ''}
                      onChange={e => setSellingPrice(parseFloat(e.target.value) || 0)}
                      placeholder="0.00"
                      style={{ paddingLeft: '32px', height: '42px', fontWeight: 700, fontSize: '16px', color: 'var(--accent-primary)' }}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '6px', color: 'var(--text-secondary)' }}>
                    Preisauszeichnung:
                  </label>
                  <div style={{ display: 'flex', height: '42px', borderRadius: '8px', overflow: 'hidden', border: '1px solid var(--border-color)' }}>
                    <button 
                      type="button"
                      onClick={() => setIsGrossPrice(true)}
                      style={{
                        flex: 1, border: 'none', cursor: 'pointer', fontSize: '12px', fontWeight: 600,
                        background: isGrossPrice ? 'var(--accent-primary)' : 'rgba(255,255,255,0.05)',
                        color: isGrossPrice ? '#fff' : 'var(--text-secondary)'
                      }}
                    >
                      Brutto
                    </button>
                    <button 
                      type="button"
                      onClick={() => setIsGrossPrice(false)}
                      style={{
                        flex: 1, border: 'none', cursor: 'pointer', fontSize: '12px', fontWeight: 600,
                        background: !isGrossPrice ? 'var(--accent-primary)' : 'rgba(255,255,255,0.05)',
                        color: !isGrossPrice ? '#fff' : 'var(--text-secondary)'
                      }}
                    >
                      Netto
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Laufzeiten (6, 12, 18, 24, 36 + individuell) & Gebühren */}
          <div className="card" style={{ padding: '24px' }}>
            <h3 style={{ margin: '0 0 16px 0', fontSize: '16px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Clock size={18} color="var(--accent-primary)" />
              2. Laufzeit (Monate) & Bearbeitungsgebühr
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              {/* Predefined Terms Buttons */}
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '8px', color: 'var(--text-secondary)' }}>
                  Standard-Laufzeit wählen:
                </label>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {STANDARD_TERMS.map(months => {
                    const isSelected = selectedMonths === months;
                    return (
                      <button
                        key={months}
                        type="button"
                        onClick={() => handleTermSelect(months)}
                        style={{
                          padding: '10px 18px',
                          borderRadius: '8px',
                          border: isSelected ? '2px solid var(--accent-primary)' : '1px solid var(--border-color)',
                          background: isSelected ? 'rgba(59, 130, 246, 0.2)' : 'rgba(255, 255, 255, 0.04)',
                          color: isSelected ? 'var(--accent-primary)' : 'var(--text-primary)',
                          fontWeight: isSelected ? 700 : 500,
                          fontSize: '14px',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px'
                        }}
                      >
                        <Calendar size={14} />
                        {months} Monate
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Individual Months Field */}
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '6px', color: 'var(--text-secondary)' }}>
                  Individuelle Laufzeit (Freie Monatsanzahl):
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <input 
                    type="number"
                    min="1"
                    max="120"
                    className="form-control"
                    value={customMonthsInput}
                    onChange={e => handleCustomMonthsChange(e.target.value)}
                    style={{ width: '130px', height: '42px', fontWeight: 700, fontSize: '15px' }}
                  />
                  <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                    Monate (gewählt: <strong>{selectedMonths} Monate</strong>)
                  </span>
                </div>
              </div>

              {/* Standard Bearbeitungsgebühr (90 €) */}
              <div style={{ 
                background: 'rgba(59, 130, 246, 0.06)', border: '1px solid rgba(59, 130, 246, 0.2)', 
                borderRadius: '8px', padding: '14px' 
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Info size={16} color="var(--accent-primary)" />
                    Standard-Bearbeitungsgebühr:
                  </label>
                  <button 
                    type="button" 
                    className="btn" 
                    onClick={() => setProcessingFee(90)}
                    style={{ fontSize: '11px', padding: '2px 8px', background: 'rgba(255,255,255,0.08)' }}
                  >
                    Auf Standard 90 € zurücksetzen
                  </button>
                </div>
                
                <div style={{ position: 'relative', maxWidth: '200px' }}>
                  <span style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', fontWeight: 700, color: 'var(--text-secondary)' }}>€</span>
                  <input 
                    type="number"
                    step="1"
                    className="form-control"
                    value={processingFee}
                    onChange={e => setProcessingFee(parseFloat(e.target.value) || 0)}
                    style={{ paddingLeft: '32px', height: '40px', fontWeight: 700 }}
                  />
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '6px' }}>
                  Wird automatisch zu dem VK-Preis hinzugerechnet und auf die Raten verteilt.
                </div>
              </div>

              {/* Optional: Down Payment & Interest */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', paddingTop: '10px', borderTop: '1px solid var(--border-color)' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '6px', color: 'var(--text-secondary)' }}>
                    Optionale Anzahlung (€):
                  </label>
                  <input 
                    type="number"
                    step="10"
                    className="form-control"
                    value={downPayment || ''}
                    onChange={e => setDownPayment(parseFloat(e.target.value) || 0)}
                    placeholder="0.00"
                    style={{ height: '40px' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '6px', color: 'var(--text-secondary)' }}>
                    Zinssatz (% p.a.):
                  </label>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <input 
                      type="number"
                      step="0.1"
                      className="form-control"
                      value={interestRate}
                      onChange={e => setInterestRate(parseFloat(e.target.value) || 0)}
                      placeholder="0.0"
                      style={{ height: '40px', width: '100px' }}
                    />
                    <button 
                      type="button" 
                      className={`btn ${interestRate === 0 ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setInterestRate(0)}
                      style={{ fontSize: '12px', padding: '0 10px' }}
                    >
                      0%
                    </button>
                  </div>
                </div>
              </div>

              {/* Customer assignment (optional for printing) */}
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '6px', color: 'var(--text-secondary)' }}>
                  Kunde zuordnen (für Druckangebot, optional):
                </label>
                <select 
                  className="form-control"
                  value={selectedCustomerId}
                  onChange={e => setSelectedCustomerId(e.target.value)}
                  style={{ width: '100%', height: '40px' }}
                >
                  <option value="">-- Keinen Kunden zuweisen (Allgemeines Angebot) --</option>
                  {customers.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.company_name || c.contact_person} {c.city ? `(${c.city})` : ''}
                    </option>
                  ))}
                </select>
              </div>

            </div>
          </div>

        </div>

        {/* RIGHT COLUMN: CALCULATION RESULTS & RUNNING RATE */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* Main Hero Card: Monthly Installment */}
          <div className="card" style={{ 
            padding: '28px', 
            background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.15) 0%, rgba(15, 23, 42, 0.7) 100%)',
            border: '2px solid rgba(59, 130, 246, 0.4)',
            borderRadius: '12px',
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.2)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <span style={{ 
                fontSize: '11px', textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 700, 
                color: 'var(--accent-primary)', background: 'rgba(59, 130, 246, 0.2)', padding: '4px 10px', borderRadius: '12px' 
              }}>
                Monatliche Rate
              </span>
              <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600 }}>
                {calculation.months} Monate Laufzeit
              </span>
            </div>

            <div style={{ margin: '14px 0 6px 0' }}>
              <div style={{ fontSize: '42px', fontWeight: 900, color: '#fff', letterSpacing: '-1px', lineHeight: 1.1 }}>
                € {calculation.monthlyRate.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                <span style={{ fontSize: '16px', fontWeight: 500, color: 'var(--text-secondary)', marginLeft: '6px' }}>/ Monat</span>
              </div>
            </div>

            <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '8px', paddingBottom: '16px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
              Inklusive {calculation.processingFee.toFixed(2)} € Bearbeitungsgebühr
              {calculation.downPayment > 0 && ` abzüglich ${calculation.downPayment.toFixed(2)} € Anzahlung`}
            </div>

            {/* Detailed summary rows */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '16px', fontSize: '13px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Produkt-VK-Preis:</span>
                <span style={{ fontWeight: 600 }}>€ {calculation.sellingPrice.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Standard-Bearbeitungsgebühr:</span>
                <span style={{ fontWeight: 600, color: 'var(--accent-primary)' }}>+ € {calculation.processingFee.toFixed(2)}</span>
              </div>

              {calculation.downPayment > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Anzahlung:</span>
                  <span style={{ fontWeight: 600, color: 'var(--success)' }}>- € {calculation.downPayment.toFixed(2)}</span>
                </div>
              )}

              {calculation.totalInterest > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Zinskosten ({interestRate.toFixed(1)}% p.a.):</span>
                  <span style={{ fontWeight: 600, color: 'var(--warning)' }}>+ € {calculation.totalInterest.toFixed(2)}</span>
                </div>
              )}

              <div style={{ 
                display: 'flex', justifyContent: 'space-between', 
                borderTop: '1px solid rgba(255,255,255,0.15)', paddingTop: '10px', 
                fontWeight: 700, fontSize: '15px' 
              }}>
                <span>Gesamtfinanzierungsbetrag:</span>
                <span style={{ color: 'var(--accent-primary)' }}>
                  € {calculation.totalCost.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            {/* Action buttons inside card */}
            <div style={{ display: 'flex', gap: '10px', marginTop: '22px' }}>
              <button 
                className="btn btn-primary" 
                onClick={handlePrint}
                style={{ flex: 1, justifyContent: 'center', display: 'flex', alignItems: 'center', gap: '8px', height: '42px' }}
              >
                <Printer size={18} />
                Angebot drucken
              </button>

              <button 
                className="btn btn-secondary" 
                onClick={() => navigate('/sales')}
                style={{ flex: 1, justifyContent: 'center', display: 'flex', alignItems: 'center', gap: '8px', height: '42px' }}
              >
                <ShoppingBag size={18} />
                Zu den Verkäufen
              </button>
            </div>
          </div>

          {/* Card 3: Laufzeitvergleichs-Matrix */}
          <div className="card table-container" style={{ padding: '20px' }}>
            <h4 style={{ margin: '0 0 14px 0', fontSize: '15px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Calendar size={18} color="var(--accent-primary)" />
              Vergleich aller Standard-Laufzeiten
            </h4>

            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)', fontSize: '11px', textTransform: 'uppercase' }}>
                  <th style={{ padding: '8px 10px' }}>Laufzeit</th>
                  <th style={{ padding: '8px 10px', textAlign: 'right' }}>Monatlich</th>
                  <th style={{ padding: '8px 10px', textAlign: 'right' }}>Gebühr</th>
                  <th style={{ padding: '8px 10px', textAlign: 'right' }}>Gesamt</th>
                  <th style={{ padding: '8px 10px', textAlign: 'right' }}>Aktion</th>
                </tr>
              </thead>
              <tbody>
                {comparisonMatrix.map(item => {
                  const isSelected = item.months === selectedMonths;
                  return (
                    <tr 
                      key={item.months} 
                      style={{ 
                        borderBottom: '1px solid var(--border-color)',
                        background: isSelected ? 'rgba(59, 130, 246, 0.12)' : 'transparent'
                      }}
                      className="table-row-hover"
                    >
                      <td style={{ padding: '10px', fontWeight: isSelected ? 700 : 500 }}>
                        {item.months} Monate
                        {isSelected && <span style={{ marginLeft: '6px', fontSize: '10px', color: 'var(--accent-primary)' }}>● Aktiv</span>}
                      </td>
                      <td style={{ padding: '10px', textAlign: 'right', fontWeight: 700, color: 'var(--accent-primary)', fontSize: '14px' }}>
                        € {item.monthlyRate.toFixed(2)}
                      </td>
                      <td style={{ padding: '10px', textAlign: 'right', color: 'var(--text-secondary)', fontSize: '12px' }}>
                        € {item.fee.toFixed(2)}
                      </td>
                      <td style={{ padding: '10px', textAlign: 'right', fontWeight: 500 }}>
                        € {item.totalCost.toFixed(2)}
                      </td>
                      <td style={{ padding: '10px', textAlign: 'right' }}>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => handleTermSelect(item.months)}
                          style={{ padding: '3px 8px', fontSize: '11px' }}
                        >
                          Wählen
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

        </div>

      </div>

    </div>
  );
}
