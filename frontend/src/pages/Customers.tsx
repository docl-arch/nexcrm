import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { Plus, Search, Mail, Phone, X, Trash2, ArrowUp, ArrowDown, MessageSquare, Edit3, Printer, ExternalLink } from 'lucide-react';
import { useTableSort } from '../hooks/useTableSort';

interface Interaction {
  id: string;
  type: string;
  notes: string | null;
  date: string;
}

interface Product {
  id: string;
  sku: string;
  name: string;
  price: number;
}

interface Contract {
  id: string;
  title: string;
  contract_number: string;
  customer_id: string;
  customer: Customer;
  start_date: string;
  end_date: string | null;
  amount: number;
  status: string;
  file_path: string | null;
  notes: string | null;
  createdAt: string;

  // Rental Specifics
  contract_type: string;
  product_id?: string | null;
  product?: Product | null;
  salutation_kundendaten?: string | null;
  first_name_kundendaten?: string | null;
  street_kundendaten?: string | null;
  zip_kundendaten?: string | null;
  city_kundendaten?: string | null;
  serial_number?: string | null;
  warranty?: string | null;
  rental_duration?: string | null;
  included_shots?: string | null;
  company_name_gewerbe?: string | null;
  dob_gewerbe?: string | null;
  last_name_gewerbe?: string | null;
  first_name_gewerbe?: string | null;
  street_gewerbe?: string | null;
  zip_ort_gewerbe?: string | null;
  phone_gewerbe?: string | null;
  mobile_gewerbe?: string | null;
  email_gewerbe?: string | null;
  country_gewerbe?: string | null;
  monthly_rent?: number | null;
  deposit?: number | null;
  guarantor_last_name?: string | null;
  guarantor_first_name?: string | null;
  guarantor_dob?: string | null;
  guarantor_street?: string | null;
  guarantor_zip_ort?: string | null;
  guarantor_phone?: string | null;
  guarantor_email?: string | null;
}

interface Customer {
  id: string;
  type: string;
  company_name: string;
  contact_person: string;
  email: string;
  phone: string;
  address?: string;
  first_name?: string | null;
  last_name?: string | null;
  street?: string | null;
  zip?: string | null;
  city?: string | null;
  salutation?: string | null;
  customer_number?: string | null;
  createdAt: string;
  interactions?: Interaction[];
  contracts?: Contract[];
}

