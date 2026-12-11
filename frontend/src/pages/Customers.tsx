import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { Plus, Search, Mail, Phone, X, Trash2, ArrowUp, ArrowDown, MessageSquare, Edit3, Printer, ExternalLink, Upload, FileText, Package, ShieldCheck, Download } from 'lucide-react';
import { useTableSort } from '../hooks/useTableSort';
import { CreateInstallmentContractModal } from '../components/CreateInstallmentContractModal';
import { openContractPrintWindow } from '../utils/contractPrintRenderer';
import { getActiveGiftTexts, escapeGiftHtml } from '../utils/contractGifts';
import { DropZone } from '../components/DropZone';
import { useTenant } from '../context/TenantContext';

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
  template_snapshot?: string | null;
  is_finalized?: boolean;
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
  country_code?: string | null;
  createdAt: string;
  interactions?: Interaction[];
  contracts?: Contract[];
}

const Customers = () => {
  const { activeTenant } = useTenant();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [customerTypeFilter, setCustomerTypeFilter] = useState<'all' | 'customers' | 'leads'>('all');

  // Form State
  const [companyName, setCompanyName] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [street, setStreet] = useState('');
  const [countryCode, setCountryCode] = useState('DE');
  const [zip, setZip] = useState('');
  const [city, setCity] = useState('');
  const [salutation, setSalutation] = useState('');
  const [customerNumber, setCustomerNumber] = useState('');
  const [leitwegId, setLeitwegId] = useState('');
  const [isCommercial, setIsCommercial] = useState(false);
  const [legalForm, setLegalForm] = useState('');
  const [type, setType] = useState('active');

  // Detail Modal States
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [editCountryCode, setEditCountryCode] = useState('DE');
  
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
  const [editLeitwegId, setEditLeitwegId] = useState('');
  const [editIsCommercial, setEditIsCommercial] = useState(false);
  const [editLegalForm, setEditLegalForm] = useState('');
  const [editType, setEditType] = useState('');
  const [newComment, setNewComment] = useState('');
  const [savingDetails, setSavingDetails] = useState(false);

  const [activeDetailTab, setActiveDetailTab] = useState<'info' | 'contracts' | 'devices'>('info');
  const [customerDevices, setCustomerDevices] = useState<any[]>([]);
  const [contractTermsMietvertrag, setContractTermsMietvertrag] = useState('');
  const [contractTermsBuergschaft, setContractTermsBuergschaft] = useState('');
  const [contractTermsFooter, setContractTermsFooter] = useState('');
  const [contractTermsKaufvertrag, setContractTermsKaufvertrag] = useState('');
  const [contractTermsDeclaration, setContractTermsDeclaration] = useState('');
  const [contractTermsKaufvertragAgb, setContractTermsKaufvertragAgb] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedCustomerIds, setSelectedCustomerIds] = useState<string[]>([]);
  const [isCreateInstallmentModalOpen, setIsCreateInstallmentModalOpen] = useState(false);

  useEffect(() => {
    if (selectedCustomer?.id) {
      axios.get(`/api/mdr/devices?customerId=${selectedCustomer.id}`)
        .then(res => setCustomerDevices(res.data || []))
        .catch(err => console.error('Failed to load customer devices', err));
    } else {
      setCustomerDevices([]);
    }
  }, [selectedCustomer]);

  useEffect(() => {
    fetchCustomers();
    fetchSettings();
    fetchProducts();
  }, [activeTenant]);

  useEffect(() => {
    const handleTenantChanged = () => {
      fetchCustomers();
      fetchSettings();
      fetchProducts();
    };
    window.addEventListener('tenantChanged', handleTenantChanged);
    return () => window.removeEventListener('tenantChanged', handleTenantChanged);
  }, []);

  const fetchProducts = async () => {
    try {
      const response = await axios.get('/api/products');
      const sortedProds = (response.data || []).sort((a: any, b: any) => (a.name || '').localeCompare(b.name || '', 'de', { sensitivity: 'base' }));
      setProducts(sortedProds);
    } catch (error) {
      console.error('Error fetching products', error);
    }
  };

  const fetchSettings = async () => {
    try {
      const response = await axios.get('/api/settings');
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
      const response = await axios.get('/api/customers');
      setCustomers(response.data || []);
      setSelectedCustomerIds([]);
    } catch (error) {
      console.error('Error fetching customers', error);
    } finally {
      setLoading(false);
    }
  };

  const openDetailModal = async (customer: Customer) => {
    try {
      const response = await axios.get(`/api/customers/${customer.id}`);
      const data = response.data;
      setSelectedCustomer(data);
      setEditCompanyName(data.company_name || '');
      setEditFirstName(data.first_name || '');
      setEditLastName(data.last_name || '');
      setEditEmail(data.email || '');
      setEditPhone(data.phone || '');
      setEditStreet(data.street || '');
      setEditCountryCode(data.country_code || 'DE');
      setEditZip(data.zip || '');
      setEditCity(data.city || '');
      setEditSalutation(data.salutation || '');
      setEditCustomerNumber(data.customer_number || '');
      setEditLeitwegId(data.leitweg_id || '');
      setEditIsCommercial(data.is_commercial || false);
      setEditLegalForm(data.legal_form || '');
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
      await axios.put(`/api/customers/${selectedCustomer.id}`, {
        company_name: editCompanyName,
        first_name: editFirstName,
        last_name: editLastName,
        email: editEmail || null,
        phone: editPhone || null,
        street: editStreet || null,
        country_code: editCountryCode.trim().toUpperCase() || 'DE',
        zip: editZip || null,
        city: editCity || null,
        salutation: editSalutation,
        customer_number: editCustomerNumber,
        leitweg_id: editLeitwegId || null,
        is_commercial: editIsCommercial,
        legal_form: editLegalForm || null,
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

  const isAdmin = (() => {
    const stored = localStorage.getItem('auth_user');
    if (!stored || stored === 'undefined') return false;
    try {
      const user = JSON.parse(stored);
      return user?.role === 'admin';
    } catch {
      return false;
    }
  })();

  const refreshSelectedCustomer = async (customerId: string) => {
    try {
      const res = await axios.get(`/api/customers/${customerId}`);
      setSelectedCustomer(res.data);
    } catch (e) {
      console.error('Error refreshing customer:', e);
    }
  };

  const processUploadFileToContract = async (contract: any, files: File[]) => {
    if (files.length === 0) return;

    try {
      const newPaths: string[] = [];
      for (const file of files) {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('entity_type', 'contract');
        formData.append('entity_id', contract.id);
        
        const response = await axios.post('/api/uploads', formData);
        newPaths.push(response.data.file_path);
      }
      
      const existing = contract.file_path ? contract.file_path.split(',').filter(Boolean) : [];
      const updatedPaths = [...existing, ...newPaths].join(',');

      await axios.put(`/api/contracts/${contract.id}`, { file_path: updatedPaths });

      if (selectedCustomer) {
        await refreshSelectedCustomer(selectedCustomer.id);
      }
    } catch (error: any) {
      console.error('Error uploading file to contract', error);
      const msg = error.response?.data?.error || error.message || 'Fehler beim Hochladen des Dokuments.';
      alert(`Fehler beim Hochladen: ${msg}`);
    }
  };

  const handleUploadFileToContract = async (contract: any, e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    processUploadFileToContract(contract, files);
  };

  const handleDeleteContractFile = async (contract: any, fileIndex: number) => {
    if (!confirm('Möchten Sie dieses Dokument wirklich löschen?')) return;

    const paths = (contract.file_path || '').split(',').filter(Boolean);
    const targetPath = paths[fileIndex];
    const updatedPaths = paths.filter((_, idx) => idx !== fileIndex).join(',') || null;

    try {
      await axios.put(`/api/contracts/${contract.id}`, { file_path: updatedPaths });
      if (targetPath) {
        await axios.delete('/api/uploads/delete-file', { data: { file_path: targetPath } });
      }

      if (selectedCustomer) {
        await refreshSelectedCustomer(selectedCustomer.id);
      }
    } catch (error: any) {
      console.error('Error deleting contract file', error);
      const msg = error.response?.data?.error || error.message || 'Fehler beim Löschen des Dokuments.';
      alert(`Fehler beim Löschen: ${msg}`);
    }
  };

  const handlePrintContract = async (contract: any) => {
    const c = { ...contract, customer: selectedCustomer || contract.customer };
    
    // Check if this is a dynamic Ratenkaufvertrag or snapshot contract
    if (c.contract_type === 'Ratenkaufvertrag' || c.template_snapshot) {
      await openContractPrintWindow(c);
      return;
    }

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Bitte erlauben Sie Popups für diese Website, um die Druckansicht zu öffnen.');
      return;
    }

    const formattedStartDate = new Date(c.start_date).toLocaleDateString('de-DE');
    const formattedEndDate = c.contract_type === 'Kaufvertrag' ? '24 Monate nach Zahlungseingang' : (c.end_date ? new Date(c.end_date).toLocaleDateString('de-DE') : 'unbefristet');
    const formattedCreatedDate = new Date(c.createdAt || new Date()).toLocaleDateString('de-DE');

    const monthlyRentFormatted = c.monthly_rent ? c.monthly_rent.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ',- €' : '_______ €';
    const depositFormatted = c.deposit ? c.deposit.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ',- €' : '_______ €';
    const amountFormatted = c.amount ? c.amount.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ',- €' : '_______ €';

    const customerLastName = (c.last_name_gewerbe || c.customer?.last_name || c.customer?.contact_person || '').trim();
    const customerFirstName = (c.first_name_gewerbe || c.customer?.first_name || '').trim();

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

    const checkboxGifts = getActiveGiftTexts((c as any).gifts_json);
    const giftItems: string[] = [
      ...checkboxGifts,
      ...((c as any).zubehoer_text || '')
        .split(/\r?\n/)
        .map((s: string) => s.trim())
        .filter(Boolean)
    ];
    if (c.additional_products) {
      try {
        const addProds = JSON.parse(c.additional_products);
        if (Array.isArray(addProds)) {
          addProds.filter((ap: any) => ap.isGift).forEach((ap: any) => {
            const name = products.find(p => p.id === ap.productId)?.name || ap.name || 'Geschenkartikel';
            giftItems.push(`${ap.quantity && ap.quantity > 1 ? ap.quantity + 'x ' : ''}${name}`);
          });
        }
      } catch (e) { /* ignore */ }
    }
    const vat = totalNet * 0.19;
    const totalGross = totalNet * 1.19;

    let qrDataUrl = '';
    try {
      const QRCode = (await import('qrcode')).default;
      const amountStr = totalGross.toFixed(2);
      let purpose = `Kunde: ${customerLastName}, VTR: ${c.contract_number}`;
      if (c.contract_type === 'Ratenkaufvertrag') {
        purpose = `VTR: ${c.contract_number}, KD: ${customerLastName}, KDN: ${c.customer?.customer_number || ''}`;
      }
      const epcString = `BCD\n002\n1\nSCT\nCOBADEFFXXX\nDOC Laser GmbH\nDE31300400000106718000\nEUR${amountStr}\n\n${purpose.substring(0, 140)}\n`;
      qrDataUrl = await QRCode.toDataURL(epcString, { width: 90, margin: 1 });
    } catch (e) {
      console.error('Error generating QR code', e);
    }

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
                    const pName = pObj ? `${pObj.name} (Artikel-Nr.: ${pObj.sku})` : 'Unbekanntes Produkt';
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
                    const pName = pObj ? `${pObj.name} (Artikel-Nr.: ${pObj.sku})` : 'Unbekanntes Produkt';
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

    // Aktivierte 10 Geschenke-Checkboxen + Freitext "Zubehör, Handstücke, kostenlose Zugaben" ebenfalls als Geschenke auflisten
    const zugabenLines: string[] = [
      ...checkboxGifts,
      ...((c as any).zubehoer_text || '')
        .split(/\r?\n/).map((s: string) => s.trim()).filter(Boolean)
    ];
    if (zugabenLines.length > 0) {
      const zugabenRows = zugabenLines.map(z => `
        <tr style="border-bottom: 1px dashed #eee;">
          <td style="padding: 6px 0;">${z}</td>
          <td style="padding: 6px 0;">1x</td>
          ${c.contract_type !== 'Kaufvertrag' ? '<td style="padding: 6px 0;">-</td>' : ''}
          <td style="padding: 6px 0; text-align: right; font-weight: 600; color: #10B981;">Geschenk (Kostenfrei)</td>
        </tr>`).join('');
      if (giftsHtml) {
        giftsHtml = giftsHtml.replace('</tbody>', `${zugabenRows}</tbody>`);
      } else {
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
            <tbody>${zugabenRows}</tbody>
          </table>`;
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
    if (zugabenLines.length > 0) {
      giftNames = [...zugabenLines, ...(giftNames === 'keine Geschenke' ? [] : [giftNames])].join(', ');
    }

    const customerName = c.customer?.company_name || `${c.customer?.first_name || ''} ${c.customer?.last_name || ''}`.trim() || c.customer?.contact_person || 'Kunde';

    const contactDetails = [
      c.customer?.company_name ? `<strong>${c.customer.company_name}</strong>` : '',
      c.customer?.contact_person ? `Ansprechpartner: ${c.customer.salutation ? c.customer.salutation + ' ' : ''}${c.customer.contact_person}` : '',
      c.customer?.street ? `Adresse: ${c.customer.street}, ${c.customer.country_code ? `${c.customer.country_code}-` : ''}${c.customer.zip || ''} ${c.customer.city || ''}` : '',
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
        <div class="contract-field"><strong>Garantie:</strong> ${c.warranty || '2 Jahre'}</div>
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
            <span class="sig-label"><span style="position: relative; display: inline-block;"><img src="/sign_here.png" style="position: absolute; left: -35px; bottom: 5px; height: 35px;" alt="sign here" />Unterschrift des Kunden</span></span>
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
            <span class="sig-label"><span style="position: relative; display: inline-block;"><img src="/sign_here.png" style="position: absolute; left: -35px; bottom: 5px; height: 35px;" alt="sign here" />Unterschrift des Bürgen</span></span>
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
            Adresse: ${c.customer?.street || ''}, ${c.customer?.country_code ? `${c.customer.country_code}-` : ''}${c.customer?.zip || ''} ${c.customer?.city || ''}
          </div>

          ${c.notes ? `
            <h2>Besondere Vereinbarungen / Notizen</h2>
            <div style="font-size: 10pt; background: #fafafa; border: 1px solid #eee; padding: 15px; border-radius: 4px; white-space: pre-wrap; margin-bottom: 30px;">${c.notes}</div>
          ` : ''}

          <div style="margin-top: 30px; margin-bottom: 30px; padding: 15px; border-top: 1px solid #ddd; border-bottom: 1px solid #ddd; font-size: 11pt; text-align: right; max-width: 400px; margin-left: auto;">
            <div style="margin-bottom: 6px; display: flex; justify-content: space-between;">
              <span>Kaufpreis gesamt (Netto):</span>
              <strong>€${totalNet.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
            </div>
            <div style="margin-bottom: 6px; display: flex; justify-content: space-between; color: #555;">
              <span>zzgl. 19% MwSt.:</span>
              <strong>€${vat.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
            </div>
            <div style="font-size: 12pt; font-weight: 700; margin-top: 10px; border-top: 1px dashed #eee; padding-top: 10px; display: flex; justify-content: space-between;">
              <span>Gesamtpreis (Brutto):</span>
              <strong>€${totalGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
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
              <span class="sig-label"><span style="position: relative; display: inline-block;"><img src="/sign_here.png" style="position: absolute; left: -35px; bottom: 5px; height: 35px;" alt="sign here" />Unterschrift des Kunden</span></span>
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
    } else if (c.contract_type === 'Ratenkaufvertrag') {
      const pageFooter = `
        <div class="footer">
          <div class="footer-left" style="font-size: 7.5pt; text-align: center; width: 100%;">
            DOC Laser GmbH &middot; Auf dem Sand 34 &middot; 40721 Hilden &middot; Telefon 015566812810 &middot; www.doclaser.de<br>
            USt-IdNr. DE463746109 &middot; EORI DE379566878342186 &middot; AG Wuppertal &middot; HRB 33975 &middot; Geschäftsführung Ali Yavuz<br>
            Bankverbindung: Commerzbank Düsseldorf &middot; IBAN: DE31 3004 0000 0106 7180 00 &middot; BIC: COBADEFFXXX
          </div>
        </div>
      `;

      const downPaymentVal = c.down_payment || 0;
      const amountVal = c.amount || 0;
      const restBetrag = (amountVal - downPaymentVal);
      const installmentDur = c.installment_duration || 1;
      const ratenWert = installmentDur > 0 ? (restBetrag / installmentDur).toFixed(2) : '0.00';
      const abschlussRate = 0; // We assume clean division or manual handling in future.
      const termsKaufvertragAgb = contractTermsKaufvertragAgb || ``;
      let termsKaufvertragAgbPart1 = termsKaufvertragAgb;
      let termsKaufvertragAgbPart2 = '';
      let termsKaufvertragAgbPart3 = '';
      if (termsKaufvertragAgb.length > 2000) {
        const oneThird = Math.floor(termsKaufvertragAgb.length / 3);
        const twoThirds = Math.floor((termsKaufvertragAgb.length * 2) / 3);
        
        let splitIndex1 = termsKaufvertragAgb.indexOf('\n', oneThird);
        if (splitIndex1 === -1 || splitIndex1 > twoThirds) splitIndex1 = termsKaufvertragAgb.indexOf('. ', oneThird);
        if (splitIndex1 === -1 || splitIndex1 > twoThirds) splitIndex1 = oneThird;
        
        let splitIndex2 = termsKaufvertragAgb.indexOf('\n', twoThirds);
        if (splitIndex2 === -1) splitIndex2 = termsKaufvertragAgb.indexOf('. ', twoThirds);
        if (splitIndex2 === -1) splitIndex2 = twoThirds;

        termsKaufvertragAgbPart1 = termsKaufvertragAgb.substring(0, splitIndex1);
        termsKaufvertragAgbPart2 = termsKaufvertragAgb.substring(splitIndex1, splitIndex2);
        termsKaufvertragAgbPart3 = termsKaufvertragAgb.substring(splitIndex2);
      }

      const issueDate = c.start_date ? new Date(c.start_date) : new Date(c.created_at || Date.now());
      const downPaymentDate = new Date(issueDate);
      downPaymentDate.setDate(downPaymentDate.getDate() + 15);
      const formattedDownPaymentDate = downPaymentDate.toLocaleDateString('de-DE');

      const pageFooterLower = pageFooter.replace('<div class="footer">', '<div class="footer" style="bottom: 5mm;">');

      printContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <title>Ratenkaufvertrag ${c.contract_number}</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');
            @page { size: A4; margin: 0; }
            body { font-family: 'Inter', Arial, sans-serif; color: #000; margin: 0; padding: 0; font-size: 10pt; line-height: 1.4; background: #fff; }
            .page-container { width: 100vw; height: 100vh; padding: 20mm 15mm 30mm 15mm; box-sizing: border-box; position: relative; overflow: hidden; page-break-after: always; }
            h1 { font-size: 14pt; margin-top: 0; margin-bottom: 20px; font-weight: 700; color: #000; text-align: left; }
            h2 { font-size: 12pt; margin-top: 15px; margin-bottom: 10px; font-weight: 600; }
            .header { text-align: right; margin-bottom: 30px; }
            .header img { max-width: 250px; }
            .footer { position: absolute; bottom: 15mm; left: 15mm; right: 15mm; }
            .underline-field { display: inline-block; border-bottom: 1px solid #000; padding: 0 5px; min-width: 100px; text-align: center; }
            .agb-text { font-size: 8pt; text-align: justify; line-height: 1.3; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
            th, td { border: 1px solid #000; padding: 6px; text-align: left; }
          </style>
        </head>
        <body>
          <!-- PAGE 1 -->
          <div class="page-container">
            <div class="header">
              <img src="/doclaser_logo_new.png" alt="DocLaser Logo" onerror="this.src='/logo.png'" />
            </div>
            <h1>Ratenkaufvertrag <span style="font-weight: normal; font-size: 12pt; margin-left: 20px;">Gerätezustand: Neu</span> <span style="font-weight: normal; font-size: 12pt; margin-left: 20px;">Kd-Nr.: ${c.customer?.customer_number || ''}</span></h1>
            
            <p>Der unten genannte Kaufpreis beinhaltet:</p>
            <ul>
              <li>Gerät: ${c.product?.name || ''} (Versiegelung darf nur von der Firma Doc Laser GmbH geöffnet werden)</li>
              <li>Garantie: ${c.warranty || '2 Jahre'} (nicht für Verschleißteile, wie z.B. Handstücke)</li>
              <li>Schulung / Nachschulung</li>
              <li>Keine Zinsen</li>
            </ul>

            ${giftItems.length > 0 ? `
            <p><strong>Geschenkartikel:</strong><br>
              ${giftItems.map((g, idx) => `${idx + 1}. ${escapeGiftHtml(g)}`).join('<br>')}
            </p>
            <p style="font-size: 8pt; color: #555;">Bemerkung: Geschenkartikel der Firma Doc Laser GmbH sind von der Gewährleistungspflicht sowie von der Garantie ausgeschlossen...</p>
            ` : ''}
            <p>Die bestellte Ware wird auftragsbezogen nach Kundenwunsch hergestellt.<br>
            <strong style="color: red;">Der Kunde bestätigt mit seiner Unterschrift, dass er gewerblicher Käufer ist.</strong><br>
            <strong>Gewerbe (Kunde): ${c.customer?.company_name || 'Privat'}</strong></p>

            <p><strong>Rechnungs- und Lieferadresse des Kunden</strong></p>
            <table style="border: none; margin-bottom: 10px;">
              <tr>
                <td style="border: none; padding: 2px;">Name: ${customerLastName}</td>
                <td style="border: none; padding: 2px;">Unternehmen: ${c.customer?.company_name || ''}</td>
              </tr>
              <tr>
                <td style="border: none; padding: 2px;">Vorname: ${customerFirstName}</td>
                <td style="border: none; padding: 2px;">Geburtsdatum: ${c.dob_gewerbe || ''}</td>
              </tr>
              <tr>
                <td style="border: none; padding: 2px;">Straße: ${c.customer?.street || ''}</td>
                <td style="border: none; padding: 2px;">Telefon: ${c.customer?.phone || ''}</td>
              </tr>
              <tr>
                <td style="border: none; padding: 2px;">PLZ / Ort: ${c.customer?.country_code ? `${c.customer.country_code}-` : ''}${c.customer?.zip || c.customer?.zip_code || ''} ${c.customer?.city || ''}</td>
                <td style="border: none; padding: 2px;">Handy: ${c.customer?.mobile || ''}</td>
              </tr>
              <tr>
                <td style="border: none; padding: 2px;">Land: ${c.customer?.country_code ? (c.customer.country_code === 'DE' ? 'Deutschland' : c.customer.country_code) : 'Deutschland'}</td>
                <td style="border: none; padding: 2px;">E-Mail: ${c.customer?.email || ''}</td>
              </tr>
            </table>

            <p><strong>Gesamtbetrag von ${totalNet.toFixed(2)} EUR (zzgl. 19% MwSt.) Anzahlung und Ratenzahlungsvereinbarung:</strong></p>
            <p>Der Kunde leistet eine Anzahlung in Höhe von ${downPaymentVal.toFixed(2)} EUR (zzgl. MwSt.) bis zum ${formattedDownPaymentDate}.</p>
            <p>Der Restbetrag in Höhe von ${restBetrag.toFixed(2)} EUR (zzgl. MwSt.) wird im Wege der folgenden monatlichen Ratenzahlung durch den Kunden bezahlt:</p>
            <ul>
              <li>insgesamt ${installmentDur} Raten à ${ratenWert} EUR (zzgl. MwSt.) wobei die erste Rate am Anfang des Folgemonats nach Zustellung fällig ist</li>
              <li>Abschlussrate: ${abschlussRate.toFixed(2)} EUR (zzgl. MwSt.)</li>
            </ul>

            <p>Die Zahlungen sind zu entrichten auf das Konto des Verkäufers Commerzbank Düsseldorf IBAN: DE31 3004 0000 0106 7180 00 – BIC: COBADEFFXXX</p>
            <div style="font-size: 7.5pt; text-align: justify; margin-top: 10px;">
              Bis zur vollständigen Bezahlung der offenen Forderung bleibt die Ware Eigentum der Firma Doc Laser GmbH. Es wird zur Kenntnis genommen, dass die Firma Doc Laser GmbH dem Weiterverkauf der Ware bis zur vollständigen Tilgung des Kaufpreises widerspricht...
            </div>
            ${pageFooter}
          </div>

          <!-- PAGE 2 -->
          <div class="page-container">
            <div class="header">
              <img src="/doclaser_logo_new.png" alt="DocLaser Logo" onerror="this.src='/logo.png'" />
            </div>
            <div style="font-size: 8pt; text-align: justify; margin-bottom: 50px;">
              Die Doc Laser GmbH übernimmt keine Garantie für den Erfolg der Behandlungen. Dieser ist abhängig von vielen Faktoren, die der zu behandelnde Kunde mitbringt und von der richtigen Anwendung des Gerätes. Dieser Kaufvertrag wird durch Unterschrift von Käufer und Doc Laser GmbH rechtsverbindlich unabhängig von der Gestellung eines Bürgen oder des nachträglichen Abschlusses eines Leasingvertrages mit einer Leasingfirma. Die dem Kaufvertrag beiliegenden AGB werden Inhalt des Vertragsverhältnisses. Durch eigenhändige Unterschrift unter die AGB bestätigt der Kunde, dass er die AGB zur Kenntnis genommen hat und diese als zusätzliche Vertragsbedingungen anerkennt.
            </div>
            
            <div style="display: flex; justify-content: space-between; margin-top: 80px;">
              <div style="width: 30%; text-align: center; border-top: 1px solid #000; padding-top: 5px;">
                Ort/Datum<br>Sachbearbeiter
              </div>
              <div style="width: 30%; text-align: center; border-top: 1px solid #000; padding-top: 5px;">
                <span style="position: relative; display: inline-block;"><img src="/sign_here.png" style="position: absolute; left: -35px; bottom: 5px; height: 35px;" alt="sign here" />Unterschrift des Kunden</span>
              </div>
              <div style="width: 30%; text-align: center; border-top: 1px solid #000; padding-top: 5px;">
                Doc Laser GmbH<br>Sachbearbeiter:
              </div>
            </div>
            ${pageFooter}
          </div>

          <!-- PAGE 3 -->
          <div class="page-container">
            <div class="header">
              <img src="/doclaser_logo_new.png" alt="DocLaser Logo" onerror="this.src='/logo.png'" />
            </div>
            <h2>Ihre Verbindliche Bestellung</h2>
            <table style="border: none; margin-bottom: 20px;">
              <tr>
                <td style="border: none; width: 15%;">Name:</td>
                <td style="border: none; width: 35%;">${customerLastName}, ${customerFirstName}</td>
                <td style="border: none;">Empfehlung von: _________________</td>
              </tr>
              <tr>
                <td style="border: none;">Strasse:</td>
                <td style="border: none;">${c.customer?.street || ''}</td>
                <td style="border: none;"></td>
              </tr>
              <tr>
                <td style="border: none;">Ort:</td>
                <td style="border: none;">${c.customer?.country_code ? `${c.customer.country_code}-` : ''}${c.customer?.zip_code || c.customer?.zip || ''} ${c.customer?.city || ''}</td>
                <td style="border: none;"></td>
              </tr>
            </table>

            <table style="border: none; margin-bottom: 40px;">
              <tr>
                <td style="border: none; width: 15%;">Vom:</td>
                <td style="border: none; width: 35%;">${formattedStartDate} Kaufvertrag</td>
                <td style="border: none;">Kauf auf Raten</td>
              </tr>
              <tr>
                <td style="border: none;">Über ein:</td>
                <td style="border: none;">${c.product?.name || ''}</td>
                <td style="border: none;"></td>
              </tr>
              <tr>
                <td style="border: none;">Kd-Nr.:</td>
                <td style="border: none;">${c.customer?.customer_number || ''}</td>
                <td style="border: none;"></td>
              </tr>
            </table>

            <h2>Auftragsbestätigung</h2>
            <p>Sehr geehrte Frau/ Herr ${customerLastName},</p>
            <p>wir danken Ihnen für Ihren Auftrag, den wir wie folgt bestätigen:</p>
            
            <table>
              <thead>
                <tr>
                  <th>Gerätetyp</th>
                  <th>Anzahl</th>
                  <th>Preis / Stück</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>${c.product?.name || ''}</td>
                  <td>1</td>
                  <td>${totalGross.toFixed(2)} Inkl. 19% MwSt.</td>
                </tr>
              </tbody>
            </table>

            <p>Es gelten die Vertragsbedingungen des Kaufvertrages und die Allgemeinen Geschäftsbedingungen.<br>
            Die Lieferung der Ware erfolgt erst nach vollständiger Zahlung der vereinbarten Anzahlung.</p>
            <p>Wir freuen uns auf Ihren nächsten Auftrag.<br>Mit freundlichen Grüßen<br>Doc Laser GmbH</p>

            <div style="display: flex; justify-content: space-between; margin-top: 80px;">
              <div style="width: 40%; text-align: center; border-top: 1px solid #000; padding-top: 5px;">Ort/Datum, Unterschrift der Firma</div>
              <div style="width: 40%; text-align: center; border-top: 1px solid #000; padding-top: 5px;">Ort/Datum, <span style="position: relative; display: inline-block;"><img src="/sign_here.png" style="position: absolute; left: -35px; bottom: 5px; height: 35px;" alt="sign here" />Unterschrift des Kunden</span></div>
            </div>
            ${pageFooter}
          </div>

          <!-- PAGE 4 (Bürgschaft) -->
          <div class="page-container">
            <div class="header">
              <img src="/doclaser_logo_new.png" alt="DocLaser Logo" onerror="this.src='/logo.png'" />
            </div>
            <h2>Vertrag über eine selbstschuldnerische Bürgschaft</h2>
            
            <table style="border: none; margin-bottom: 20px;">
              <tr><td style="border: none; width: 30%;">Vorname, Name (Bürge):</td><td style="border: none;">${c.guarantor_first_name || ''} ${c.guarantor_last_name || ''}</td></tr>
              <tr><td style="border: none;">Strasse:</td><td style="border: none;">${c.guarantor_street || ''}</td></tr>
              <tr><td style="border: none;">PLZ/ Ort:</td><td style="border: none;">${c.guarantor_zip_ort || ''}</td></tr>
              <tr><td style="border: none;">Geburtsdatum:</td><td style="border: none;">${c.guarantor_dob || ''}</td></tr>
              <tr><td style="border: none;">Email:</td><td style="border: none;">${c.guarantor_email || ''}</td></tr>
              <tr><td style="border: none;">Rufnummer:</td><td style="border: none;">${c.guarantor_phone || ''}</td></tr>
            </table>

            <p>Nachfolgend Bürge genannt, übernimmt die selbstschuldnerische Bürgschaft für alle Verbindlichkeiten von</p>
            <table style="border: none; margin-bottom: 20px;">
              <tr><td style="border: none; width: 30%;">Unternehmen:</td><td style="border: none;">${c.customer?.company_name || ''}</td></tr>
              <tr><td style="border: none;">Vorname, Name (Käufer):</td><td style="border: none;">${customerFirstName} ${customerLastName}</td></tr>
              <tr><td style="border: none;">Strasse:</td><td style="border: none;">${c.customer?.street || ''}</td></tr>
              <tr><td style="border: none;">PLZ/ Ort:</td><td style="border: none;">${c.customer?.country_code ? `${c.customer.country_code}-` : ''}${c.customer?.zip_code || c.customer?.zip || ''} ${c.customer?.city || ''}</td></tr>
            </table>

            <p>gegenüber<br><strong>Doc Laser GmbH<br>Auf dem Sand 34<br>40721 Hilden</strong></p>
            
            <div class="agb-text">
              aus dem Vertrag von ${formattedStartDate} in Höhe von ${totalGross.toFixed(2)} (inkl. MwSt) sowie der angefallenen Verzugszinsen, Mahnkosten und Lastschriftgebühren. Der Anspruch aus diesem Bürgschaftsvertrag besteht bis zur vollständigen Erfüllung der Ansprüche der Doc Laser GmbH gegenüber ${customerFirstName} ${customerLastName} aus dem Kaufvertrag vom ${formattedStartDate}. Der Bürge verzichtet ausdrücklich auf die Einreden der Anfechtbarkeit und Aufrechenbarkeit (§ 770 BGB). Ferner verzichtet der Bürge auch auf die Einrede der Vorausklage (§ 771 BGB) , d.h. die vom Bürgen übernommene Haftung ist nicht subsidiär, sondern der Bürge haftet unmittelbar. Der Bürge bestätigt mit seiner Unterschrift, dass er den Kaufvertrag zur Kenntnis genommen hat. Der Bürge bestätigt hiermit in Bezug auf den Bürgschaftsbetrag seine diesbezügliche finanzielle Leistungsfähigkeit. Der Bürge erkennt mit seiner Unterschrift ausdrücklich den Gerichtsstand Düsseldorf für Streitigkeiten aus dieser Bürgschaft an. Es gilt deutsches Recht unter Ausschluss des UN-Kaufrechts.
              <br><br>
              Bitte lassen Sie uns die Bürgschaft ausgefüllt und im Original zukommen. Fügen Sie bitte ebenfalls eine Kopie Ihres Personalausweises oder ggf Reisepass + Meldebescheinigung bei...
            </div>
            ${pageFooter}
          </div>

          <!-- PAGE 5 -->
          <div class="page-container">
            <div class="header">
              <img src="/doclaser_logo_new.png" alt="DocLaser Logo" onerror="this.src='/logo.png'" />
            </div>
            <br><br><br>
            <div style="width: 40%; border-top: 1px solid #000; padding-top: 5px;">
              Ort, Datum (<span style="position: relative; display: inline-block;"><img src="/sign_here.png" style="position: absolute; left: -35px; bottom: 5px; height: 35px;" alt="sign here" />Unterschrift Bürge</span>)
            </div>
            ${pageFooter}
          </div>

          <!-- PAGE 6 (Zahlungshinweis) -->
          <div class="page-container">
            <div class="header">
              <img src="/doclaser_logo_new.png" alt="DocLaser Logo" onerror="this.src='/logo.png'" />
            </div>
            <h2>Zahlungshinweis – Bitte dringend beachten</h2>
            <p style="text-align: justify; line-height: 1.5;">
              Um Schwierigkeiten bei Ihren Zahlungseingängen zu vermeiden sowie diese korrekt zuzuordnen, bitten wir Sie <strong>bei allen Zahlungen in Bezug auf diesen Vertrag bitte Ihren vollständigen Namen und Ihre vollständige KD Nummer im Verwendungszweck</strong> bei Ihren Überweisungen anzugeben.
            </p>
            <div style="margin-top: 50px; text-align: center;">
              ${qrDataUrl ? `<img src="${qrDataUrl}" style="width: 150px; height: 150px;" alt="GiroCode" />` : ''}
              <p style="font-size: 9pt; color: #555;">(Nutzen Sie diesen QR-Code für einfache Überweisungen per Banking-App)</p>
            </div>
            ${pageFooter}
          </div>

          <!-- PAGE 7 (SEPA) -->
          <div class="page-container">
            <div class="header">
              <img src="/doclaser_logo_new.png" alt="DocLaser Logo" onerror="this.src='/logo.png'" />
            </div>
            <div style="text-align: right; margin-bottom: 40px; font-weight: bold; font-size: 12pt;">
              Doc Laser GmbH<br>Auf dem Sand 34<br>40721 Hilden
            </div>
            <p>Gläubiger-Identifikationsnummer _________________________<br>Mandatsreferenz ${c.customer?.customer_number || 'Kd'}</p>
            
            <h2>SEPA-Lastschriftmandat</h2>
            <p style="text-align: justify; line-height: 1.5;">
              Ich ermächtige die Doc Laser GmbH, Zahlungen von meinem Konto mittels Lastschrift einzuziehen. Zugleich weise ich mein Kreditinstitut an, die von der Doc Laser GmbH auf mein Konto gezogenen Lastschriften einzulösen.
              <br><br>
              Hinweis: Ich kann innerhalb von 8 Wochen, beginnend mit dem Belastungsdatum, die Erstattung des belasteten Betrages verlangen. Es gelten dabei die mit meinem Kreditinstitut vereinbarten Bedingungen.
            </p>

            <div style="margin-top: 40px; line-height: 2.5;">
              <div style="border-bottom: 1px solid #000; width: 60%;">&nbsp;</div>Vorname und Name (Kontoinhaber)<br>
              <div style="border-bottom: 1px solid #000; width: 60%;">&nbsp;</div>Straße und Hausnummer<br>
              <div style="border-bottom: 1px solid #000; width: 60%;">&nbsp;</div>Postleitzahl und Ort<br>
              <div style="border-bottom: 1px solid #000; width: 60%;">&nbsp;</div>Kreditinstitut (Name und BIC)<br>
              <div style="border-bottom: 1px solid #000; width: 60%;">&nbsp;</div>IBAN<br>
            </div>
            <div style="margin-top: 60px;">
              <div style="border-bottom: 1px solid #000; width: 80%;">&nbsp;</div>Datum, Ort und Unterschrift
            </div>
            ${pageFooter}
          </div>

          <!-- PAGE 8 (Bestätigung) -->
          <div class="page-container">
            <div class="header">
              <img src="/doclaser_logo_new.png" alt="DocLaser Logo" onerror="this.src='/logo.png'" />
            </div>
            <h2>Bestätigung der Kenntnisnahme / Einverständniserklärung</h2>
            <p style="text-align: justify; line-height: 1.5; font-size: 11pt;">
              Sollten die an den Geräten angebrachten Sicherungssiegel aufgebrochen werden, verlieren Sie den vertraglichen Garantieanspruch.<br><br>
              Wird ab Auslieferungsdatum eine jährliche Wartung des Geräts nicht durchgeführt, erlischt der Garantieanspruch.<br><br>
              Nur der technische Service der Doc Laser GmbH ist berechtigt die Wartung des Geräts durchzuführen. Bei Fremdeingriff erlischt der Garantieanspruch ebenfalls.<br><br>
              Ich, <strong>${customerFirstName} / ${customerLastName}</strong>, habe die Informationen zu den Geräten zur Kenntnis genommen und bin mit den Garantiebedingungen einverstanden.
            </p>
            <div style="margin-top: 80px;">
              <div style="border-bottom: 1px solid #000; width: 60%;">&nbsp;</div>
              Datum und <span style="position: relative; display: inline-block;"><img src="/sign_here.png" style="position: absolute; left: -35px; bottom: 5px; height: 35px;" alt="sign here" />Unterschrift des Kunden</span>
            </div>
            ${pageFooter}
          </div>

          <!-- PAGE 9 (AGB Teil 1) -->
          <div class="page-container">
            <div class="header">
              <img src="/doclaser_logo_new.png" alt="DocLaser Logo" onerror="this.src='/logo.png'" />
            </div>
            <h4>Allgemeine Geschäftsbedingung der Doc Laser GmbH (AGB) - Stand 18.09.2025</h4>
            <div class="agb-text">
              ${termsKaufvertragAgbPart1.replace(/\n/g, '<br/>')}
            </div>
            ${pageFooterLower}
          </div>

          <!-- PAGE 10 (AGB Teil 2) -->
          <div class="page-container">
            <div class="header">
              <img src="/doclaser_logo_new.png" alt="DocLaser Logo" onerror="this.src='/logo.png'" />
            </div>
            <div class="agb-text">
              ${termsKaufvertragAgbPart2.replace(/\n/g, '<br/>')}
            </div>
            ${pageFooter}
          </div>

          <!-- PAGE 11 (AGB Teil 3) -->
          <div class="page-container">
            <div class="header">
              <img src="/doclaser_logo_new.png" alt="DocLaser Logo" onerror="this.src='/logo.png'" />
            </div>
            <div class="agb-text">
              ${termsKaufvertragAgbPart3.replace(/\n/g, '<br/>')}
            </div>
            ${pageFooter}
          </div>

        </body>
        </html>`;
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
      await axios.post(`/api/interactions`, {
        customer_id: selectedCustomer.id,
        type: 'comment',
        notes: newComment
      });
      setNewComment('');
      // Refresh customer details to show new note
      const response = await axios.get(`/api/customers/${selectedCustomer.id}`);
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
      await axios.delete(`/api/customers/${id}`);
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
      await axios.post('/api/customers/bulk-delete', { ids: selectedCustomerIds });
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
      await axios.post('/api/customers', {
        company_name: companyName,
        first_name: firstName,
        last_name: lastName,
        email: email || undefined,
        phone: phone || undefined,
        street: street || undefined,
        country_code: countryCode.trim().toUpperCase() || 'DE',
        zip: zip || undefined,
        city: city || undefined,
        salutation,
        customer_number: customerNumber || undefined,
        leitweg_id: leitwegId || undefined,
        is_commercial: isCommercial,
        legal_form: legalForm || undefined,
        type,
        tenant_id: activeTenant
      });

      // Reset form and reload
      setCompanyName('');
      setFirstName('');
      setLastName('');
      setEmail('');
      setPhone('');
      setStreet('');
      setCountryCode('DE');
      setZip('');
      setCity('');
      setSalutation('');
      setCustomerNumber('');
      setLeitwegId('');
      setIsCommercial(false);
      setLegalForm('');
      setType('active');
      setIsModalOpen(false);
      fetchCustomers();
    } catch (error: any) {
      console.error('Error creating customer', error);
      const msg = error.response?.data?.error || 'Fehler beim Erstellen des Kunden.';
      alert(`Fehler beim Erstellen des Kunden: ${msg}`);
    }
  };

  const totalCount = customers.length;
  const activeCount = customers.filter(c => c.type !== 'lead').length;
  const leadCount = customers.filter(c => c.type === 'lead').length;

  const filteredCustomers = customers.filter(customer => {
    // ALWAYS exclude leads from the customer list
    if (customer.type === 'lead') return false;

    const query = searchQuery.toLowerCase();
    const matchesQuery = !query || (
      (customer.company_name && customer.company_name.toLowerCase().includes(query)) ||
      (customer.contact_person && customer.contact_person.toLowerCase().includes(query)) ||
      (customer.first_name && customer.first_name.toLowerCase().includes(query)) ||
      (customer.last_name && customer.last_name.toLowerCase().includes(query)) ||
      (customer.customer_number && customer.customer_number.toLowerCase().includes(query)) ||
      (customer.city && customer.city.toLowerCase().includes(query)) ||
      (customer.email && customer.email.toLowerCase().includes(query)) ||
      (customer.phone && customer.phone.includes(query))
    );

    return matchesQuery;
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
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '16px' }}>
          <div style={{ position: 'relative', flex: 1, maxWidth: '360px' }}>
            <Search size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
            <input 
              type="text" 
              className="form-control" 
              placeholder="Name, Firma, Kd-Nr, Ort..." 
              style={{ paddingLeft: '44px' }} 
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <span style={{ fontSize: '13px', color: 'var(--text-secondary)', fontWeight: 500 }}>
              {activeCount} Kunden gesamt
            </span>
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
                          KD-Nr.: {customer.customer_number}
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
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label>Firma / Organisation</label>
                  <input type="text" className="form-control" value={companyName} onChange={e => setCompanyName(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>Rechtsform</label>
                  <select className="form-control" value={legalForm} onChange={e => setLegalForm(e.target.value)}>
                    <option value="">-- Keine --</option>
                    <option value="GmbH">GmbH</option>
                    <option value="UG (haftungsbeschränkt)">UG (haftungsbeschränkt)</option>
                    <option value="Einzelunternehmen">Einzelunternehmen</option>
                    <option value="GbR">GbR</option>
                    <option value="OHG">OHG</option>
                    <option value="KG">KG</option>
                    <option value="GmbH & Co. KG">GmbH & Co. KG</option>
                    <option value="AG">AG</option>
                    <option value="Sonstige">Sonstige</option>
                  </select>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label>Anrede</label>
                  <select className="form-control" value={salutation} onChange={e => setSalutation(e.target.value)}>
                    <option value="">Keine Anrede</option>
                    <option value="Firma">Firma</option>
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
              <div style={{ display: 'grid', gridTemplateColumns: '90px 110px 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label>Land</label>
                  <input type="text" className="form-control" placeholder="DE" maxLength={5} value={countryCode} onChange={e => setCountryCode(e.target.value.toUpperCase())} />
                </div>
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
              
              <div className="form-group" style={{ marginTop: '12px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: 500 }}>
                  <input 
                    type="checkbox" 
                    checked={isCommercial} 
                    onChange={e => setIsCommercial(e.target.checked)} 
                    style={{ width: '16px', height: '16px', accentColor: 'var(--accent-primary)' }}
                  />
                  Gewerbekunde
                </label>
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
              <button 
                type="button"
                onClick={() => setActiveDetailTab('devices')}
                style={{
                  background: 'none', border: 'none', padding: '8px 16px', cursor: 'pointer',
                  fontWeight: 600, color: activeDetailTab === 'devices' ? 'var(--accent-primary)' : 'var(--text-secondary)',
                  borderBottom: activeDetailTab === 'devices' ? '2px solid var(--accent-primary)' : 'none',
                  fontSize: '14px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <Package size={15} />
                Medizinprodukte ({customerDevices.length})
              </button>
            </div>

            {activeDetailTab === 'info' ? (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '28px' }}>
              {/* Left Column: Edit Form */}
              <form onSubmit={handleUpdateCustomerDetails}>
                <h3 style={{ fontSize: '16px', marginBottom: '16px', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>Stammdaten</h3>
                
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '16px' }}>
                  <div className="form-group">
                    <label>Firma / Organisation</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      value={editCompanyName} 
                      onChange={e => setEditCompanyName(e.target.value)} 
                    />
                  </div>
                  <div className="form-group">
                    <label>Rechtsform</label>
                    <select 
                      className="form-control" 
                      value={editLegalForm} 
                      onChange={e => setEditLegalForm(e.target.value)}
                    >
                      <option value="">-- Keine --</option>
                      <option value="GmbH">GmbH</option>
                      <option value="UG (haftungsbeschränkt)">UG (haftungsbeschränkt)</option>
                      <option value="Einzelunternehmen">Einzelunternehmen</option>
                      <option value="GbR">GbR</option>
                      <option value="OHG">OHG</option>
                      <option value="KG">KG</option>
                      <option value="GmbH & Co. KG">GmbH & Co. KG</option>
                      <option value="AG">AG</option>
                      <option value="Sonstige">Sonstige</option>
                    </select>
                  </div>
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
                      <option value="Firma">Firma</option>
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
                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '20px', marginTop: '20px' }}>
                  <div className="form-group">
                    <label>Leitweg-ID (E-Rechnung)</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      value={editLeitwegId} 
                      onChange={e => setEditLeitwegId(e.target.value)} 
                      placeholder="z.B. 1234-5678-90"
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
                <div style={{ display: 'grid', gridTemplateColumns: '90px 110px 1fr', gap: '16px' }}>
                  <div className="form-group">
                    <label>Land</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      placeholder="DE"
                      maxLength={5}
                      value={editCountryCode} 
                      onChange={e => setEditCountryCode(e.target.value.toUpperCase())} 
                    />
                  </div>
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
                    <option value="lead">Lead</option>
                    <option value="active">Aktiver Kunde</option>
                    <option value="inactive">Inaktiver Kunde</option>
                  </select>
                </div>

                <div className="form-group" style={{ marginTop: '12px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: 500 }}>
                    <input 
                      type="checkbox" 
                      checked={editIsCommercial} 
                      onChange={e => setEditIsCommercial(e.target.checked)} 
                      style={{ width: '16px', height: '16px', accentColor: 'var(--accent-primary)' }}
                    />
                    Gewerbekunde
                  </label>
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
            ) : activeDetailTab === 'contracts' ? (
              /* Contracts Tab Content */
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
                  <h3 style={{ fontSize: '16px', margin: 0 }}>
                    Verträge dieses Kunden
                  </h3>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setIsCreateInstallmentModalOpen(true)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '7px 16px',
                      fontSize: '13px',
                      fontWeight: 600,
                      background: 'linear-gradient(135deg, #00B8EC, #0077b6)',
                      boxShadow: '0 2px 10px rgba(0, 184, 236, 0.3)'
                    }}
                  >
                    <Plus size={16} /> Vertrag erstellen &rarr; Ratenkaufvertrag
                  </button>
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {selectedCustomer.contracts && selectedCustomer.contracts.length > 0 ? (
                    selectedCustomer.contracts.map(contract => {
                      const paths = (contract.file_path || '').split(',').filter(Boolean);
                      return (
                        <div 
                          key={contract.id} 
                          style={{ 
                            background: 'rgba(15, 23, 42, 0.4)', 
                            padding: '16px', 
                            borderRadius: '8px', 
                            border: '1px solid var(--border-color)'
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                            <div>
                              <div style={{ fontWeight: 600, fontSize: '15px' }}>
                                {contract.title || contract.product?.name || contract.contract_type}
                              </div>
                              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'flex', gap: '12px', marginTop: '4px' }}>
                                <span>Nr: <strong>{contract.contract_number}</strong></span>
                                <span>Typ: <strong>{contract.contract_type}</strong></span>
                                <span>Start: {new Date(contract.start_date).toLocaleDateString('de-DE')}</span>
                                <span>Status: <strong style={{ color: contract.status === 'Aktiv' ? 'var(--success)' : 'var(--text-secondary)' }}>{contract.status}</strong></span>
                              </div>
                            </div>
                            
                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                              <button 
                                type="button"
                                className="btn btn-secondary" 
                                onClick={() => handlePrintContract(contract)}
                                style={{ padding: '6px 12px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                              >
                                <Printer size={14} /> PDF / Drucken
                              </button>
                              
                              <DropZone
                                variant="button"
                                accept="application/pdf,image/*,.doc,.docx"
                                multiple
                                onFilesSelected={(files) => processUploadFileToContract(contract, files)}
                              >
                                <span 
                                  className="btn btn-secondary" 
                                  style={{ padding: '6px 12px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer', margin: 0 }}
                                  title="Dokument hochladen (oder hierher ziehen)"
                                >
                                  <Upload size={14} /> Dokument hochladen
                                </span>
                              </DropZone>
                            </div>
                          </div>

                          <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px dashed var(--border-color)' }}>
                            <div style={{ fontSize: '12px', fontWeight: 600, marginBottom: '8px', color: 'var(--text-secondary)' }}>
                              Hochgeladene Dokumente ({paths.length}):
                            </div>
                            {paths.length > 0 ? (
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                {paths.map((p, pIdx) => {
                                  const fileName = p.split('/').pop() || `Dokument ${pIdx + 1}`;
                                  return (
                                    <div 
                                      key={pIdx} 
                                      style={{ 
                                        display: 'inline-flex', 
                                        alignItems: 'center', 
                                        gap: '6px', 
                                        background: 'rgba(59, 130, 246, 0.12)', 
                                        padding: '6px 10px', 
                                        borderRadius: '6px', 
                                        fontSize: '12px', 
                                        border: '1px solid rgba(59, 130, 246, 0.2)' 
                                      }}
                                    >
                                      <FileText size={14} style={{ color: 'var(--accent-primary)' }} />
                                      <a 
                                        href={p} 
                                        target="_blank" 
                                        rel="noreferrer" 
                                        style={{ color: 'var(--text-primary)', textDecoration: 'none', fontWeight: 500 }} 
                                        title={fileName}
                                      >
                                        {fileName.length > 25 ? fileName.substring(0, 22) + '...' : fileName}
                                      </a>
                                      <a href={p} target="_blank" rel="noreferrer" style={{ color: 'var(--accent-primary)', marginLeft: '2px' }} title="Öffnen">
                                        <ExternalLink size={12} />
                                      </a>

                                      <button 
                                        type="button"
                                        onClick={() => handleDeleteContractFile(contract, pIdx)}
                                        style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', padding: '2px 4px', marginLeft: '4px', opacity: 0.8 }}
                                        title="Dokument löschen"
                                      >
                                        <Trash2 size={13} />
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                                Keine hochgeladenen Dokumente vorhanden.
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: '30px 0' }}>
                      Für diesen Kunden wurden noch keine Verträge erfasst.
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* Devices Tab Content */
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>
                  <h3 style={{ fontSize: '16px', margin: 0 }}>
                    Medizinprodukte &amp; Geräte dieses Kunden
                  </h3>
                  <a 
                    href="/mdr/devices"
                    className="btn btn-secondary"
                    style={{ padding: '6px 12px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  >
                    <ExternalLink size={14} /> Zur Gerätedatenbank
                  </a>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  {customerDevices && customerDevices.length > 0 ? (
                    customerDevices.map((dev: any) => (
                      <div 
                        key={dev.id}
                        style={{
                          background: 'rgba(15, 23, 42, 0.4)',
                          padding: '16px',
                          borderRadius: '8px',
                          border: '1px solid var(--border-color)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '12px'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px' }}>
                          <div>
                            <div style={{ fontWeight: 600, fontSize: '15px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <span>{dev.modelName || dev.deviceType}</span>
                              <span style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '4px', background: 'rgba(99, 102, 241, 0.2)', color: '#818cf8' }}>
                                Klasse {dev.riskClass}
                              </span>
                            </div>
                            <div style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'flex', gap: '12px', marginTop: '4px', flexWrap: 'wrap' }}>
                              <span>Geräte-ID: <strong style={{ color: 'var(--accent-primary)' }}>{dev.deviceId}</strong></span>
                              <span>Seriennr: <strong style={{ fontFamily: 'monospace' }}>{dev.serialNumber}</strong></span>
                              {dev.lotNumber && <span>LOT: {dev.lotNumber}</span>}
                              <span>Lieferdatum: {dev.deliveryDate ? new Date(dev.deliveryDate).toLocaleDateString('de-DE') : '–'}</span>
                              <span>Land: {dev.deliveryCountry === 'CH' ? '🇨🇭 CH' : dev.deliveryCountry || 'DE'}</span>
                            </div>
                          </div>

                          <span style={{
                            padding: '4px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: 600,
                            background: dev.status === 'BEI_KUNDE' || dev.status === 'FREIGEGEBEN' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(245, 158, 11, 0.2)',
                            color: dev.status === 'BEI_KUNDE' || dev.status === 'FREIGEGEBEN' ? 'var(--success)' : 'var(--warning)'
                          }}>
                            {dev.status}
                          </span>
                        </div>

                        {/* Documents & Reports */}
                        {dev.documents && dev.documents.length > 0 && (
                          <div style={{ paddingTop: '8px', borderTop: '1px dashed var(--border-color)', display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                            {dev.documents.map((d: any) => (
                              <a 
                                key={d.id}
                                href={`/api/mdr/documents/${d.id}/view`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn btn-secondary"
                                style={{ padding: '4px 8px', fontSize: '11px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                              >
                                <FileText size={12} /> {d.title} ({d.docType})
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    ))
                  ) : (
                    <div style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: '30px 0' }}>
                      Diesem Kunden sind aktuell keine MDR-Medizinprodukte zugeordnet.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>,
        document.body
      )}

      {isCreateInstallmentModalOpen && selectedCustomer && (
        <CreateInstallmentContractModal
          isOpen={isCreateInstallmentModalOpen}
          customer={selectedCustomer}
          onClose={() => setIsCreateInstallmentModalOpen(false)}
          onContractCreated={async (newContract) => {
            if (selectedCustomer) {
              await refreshSelectedCustomer(selectedCustomer.id);
            }
          }}
        />
      )}
    </div>
  );
};

export default Customers;