const Customers = () => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Form State
  const [companyName, setCompanyName] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [street, setStreet] = useState('');
  const [zip, setZip] = useState('');
  const [city, setCity] = useState('');
  const [salutation, setSalutation] = useState('');
  const [customerNumber, setCustomerNumber] = useState('');
  const [type, setType] = useState('active');

  // Detail Modal States
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  
  // Edit Form States (inside detail modal)
  const [editCompanyName, setEditCompanyName] = useState('');
  const [editFirstName, setEditFirstName] = useState('');
  const [editLastName, setEditLastName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editStreet, setEditStreet] = useState('');
  const [editZip, setEditZip] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editSalutation, setEditSalutation] = useState('');
  const [editCustomerNumber, setEditCustomerNumber] = useState('');
  const [editType, setEditType] = useState('');
  const [newComment, setNewComment] = useState('');
  const [savingDetails, setSavingDetails] = useState(false);

  const [activeDetailTab, setActiveDetailTab] = useState<'info' | 'contracts'>('info');
  const [contractTermsMietvertrag, setContractTermsMietvertrag] = useState('');
  const [contractTermsBuergschaft, setContractTermsBuergschaft] = useState('');
  const [contractTermsFooter, setContractTermsFooter] = useState('');
  const [contractTermsKaufvertrag, setContractTermsKaufvertrag] = useState('');
  const [contractTermsDeclaration, setContractTermsDeclaration] = useState('');
  const [contractTermsKaufvertragAgb, setContractTermsKaufvertragAgb] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedCustomerIds, setSelectedCustomerIds] = useState<string[]>([]);

  useEffect(() => {
    fetchCustomers();
    fetchSettings();
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    try {
      const response = await axios.get('http://localhost:3001/api/products');
      setProducts(response.data);
    } catch (error) {
      console.error('Error fetching products', error);
    }
  };

  const fetchSettings = async () => {
    try {
      const response = await axios.get('http://localhost:3001/api/settings');
      const data = response.data || {};
      setContractTermsMietvertrag(data.contract_terms_mietvertrag || '');
      setContractTermsBuergschaft(data.contract_terms_buergschaft || '');
      setContractTermsFooter(data.contract_terms_footer || '');
      setContractTermsKaufvertrag(data.contract_terms_kaufvertrag || '');
      setContractTermsDeclaration(data.contract_terms_declaration || '');
      setContractTermsKaufvertragAgb(data.contract_terms_kaufvertrag_agb || '');
    } catch (error) {
      console.error('Error fetching settings', error);
    }
  };

  const fetchCustomers = async () => {
    try {
      const response = await axios.get('http://localhost:3001/api/customers');
      // Filter out leads from the Customers tab
      const onlyCustomers = response.data.filter((c: any) => c.type !== 'lead');
      setCustomers(onlyCustomers);
      setSelectedCustomerIds([]);
    } catch (error) {
      console.error('Error fetching customers', error);
    } finally {
      setLoading(false);
    }
  };

  const openDetailModal = async (customer: Customer) => {
    try {
      const response = await axios.get(`http://localhost:3001/api/customers/${customer.id}`);
      const data = response.data;
      setSelectedCustomer(data);
      setEditCompanyName(data.company_name || '');
      setEditFirstName(data.first_name || '');
      setEditLastName(data.last_name || '');
      setEditEmail(data.email || '');
      setEditPhone(data.phone || '');
      setEditStreet(data.street || '');
      setEditZip(data.zip || '');
      setEditCity(data.city || '');
      setEditSalutation(data.salutation || '');
      setEditCustomerNumber(data.customer_number || '');
      setEditType(data.type || 'lead');
      setNewComment('');
      setActiveDetailTab('info');
      setIsDetailModalOpen(true);
    } catch (error) {
      console.error('Error fetching customer details', error);
      alert('Fehler beim Laden der Kundendetails.');
    }
  };

  const handleUpdateCustomerDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) return;
    setSavingDetails(true);
    try {
      await axios.put(`http://localhost:3001/api/customers/${selectedCustomer.id}`, {
        company_name: editCompanyName,
        first_name: editFirstName,
        last_name: editLastName,
        email: editEmail || null,
        phone: editPhone || null,
        street: editStreet || null,
        zip: editZip || null,
        city: editCity || null,
        salutation: editSalutation,
        customer_number: editCustomerNumber,
        type: editType
      });
      setIsDetailModalOpen(false);
      fetchCustomers();
    } catch (error) {
      console.error('Error updating customer', error);
      alert('Fehler beim Aktualisieren des Kunden.');
    } finally {
      setSavingDetails(false);
    }
  };

  const handlePrintContract = (contract: any) => {
    const c = { ...contract, customer: selectedCustomer };
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Bitte erlauben Sie Popups für diese Website, um die Druckansicht zu öffnen.');
      return;
    }

    const formattedStartDate = new Date(c.start_date).toLocaleDateString('de-DE');
    const formattedEndDate = c.contract_type === 'Kaufvertrag' ? '24 Monate nach Zahlungseingang' : (c.end_date ? new Date(c.end_date).toLocaleDateString('de-DE') : 'unbefristet');
    const formattedCreatedDate = new Date(c.createdAt || new Date()).toLocaleDateString('de-DE');

    const monthlyRentFormatted = c.monthly_rent ? c.monthly_rent.toLocaleString('de-DE', { minimumFractionDigits: 2 }) + ',- €' : '_______ €';
    const depositFormatted = c.deposit ? c.deposit.toLocaleString('de-DE', { minimumFractionDigits: 2 }) + ',- €' : '_______ €';
    const amountFormatted = c.amount ? c.amount.toLocaleString('de-DE', { minimumFractionDigits: 2 }) + ',- €' : '_______ €';

    const customerLastName = (c.last_name_gewerbe || c.customer?.last_name || c.customer?.contact_person || '').trim();

    // Sum up base amount + additional products
    const baseAmount = c.amount || 0;
    let additionalTotal = 0;
    if (c.additional_products) {
      try {
        const addProds = JSON.parse(c.additional_products);
        if (Array.isArray(addProds)) {
          addProds.forEach(ap => {
            if (!ap.isGift) {
              additionalTotal += (ap.quantity || 1) * (ap.price || 0);
            }
          });
        }
      } catch (e) {
        console.error(e);
      }
    }
    const totalNet = baseAmount + additionalTotal;
    const vat = totalNet * 0.19;
    const totalGross = totalNet * 1.19;

    let qrAmountVal = c.monthly_rent || c.amount || 0;
    if (c.contract_type === 'Kaufvertrag') {
      qrAmountVal = totalGross;
    }
    const qrAmount = qrAmountVal.toFixed(2);

    const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(
      `BCD\n002\n1\nSCT\nDE31300400000106718000\nDoclaser GmbH\nDE31300400000106718000\nEUR${qrAmount}\n\n\nVertrag ${c.contract_number} ${customerLastName}\n`
    )}`;

    let additionalProductsHtml = '';
    let giftsHtml = '';
    if (c.additional_products) {
      try {
        const addProds = JSON.parse(c.additional_products);
        if (Array.isArray(addProds)) {
          const regularProds = addProds.filter(ap => !ap.isGift);
          const giftProds = addProds.filter(ap => ap.isGift);

          if (regularProds.length > 0) {
            additionalProductsHtml = `
              <h3 style="font-size: 11pt; margin-top: 15px; margin-bottom: 8px; color: var(--accent-primary);">Zusätzliche Produkte / Zubehör</h3>
              <table style="width: 100%; border-collapse: collapse; margin-bottom: 15px; font-size: 10pt;">
                <thead>
                  <tr style="border-bottom: 1px solid #ddd; text-align: left;">
                    <th style="padding: 6px 0; font-weight: 600;">Produkt</th>
                    <th style="padding: 6px 0; font-weight: 600;">Menge</th>
                    ${c.contract_type !== 'Kaufvertrag' ? '<th style="padding: 6px 0; font-weight: 600;">Seriennummer</th>' : ''}
                    <th style="padding: 6px 0; font-weight: 600; text-align: right;">Preis</th>
                  </tr>
                </thead>
                <tbody>
                  ${regularProds.map(ap => {
                    const pObj = products.find(p => p.id === ap.productId);
                    const pName = pObj ? `${pObj.name} (SKU: ${pObj.sku})` : 'Unbekanntes Produkt';
                    const priceVal = ap.price ? `€${ap.price.toFixed(2)}` : '€0.00';
                    return `
                      <tr style="border-bottom: 1px dashed #eee;">
                        <td style="padding: 6px 0;">${pName}</td>
                        <td style="padding: 6px 0;">${ap.quantity}x</td>
                        ${c.contract_type !== 'Kaufvertrag' ? `<td style="padding: 6px 0;">${ap.serialNumber || '-'}</td>` : ''}
                        <td style="padding: 6px 0; text-align: right;">${priceVal}</td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            `;
          }

          if (giftProds.length > 0) {
            giftsHtml = `
              <h3 style="font-size: 11pt; margin-top: 25px; margin-bottom: 8px; color: var(--accent-primary);">Geschenke / Beigaben (kostenlos)</h3>
              <table style="width: 100%; border-collapse: collapse; margin-bottom: 15px; font-size: 10pt;">
                <thead>
                  <tr style="border-bottom: 1px solid #ddd; text-align: left;">
                    <th style="padding: 6px 0; font-weight: 600;">Produkt</th>
                    <th style="padding: 6px 0; font-weight: 600;">Menge</th>
                    ${c.contract_type !== 'Kaufvertrag' ? '<th style="padding: 6px 0; font-weight: 600;">Seriennummer</th>' : ''}
                    <th style="padding: 6px 0; font-weight: 600; text-align: right;">Status</th>
                  </tr>
                </thead>
                <tbody>
                  ${giftProds.map(ap => {
                    const pObj = products.find(p => p.id === ap.productId);
                    const pName = pObj ? `${pObj.name} (SKU: ${pObj.sku})` : 'Unbekanntes Produkt';
                    return `
                      <tr style="border-bottom: 1px dashed #eee;">
                        <td style="padding: 6px 0;">${pName}</td>
                        <td style="padding: 6px 0;">${ap.quantity}x</td>
                        ${c.contract_type !== 'Kaufvertrag' ? `<td style="padding: 6px 0;">${ap.serialNumber || '-'}</td>` : ''}
                        <td style="padding: 6px 0; text-align: right; font-weight: 600; color: #10B981;">Geschenk (Kostenfrei)</td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            `;
          }
        }
      } catch (e) {
        console.error('Error parsing additional products', e);
      }
    }

    const deviceName = c.product?.name || 'kein Gerät';

    let giftNames = 'keine Geschenke';
    if (c.additional_products) {
      try {
        const addProds = JSON.parse(c.additional_products);
        if (Array.isArray(addProds)) {
          const giftProds = addProds.filter(ap => ap.isGift);
          if (giftProds.length > 0) {
            giftNames = giftProds.map(ap => {
              const pObj = products.find(p => p.id === ap.productId);
              return pObj ? `${ap.quantity || 1}x ${pObj.name}` : 'Unbekanntes Produkt';
            }).join(', ');
          }
        }
      } catch (e) {
        console.error('Error parsing gifts', e);
      }
    }

    const customerName = c.customer?.company_name || `${c.customer?.first_name || ''} ${c.customer?.last_name || ''}`.trim() || c.customer?.contact_person || 'Kunde';

    const contactDetails = [
      c.customer?.company_name ? `<strong>${c.customer.company_name}</strong>` : '',
      c.customer?.contact_person ? `Ansprechpartner: ${c.customer.salutation ? c.customer.salutation + ' ' : ''}${c.customer.contact_person}` : '',
      c.customer?.street ? `Adresse: ${c.customer.street}, ${c.customer.zip || ''} ${c.customer.city || ''}` : '',
      c.customer?.phone ? `Tel: ${c.customer.phone}` : '',
      c.customer?.email ? `E-Mail: ${c.customer.email}` : ''
    ].filter(Boolean).join('<br>');

    const formatTextblock = (text: string) => {
      if (!text) return '';
      return text
        .replace(/\[Kunde_Name\]/g, customerName)
        .replace(/\[Kontaktdaten\]/g, contactDetails)
        .replace(/\[Gerät\]/g, deviceName)
        .replace(/\[Geschenk\]/g, giftNames)
        .replace(/\[KD\]/g, c.customer?.customer_number || '')
        .replace(/\[VTR\]/g, c.contract_number || '')
        .replace(/\*(.*?)\*/g, '<strong>$1</strong>')
        .replace(/\n/g, '<br>');
    };

    const termsMietvertrag = formatTextblock(contractTermsMietvertrag || `Die vertraglichen Bedingungen ergeben sich aus den allgemeinen Geschäftsbedingungen der Doc Laser GmbH.
Für den Abschluss eines Mietvertrages gilt ergänzend folgendes:
Die Mietlaufzeit verlängert sich automatisch, sofern keine Kündigung erfolgt, um weitere 12 Monate (wie vereinbart).
Die Kündigungsfrist beträgt 4 Wochen vor dem jeweiligen Ablauf des Mietvertrages. Bei Mietgeräten mit Flatrate Schüssen inklusive, verpflichtet sich der Kunde, an seinen Endkunden keine Flatrate-Behandlungen vorzunehmen oder anzubieten.

Der Mietzins ist im Voraus, spätestens am 3. Werktag eines jeden Monats zu entrichten. Der Mieter erklärt sich damit einverstanden, dass der Vermieter zum Zwecke der Bonitätsprüfung eine SCHUFA Auskunft einholt. Für den Fall, dass der Kunde nicht solvent ist, tritt an seine Stelle der Bürge als Schuldner ein.`);

    const termsBuergschaft = formatTextblock(contractTermsBuergschaft || `Nachfolgend Bürge genannt, übernimmt die selbstschuldnerische Bürgschaft für alle Verbindlichkeiten des oben genannten Mieters gegenüber der Doc Laser GmbH, Auf dem Sand 34, 40721 Hilden.

Der Anspruch aus diesem Bürgschaftsvertrag besteht bis zur vollständigen Erfüllung der Ansprüche der Doc Laser GmbH. Der Bürge verzichtet ausdrücklich auf die Einreden der Anfechtbarkeit und Aufrechenbarkeit (§ 770 BGB). Ferner verzichtet der Bürge auch auf die Einrede der Vorausklage (§ 771 BGB).`);

    const termsFooter = formatTextblock(contractTermsFooter || `Für die vollständigen Vertragsunterlagen benötige ich bitte eine gut lesbare Ausweiskopie sowohl von Ihnen als Hauptmieterin als auch von Ihrem Bürgen.`);

    const termsKaufvertrag = formatTextblock(contractTermsKaufvertrag || `Die Vertragsparteien vereinbaren die Gültigkeit der Allgemeinen Geschäftsbedingungen der Doc Laser GmbH. Der Käufer verpflichtet sich zur fristgerechten Begleichung der vereinbarten Kaufsumme gemäß Rechnung. Der Gefahrenübergang erfolgt mit Auslieferung der Ware an den Transporteur bzw. Übergabe an den Kunden.`);

    const termsKaufvertragAgb = formatTextblock(contractTermsKaufvertragAgb || `1. Geltungsbereich: Diese Allgemeinen Geschäftsbedingungen gelten für alle Kaufverträge zwischen der Doc Laser GmbH und gewerblichen Kunden (B2B).
2. Gewährleistung: Die Gewährleistungsfrist beträgt 12 Monate ab Gefahrenübergang.
3. Eigentumsvorbehalt: Die gelieferte Ware bleibt bis zur vollständigen Bezahlung Eigentum des Verkäufers.`);

    const declarationText = formatTextblock(contractTermsDeclaration || `Der Käufer [Kunde_Name] bestätigt die Kenntnisnahme der Allgemeinen Geschäftsbedingungen und erklärt sich mit diesen einverstanden.`);

    let printContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Vertrag ${c.contract_number}</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Outfit:wght@400;500;700;800&display=swap');
          
          @page {
            size: auto;
            margin: 20mm 15mm 20mm 15mm;
          }
          
          body {
            font-family: 'Inter', sans-serif;
            color: #000;
            margin: 0;
            padding: 0;
            font-size: 11pt;
            line-height: 1.45;
          }
          
          .page-break {
            page-break-before: always;
          }
          
          .letterhead-header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            margin-bottom: 30px;
          }
          
          .logo {
            text-align: right;
            line-height: 1;
          }
          
          .return-address {
            font-size: 7.5pt;
            text-decoration: underline;
            color: #444;
            margin-top: 10px;
          }
          
          .email-block {
            text-align: right;
            font-size: 9pt;
            margin-top: 15px;
            line-height: 1.3;
          }
          
          .email-block span {
            display: block;
            color: #555;
          }
          
          .email-block strong {
            color: #000;
          }
          
          .meta-row {
            display: grid;
            grid-template-columns: 1.5fr 1.5fr 1fr 1fr;
            gap: 15px;
            margin-top: 40px;
            margin-bottom: 35px;
            font-size: 8.5pt;
            color: #333;
          }
          
          .meta-item {
            display: flex;
            flex-direction: column;
          }
          
          .meta-label {
            color: #666;
            margin-bottom: 2px;
          }
          
          .meta-value {
            font-weight: 500;
          }
          
          h1 {
            font-family: 'Outfit', sans-serif;
            font-size: 22pt;
            font-weight: 700;
            margin-top: 0;
            margin-bottom: 20px;
          }
          
          h2 {
            font-family: 'Outfit', sans-serif;
            font-size: 15pt;
            font-weight: 700;
            margin-top: 25px;
            margin-bottom: 12px;
            border-bottom: 1px solid #000;
            padding-bottom: 4px;
          }
          
          h3 {
            font-family: 'Outfit', sans-serif;
            font-size: 13pt;
            font-weight: 700;
            margin-top: 20px;
            margin-bottom: 10px;
          }
          
          .contract-field {
            margin-bottom: 8px;
            font-size: 11pt;
          }
          
          .contract-field strong {
            display: inline-block;
            width: 140px;
          }
          
          .bullets {
            margin-top: 15px;
            margin-bottom: 20px;
            padding-left: 20px;
          }
          
          .bullets li {
            margin-bottom: 5px;
            font-size: 10pt;
          }
          
          .data-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            column-gap: 30px;
            row-gap: 12px;
            margin-bottom: 20px;
          }
          
          .grid-item {
            display: flex;
            align-items: flex-end;
            font-size: 10.5pt;
          }
          
          .grid-label {
            width: 110px;
            font-weight: 500;
            flex-shrink: 0;
          }
          
          .grid-line {
            flex-grow: 1;
            min-height: 20px;
            padding-left: 5px;
            font-weight: 600;
          }
          
          .legal-text {
            font-size: 9.5pt;
            line-height: 1.5;
            text-align: justify;
            margin-bottom: 20px;
          }
          
          .signature-block {
            display: grid;
            grid-template-columns: 1fr 1.2fr;
            gap: 40px;
            margin-top: 40px;
            margin-bottom: 40px;
          }
          
          .sig-field {
            display: flex;
            flex-direction: column;
          }
          
          .sig-line {
            border-bottom: 1px solid #000;
            height: 45px;
          }
          
          .sig-label {
            font-size: 8.5pt;
            color: #444;
            margin-top: 5px;
          }
          
          .qr-container {
            display: flex;
            justify-content: flex-end;
            align-items: flex-start;
            margin-top: 40px;
            gap: 20px;
          }
          
          .qr-text {
            text-align: right;
            font-size: 8.5pt;
            color: #555;
            line-height: 1.4;
            margin-top: 10px;
          }
          
          @media print {
            body {
              padding: 0;
            }
            .no-print {
              display: none;
            }
          }
        </style>
      </head>
      <body>
        
        <!-- PAGE 1 -->
        <div class="letterhead-header">
          <div></div>
          <div>
            <div class="logo">
              <img src="/doclaser_logo.png" alt="DOCLASER Logo" style="height: 22px; width: auto;" />
            </div>
          </div>
        </div>
        

        
        <h1>${c.contract_type}</h1>
        
        <h2>Gerätedaten & Konditionen</h2>
        <div class="contract-field"><strong>Gerät:</strong> ${c.product ? c.product.name : ''}</div>
        <div class="contract-field"><strong>Seriennummer:</strong> ${c.serial_number || ''}</div>
        <div class="contract-field"><strong>Garantie:</strong> ${c.warranty || ''}</div>
        <div class="contract-field"><strong>Mietlaufzeit:</strong> ${c.rental_duration || ''}</div>
        <div class="contract-field"><strong>Inkl. Schüsse:</strong> ${c.included_shots || ''}</div>
        
        <div style="margin-top: 25px; font-weight: 500; font-size: 10.5pt;">Der Mietpreis beinhaltet:</div>
        <ul class="bullets">
          <li>Gerät (Versiegelung darf nur von der Firma Doc Laser GmbH geöffnet werden)</li>
          <li>Garantie (nicht für Verschleißteile, wie z.B. Handstücke)</li>
          <li>Schulung / Nachschulung während der Mietlaufzeit</li>
          <li>Kostenlose Lieferung innerhalb Deutschlands</li>
          <li>Keine Reparatur-/ und Wartungskosten innerhalb der Mietlaufzeit</li>
        </ul>
        ${additionalProductsHtml}
        
        <h2>Kundendaten (Gewerbe)</h2>
        <div class="data-grid">
          <div class="grid-item" style="grid-column: span 1;">
            <span class="grid-label">Unternehmen:</span>
            <span class="grid-line">${c.company_name_gewerbe || ''}</span>
          </div>
          <div class="grid-item">
            <span class="grid-label">Geburtsdatum:</span>
            <span class="grid-line">${c.dob_gewerbe || ''}</span>
          </div>
          
          <div class="grid-item">
            <span class="grid-label">Name:</span>
            <span class="grid-line">${c.last_name_gewerbe || ''}</span>
          </div>
          <div class="grid-item">
            <span class="grid-label">Vorname:</span>
            <span class="grid-line">${c.first_name_gewerbe || ''}</span>
          </div>
          
          <div class="grid-item">
            <span class="grid-label">Straße:</span>
            <span class="grid-line">${c.street_gewerbe || ''}</span>
          </div>
          <div class="grid-item">
            <span class="grid-label">PLZ/Ort:</span>
            <span class="grid-line">${c.zip_ort_gewerbe || ''}</span>
          </div>
          
          <div class="grid-item">
            <span class="grid-label">Telefon:</span>
            <span class="grid-line">${c.phone_gewerbe || ''}</span>
          </div>
          <div class="grid-item">
            <span class="grid-label">Mobil:</span>
            <span class="grid-line">${c.mobile_gewerbe || ''}</span>
          </div>
          
          <div class="grid-item">
            <span class="grid-label">E-Mail:</span>
            <span class="grid-line">${c.email_gewerbe || ''}</span>
          </div>
          <div class="grid-item">
            <span class="grid-label">Land:</span>
            <span class="grid-line">${c.country_gewerbe || ''}</span>
          </div>
        </div>
        
        <!-- PAGE 2 -->
        <div class="page-break"></div>
        
        <div style="display: flex; justify-content: space-between; margin-top: 20px; margin-bottom: 30px; font-size: 11.5pt; font-weight: 500;">
          <div>Mietzins monatlich (zzgl. 19% MwSt): <span style="font-weight: 700;">${monthlyRentFormatted}</span></div>
          <div>Mietkaution einmalig: <span style="font-weight: 700;">${depositFormatted}</span></div>
        </div>
        
        <div class="legal-text" style="margin-top: 30px;">
          ${termsMietvertrag}
        </div>
        
        <div class="signature-block" style="margin-top: 60px;">
          <div class="sig-field">
            <div class="sig-line"></div>
            <span class="sig-label">Ort, Datum</span>
          </div>
          <div class="sig-field">
            <div class="sig-line"></div>
            <span class="sig-label">Unterschrift des Kunden</span>
          </div>
        </div>
        
        <h2 style="margin-top: 50px;">Vertrag über eine selbstschuldnerische Bürgschaft (Mietbürgschaft)</h2>
        <h3>Angaben zum Bürgen</h3>
        
        <div class="data-grid">
          <div class="grid-item">
            <span class="grid-label">Name:</span>
            <span class="grid-line">${c.guarantor_last_name || ''}</span>
          </div>
          <div class="grid-item">
            <span class="grid-label">Vorname:</span>
            <span class="grid-line">${c.guarantor_first_name || ''}</span>
          </div>
          
          <div class="grid-item" style="grid-column: span 2;">
            <span class="grid-label">Geburtsdatum:</span>
            <span class="grid-line">${c.guarantor_dob || ''}</span>
          </div>
          
          <div class="grid-item">
            <span class="grid-label">Straße:</span>
            <span class="grid-line">${c.guarantor_street || ''}</span>
          </div>
          <div class="grid-item">
            <span class="grid-label">PLZ/Ort:</span>
            <span class="grid-line">${c.guarantor_zip_ort || ''}</span>
          </div>
          
          <div class="grid-item">
            <span class="grid-label">Telefon:</span>
            <span class="grid-line">${c.guarantor_phone || ''}</span>
          </div>
          <div class="grid-item">
            <span class="grid-label">E-Mail:</span>
            <span class="grid-line">${c.guarantor_email || ''}</span>
          </div>
        </div>
        
        <div class="legal-text" style="margin-top: 25px;">
          ${termsBuergschaft}
        </div>
        
        <!-- PAGE 3 -->
        <div class="page-break"></div>
        
        <div class="signature-block" style="margin-top: 40px; margin-bottom: 50px;">
          <div class="sig-field">
            <div class="sig-line"></div>
            <span class="sig-label">Ort, Datum</span>
          </div>
          <div class="sig-field">
            <div class="sig-line"></div>
            <span class="sig-label">Unterschrift des Bürgen</span>
          </div>
        </div>
        
        <div style="font-weight: 700; font-size: 10.5pt; margin-top: 40px; line-height: 1.5; max-width: 90%;">
          ${termsFooter}
        </div>
        
        <div class="qr-container" style="margin-top: 100px;">
          <div class="qr-text">
            <strong>EPC-QR Code für Komfortables Bezahlen</strong><br>
            Scannen Sie den Code mit Ihrer Banking-App,<br>
            um die Zahlung direkt auszuführen.
          </div>
          <img src="${qrCodeUrl}" alt="SEPA QR-Code" style="border: 1px solid #eee; padding: 5px; background: #fff;" width="140" height="140" />
        </div>
        
      </body>
      </html>
    `;

    if (c.contract_type === 'Kaufvertrag') {
      printContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <title>Vertrag ${c.contract_number}</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Outfit:wght@400;500;700;800&display=swap');
            
            @page {
              size: auto;
              margin: 20mm 15mm 20mm 15mm;
            }
            
            body {
              font-family: 'Inter', sans-serif;
              color: #000;
              margin: 0;
              padding: 0;
              font-size: 11pt;
              line-height: 1.5;
            }
            
            .letterhead-header {
              display: flex;
              justify-content: space-between;
              align-items: flex-start;
              margin-bottom: 30px;
            }
            
            .logo {
              text-align: right;
              line-height: 1;
            }
            
            .return-address {
              font-size: 7.5pt;
              text-decoration: underline;
              color: #444;
              margin-top: 10px;
            }
            
            .email-block {
              text-align: right;
              font-size: 9pt;
              margin-top: 15px;
              line-height: 1.3;
            }
            
            .email-block span {
              display: block;
              color: #555;
            }
            
            .email-block strong {
              color: #000;
            }
            
            .meta-row {
              display: grid;
              grid-template-columns: 1.5fr 1.5fr 1fr 1fr;
              gap: 15px;
              margin-top: 40px;
              margin-bottom: 35px;
              font-size: 8.5pt;
              color: #333;
            }
            
            .meta-item {
              display: flex;
              flex-direction: column;
            }
            
            .meta-label {
              color: #666;
              margin-bottom: 2px;
            }
            
            .meta-value {
              font-weight: 500;
            }
            
            h1 {
              font-family: 'Outfit', sans-serif;
              font-size: 22pt;
              font-weight: 700;
              margin-top: 0;
              margin-bottom: 20px;
            }
            
            h2 {
              font-family: 'Outfit', sans-serif;
              font-size: 15pt;
              font-weight: 700;
              margin-top: 25px;
              margin-bottom: 12px;
              border-bottom: 1px solid #000;
              padding-bottom: 4px;
            }
            
            .contract-field {
              margin-bottom: 8px;
              font-size: 11pt;
            }
            
            .contract-field strong {
              display: inline-block;
              width: 140px;
            }
            
            .data-grid {
              display: grid;
              grid-template-columns: 1fr;
              gap: 12px;
              margin-bottom: 20px;
            }
            
            .grid-item {
              display: flex;
              align-items: flex-end;
              font-size: 10.5pt;
            }
            
            .grid-label {
              width: 110px;
              font-weight: 500;
              flex-shrink: 0;
            }
            
            .grid-line {
              flex-grow: 1;
              min-height: 20px;
              padding-left: 5px;
              font-weight: 600;
            }
            
            .legal-text {
              font-size: 9.5pt;
              line-height: 1.5;
              text-align: justify;
              margin-bottom: 20px;
            }
            
            .signature-block {
              display: grid;
              grid-template-columns: 1fr 1.2fr;
              gap: 40px;
              margin-top: 60px;
            }
            
            .sig-field {
              display: flex;
              flex-direction: column;
            }
            
            .sig-line {
              border-bottom: 1px solid #000;
              height: 45px;
            }
            
            .sig-label {
              font-size: 8.5pt;
              color: #444;
              margin-top: 5px;
            }
            
            .qr-container {
              display: flex;
              justify-content: flex-end;
              align-items: flex-start;
              margin-top: 60px;
              gap: 20px;
            }
            
            .qr-text {
              text-align: right;
              font-size: 8.5pt;
              color: #555;
              line-height: 1.4;
              margin-top: 10px;
            }
          </style>
        </head>
        <body>
          
          <div class="letterhead-header">
            <div></div>
            <div>
              <div class="logo">
                <img src="/doclaser_logo.png" alt="DOCLASER Logo" style="height: 22px; width: auto;" />
              </div>
            </div>
          </div>
          

          
          <h1>${c.contract_type === 'Kaufvertrag' ? 'Gewerblicher Kaufvertrag (B2B)' : c.contract_type}</h1>
          
          <h2>Vertragskonditionen</h2>
          <div class="contract-field"><strong>Vertrag:</strong> ${c.contract_type === 'Kaufvertrag' ? 'Gewerblicher Kaufvertrag (B2B) / Verbindliche Bestellung' : c.title}</div>
          <div class="contract-field"><strong>Vertragsnummer:</strong> ${c.contract_number}</div>
          ${c.product ? `<div class="contract-field"><strong>Gerät:</strong> ${c.product.name}</div>` : ''}
          <div class="contract-field"><strong>Kaufpreis (Netto):</strong> €${c.amount.toFixed(2)}</div>
          <div class="contract-field"><strong>Vertragsbeginn:</strong> ${formattedStartDate}</div>
          <div class="contract-field"><strong>Vertragsende:</strong> ${formattedEndDate}</div>
          <div class="contract-field"><strong>Vertragspartner (Kunde):</strong> ${c.customer?.company_name || c.customer?.contact_person}</div>
          ${additionalProductsHtml}
          ${giftsHtml}
          
          <h2>Kundenadresse</h2>
          <div style="font-size: 11pt; line-height: 1.6; margin-bottom: 30px;">
            ${c.customer?.company_name ? `<strong>${c.customer.company_name}</strong><br>` : ''}
            Ansprechpartner: ${c.customer?.salutation ? c.customer.salutation + ' ' : ''}${c.customer?.contact_person}<br>
            Adresse: ${c.customer?.street || ''}, ${c.customer?.zip || ''} ${c.customer?.city || ''}
          </div>

          ${c.notes ? `
            <h2>Besondere Vereinbarungen / Notizen</h2>
            <div style="font-size: 10pt; background: #fafafa; border: 1px solid #eee; padding: 15px; border-radius: 4px; white-space: pre-wrap; margin-bottom: 30px;">${c.notes}</div>
          ` : ''}

          <div style="margin-top: 30px; margin-bottom: 30px; padding: 15px; border-top: 1px solid #ddd; border-bottom: 1px solid #ddd; font-size: 11pt; text-align: right; max-width: 400px; margin-left: auto;">
            <div style="margin-bottom: 6px; display: flex; justify-content: space-between;">
              <span>Kaufpreis gesamt (Netto):</span>
              <strong>€${totalNet.toLocaleString('de-DE', { minimumFractionDigits: 2 })}</strong>
            </div>
            <div style="margin-bottom: 6px; display: flex; justify-content: space-between; color: #555;">
              <span>zzgl. 19% MwSt.:</span>
              <strong>€${vat.toLocaleString('de-DE', { minimumFractionDigits: 2 })}</strong>
            </div>
            <div style="font-size: 12pt; font-weight: 700; margin-top: 10px; border-top: 1px dashed #eee; padding-top: 10px; display: flex; justify-content: space-between;">
              <span>Gesamtpreis (Brutto):</span>
              <strong>€${totalGross.toLocaleString('de-DE', { minimumFractionDigits: 2 })}</strong>
            </div>
          </div>

          <div class="legal-text" style="margin-top: 30px;">
            ${termsKaufvertrag}
          </div>

          <div style="page-break-before: always; break-before: page; clear: both; height: 1px;"></div>

          <div class="legal-text" style="margin-top: 30px; border-top: 1px dashed #eee; padding-top: 20px;">
            <strong>Bestätigung der Kenntnisnahme / Einverständniserklärung:</strong><br>
            ${declarationText}
          </div>
          
          <div class="signature-block" style="grid-template-columns: 1fr 1.2fr 1fr; margin-top: 40px; gap: 30px; margin-bottom: 30px;">
            <div class="sig-field">
              <div class="sig-line"></div>
              <span class="sig-label">Ort, Datum</span>
            </div>
            <div class="sig-field">
              <div class="sig-line"></div>
              <span class="sig-label">Unterschrift des Kunden</span>
            </div>
            <div class="sig-field">
              <div class="sig-line"></div>
              <span class="sig-label">Sachbearbeiter</span>
            </div>
          </div>

          ${c.contract_type === 'Kaufvertrag' && termsKaufvertragAgb ? `
            <div style="page-break-before: always; break-before: page; clear: both; height: 1px;"></div>
            <div class="legal-text" style="margin-top: 30px; border-top: 1px dashed #eee; padding-top: 20px;">
              <strong>Allgemeine Geschäftsbedingungen (AGB):</strong><br>
              ${termsKaufvertragAgb}
            </div>
          ` : ''}
          
          <div class="qr-container">
            <div class="qr-text">
              <strong>EPC-QR Code für Bezahlung</strong><br>
              Scannen Sie den Code mit Ihrer Banking-App,<br>
              um die Rechnung direkt zu begleichen.
            </div>
            <img src="${qrCodeUrl}" alt="SEPA QR-Code" style="border: 1px solid #eee; padding: 5px; background: #fff;" width="140" height="140" />
          </div>
          
        </body>
        </html>
      `;
    }

    printWindow.document.write(printContent);
    printWindow.document.close();
    
    printWindow.onload = () => {
      printWindow.focus();
      printWindow.print();
    };
  }

  const handleAddComment = async () => {
    if (!selectedCustomer || !newComment.trim()) return;
    try {
      await axios.post(`http://localhost:3001/api/interactions`, {
        customer_id: selectedCustomer.id,
        type: 'comment',
        notes: newComment
      });
      setNewComment('');
      // Refresh customer details to show new note
      const response = await axios.get(`http://localhost:3001/api/customers/${selectedCustomer.id}`);
      setSelectedCustomer(response.data);
    } catch (error) {
      console.error('Error adding comment', error);
      alert('Fehler beim Hinzufügen des Kommentars.');
    }
  };
  const handleDeleteCustomer = async (id: string) => {
    if (!confirm('Möchten Sie diesen Kunden wirklich löschen? Alle zugehörigen Aktivitäten und Kanban-Karten werden gelöscht.')) {
      return;
    }
    try {
      await axios.delete(`http://localhost:3001/api/customers/${id}`);
      fetchCustomers();
    } catch (error) {
      console.error('Error deleting customer', error);
      alert('Fehler beim Löschen des Kunden.');
    }
  };

  const handleSelectCustomer = (id: string) => {
    setSelectedCustomerIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedCustomerIds(sortedData.map(c => c.id));
    } else {
      setSelectedCustomerIds([]);
    }
  };

  const handleBulkDelete = async () => {
    if (!confirm(`Möchten Sie diese ${selectedCustomerIds.length} Kunden wirklich löschen? Alle zugehörigen Verträge, Aktivitäten und Kanban-Karten werden gelöscht.`)) {
      return;
    }
    try {
      await axios.post('http://localhost:3001/api/customers/bulk-delete', { ids: selectedCustomerIds });
      setSelectedCustomerIds([]);
      fetchCustomers();
    } catch (error) {
      console.error('Error bulk deleting customers', error);
      alert('Fehler beim Löschen der ausgewählten Kunden.');
    }
  };
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await axios.post('http://localhost:3001/api/customers', {
        company_name: companyName,
        first_name: firstName,
        last_name: lastName,
        email: email || undefined,
        phone: phone || undefined,
        street: street || undefined,
        zip: zip || undefined,
        city: city || undefined,
        salutation,
        customer_number: customerNumber || undefined,
        type
      });

      // Reset form and reload
      setCompanyName('');
      setFirstName('');
      setLastName('');
      setEmail('');
      setPhone('');
      setStreet('');
      setZip('');
      setCity('');
      setSalutation('');
      setCustomerNumber('');
      setType('active');
      setIsModalOpen(false);
      fetchCustomers();
    } catch (error) {
      console.error('Error creating customer', error);
      alert('Fehler beim Erstellen des Kunden.');
    }
  };

  const filteredCustomers = customers.filter(customer => {
    const query = searchQuery.toLowerCase();
    return (
      (customer.company_name && customer.company_name.toLowerCase().includes(query)) ||
      (customer.contact_person && customer.contact_person.toLowerCase().includes(query)) ||
      (customer.email && customer.email.toLowerCase().includes(query)) ||
      (customer.phone && customer.phone.includes(query))
    );
  });

  const { sortedData, sortField, sortDirection, handleSort } = useTableSort(filteredCustomers, 'createdAt', 'desc');

  const renderSortIcon = (field: keyof Customer) => {
    if (sortField !== field) return <ArrowDown size={14} style={{ opacity: 0.2 }} />;
    if (sortDirection === 'asc') return <ArrowUp size={14} />;
    if (sortDirection === 'desc') return <ArrowDown size={14} />;
    return null;
  };

  return (
    <div className="animate-fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
        <h1>Kundenverwaltung</h1>
        <button className="btn btn-primary" onClick={() => setIsModalOpen(true)}>
          <Plus size={16} /> Neuer Kunde
        </button>
      </div>
      <p className="page-subtitle">Verwalten Sie hier Ihren gesamten Kundenstamm. Alle Änderungen werden in Echtzeit synchronisiert.</p>

      <div className="glass-panel">
        <div style={{ display: 'flex', gap: '16px', marginBottom: '24px', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: 1, maxWidth: '400px' }}>
            <Search size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
            <input 
              type="text" 
              className="form-control" 
              placeholder="Kunden suchen..." 
              style={{ paddingLeft: '44px' }} 
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>
          {selectedCustomerIds.length > 0 && (
            <button 
              className="btn btn-danger" 
              onClick={handleBulkDelete}
              style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '10px 16px' }}
            >
              <Trash2 size={16} /> ({selectedCustomerIds.length}) Ausgewählte löschen
            </button>
          )}
        </div>

        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th style={{ width: '40px' }}>
                  <input 
                    type="checkbox" 
                    checked={sortedData.length > 0 && selectedCustomerIds.length === sortedData.length} 
                    onChange={handleSelectAll} 
                    style={{ cursor: 'pointer' }}
                  />
                </th>
                <th onClick={() => handleSort('last_name')} style={{ cursor: 'pointer' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>Name {renderSortIcon('last_name')}</div>
                </th>
                <th onClick={() => handleSort('first_name')} style={{ cursor: 'pointer' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>Vorname {renderSortIcon('first_name')}</div>
                </th>
                <th onClick={() => handleSort('city')} style={{ cursor: 'pointer' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>Stadt {renderSortIcon('city')}</div>
                </th>
                <th>Kontakt</th>
                <th onClick={() => handleSort('type')} style={{ cursor: 'pointer' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>Status {renderSortIcon('type')}</div>
                </th>
                <th>Aktionen</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} style={{ textAlign: 'center' }}>Lade Kunden...</td></tr>
              ) : sortedData.length === 0 ? (
                <tr><td colSpan={7} style={{ textAlign: 'center' }}>Keine Kunden gefunden.</td></tr>
              ) : (
                sortedData.map(customer => (
                  <tr key={customer.id}>
                    <td>
                      <input 
                        type="checkbox" 
                        checked={selectedCustomerIds.includes(customer.id)} 
                        onChange={() => handleSelectCustomer(customer.id)} 
                        style={{ cursor: 'pointer' }}
                      />
                    </td>
                    <td style={{ fontWeight: 500 }}>
                      <div>{customer.last_name || customer.company_name || 'N/A'}</div>
                      {customer.company_name && customer.last_name && (
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                          {customer.company_name}
                        </div>
                      )}
                      {customer.customer_number && (
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                          K-Nr: {customer.customer_number}
                        </div>
                      )}
                    </td>
                    <td>
                      {customer.first_name || '-'}
                    </td>
                    <td>
                      {customer.city || '-'}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '12px' }}>
                        {customer.email && (
                          <a 
                            href={`mailto:${customer.email}`} 
                            style={{ color: 'var(--text-secondary)', transition: 'color 0.2s' }}
                            onMouseEnter={e => e.currentTarget.style.color = 'var(--accent-primary)'}
                            onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'}
                            title={customer.email}
                          >
                            <Mail size={16} />
                          </a>
                        )}
                        {customer.phone && (
                          <a 
                            href={`tel:${customer.phone}`} 
                            style={{ color: 'var(--text-secondary)', transition: 'color 0.2s' }}
                            onMouseEnter={e => e.currentTarget.style.color = 'var(--accent-primary)'}
                            onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'}
                            title={customer.phone}
                          >
                            <Phone size={16} />
                          </a>
                        )}
                      </div>
                    </td>
                    <td>
                      <span className={`badge badge-${customer.type}`}>
                        {customer.type.toUpperCase()}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <button 
                          className="btn btn-secondary" 
                          style={{ padding: '6px 12px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px' }}
                          onClick={() => openDetailModal(customer)}
                        >
                          <Edit3 size={14} /> Bearbeiten
                        </button>
                        <button 
                          style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', opacity: 0.7, padding: '4px' }}
                          onClick={() => handleDeleteCustomer(customer.id)}
                          title="Kunden löschen"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && createPortal(
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(8px)',
          display: 'flex', justifyContent: 'center', alignItems: 'flex-start',
          paddingTop: '80px', paddingBottom: '80px', overflowY: 'auto', zIndex: 100000
        }}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: '500px', position: 'relative' }}>
            <button 
              onClick={() => setIsModalOpen(false)}
              style={{ position: 'absolute', right: '20px', top: '20px', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}
            >
              <X size={20} />
            </button>
            <h2 style={{ marginBottom: '24px' }}>Neuen Kunden hinzufügen</h2>
 
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Firma / Organisation</label>
                <input type="text" className="form-control" value={companyName} onChange={e => setCompanyName(e.target.value)} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label>Anrede</label>
                  <select className="form-control" value={salutation} onChange={e => setSalutation(e.target.value)}>
                    <option value="">Keine Anrede</option>
                    <option value="Herr">Herr</option>
                    <option value="Frau">Frau</option>
                    <option value="Divers">Divers</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Kundennummer</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    value={customerNumber} 
                    onChange={e => setCustomerNumber(e.target.value)} 
                    placeholder="Wird auto-generiert"
                  />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label>Vorname</label>
                  <input type="text" className="form-control" value={firstName} onChange={e => setFirstName(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>Nachname</label>
                  <input type="text" className="form-control" value={lastName} onChange={e => setLastName(e.target.value)} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label>E-Mail</label>
                  <input type="email" className="form-control" value={email} onChange={e => setEmail(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>Telefon</label>
                  <input type="text" className="form-control" value={phone} onChange={e => setPhone(e.target.value)} />
                </div>
              </div>
              <div className="form-group">
                <label>Straße &amp; Hausnummer</label>
                <input type="text" className="form-control" value={street} onChange={e => setStreet(e.target.value)} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '16px' }}>
                <div className="form-group">
                  <label>PLZ</label>
                  <input type="text" className="form-control" value={zip} onChange={e => setZip(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>Ort</label>
                  <input type="text" className="form-control" value={city} onChange={e => setCity(e.target.value)} />
                </div>
              </div>
              <div className="form-group">
                <label>Kunden-Typ</label>
                <select className="form-control" value={type} onChange={e => setType(e.target.value)}>
                  <option value="active">Aktiver Kunde</option>
                  <option value="inactive">Inaktiver Kunde</option>
                </select>
              </div>
 
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsModalOpen(false)}>Abbrechen</button>
                <button type="submit" className="btn btn-primary">Erstellen</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {isDetailModalOpen && selectedCustomer && createPortal(
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(8px)',
          display: 'flex', justifyContent: 'center', alignItems: 'flex-start',
          paddingTop: '60px', paddingBottom: '60px', overflowY: 'auto', zIndex: 100000
        }}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: '750px', position: 'relative' }}>
            <button 
              onClick={() => setIsDetailModalOpen(false)}
              style={{ position: 'absolute', right: '20px', top: '20px', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}
            >
              <X size={20} />
            </button>
            <h2 style={{ marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
              Kunde bearbeiten
              <span className={`badge badge-${selectedCustomer.type}`} style={{ fontSize: '12px' }}>
                {selectedCustomer.company_name || selectedCustomer.contact_person}
              </span>
            </h2>

            {/* Navigation Tabs */}
            <div style={{ display: 'flex', gap: '16px', borderBottom: '1px solid var(--border-color)', marginBottom: '20px' }}>
              <button 
                type="button"
                onClick={() => setActiveDetailTab('info')}
                style={{
                  background: 'none', border: 'none', padding: '8px 16px', cursor: 'pointer',
                  fontWeight: 600, color: activeDetailTab === 'info' ? 'var(--accent-primary)' : 'var(--text-secondary)',
                  borderBottom: activeDetailTab === 'info' ? '2px solid var(--accent-primary)' : 'none',
                  fontSize: '14px'
                }}
              >
                Kundeninfo &amp; Verlauf
              </button>
              <button 
                type="button"
                onClick={() => setActiveDetailTab('contracts')}
                style={{
                  background: 'none', border: 'none', padding: '8px 16px', cursor: 'pointer',
                  fontWeight: 600, color: activeDetailTab === 'contracts' ? 'var(--accent-primary)' : 'var(--text-secondary)',
                  borderBottom: activeDetailTab === 'contracts' ? '2px solid var(--accent-primary)' : 'none',
                  fontSize: '14px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                Verträge ({selectedCustomer.contracts?.length || 0})
              </button>
            </div>

            {activeDetailTab === 'info' ? (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '28px' }}>
              {/* Left Column: Edit Form */}
              <form onSubmit={handleUpdateCustomerDetails}>
                <h3 style={{ fontSize: '16px', marginBottom: '16px', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>Stammdaten</h3>
                
                <div className="form-group">
                  <label>Firma / Organisation</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    value={editCompanyName} 
                    onChange={e => setEditCompanyName(e.target.value)} 
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div className="form-group">
                    <label>Anrede</label>
                    <select 
                      className="form-control" 
                      value={editSalutation} 
                      onChange={e => setEditSalutation(e.target.value)}
                    >
                      <option value="">Keine Anrede</option>
                      <option value="Herr">Herr</option>
                      <option value="Frau">Frau</option>
                      <option value="Divers">Divers</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Kundennummer</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      value={editCustomerNumber} 
                      onChange={e => setEditCustomerNumber(e.target.value)} 
                      placeholder="Wird auto-generiert"
                    />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div className="form-group">
                    <label>Vorname</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      value={editFirstName} 
                      onChange={e => setEditFirstName(e.target.value)} 
                    />
                  </div>
                  <div className="form-group">
                    <label>Nachname</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      value={editLastName} 
                      onChange={e => setEditLastName(e.target.value)} 
                    />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div className="form-group">
                    <label>E-Mail</label>
                    <input 
                      type="email" 
                      className="form-control" 
                      value={editEmail} 
                      onChange={e => setEditEmail(e.target.value)} 
                    />
                  </div>
                  <div className="form-group">
                    <label>Telefon</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      value={editPhone} 
                      onChange={e => setEditPhone(e.target.value)} 
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label>Straße &amp; Hausnummer</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    value={editStreet} 
                    onChange={e => setEditStreet(e.target.value)} 
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '16px' }}>
                  <div className="form-group">
                    <label>PLZ</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      value={editZip} 
                      onChange={e => setEditZip(e.target.value)} 
                    />
                  </div>
                  <div className="form-group">
                    <label>Ort</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      value={editCity} 
                      onChange={e => setEditCity(e.target.value)} 
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label>Kunden-Typ</label>
                  <select 
                    className="form-control" 
                    value={editType} 
                    onChange={e => setEditType(e.target.value)}
                  >
                    <option value="active">Aktiver Kunde</option>
                    <option value="inactive">Inaktiver Kunde</option>
                  </select>
                </div>

                <div style={{ display: 'flex', gap: '12px', marginTop: '24px' }}>
                  <button type="button" className="btn btn-secondary" style={{ flex: 1, justifyContent: 'center' }} onClick={() => setIsDetailModalOpen(false)}>
                    Abbrechen
                  </button>
                  <button type="submit" className="btn btn-primary" style={{ flex: 1, justifyContent: 'center' }} disabled={savingDetails}>
                    {savingDetails ? 'Speichere...' : 'Speichern'}
                  </button>
                </div>
              </form>

              {/* Right Column: Comments history */}
              <div>
                <h3 style={{ fontSize: '16px', marginBottom: '16px', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <MessageSquare size={16} /> Kommentare &amp; Verlauf
                </h3>
                
                <div style={{ background: 'rgba(15, 23, 42, 0.4)', borderRadius: '8px', padding: '16px', maxHeight: '280px', overflowY: 'auto', marginBottom: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {selectedCustomer.interactions && selectedCustomer.interactions.length > 0 ? (
                    selectedCustomer.interactions.map(interaction => (
                      <div key={interaction.id} style={{ background: 'var(--bg-panel)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                          {new Date(interaction.date).toLocaleString('de-DE')}
                        </div>
                        <div style={{ fontSize: '13px', lineHeight: '1.4' }}>{interaction.notes}</div>
                      </div>
                    ))
                  ) : (
                    <div style={{ textAlign: 'center', color: 'var(--text-secondary)', fontSize: '13px', padding: '20px 0' }}>Keine Kommentare vorhanden.</div>
                  )}
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <textarea 
                    className="form-control" 
                    placeholder="Neuen Kommentar hinzufügen..." 
                    value={newComment}
                    onChange={e => setNewComment(e.target.value)}
                    style={{ flex: 1, minHeight: '60px', resize: 'vertical' }}
                  />
                  <button className="btn btn-secondary" style={{ padding: '12px' }} onClick={handleAddComment} disabled={!newComment.trim()}>
                    <Plus size={16} />
                  </button>
                </div>
              </div>
            </div>
            ) : (
              /* Contracts Tab Content */
              <div>
                <h3 style={{ fontSize: '16px', marginBottom: '16px', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>
                  Verträge dieses Kunden
                </h3>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {selectedCustomer.contracts && selectedCustomer.contracts.length > 0 ? (
                    selectedCustomer.contracts.map(contract => (
                      <div 
                        key={contract.id} 
                        style={{ 
                          background: 'rgba(15, 23, 42, 0.4)', 
                          padding: '16px', 
                          borderRadius: '8px', 
                          border: '1px solid var(--border-color)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center'
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '14px', marginBottom: '4px' }}>
                            {contract.title} ({contract.contract_type === 'Kaufvertrag' ? 'Gewerblicher Kaufvertrag (B2B) / Verbindliche Bestellung' : contract.contract_type})
                          </div>
                          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'flex', gap: '12px' }}>
                            <span>Nr: <strong>{contract.contract_number}</strong></span>
                            <span>Start: {new Date(contract.start_date).toLocaleDateString('de-DE')}</span>
                            {contract.product && <span>Gerät: {contract.product.name}</span>}
                          </div>
                        </div>
                        
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <button 
                            type="button"
                            className="btn btn-secondary" 
                            onClick={() => handlePrintContract(contract)}
                            style={{ padding: '6px 12px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}
                          >
                            <Printer size={14} /> PDF / Drucken
                          </button>
                          
                          {contract.file_path && (
                            <a 
                              href={`http://localhost:3001${contract.file_path}`} 
                              target="_blank" 
                              rel="noreferrer"
                              className="btn btn-primary"
                              style={{ padding: '6px 12px', fontSize: '12px', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '6px' }}
                            >
                              <ExternalLink size={14} /> Datei öffnen
                            </a>
                          )}
                        </div>
                      </div>
                    ))
                  ) : (
                    <div style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: '30px 0' }}>
                      Für diesen Kunden wurden noch keine Verträge erfasst.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default Customers;
