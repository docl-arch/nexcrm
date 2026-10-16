import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { Plus, Search, FileText, X, Trash2, Calendar, DollarSign, Upload, ArrowUp, ArrowDown, ExternalLink, Printer, Filter } from 'lucide-react';
import { useTableSort } from '../hooks/useTableSort';

interface Customer {
  id: string;
  company_name: string | null;
  contact_person: string;
  type: string;
  salutation?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  street?: string | null;
  zip?: string | null;
  zip_code?: string | null;
  city?: string | null;
  phone?: string | null;
  mobile?: string | null;
  email?: string | null;
  customer_number?: string | null;
  country_code?: string | null;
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
  delivery_days?: number | null;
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

const Contracts = () => {
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [contractTermsMietvertrag, setContractTermsMietvertrag] = useState('');
  const [contractTermsBuergschaft, setContractTermsBuergschaft] = useState('');
  const [contractTermsFooter, setContractTermsFooter] = useState('');
  const [contractTermsKaufvertrag, setContractTermsKaufvertrag] = useState('');
  const [contractTermsDeclaration, setContractTermsDeclaration] = useState('');
  const [contractTermsKaufvertragAgb, setContractTermsKaufvertragAgb] = useState('');

  // Ratenkaufvertrag Textbausteine
  const [contractTermsRatenkaufEigentum, setContractTermsRatenkaufEigentum] = useState('');
  const [contractTermsRatenkaufHaftung, setContractTermsRatenkaufHaftung] = useState('');
  const [contractTermsRatenkaufBuergschaft, setContractTermsRatenkaufBuergschaft] = useState('');
  const [contractTermsRatenkaufPaymentNotice, setContractTermsRatenkaufPaymentNotice] = useState('');
  const [contractTermsRatenkaufSepa, setContractTermsRatenkaufSepa] = useState('');
  const [contractTermsRatenkaufDeclaration, setContractTermsRatenkaufDeclaration] = useState('');
  const [contractTermsRatenkaufAgb, setContractTermsRatenkaufAgb] = useState('');

  const [settings, setSettings] = useState<any>({});
  const [loading, setLoading] = useState(true);
  
  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingContract, setEditingContract] = useState<Contract | null>(null);

  // Form State
  const [contractType, setContractType] = useState('Kaufvertrag');
  const [title, setTitle] = useState('');
  const [contractNumber, setContractNumber] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState('');
  const [amount, setAmount] = useState('');
  const [status, setStatus] = useState('Entwurf');
  const [filePath, setFilePath] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [uploadingFile, setUploadingFile] = useState(false);

  // Rental Contract Specific Form States
  const [salutationKundendaten, setSalutationKundendaten] = useState('');
  const [firstNameKundendaten, setFirstNameKundendaten] = useState('');
  const [streetKundendaten, setStreetKundendaten] = useState('');
  const [zipKundendaten, setZipKundendaten] = useState('');
  const [cityKundendaten, setCityKundendaten] = useState('');

  const [selectedProductId, setSelectedProductId] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [warranty, setWarranty] = useState('');
  const [rentalDuration, setRentalDuration] = useState('');
  const [includedShots, setIncludedShots] = useState('');

  const [companyNameGaws, setCompanyNameGewerbe] = useState('');
  const [dobGewerbe, setDobGewerbe] = useState('');
  const [lastNameGewerbe, setLastNameGewerbe] = useState('');
  const [firstNameGewerbe, setFirstNameGewerbe] = useState('');
  const [streetGewerbe, setStreetGewerbe] = useState('');
  const [zipOrtGewerbe, setZipOrtGewerbe] = useState('');
  const [phoneGewerbe, setPhoneGewerbe] = useState('');
  const [mobileGewerbe, setMobileGewerbe] = useState('');
  const [emailGewerbe, setEmailGewerbe] = useState('');
  const [countryGewerbe, setCountryGewerbe] = useState('');
  const [monthlyRent, setMonthlyRent] = useState('');
  const [deposit, setDeposit] = useState('');
  const [installmentDuration, setInstallmentDuration] = useState('');
  const [downPayment, setDownPayment] = useState('');
  const [deliveryDays, setDeliveryDays] = useState('');

  const [guarantorLastName, setGuarantorLastName] = useState('');
  const [guarantorFirstName, setGuarantorFirstName] = useState('');
  const [guarantorDob, setGuarantorDob] = useState('');
  const [guarantorStreet, setGuarantorStreet] = useState('');
  const [guarantorZipOrt, setGuarantorZipOrt] = useState('');
  const [guarantorPhone, setGuarantorPhone] = useState('');
  const [guarantorEmail, setGuarantorEmail] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState('alle');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState('alle');
  const [zubehoerText, setZubehoerText] = useState('');
  const [kaufvertragPaymentMode, setKaufvertragPaymentMode] = useState<'vorkasse' | 'anzahlung_restzahlung'>('vorkasse');
  const [kaufvertragDownPaymentPercent, setKaufvertragDownPaymentPercent] = useState('30');
  const [additionalProducts, setAdditionalProducts] = useState<{ productId: string; quantity: number; serialNumber?: string; price?: number; isGift?: boolean }[]>([]);

  const handleKaufvertragPercentChange = (pctStr: string, currentAmt?: string) => {
    setKaufvertragDownPaymentPercent(pctStr);
    const pct = parseFloat(pctStr);
    const tot = parseFloat(currentAmt !== undefined ? currentAmt : amount) || 0;
    if (!isNaN(pct) && tot > 0) {
      const calcAmount = (tot * pct) / 100;
      setDownPayment(calcAmount.toFixed(2));
    }
  };

  const handleKaufvertragAmountChange = (amtStr: string, currentAmt?: string) => {
    setDownPayment(amtStr);
    const amtVal = parseFloat(amtStr);
    const tot = parseFloat(currentAmt !== undefined ? currentAmt : amount) || 0;
    if (!isNaN(amtVal) && tot > 0) {
      const calcPct = (amtVal / tot) * 100;
      setKaufvertragDownPaymentPercent(calcPct.toFixed(1).replace(/\.0$/, ''));
    }
  };

  const addAdditionalProduct = () => {
    setAdditionalProducts([...additionalProducts, { productId: '', quantity: 1, serialNumber: '', price: 0, isGift: false }]);
  };

  const removeAdditionalProduct = (index: number) => {
    setAdditionalProducts(additionalProducts.filter((_, i) => i !== index));
  };

  const updateAdditionalProduct = (index: number, key: string, value: any) => {
    const updated = additionalProducts.map((p, i) => {
      if (i === index) {
        const item = { ...p, [key]: value };
        if (key === 'productId') {
          const prod = products.find(pr => pr.id === value);
          if (prod) {
            item.price = item.isGift ? 0 : prod.price;
          }
        }
        if (key === 'isGift') {
          if (value === true) {
            item.price = 0;
          } else {
            const prod = products.find(pr => pr.id === item.productId);
            if (prod) {
              item.price = prod.price;
            }
          }
        }
        return item;
      }
      return p;
    });
    setAdditionalProducts(updated);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [contractsRes, customersRes, productsRes, settingsRes] = await Promise.all([
        axios.get('/api/contracts'),
        axios.get('/api/customers'),
        axios.get('/api/products'),
        axios.get('/api/settings')
      ]);
      setContracts(contractsRes.data);
      setCustomers(customersRes.data);
      setProducts(productsRes.data);

      const s = settingsRes.data || {};
      setSettings(s);
      setContractTermsMietvertrag(s.contract_terms_mietvertrag || '');
      setContractTermsBuergschaft(s.contract_terms_buergschaft || '');
      setContractTermsFooter(s.contract_terms_footer || '');
      setContractTermsKaufvertrag(s.contract_terms_kaufvertrag || '');
      setContractTermsDeclaration(s.contract_terms_declaration || '');
      setContractTermsKaufvertragAgb(s.contract_terms_kaufvertrag_agb || '');

      setContractTermsRatenkaufEigentum(s.contract_terms_ratenkauf_eigentum || '');
      setContractTermsRatenkaufHaftung(s.contract_terms_ratenkauf_haftung || '');
      setContractTermsRatenkaufBuergschaft(s.contract_terms_ratenkauf_buergschaft || '');
      setContractTermsRatenkaufPaymentNotice(s.contract_terms_ratenkauf_payment_notice || '');
      setContractTermsRatenkaufSepa(s.contract_terms_ratenkauf_sepa || '');
      setContractTermsRatenkaufDeclaration(s.contract_terms_ratenkauf_declaration || '');
      setContractTermsRatenkaufAgb(s.contract_terms_ratenkauf_agb || '');
    } catch (error) {
      console.error('Error fetching contracts data', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCustomerChange = (customerId: string) => {
    setSelectedCustomerId(customerId);
    if (!customerId) return;
    
    const customer = customers.find(c => c.id === customerId);
    if (customer) {
      // Auto-populate Kundendaten
      setSalutationKundendaten(customer.salutation || '');
      setFirstNameKundendaten(customer.first_name || customer.contact_person.split(' ')[0] || '');
      setStreetKundendaten(customer.street || customer.address?.split('\n')[0] || customer.address || '');
      setZipKundendaten(customer.zip || '');
      setCityKundendaten(customer.city || '');
      
      // Auto-populate Gewerbe
      setCompanyNameGewerbe(customer.company_name || '');
      setLastNameGewerbe(customer.last_name || customer.contact_person.split(' ').slice(1).join(' ') || '');
      setFirstNameGewerbe(customer.first_name || customer.contact_person.split(' ')[0] || '');
      setStreetGewerbe(customer.street || customer.address?.split('\n')[0] || customer.address || '');
      setZipOrtGewerbe(customer.zip && customer.city ? `${customer.zip} ${customer.city}` : customer.zip || customer.city || '');
      setPhoneGewerbe(customer.phone || '');
      setEmailGewerbe(customer.email || '');
    }
  };

  const handleProductChange = (productId: string) => {
    setSelectedProductId(productId);
    if (!productId) return;
    const prod = products.find(p => p.id === productId);
    if (prod && (contractType === 'Kaufvertrag' || contractType === 'Ratenkaufvertrag')) {
      setAmount(prod.price.toString());
      if (!warranty) {
        setWarranty('2 Jahre');
      }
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

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setUploadingFile(true);
    try {
      const newPaths: string[] = [];
      for (const file of files) {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('entity_type', 'contract');
        
        const response = await axios.post('/api/uploads', formData);
        newPaths.push(response.data.file_path);
      }
      setFilePath(prev => prev ? `${prev},${newPaths.join(',')}` : newPaths.join(','));
    } catch (error: any) {
      console.error('Error uploading contract files', error);
      const msg = error.response?.data?.error || error.message || 'Fehler beim Hochladen der Vertrag-Dokumente.';
      alert(`Fehler beim Hochladen: ${msg}`);
    } finally {
      setUploadingFile(false);
    }
  };

  const handleDeleteContractFile = async (contract: Contract, fileIndex: number) => {
    if (!confirm('Möchten Sie dieses Dokument wirklich löschen?')) return;

    const paths = (contract.file_path || '').split(',').filter(Boolean);
    const targetPath = paths[fileIndex];
    const updatedPaths = paths.filter((_, idx) => idx !== fileIndex).join(',') || null;

    try {
      await axios.put(`/api/contracts/${contract.id}`, { file_path: updatedPaths });
      if (targetPath) {
        await axios.delete('/api/uploads/delete-file', { data: { file_path: targetPath } });
      }
      fetchData();
    } catch (error: any) {
      console.error('Error deleting contract file', error);
      const msg = error.response?.data?.error || error.message || 'Fehler beim Löschen des Dokuments.';
      alert(`Fehler beim Löschen: ${msg}`);
    }
  };

  const handleDirectContractFileUpload = async (contract: Contract, e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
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
      fetchData();
    } catch (error: any) {
      console.error('Error uploading file to contract', error);
      const msg = error.response?.data?.error || error.message || 'Fehler beim Hochladen des Dokuments.';
      alert(`Fehler beim Hochladen: ${msg}`);
    }
  };

  const handleNewClick = () => {
    setEditingContract(null);
    setContractType('Kaufvertrag');
    setTitle('');
    setContractNumber(`VTR-${Math.floor(100000 + Math.random() * 900000)}`);
    setSelectedCustomerId('');
    setStartDate(new Date().toISOString().split('T')[0]);
    setEndDate('');
    setAmount('');
    setStatus('Entwurf');
    setFilePath(null);
    setNotes('');

    // Reset Rental details
    setSalutationKundendaten('');
    setFirstNameKundendaten('');
    setStreetKundendaten('');
    setZipKundendaten('');
    setCityKundendaten('');

    setSelectedProductId('');
    setSerialNumber('');
    setWarranty('');
    setRentalDuration('');
    setIncludedShots('');

    setCompanyNameGewerbe('');
    setDobGewerbe('');
    setLastNameGewerbe('');
    setFirstNameGewerbe('');
    setStreetGewerbe('');
    setZipOrtGewerbe('');
    setPhoneGewerbe('');
    setMobileGewerbe('');
    setEmailGewerbe('');
    setCountryGewerbe('Deutschland');
    setMonthlyRent('');
    setDeposit('');

    setGuarantorLastName('');
    setGuarantorFirstName('');
    setGuarantorDob('');
    setGuarantorStreet('');
    setGuarantorZipOrt('');
    setGuarantorEmail('');
    setZubehoerText('');
    setInstallmentDuration('');
    setDownPayment('');
    setDeliveryDays('');
    setKaufvertragPaymentMode('vorkasse');
    setKaufvertragDownPaymentPercent('30');
    setAdditionalProducts([]);

    setIsModalOpen(true);
  };

  const handleEditClick = (c: Contract) => {
    setEditingContract(c);
    setContractType(c.contract_type || 'Kaufvertrag');
    setTitle(c.title);
    setContractNumber(c.contract_number);
    setSelectedCustomerId(c.customer_id);
    setStartDate(new Date(c.start_date).toISOString().split('T')[0]);
    setEndDate(c.end_date ? new Date(c.end_date).toISOString().split('T')[0] : '');
    setAmount(c.amount.toString());
    setStatus(c.status);
    setFilePath(c.file_path);
    setNotes(c.notes || '');
    setZubehoerText(c.zubehoer_text || '');

    // Set rental fields
    setSalutationKundendaten(c.salutation_kundendaten || '');
    setFirstNameKundendaten(c.first_name_kundendaten || '');
    setStreetKundendaten(c.street_kundendaten || '');
    setZipKundendaten(c.zip_kundendaten || '');
    setCityKundendaten(c.city_kundendaten || '');

    setSelectedProductId(c.product_id || '');
    setSerialNumber(c.serial_number || '');
    setWarranty(c.warranty || '');
    setRentalDuration(c.rental_duration || '');
    setIncludedShots(c.included_shots || '');

    setCompanyNameGewerbe(c.company_name_gewerbe || '');
    setDobGewerbe(c.dob_gewerbe || '');
    setLastNameGewerbe(c.last_name_gewerbe || '');
    setFirstNameGewerbe(c.first_name_gewerbe || '');
    setStreetGewerbe(c.street_gewerbe || '');
    setZipOrtGewerbe(c.zip_ort_gewerbe || '');
    setPhoneGewerbe(c.phone_gewerbe || '');
    setMobileGewerbe(c.mobile_gewerbe || '');
    setEmailGewerbe(c.email_gewerbe || '');
    setCountryGewerbe(c.country_gewerbe || 'Deutschland');
    setMonthlyRent(c.monthly_rent ? c.monthly_rent.toString() : '');
    setDeposit(c.deposit ? c.deposit.toString() : '');

    setGuarantorLastName(c.guarantor_last_name || '');
    setGuarantorFirstName(c.guarantor_first_name || '');
    setGuarantorDob(c.guarantor_dob || '');
    setGuarantorStreet(c.guarantor_street || '');
    setGuarantorZipOrt(c.guarantor_zip_ort || '');
    setGuarantorPhone(c.guarantor_phone || '');
    setGuarantorEmail(c.guarantor_email || '');
    setInstallmentDuration(c.installment_duration ? String(c.installment_duration) : '');
    setDownPayment(c.down_payment ? String(c.down_payment) : '');
    setDeliveryDays(c.delivery_days ? String(c.delivery_days) : '');

    if (c.contract_type === 'Kaufvertrag') {
      if (c.rental_duration === 'anzahlung_restzahlung' || (c.down_payment && c.down_payment > 0)) {
        setKaufvertragPaymentMode('anzahlung_restzahlung');
        const cAmount = c.amount || 0;
        if (cAmount > 0 && c.down_payment) {
          const pct = (c.down_payment / cAmount) * 100;
          setKaufvertragDownPaymentPercent(pct.toFixed(1).replace(/\.0$/, ''));
        } else {
          setKaufvertragDownPaymentPercent('30');
        }
      } else {
        setKaufvertragPaymentMode('vorkasse');
        setKaufvertragDownPaymentPercent('30');
      }
    }

    setAdditionalProducts(c.additional_products ? JSON.parse(c.additional_products) : []);

    setIsModalOpen(true);
  };

  const handlePrintContract = async (c: Contract) => {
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

    // Geschenkartikel: Freitext "kostenlose Zugaben" + als Geschenk markierte Zusatzprodukte
    const giftItems: string[] = (c.zubehoer_text || '')
      .split(/\r?\n/)
      .map(s => s.trim())
      .filter(Boolean);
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
    const giftLinesHtml = Array.from({ length: Math.max(3, giftItems.length) })
      .map((_, i) => `${i + 1}. <span class="underline-field" style="width: 300px;">${giftItems[i] || ''}</span>`)
      .join('<br>');
    const vat = totalNet * 0.19;
    const totalGross = totalNet * 1.19;

    const hasAnzahlung = c.contract_type === 'Kaufvertrag' && (c.rental_duration === 'anzahlung_restzahlung' || ((c.down_payment ?? 0) > 0));
    const downPaymentNet = hasAnzahlung ? (c.down_payment || 0) : 0;
    const downPaymentVat = downPaymentNet * 0.19;
    const downPaymentGross = downPaymentNet * 1.19;
    const restNet = Math.max(0, totalNet - downPaymentNet);
    const restVat = restNet * 0.19;
    const restGross = Math.max(0, totalGross - downPaymentGross);
    const downPaymentPercent = totalNet > 0 ? (downPaymentNet / totalNet) * 100 : 0;
    const restPercent = Math.max(0, 100 - downPaymentPercent);

    let qrDataUrl = '';
    try {
      const QRCode = (await import('qrcode')).default;
      const amountStr = (hasAnzahlung ? downPaymentGross : totalGross).toFixed(2);
      let purpose = `Kunde: ${customerLastName}, VTR: ${c.contract_number}`;
      if (hasAnzahlung) {
        purpose = `Anzahlung VTR: ${c.contract_number}, KD: ${customerLastName}`;
      } else if (c.contract_type === 'Ratenkaufvertrag') {
        purpose = `VTR: ${c.contract_number}, KD: ${customerLastName}, KDN: ${c.customer?.customer_number || ''}`;
      }
      const epcString = `BCD\n002\n1\nSCT\nCOBADEFFXXX\nDOC Laser GmbH\nDE31300400000106718000\nEUR${amountStr}\n\n${purpose.substring(0, 140)}\n`;
      qrDataUrl = await QRCode.toDataURL(epcString, { width: 90, margin: 1 });
    } catch (e) {
      console.error('Error generating QR code', e);
    }

    let qrAmountVal = c.monthly_rent || c.amount || 0;

    let printContent = '';

    if (c.contract_type === 'Kaufvertrag') {
      const pageFooter = `
        <div class="footer">
          <div class="footer-left" style="font-size: 7.5pt; text-align: center; width: 100%;">
            DOC Laser GmbH &middot; Auf dem Sand 34 &middot; 40721 Hilden &middot; Telefon 015566812810 &middot; www.doclaser.de<br>
            USt-IdNr. DE463746109 &middot; EORI DE379566878342186 &middot; AG Wuppertal &middot; HRB 33975 &middot; Geschäftsführung Ali Yavuz<br>
            Bankverbindung: Commerzbank Düsseldorf &middot; IBAN: DE31 3004 0000 0106 7180 00 &middot; BIC: COBADEFFXXX
          </div>
        </div>
      `;

      printContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <title>Vertrag ${c.contract_number}</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');
            
            @page {
              size: A4;
              margin: 0;
            }
            
            body {
              font-family: 'Inter', Arial, sans-serif;
              color: #000;
              margin: 0;
              padding: 0;
              font-size: 10pt;
              line-height: 1.4;
              background: #fff;
            }

            .page-container {
              width: 100vw;
              height: 100vh;
              padding: 15mm 15mm 28mm 15mm;
              box-sizing: border-box;
              page-break-after: always;
              break-after: page;
              display: block;
              position: relative;
              overflow: hidden;
            }

            .footer {
              position: absolute;
              bottom: 8mm;
              left: 15mm;
              right: 15mm;
              padding-top: 4px;
              display: flex;
              justify-content: center;
              font-size: 7pt;
              color: #333;
              background: #fff;
            }
            
            h1 { font-size: 13pt; font-weight: 700; margin-top: 0; margin-bottom: 12px; }
            h2 { font-size: 11pt; font-weight: 700; margin-top: 10px; margin-bottom: 8px; }
            
            .header-flex { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 15px; }
            .header-left { flex: 1; }
            .header-right { width: 250px; text-align: left; font-size: 9pt; }
            .logo-container { text-align: right; margin-bottom: 12px; }
            .logo-container img { height: 24px; width: auto; }
            
            .info-table { width: 100%; border-collapse: collapse; margin-bottom: 12px; font-size: 9.5pt; }
            .info-table td { padding: 3px 0; vertical-align: top; }
            
            .price-table { width: 100%; border-collapse: collapse; margin-top: 10px; margin-bottom: 14px; font-size: 9pt; }
            .price-table th, .price-table td { border: 1px solid #000; padding: 4px 6px; text-align: left; }
            .price-table th { font-weight: 600; }
            
            .signature-area { display: flex; justify-content: space-between; margin-top: 15px; }
            .sig-box { width: 45%; text-align: center; }
            .sig-line { border-bottom: 1px solid #000; height: 22px; margin-bottom: 4px; }
            
            .agb-text { font-size: 7.5pt; text-align: justify; line-height: 1.25; }
            .agb-text h3 { font-size: 8pt; font-weight: 700; margin-top: 6px; margin-bottom: 2px; }
            .agb-text p { margin-top: 0; margin-bottom: 4px; }
            
            .underline-field { display: inline-block; border-bottom: 1px solid #000; min-width: 50px; padding: 0 5px; }
          </style>
        </head>
        <body>
          <!-- PAGE 1 -->
          <div class="page-container">
            <div class="logo-container">
              <img src="/doclaser_logo_new.png" alt="DOCLASER Logo" />
            </div>
            
            <div class="header-flex">
              <div class="header-left">
                <h1>Kaufvertrag über ein Gerät Modell: <span class="underline-field" style="width:250px;">${c.product?.name || ''}</span></h1>
                <div style="font-size: 11pt; font-weight: 600; margin-bottom: 15px;">Vertragsnr.: <span class="underline-field" style="width:150px;">${c.contract_number}</span></div>
                
                <div style="margin-bottom: 10px;">Der unten genannte Kaufpreis beinhaltet:</div>
                <ul style="margin-top: 5px; margin-bottom: 15px; padding-left: 20px;">
                  <li style="margin-bottom: 5px;">Gerät / Modell: <span class="underline-field" style="width:250px;">${c.product?.name || ''}</span></li>
                  <li style="margin-bottom: 5px;">${c.warranty || '2 Jahre'} Garantie <span style="font-size: 7pt;">(Die Garantiebedingungen ergeben sich aus unseren AGB)</span></li>
                  <li style="margin-bottom: 5px;">Schulung / Einweisung &middot; Ort und Umfang: <span class="underline-field" style="width:200px;"></span></li>
                </ul>
                
                <div style="font-weight: 600; margin-bottom: 5px;">Geschenkartikel:</div>
                <div style="margin-bottom: 15px; padding-left: 20px;">
                  ${giftLinesHtml}
                </div>
                
                <div style="font-weight: 600; margin-bottom: 5px;">Bemerkung:</div>
                <div style="font-size: 8pt; margin-bottom: 15px;">
                  Für mitvereinbarte kostenlose Zugaben gelten die gesetzlichen Mängelrechte. Lieferumfang und<br>
                  Liefertermin ergeben sich aus diesem Vertrag und seinen Anlagen.<br>
                  ${c.notes ? `<br><strong style="font-size: 9pt;">${c.notes.replace(/\n/g, '<br>')}</strong>` : ''}
                </div>
                
                <div style="margin-bottom: 5px;">Liefertermin / Lieferfrist mit Fristbeginn: <span class="underline-field" style="width: 250px;">${c.delivery_days ? `${c.delivery_days} Tage nach Zahlungseingang` : ''}</span></div>
                <div style="color: red; font-weight: 700; margin-bottom: 5px;">Der Käufer handelt als Unternehmer gemäß § 14 BGB.</div>
                <div style="margin-bottom: 15px;">Gewerbliche / selbstständige Tätigkeit: <span class="underline-field" style="width: 250px;">${c.company_name_gewerbe || c.customer?.company_name || ""}</span></div>
                
                <div style="font-size: 7.5pt; margin-bottom: 5px;">Rechnungs- und Lieferadresse des Käufers (abweichende Lieferadresse gesondert angeben)</div>
                
                <table class="info-table">
                  <tr>
                    <td style="width: 15%; font-weight: 600;">Name:</td>
                    <td style="width: 30%;"><span class="underline-field" style="width: 90%;">${c.customer?.last_name || c.customer?.contact_person || ''}</span></td>
                    <td style="width: 20%; font-weight: 600;">Unternehmen:</td>
                    <td style="width: 35%;"><span class="underline-field" style="width: 90%;">${c.customer?.company_name || ''}</span></td>
                  </tr>
                  <tr>
                    <td style="font-weight: 600;">Vorname:</td>
                    <td><span class="underline-field" style="width: 90%;">${c.customer?.first_name || ''}</span></td>
                    <td style="font-weight: 600;">Vertreten durch:</td>
                    <td><span class="underline-field" style="width: 90%;">${c.customer?.contact_person || ''}</span></td>
                  </tr>
                  <tr>
                    <td style="font-weight: 600;">Straße:</td>
                    <td><span class="underline-field" style="width: 90%;">${c.customer?.street || ''}</span></td>
                    <td style="font-weight: 600;">Telefon:</td>
                    <td><span class="underline-field" style="width: 90%;">${c.customer?.phone || ''}</span></td>
                  </tr>
                  <tr>
                    <td style="font-weight: 600;">PLZ / Ort:</td>
                    <td><span class="underline-field" style="width: 90%;">${c.customer?.country_code ? `${c.customer.country_code}-` : ''}${c.customer?.zip || ''} ${c.customer?.city || ''}</span></td>
                    <td style="font-weight: 600;">Handy:</td>
                    <td><span class="underline-field" style="width: 90%;"></span></td>
                  </tr>
                  <tr>
                    <td style="font-weight: 600;">Land:</td>
                    <td><span class="underline-field" style="width: 90%;">${c.customer?.country_code ? (c.customer.country_code === 'DE' ? 'Deutschland' : c.customer.country_code) : 'Deutschland'}</span></td>
                    <td style="font-weight: 600;">E-Mail:</td>
                    <td><span class="underline-field" style="width: 90%;">${c.customer?.email || ''}</span></td>
                  </tr>
                </table>
              </div>
            </div>
            
            <div style="margin-bottom: 5px;">
              Gesamtpreis brutto: <span class="underline-field" style="width: 80px;">${totalGross.toLocaleString('de-DE', {minimumFractionDigits: 2})}</span> € 
              (netto: <span class="underline-field" style="width: 80px;">${totalNet.toLocaleString('de-DE', {minimumFractionDigits: 2})}</span> €; 
              USt. <span class="underline-field" style="width: 30px;">19</span> %: 
              <span class="underline-field" style="width: 80px;">${vat.toLocaleString('de-DE', {minimumFractionDigits: 2})}</span> €)
            </div>
            
            ${hasAnzahlung ? `
            <div style="margin-bottom: 8px;">
              <strong>Zahlungsbedingungen:</strong> Anzahlung &amp; Restzahlung vor Lieferung<br>
              <div style="margin-top: 4px; padding: 6px 10px; background-color: #f9f9f9; border: 1px solid #000; font-size: 8.5pt;">
                &bull; <strong>Anzahlung (${downPaymentPercent.toLocaleString('de-DE', {minimumFractionDigits: 0, maximumFractionDigits: 1})}%):</strong> 
                <strong>${downPaymentGross.toLocaleString('de-DE', {minimumFractionDigits: 2})} € brutto</strong> 
                (netto: ${downPaymentNet.toLocaleString('de-DE', {minimumFractionDigits: 2})} € zzgl. 19% USt.: ${downPaymentVat.toLocaleString('de-DE', {minimumFractionDigits: 2})} €) &ndash; <em>fällig sofort nach Vertragsschluss</em><br>
                &bull; <strong>Restzahlung (${restPercent.toLocaleString('de-DE', {minimumFractionDigits: 0, maximumFractionDigits: 1})}%):</strong> 
                <strong>${restGross.toLocaleString('de-DE', {minimumFractionDigits: 2})} € brutto</strong> 
                (netto: ${restNet.toLocaleString('de-DE', {minimumFractionDigits: 2})} € zzgl. 19% USt.: ${restVat.toLocaleString('de-DE', {minimumFractionDigits: 2})} €) &ndash; <em>fällig vor Auslieferung / Versand</em>
              </div>
            </div>
            <div style="margin-bottom: 8px;">
              Versandkosten im Gesamtpreis: <span class="underline-field" style="width: 120px;">0,00 €</span>
            </div>
            <div style="font-size: 7.5pt; text-align: justify; margin-bottom: 12px; line-height: 1.3;">
              Bis zur vollständigen Zahlung des gesamten Kaufpreises bleibt das Gerät Eigentum der DOC Laser GmbH. Die vereinbarte Anzahlung 
              ist unverzüglich nach Vertragsschluss und Rechnungsstellung zur Zahlung fällig. Die Restzahlung ist rechtzeitig vor Auslieferung 
              bzw. Versand der Ware fällig. Die Lieferung erfolgt erst nach vollständigem Zahlungseingang der Restzahlung innerhalb der 
              vereinbarten Lieferfrist. Gesetzliche Einreden und Zurückbehaltungsrechte bleiben unberührt.<br>
              Es gelten die beigefügten AGB einschließlich der zweijährigen Zusatzgarantie. Die gesetzlichen Mängelrechte bleiben unabhängig von der Garantie 
              bestehen. Maßgeblich für Wartung und Pflege sind die Unterlagen zum jeweiligen Modell. Eine ausschließliche Wartungsbindung oder zusätzliche 
              Softwaresperre wird nicht vereinbart.<br>
              Ein bestimmter Behandlungserfolg wird nur geschuldet, soweit ausdrücklich vereinbart. Vereinbarte Leistungsmerkmale sowie gesetzliche 
              Mängel- und Haftungsansprüche bleiben unberührt. Eine Geräteeinweisung ersetzt keine erforderliche Fachkunde.
            </div>
            ` : `
            <div style="margin-bottom: 10px;">
              Zahlungsziel: <span class="underline-field" style="width: 150px;">Vorkasse</span> 
              Versandkosten im Gesamtpreis: <span class="underline-field" style="width: 120px;">0,00 €</span>
            </div>

            <div style="font-size: 7.5pt; text-align: justify; margin-bottom: 15px; line-height: 1.3;">
              Bis zur vollständigen Zahlung des Kaufpreises bleibt das Gerät Eigentum der DOC Laser GmbH. Es gilt Vorkasse. Maßgeblich ist das eingetragene 
              Zahlungsziel; ohne Eintrag ist der Gesamtbetrag 14 Kalendertage nach Vertragsschluss und Zugang einer ordnungsgemäßen Rechnung fällig, 
              maßgeblich ist das spätere Ereignis. Gesetzliche Einreden und Zurückbehaltungsrechte bleiben unberührt. Die Lieferung erfolgt nach 
              Zahlungseingang innerhalb der vereinbarten Lieferfrist.<br>
              Es gelten die beigefügten AGB einschließlich der zweijährigen Zusatzgarantie. Die gesetzlichen Mängelrechte bleiben unabhängig von der Garantie 
              bestehen. Maßgeblich für Wartung und Pflege sind die Unterlagen zum jeweiligen Modell. Eine ausschließliche Wartungsbindung oder zusätzliche 
              Softwaresperre wird nicht vereinbart.<br>
              Ein bestimmter Behandlungserfolg wird nur geschuldet, soweit ausdrücklich vereinbart. Vereinbarte Leistungsmerkmale sowie gesetzliche 
              Mängel- und Haftungsansprüche bleiben unberührt. Eine Geräteeinweisung ersetzt keine erforderliche Fachkunde.
            </div>
            `}
            
            ${pageFooter}
          </div>

          <!-- PAGE 2 -->
          <div class="page-container">
            <div class="logo-container" style="text-align: right; margin-bottom: 8px;">
              <img src="/doclaser_logo_new.png" alt="DOCLASER Logo" style="height: 22px;" />
            </div>

            <div style="margin-bottom: 8px; padding-bottom: 6px; border-bottom: 1px solid #ddd; display: flex; justify-content: space-between; align-items: center;">
              <div style="font-size: 8.5pt; line-height: 1.35;">
                <div><strong>Kontoinhaber:</strong> DOC Laser GmbH &middot; <strong>Bank:</strong> <span class="underline-field" style="width: 180px;">${settings.bank_name || 'Commerzbank'}</span></div>
                <div style="margin-top: 3px;"><strong>IBAN:</strong> <span class="underline-field" style="width: 220px;">DE31 3004 0000 0106 7180 00</span> &middot; <strong>BIC:</strong> <span class="underline-field" style="width: 100px;">COBADEFFXXX</span></div>
              </div>
              ${qrDataUrl ? `
              <div style="display: flex; align-items: center; gap: 8px;">
                <img src="${qrDataUrl}" alt="EPC QR Code" style="width: 50px; height: 50px;" />
                <span style="font-size: 6.5pt; color: #555; max-width: 130px; line-height: 1.2;">(Mit Banking-App scannen für Überweisung ${hasAnzahlung ? 'der Anzahlung' : 'des Rechnungsbetrags'})</span>
              </div>` : ''}
            </div>

            <div style="font-size: 7pt; text-align: justify; margin-bottom: 6px; line-height: 1.25;">
              Die Transportverpackung geht mit dem Gerät ins Eigentum des Käufers über, soweit keine gesonderte Leihvereinbarung geschlossen wird. Bei 
              Rücksendungen ist eine geeignete Schutzverpackung zu verwenden. Gesetzliche Kosten- und Gefahrtragungsregeln bleiben unberührt.<br>
              Ein Leihgerät ist nur bei ausdrücklicher Vereinbarung geschuldet. Dieser Vertrag betrifft einen Direktkauf; Finanzierung, Ratenkauf oder Leasing 
              bedürfen einer gesonderten Vereinbarung.<br>
              Der Vertrag kommt durch Unterschrift beider Parteien zustande. Die beigefügten AGB und die bezeichneten Anlagen werden Vertragsbestandteil. Individuelle Abreden 
              haben Vorrang. Beide Parteien erhalten eine vollständige Ausfertigung.
            </div>
            
            <div class="signature-area" style="margin-top: 6px; margin-bottom: 10px;">
              <div class="sig-box">
                <div style="font-weight: 600; font-size: 7.5pt; margin-bottom: 2px;">&nbsp;</div>
                <div class="sig-line" style="height: 18px; margin-bottom: 2px;"></div>
                <strong style="font-size: 8pt;">Ort/Datum &nbsp;&nbsp;&nbsp;&nbsp; <span style="position: relative; display: inline-block;"><img src="/sign_here.png" style="position: absolute; left: -26px; bottom: 2px; height: 24px;" alt="sign here" />Unterschrift des Kunden</span></strong>
              </div>
              <div class="sig-box">
                <div style="font-weight: 600; font-size: 7.5pt; margin-bottom: 2px;">DOC Laser GmbH</div>
                <div class="sig-line" style="height: 18px; margin-bottom: 2px;"></div>
                <strong style="font-size: 8pt;">Vertretung: _________________</strong>
              </div>
            </div>
            
            <div style="border-top: 1px solid #ccc; padding-top: 6px;">
              <table style="width: 100%; border: none; margin-bottom: 6px; font-size: 8.5pt;">
                <tr>
                  <td style="padding: 2px 0; width: 15%;">Name / Firma:</td>
                  <td style="padding: 2px 0; width: 45%;"><span class="underline-field" style="width: 90%;">${c.customer?.company_name || c.customer?.first_name + ' ' + c.customer?.last_name}</span></td>
                  <td style="padding: 2px 0; width: 18%;">Kundennummer:</td>
                  <td style="padding: 2px 0; width: 22%;"><span class="underline-field" style="width: 90%;">${c.customer?.customer_number || ''}</span></td>
                </tr>
                <tr>
                  <td style="padding: 2px 0;">Straße:</td>
                  <td colspan="3" style="padding: 2px 0;"><span class="underline-field" style="width: 95%;">${c.customer?.street || ''}</span></td>
                </tr>
                <tr>
                  <td style="padding: 2px 0;">PLZ / Ort / Land:</td>
                  <td colspan="3" style="padding: 2px 0;"><span class="underline-field" style="width: 95%;">${c.customer?.country_code ? `${c.customer.country_code}-` : ''}${c.customer?.zip || ''} ${c.customer?.city || ''} ${c.customer?.country_code ? (c.customer.country_code === 'DE' ? 'Deutschland' : c.customer.country_code) : 'Deutschland'}</span></td>
                </tr>
              </table>
              
              <h2 style="font-size: 11pt; margin-top: 4px; margin-bottom: 4px;">Ihre Verbindliche Bestellung &amp; Auftragsbestätigung</h2>
              
              <table style="width: 100%; border: none; margin-bottom: 6px; font-size: 8.5pt;">
                <tr>
                  <td style="width: 12%; padding: 2px 0;">Vom:</td>
                  <td style="width: 38%; padding: 2px 0;"><span class="underline-field" style="width: 120px;">${formattedStartDate}</span> Kaufvertrag</td>
                  <td style="width: 15%; padding: 2px 0;">Nr.:</td>
                  <td style="padding: 2px 0;"><span class="underline-field" style="width: 120px;">${c.contract_number}</span> (Direktkauf)</td>
                </tr>
                <tr>
                  <td style="padding: 2px 0;">Über ein:</td>
                  <td colspan="3" style="padding: 2px 0;"><span class="underline-field" style="width: 300px;">${c.product?.name || ''}</span></td>
                </tr>
              </table>
              
              <div style="font-size: 8pt; margin-bottom: 4px;">Sehr geehrte Frau / sehr geehrter Herr <span class="underline-field" style="width: 180px;">${c.customer?.contact_person || c.customer?.last_name || ''}</span>, wir danken für Ihren Auftrag, den wir wie folgt bestätigen:</div>
              
              <table class="price-table" style="margin-top: 4px; margin-bottom: 6px; font-size: 8pt;">
                <thead>
                  <tr>
                    <th style="width: 50%; padding: 3px 6px;">Gerätetyp</th>
                    <th style="width: 15%; text-align: center; padding: 3px 6px;">Anzahl</th>
                    <th style="width: 35%; padding: 3px 6px;">Preis / Stück</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style="border-bottom: none; padding: 3px 6px;"><span class="underline-field" style="width: 90%; border-bottom-color: #999;">${c.product?.name || ''}</span></td>
                    <td style="text-align: center; border-bottom: none; padding: 3px 6px;"><span class="underline-field" style="width: 30px; border-bottom-color: #999;">1</span></td>
                    <td style="border-bottom: none; padding: 3px 6px;">
                      <span class="underline-field" style="width: 90px; border-bottom-color: #999;">${totalGross.toLocaleString('de-DE', {minimumFractionDigits: 2})}</span> € brutto
                    </td>
                  </tr>
                  <tr>
                    <td style="border-top: none; padding: 2px 6px;"></td>
                    <td style="border-top: none; padding: 2px 6px;"></td>
                    <td style="border-top: none; padding: 2px 6px;">
                      USt. <span class="underline-field" style="width: 25px; border-bottom-color: #999;">19</span> %: 
                      <span class="underline-field" style="width: 75px; border-bottom-color: #999;">${vat.toLocaleString('de-DE', {minimumFractionDigits: 2})}</span> €
                    </td>
                  </tr>
                  ${hasAnzahlung ? `
                  <tr>
                    <td colspan="2" style="font-weight: 600; background-color: #f8f9fa; padding: 3px 6px;">
                      Vereinbarte Anzahlung (${downPaymentPercent.toLocaleString('de-DE', {minimumFractionDigits: 0, maximumFractionDigits: 1})}%):
                    </td>
                    <td style="font-weight: 600; background-color: #f8f9fa; padding: 3px 6px;">
                      ${downPaymentGross.toLocaleString('de-DE', {minimumFractionDigits: 2})} € brutto
                    </td>
                  </tr>
                  <tr>
                    <td colspan="2" style="font-weight: 600; background-color: #f8f9fa; padding: 3px 6px;">
                      Restzahlung vor Lieferung (${restPercent.toLocaleString('de-DE', {minimumFractionDigits: 0, maximumFractionDigits: 1})}%):
                    </td>
                    <td style="font-weight: 600; background-color: #f8f9fa; padding: 3px 6px;">
                      ${restGross.toLocaleString('de-DE', {minimumFractionDigits: 2})} € brutto
                    </td>
                  </tr>
                  ` : ''}
                </tbody>
              </table>
              
              <div style="font-size: 7pt; text-align: justify; margin-bottom: 6px; line-height: 1.25;">
                Es gelten der unterzeichnete Kaufvertrag einschließlich Anlagen, AGB und Garantiebedingungen. 
                Diese Bestätigung ändert die Vertragsbedingungen nicht. ${hasAnzahlung ? 'Die Lieferung erfolgt nach vollständigem Eingang der Restzahlung vor Lieferung innerhalb der vereinbarten Lieferfrist.' : 'Die Lieferung erfolgt nach vollständiger Zahlung innerhalb der vereinbarten Lieferfrist.'}
              </div>
              
              <div style="display: flex; justify-content: space-between; align-items: flex-end; margin-top: 6px;">
                <div style="font-size: 7.5pt; line-height: 1.3;">
                  <div>Wir freuen uns auf Ihren nächsten Auftrag.</div>
                  <div style="margin-top: 2px;">Mit freundlichen Grüßen<br><strong>DOC Laser GmbH</strong></div>
                </div>
                <div style="display: flex; gap: 15px; width: 62%; justify-content: flex-end;">
                  <div style="text-align: center; width: 48%;">
                    <div class="sig-line" style="height: 18px; margin-bottom: 2px;"></div>
                    <strong style="font-size: 7.5pt;">Ort/Datum, Unterschrift Firma</strong>
                  </div>
                  <div style="text-align: center; width: 48%;">
                    <div class="sig-line" style="height: 18px; margin-bottom: 2px;"></div>
                    <strong style="font-size: 7.5pt;">Ort/Datum, <span style="position: relative; display: inline-block;"><img src="/sign_here.png" style="position: absolute; left: -24px; bottom: 2px; height: 22px;" alt="sign here" />Unterschrift Kunde</span></strong>
                  </div>
                </div>
              </div>
            </div>
            
            ${pageFooter}
          </div>

          <!-- PAGE 3 -->
          <div class="page-container">
            <div class="logo-container" style="text-align: center; margin-bottom: 40px;">
              <img src="/doclaser_logo_new.png" alt="DOCLASER Logo" style="height: 30px;" />
            </div>
            
            <h1 style="text-align: center; font-size: 16pt; margin-bottom: 40px;">Bestätigung der Kenntnisnahme / Einverständniserklärung</h1>
            
            <div style="font-size: 12pt; line-height: 1.6; text-align: justify; margin-bottom: 30px; max-width: 800px; margin-left: auto; margin-right: auto;">
              <p style="margin-bottom: 20px;">
                Die gesetzlichen Mängelrechte bestehen unabhängig von der
                zusätzlichen Gerätegarantie. Ein geöffnetes Siegel führt nicht pauschal
                zum Verlust dieser Rechte.
              </p>
              <p style="margin-bottom: 20px;">
                Wartung, Pflege und geeignete Betriebsmittel richten sich nach den
                Unterlagen des jeweiligen Gerätemodells. Die darin angegebenen
                Vorgaben sind zu beachten.
              </p>
              <p style="margin-bottom: 20px;">
                Ein Garantieanspruch entfällt nur, soweit der Schaden auf
                unsachgemäßen Eingriffen oder der Missachtung der Pflege- und
                Wartungsvorgaben beruht. Eine fachgerechte Fremdwartung führt allein
                nicht zum Anspruchsverlust.
              </p>
              <p style="margin-bottom: 50px;">
                Ich, <span class="underline-field" style="width: 350px;">${c.customer?.first_name || ''} ${c.customer?.last_name || c.customer?.contact_person || ''}</span>, habe die Geräteinformationen und
                die beigefügten Garantiebedingungen zur Kenntnis genommen. Diese
                Erklärung enthält keinen Verzicht auf gesetzliche Rechte.
              </p>
              
              <div style="font-size: 14pt; border-bottom: 1px solid #000; display: inline-block; padding-bottom: 5px; width: 80%;">
                Ort / Datum und <span style="position: relative; display: inline-block;"><img src="/sign_here.png" style="position: absolute; left: -35px; bottom: 5px; height: 35px;" alt="sign here" />Unterschrift des Käufers</span>
              </div>
            </div>
            
            ${pageFooter}
          </div>

          <!-- PAGE 4 -->
          <div class="page-container">
            <div class="logo-container">
              <img src="/doclaser_logo_new.png" alt="DOCLASER Logo" />
            </div>
            
            <div style="font-weight: 700; font-size: 10pt; margin-bottom: 5px;">Allgemeine Geschäftsbedingungen der DOC Laser GmbH (AGB)</div>
            <div style="font-size: 8.5pt; margin-bottom: 15px;">Stand 18.09.2026 &middot; Ausschließlich für Unternehmer gemäß § 14 BGB</div>
            
            <div class="agb-text">
              <h3>I. Allgemeiner Geltungsbereich</h3>
              <p>Diese AGB gelten für den im Kaufvertrag bezeichneten Gerätekauf durch Unternehmer gemäß § 14 BGB. Individuelle Vereinbarungen haben Vorrang. Im Übrigen gehen die konkret ausgefüllten Regelungen des Kaufvertrags diesen AGB vor. Abweichende Bedingungen des Käufers gelten nur bei ausdrücklicher Zustimmung der Verkäuferin. Eine gesonderte Unterschrift macht vorformulierte Bedingungen nicht zu individuell ausgehandelten Abreden.</p>
              <p>Personenbezogene Daten werden nur im Rahmen der geltenden Datenschutzvorschriften verarbeitet. Die Verkäuferin stellt die erforderlichen Datenschutzinformationen nach Art. 13 beziehungsweise Art. 14 DSGVO gesondert bereit. Dieser Vertrag enthält keine pauschale Einwilligung in Bonitätsabfragen, Werbung oder die Anfertigung von Ausweiskopien.</p>
              
              <h3>II. Auskünfte Beratung und Vertragsschluss</h3>
              <p>Geschuldet sind das vereinbarte Gerät, seine vereinbarte Beschaffenheit und die im Vertrag und seinen Anlagen aufgeführten Leistungen. Die gesetzlichen Anforderungen an die Mangelfreiheit bleiben unberührt. Änderungen des Modells, der wesentlichen technischen Eigenschaften oder des Lieferumfangs bedürfen einer Vereinbarung. Die Verkäuferin übergibt die für das konkrete Gerät gesetzlich erforderlichen Anleitungen, Sicherheitsinformationen und Konformitätsunterlagen.</p>
              <p>Ein bestimmter Behandlungs- oder wirtschaftlicher Erfolg wird nur geschuldet, wenn dies ausdrücklich vereinbart wurde. Vereinbarte Leistungsmerkmale sowie die gesetzlichen Mängel- und Haftungsansprüche werden dadurch nicht eingeschränkt. Der Käufer darf das Gerät nur bestimmungsgemäß und unter Beachtung der geltenden Betreiber- und Anwendungsvorschriften einsetzen.</p>
              <p>Der Vertrag kommt durch Unterzeichnung beider Parteien zustande. Maßgeblich sind die im Kaufvertrag bezeichneten Leistungen und Anlagen. Jede Partei erhält eine vollständige Ausfertigung.</p>

              <h3>III. Bürgschaft</h3>
              <p>Durch diesen Kaufvertrag wird keine Bürgschaftspflicht begründet. Zusätzliche Sicherheiten bedürfen einer gesonderten Vereinbarung.</p>

              <h3>IV. Rücksendung und Transportverpackung</h3>
              <p>Die mitgelieferte Transportverpackung geht, sofern keine gesonderte Leihvereinbarung geschlossen wird, mit dem Gerät in das Eigentum des Käufers über. Für Rücksendungen ist eine geeignete Schutzverpackung zu verwenden; die Parteien stimmen den Transport zuvor ab. Die gesetzliche Kosten- und Gefahrtragung bei Nacherfüllung bleibt unberührt.</p>

              <h3>V. Widerruf und gesetzlicher Rücktritt</h3>
              <p>Dieser Vertrag richtet sich ausschließlich an Unternehmer gemäß § 14 BGB. Ein verbraucherrechtliches Widerrufsrecht wird durch diesen Vertrag nicht eingeräumt. Gesetzliche Rücktrittsrechte, insbesondere wegen Mängeln oder Leistungsstörungen, bleiben unberührt.</p>

              <h3>VI. Mietverhältnisse</h3>
              <p>Dieser Kaufvertrag enthält keine Mietvereinbarung. Eine Vermietung oder Finanzierung ist gesondert zu regeln.</p>

            </div>
            
            ${pageFooter}
          </div>

          <!-- PAGE 5 -->
          <div class="page-container">
            <div class="logo-container">
              <img src="/doclaser_logo_new.png" alt="DOCLASER Logo" />
            </div>
            
            <div class="agb-text">
              <h3>VII. Preise und Zahlungsbedingungen</h3>
              <p>Es gelten die im Kaufvertrag ausgewiesenen Preise. Weitere Entgelte werden nur bei entsprechender Vereinbarung geschuldet. Die Verkäuferin ist nicht zu einer einseitigen Preiserhöhung berechtigt. Fälligkeit und Zahlungsmodalitäten (vollständige Vorkasse oder Anzahlung mit Restzahlung vor Lieferung) richten sich nach den Bestimmungen des jeweiligen Kaufvertrags. Ist eine Anzahlung und Restzahlung vor Lieferung vereinbart, ist die vereinbarte Anzahlung unverzüglich nach Vertragsschluss und Rechnungsstellung zur Zahlung fällig; der verbleibende Restbetrag ist rechtzeitig vor der Auslieferung bzw. dem Versand des Kaufgegenstandes vollständig auszugleichen. Ein Ratenkauf, eine Finanzierung oder ein Leasinggeschäft ist nicht Gegenstand dieser Vorlage und bedarf gesonderter Vereinbarungen.</p>
              <p>Bei Zahlungsverzug gelten die gesetzlichen Voraussetzungen und Rechtsfolgen, insbesondere §§ 286 und 288 BGB. Bei Entgeltforderungen zwischen Unternehmern beträgt der gesetzliche Verzugszinssatz neun Prozentpunkte über dem Basiszinssatz. Die gesetzliche Verzugspauschale und weitere Schäden können nur im gesetzlich zulässigen Umfang geltend gemacht werden; eine doppelte Erstattung von Rechtsverfolgungskosten ist ausgeschlossen.</p>
              <p>Die gesetzlichen Aufrechnungs-, Leistungsverweigerungs- und Zurückbehaltungsrechte des Käufers bleiben bestehen. Eine Vertragsstrafe oder pauschale Stornogebühr wird nicht vereinbart. Etwaige Schadensersatzansprüche richten sich nach den gesetzlichen Voraussetzungen.</p>

              <h3>VIII. Lieferbedingungen</h3>
              <p>Lieferort, Lieferfrist und der Umfang von Aufbau, Inbetriebnahme und Einweisung ergeben sich aus dem Kaufvertrag. Nicht vereinbarte Zusatzleistungen werden nicht vorausgesetzt. Soweit Vorkasse oder eine Restzahlung vor Lieferung vereinbart ist, setzt der Beginn der Auslieferung und Übergabe des Gerätes den vollständigen Eingang der fälligen Zahlung (bei Anzahlungsvereinbarungen den vollständigen Eingang der Restzahlung) auf dem Geschäftskonto der Verkäuferin voraus. Die Verkäuferin ist bis zum vollständigen Ausgleich der geschuldeten Beträge zur Zurückbehaltung der Lieferung berechtigt. Bei absehbaren Verzögerungen informiert die Verkäuferin den Käufer unverzüglich über Ursache und voraussichtliche Dauer. Rechte bei Verzug oder Unmöglichkeit richten sich nach dem Gesetz; eine pauschale Verlängerung von Lieferfristen wird nicht vereinbart.</p>

              <h3>IX. Gefahrübergang</h3>
              <p>Bei Abholung geht die Gefahr des zufälligen Untergangs oder der zufälligen Verschlechterung mit Übergabe über. Bei einem Versendungskauf auf Verlangen des Käufers gilt § 447 BGB. Die Verkäuferin bleibt für ordnungsgemäße Verpackung und die sorgfältige Auswahl des Transporteurs verantwortlich. Individuell vereinbarte Pflichten zur Aufstellung oder Inbetriebnahme bleiben unberührt.</p>

              <h3>X. Eigentumsvorbehalt</h3>
              <p>Das Gerät bleibt bis zur vollständigen Erfüllung sämtlicher Kaufpreisforderungen (einschließlich aller Anzahlungs- und Restzahlungsbeträge) Eigentum der Verkäuferin. Die Leistung einer Anzahlung begründet keinen Eigentumsübergang vor vollständiger Bezahlung der Restsumme. Bis zum vollständigen Eigentumsübergang darf der Käufer das Gerät ohne vorherige Zustimmung der Verkäuferin weder veräußern noch verpfänden oder zur Sicherheit übereignen. Zugriffe Dritter auf das unter Eigentumsvorbehalt stehende Gerät sind unverzüglich mitzuteilen. Rücktritt und Herausgabe richten sich nach den gesetzlichen Voraussetzungen, insbesondere § 449 BGB.</p>

              <h3>XI. Mängelhaftung</h3>
              <p>Bei Sach- und Rechtsmängeln gelten die gesetzlichen Rechte und Verjährungsfristen, insbesondere §§ 434 ff. BGB. Die regelmäßige Verjährungsfrist für Mängelansprüche bei beweglichen Sachen beträgt zwei Jahre ab Ablieferung; gesetzliche Sonderregelungen bleiben unberührt. Die Verkäuferin gewährt Nacherfüllung nach den gesetzlichen Vorschriften und trägt die hierfür gesetzlich geschuldeten Kosten.</p>
              <p>Ein unbegrenztes Nachbesserungsrecht wird nicht vereinbart. Rücktritt, Minderung sowie Schadens- und Aufwendungsersatz bleiben unter den jeweiligen gesetzlichen Voraussetzungen möglich. Auch Handstücke, Zubehör und im Vertrag enthaltene kostenlose Zugaben unterliegen den gesetzlichen Mängelrechten. Normaler Verschleiß oder ein erst nach Gefahrübergang vom Käufer verursachter Schaden begründet für sich allein keinen Sachmangel bei Gefahrübergang.</p>
              <p>Ein gebrochenes Siegel, die Wartung durch einen Dritten oder das Fehlen der Originalverpackung führt nicht pauschal zum Verlust gesetzlicher Mängelrechte. Verantwortlichkeit und Ursächlichkeit sind nach den gesetzlichen Regeln zu beurteilen. Ist der Kauf für beide Seiten ein Handelsgeschäft, gelten die Untersuchungs- und Rügepflichten nach § 377 HGB. Dies gilt nicht allein deshalb, weil der Käufer Unternehmer ist.</p>

              <h3>XII. Handstücke</h3>
              <p>Auch für Handstücke gelten die gesetzlichen Mängelrechte. Normaler Verschleiß ist von einem bei Gefahrübergang vorliegenden Mangel zu unterscheiden. Ein unbegrenztes Recht auf Nachbesserung oder ein pauschaler Ausschluss des Rücktritts wird nicht vereinbart. Handstücke sind nur von der zusätzlichen Garantie gemäß Abschnitt XIV ausgenommen.</p>

            </div>
            
            ${pageFooter}
          </div>

          <!-- PAGE 6 -->
          <div class="page-container">
            <div class="logo-container" style="text-align: right; margin-bottom: 12px;">
              <img src="/doclaser_logo_new.png" alt="DOCLASER Logo" style="height: 24px;" />
            </div>
            
            <div class="agb-text">
              <h3>XIII. Haftung</h3>
              <p>Die Verkäuferin haftet unbeschränkt bei Vorsatz und grober Fahrlässigkeit, bei schuldhafter Verletzung von Leben, Körper oder Gesundheit, bei arglistigem Verschweigen eines Mangels sowie nach zwingenden gesetzlichen Vorschriften, insbesondere dem Produkthaftungsgesetz. Für übernommene Garantien haftet sie im Umfang der jeweiligen Garantie.</p>
              <p>Bei einfacher Fahrlässigkeit haftet die Verkäuferin für die Verletzung wesentlicher Vertragspflichten, deren Erfüllung die ordnungsgemäße Durchführung des Vertrags erst ermöglicht und auf deren Einhaltung der Käufer regelmäßig vertrauen darf. Die Haftung ist in diesem Fall auf den vertragstypischen, vorhersehbaren Schaden begrenzt. Im Übrigen ist die Haftung bei einfacher Fahrlässigkeit ausgeschlossen. Die zwingenden und unbeschränkten Haftungsfälle des vorstehenden Absatzes bleiben stets unberührt. Diese Regelungen gelten entsprechend für gesetzliche Vertreter und Erfüllungsgehilfen.</p>

              <h3>XIV. Garantie</h3>
              <p>Garantiegeberin ist die DOC Laser GmbH, Auf dem Sand 34, 40721 Hilden, Deutschland, Telefon 015566812810. Sie gewährt für das verkaufte Gerät zusätzlich zu den gesetzlichen Mängelrechten eine Garantie für 24 Monate ab Ablieferung. Der räumliche Geltungsbereich ist Deutschland. Die gesetzlichen Rechte gegen die Verkäuferin bestehen unabhängig von dieser Garantie und werden durch sie nicht eingeschränkt.</p>
              <p>Die Garantie erfasst Material- und Herstellungsfehler an den elektrischen und elektronischen Bauteilen im Geräteinneren sowie Funktionsfehler des Displays. Die Garantiegeberin repariert betroffene Bauteile unentgeltlich oder ersetzt sie nach ihrer Wahl durch gleichwertige mangelfreie Teile. Erfasst sind die erforderlichen Arbeits- und Materialkosten sowie die erforderlichen, zuvor abgestimmten Transporte innerhalb Deutschlands.</p>
              <p>Handstücke, Verbrauchsmaterialien und Verschleißteile sind von dieser zusätzlichen Garantie ausgenommen. Gesetzliche Mängelrechte für diese Bestandteile bleiben bestehen. Normaler Verschleiß, Unfallschäden und Schäden durch unsachgemäße Verwendung sind keine Garantiefälle. Glasbruch ist nur dann ausgeschlossen, wenn er nicht auf einem von der Garantie erfassten Fehler beruht.</p>
              <p>Die Wartungs- und Pflegevorgaben ergeben sich ausschließlich aus den zum jeweiligen Modell übergebenen Unterlagen. Ein Garantieanspruch entfällt nur, soweit der geltend gemachte Schaden auf der Missachtung dieser Vorgaben, einem unsachgemäßen Eingriff, einer Manipulation oder nicht geeigneten Betriebsmitteln beruht. Allein das Öffnen eines Siegels oder eine fachgerechte Wartung durch einen anderen qualifizierten Betrieb beseitigt den Garantieanspruch nicht.</p>
              <p>Während der Garantiezeit auftretende Fehler sind mit Fehlerbeschreibung, Modell, Seriennummer und Liefernachweis anzuzeigen. Eine verspätete Anzeige führt nicht allein zum Anspruchsverlust. Versand und Verpackung sind vorher abzustimmen; eine gleichwertige Ersatzverpackung genügt. Garantieleistungen verlängern die Garantiezeit nicht und lassen sie nicht neu beginnen. Gesetzliche Verjährungsregeln bleiben unberührt. Für sonstige Schadensersatzansprüche gelten die Haftungsregeln der AGB einschließlich der Ausnahmen für zwingende Haftung.</p>

              <h3>XV. Leihgerät</h3>
              <p>Ein Anspruch auf ein Leihgerät entsteht nur durch ausdrückliche Vereinbarung. Verfügbarkeit, Dauer und etwaige Nutzungskosten sind vor der Überlassung festzulegen. Gesetzliche Ansprüche des Käufers bleiben unberührt.</p>

              <h3>XVI. Wartung und Softwaresperre</h3>
              <p>Maßgeblich für Pflege, Wartung und Betriebsmittel sind die zum konkreten Gerät übergebenen Herstellerunterlagen. Kostenpflichtige Wartungs- oder Reparaturaufträge sind gesondert zu vereinbaren. Eine ausschließliche Wartungsbindung an die Verkäuferin oder eine zusätzliche Fernsperre wird durch diesen Vertrag nicht vereinbart. Vorhandene sicherheitsrelevante Betriebsbegrenzungen müssen aus der vereinbarten Leistungsbeschreibung hervorgehen.</p>
              <p>Der Käufer beachtet die geräte- und anwendungsbezogenen Vorschriften, bei anwendbarer NiSV insbesondere Betreiberpflichten, Anzeige, Dokumentation, Fachkunde und ärztliche Anwendungsvorbehalte. Eine Geräteeinweisung ersetzt diese Nachweise nicht. Produkt- und Informationspflichten der Verkäuferin bleiben unberührt.</p>

              <h3>XVII. Gerichtsstand und anwendbares Recht</h3>
              <p>Es gilt deutsches Recht unter Ausschluss des UN-Kaufrechts. Es gelten die gesetzlichen Gerichtsstände. Individuelle Vereinbarungen haben unabhängig von ihrer Form Vorrang.</p>

              <h3>XVIII. Salvatorische Klausel</h3>
              <p>Für unwirksame oder nicht einbezogene AGB gelten die gesetzlichen Rechtsfolgen des § 306 BGB. Eine automatische Ersetzung durch die wirtschaftlich nächstliegende Regelung wird nicht vereinbart.</p>
            </div>
            
            <div style="font-size: 10pt; margin-top: 25px; max-width: 800px; margin-left: auto; margin-right: auto;">
              <div style="border-bottom: 1px solid #000; display: inline-block; padding-bottom: 4px; width: 100%;">
                Ort / Datum und <span style="position: relative; display: inline-block;"><img src="/sign_here.png" style="position: absolute; left: -30px; bottom: 3px; height: 30px;" alt="sign here" />Unterschrift des Käufers</span>:
              </div>
            </div>
            
            ${pageFooter}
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

      // Ratenkauf Textbausteine & Fallbacks
      const defaultEigentum = `Bis zur vollständigen Bezahlung der offenen Forderung bleibt die Ware Eigentum der Firma Doc Laser GmbH. Es wird zur Kenntnis genommen, dass die Firma Doc Laser GmbH dem Weiterverkauf der Ware bis zur vollständigen Tilgung des Kaufpreises widerspricht. Bei Zahlungsverzug von mehr als zwei Raten ist der Verkäufer berechtigt, vom Vertrag zurückzutreten und die Herausgabe des Gerätes zu verlangen.`;
      const eigentumText = (contractTermsRatenkaufEigentum || defaultEigentum)
        .replace(/\[Kunde_Name\]/g, `${customerFirstName} ${customerLastName}`.trim())
        .replace(/\[KD\]/g, c.customer?.customer_number || '')
        .replace(/\[VTR\]/g, c.contract_number)
        .replace(/\[Gerät\]/g, c.product?.name || '')
        .replace(/\n/g, '<br/>');

      const defaultHaftung = `Die Doc Laser GmbH übernimmt keine Garantie für den Erfolg der Behandlungen. Dieser ist abhängig von vielen Faktoren, die der zu behandelnde Kunde mitbringt und von der richtigen Anwendung des Gerätes. Dieser Kaufvertrag wird durch Unterschrift von Käufer und Doc Laser GmbH rechtsverbindlich unabhängig von der Gestellung eines Bürgen oder des nachträglichen Abschlusses eines Leasingvertrages mit einer Leasingfirma. Die dem Kaufvertrag beiliegenden AGB werden Inhalt des Vertragsverhältnisses. Durch eigenhändige Unterschrift unter die AGB bestätigt der Kunde, dass er die AGB zur Kenntnis genommen hat und diese als zusätzliche Vertragsbedingungen anerkennt.`;
      const haftungText = (contractTermsRatenkaufHaftung || defaultHaftung)
        .replace(/\[Kunde_Name\]/g, `${customerFirstName} ${customerLastName}`.trim())
        .replace(/\[KD\]/g, c.customer?.customer_number || '')
        .replace(/\[VTR\]/g, c.contract_number)
        .replace(/\[Gerät\]/g, c.product?.name || '')
        .replace(/\n/g, '<br/>');

      const defaultBuergschaft = `aus dem Vertrag von ${formattedStartDate} in Höhe von ${totalGross.toFixed(2)} (inkl. MwSt) sowie der angefallenen Verzugszinsen, Mahnkosten und Lastschriftgebühren. Der Anspruch aus diesem Bürgschaftsvertrag besteht bis zur vollständigen Erfüllung der Ansprüche der Doc Laser GmbH gegenüber ${customerFirstName} ${customerLastName} aus dem Kaufvertrag vom ${formattedStartDate}. Der Bürge verzichtet ausdrücklich auf die Einreden der Anfechtbarkeit und Aufrechenbarkeit (§ 770 BGB). Ferner verzichtet der Bürge auch auf die Einrede der Vorausklage (§ 771 BGB) , d.h. die vom Bürgen übernommene Haftung ist nicht subsidiär, sondern der Bürge haftet unmittelbar. Der Bürge bestätigt mit seiner Unterschrift, dass er den Kaufvertrag zur Kenntnis genommen hat. Der Bürge bestätigt hiermit in Bezug auf den Bürgschaftsbetrag seine diesbezügliche finanzielle Leistungsfähigkeit. Der Bürge erkennt mit seiner Unterschrift ausdrücklich den Gerichtsstand Düsseldorf für Streitigkeiten aus dieser Bürgschaft an. Es gilt deutsches Recht unter Ausschluss des UN-Kaufrechts.<br><br>Bitte lassen Sie uns die Bürgschaft ausgefüllt und im Original zukommen. Fügen Sie bitte ebenfalls eine Kopie Ihres Personalausweises oder ggf Reisepass + Meldebescheinigung bei...`;
      const buergschaftText = (contractTermsRatenkaufBuergschaft || defaultBuergschaft)
        .replace(/\[Datum\]/g, formattedStartDate)
        .replace(/\[Betrag\]/g, totalGross.toFixed(2))
        .replace(/\[Kunde_Name\]/g, `${customerFirstName} ${customerLastName}`.trim())
        .replace(/\[KD\]/g, c.customer?.customer_number || '')
        .replace(/\[VTR\]/g, c.contract_number)
        .replace(/\[Gerät\]/g, c.product?.name || '')
        .replace(/\n/g, '<br/>');

      const defaultPaymentNotice = `Um Schwierigkeiten bei Ihren Zahlungseingängen zu vermeiden sowie diese korrekt zuzuordnen, bitten wir Sie <strong>bei allen Zahlungen in Bezug auf diesen Vertrag bitte Ihren vollständigen Namen und Ihre vollständige KD Nummer im Verwendungszweck</strong> bei Ihren Überweisungen anzugeben.`;
      const paymentNoticeText = (contractTermsRatenkaufPaymentNotice || defaultPaymentNotice)
        .replace(/\[Kunde_Name\]/g, `${customerFirstName} ${customerLastName}`.trim())
        .replace(/\[KD\]/g, c.customer?.customer_number || '')
        .replace(/\[VTR\]/g, c.contract_number)
        .replace(/\[Gerät\]/g, c.product?.name || '')
        .replace(/\n/g, '<br/>');

      const defaultSepa = `Ich ermächtige die Doc Laser GmbH, Zahlungen von meinem Konto mittels Lastschrift einzuziehen. Zugleich weise ich mein Kreditinstitut an, die von der Doc Laser GmbH auf mein Konto gezogenen Lastschriften einzulösen.<br><br>Hinweis: Ich kann innerhalb von 8 Wochen, beginnend mit dem Belastungsdatum, die Erstattung des belasteten Betrages verlangen. Es gelten dabei die mit meinem Kreditinstitut vereinbarten Bedingungen.`;
      const sepaText = (contractTermsRatenkaufSepa || defaultSepa)
        .replace(/\[Kunde_Name\]/g, `${customerFirstName} ${customerLastName}`.trim())
        .replace(/\[KD\]/g, c.customer?.customer_number || '')
        .replace(/\[VTR\]/g, c.contract_number)
        .replace(/\[Gerät\]/g, c.product?.name || '')
        .replace(/\n/g, '<br/>');

      const defaultDeclaration = `Sollten die an den Geräten angebrachten Sicherungssiegel aufgebrochen werden, verlieren Sie den vertraglichen Garantieanspruch.<br><br>Wird ab Auslieferungsdatum eine jährliche Wartung des Geräts nicht durchgeführt, erlischt der Garantieanspruch.<br><br>Nur der technische Service der Doc Laser GmbH ist berechtigt die Wartung des Geräts durchzuführen. Bei Fremdeingriff erlischt der Garantieanspruch ebenfalls.<br><br>Ich, <strong>${customerFirstName} / ${customerLastName}</strong>, habe die Informationen zu den Geräten zur Kenntnis genommen und bin mit den Garantiebedingungen einverstanden.`;
      const declarationText = (contractTermsRatenkaufDeclaration || defaultDeclaration)
        .replace(/\[Kunde_Name\]/g, `<strong>${customerFirstName} / ${customerLastName}</strong>`.trim())
        .replace(/\[KD\]/g, c.customer?.customer_number || '')
        .replace(/\[VTR\]/g, c.contract_number)
        .replace(/\[Gerät\]/g, c.product?.name || '')
        .replace(/\n/g, '<br/>');

      const termsKaufvertragAgb = contractTermsRatenkaufAgb || contractTermsKaufvertragAgb || ``;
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
            .page-container { width: 100vw; height: 100vh; padding: 20mm 15mm 45mm 15mm; box-sizing: border-box; position: relative; overflow: hidden; page-break-after: always; }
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

            <p><strong>Geschenkartikel:</strong><br>
              ${giftItems.length > 0 ? giftItems.join(', ') : 'Keine'}
            </p>
            <p style="font-size: 8pt; color: #555;">Bemerkung: Geschenkartikel der Firma Doc Laser GmbH sind von der Gewährleistungspflicht sowie von der Garantie ausgeschlossen...</p>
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
                <td style="border: none; padding: 2px;">PLZ / Ort: ${c.customer?.country_code ? `${c.customer.country_code}-` : ''}${c.customer?.zip_code || c.customer?.zip || ''} ${c.customer?.city || ''}</td>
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
              ${eigentumText}
            </div>
            ${pageFooter}
          </div>

          <!-- PAGE 2 -->
          <div class="page-container">
            <div class="header">
              <img src="/doclaser_logo_new.png" alt="DocLaser Logo" onerror="this.src='/logo.png'" />
            </div>
            <div style="font-size: 8pt; text-align: justify; margin-bottom: 50px;">
              ${haftungText}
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
              ${buergschaftText}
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
              ${paymentNoticeText}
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
              ${sepaText}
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
              ${declarationText}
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
  };

  const handleDeleteContract = async (id: string) => {
    if (!confirm('Möchten Sie diesen Vertrag wirklich löschen?')) return;
    try {
      await axios.delete(`/api/contracts/${id}`);
      fetchData();
    } catch (error) {
      console.error('Error deleting contract', error);
      alert('Fehler beim Löschen des Vertrags.');
    }
  };

  const handleGenerateInvoice = async (contract: Contract) => {
    if (!confirm(`Möchten Sie eine Rechnung für den Vertrag "${contract.contract_number}" generieren?`)) return;
    try {
      await axios.post(`/api/contracts/${contract.id}/invoice`);
      alert('Rechnung erfolgreich generiert! Sie finden diese nun unter "Verkauf (Aufträge)".');
    } catch (error) {
      console.error('Error generating invoice', error);
      alert('Fehler beim Generieren der Rechnung.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    let finalTitle = title;
    if (!finalTitle || finalTitle.trim() === '') {
      const cust = customers.find(cu => cu.id === selectedCustomerId);
      const custName = cust ? (cust.company_name || cust.last_name || '') : '';
      finalTitle = `${contractType} - ${contractNumber} ${custName}`.trim();
    }

    if (!finalTitle || !contractNumber || !selectedCustomerId || !startDate) {
      alert('Bitte füllen Sie alle erforderlichen Felder aus.');
      return;
    }

    const payload: any = {
      title: finalTitle,
      contract_number: contractNumber,
      customer_id: selectedCustomerId,
      start_date: startDate,
      end_date: endDate || null,
      amount: parseFloat(amount) || 0,
      status,
      file_path: filePath,
      notes: notes || null,
      contract_type: contractType,
      product_id: selectedProductId || null,
      additional_products: additionalProducts.length > 0 ? JSON.stringify(additionalProducts) : null,
      serial_number: serialNumber || null,
      zubehoer_text: zubehoerText || null,
      warranty: warranty || '2 Jahre',
      delivery_days: deliveryDays !== '' ? parseInt(deliveryDays) : null,
      installment_duration: installmentDuration !== '' && installmentDuration !== null && installmentDuration !== undefined ? parseInt(installmentDuration) : null,
      down_payment: (contractType === 'Kaufvertrag' && kaufvertragPaymentMode === 'vorkasse')
        ? null
        : (downPayment !== '' && downPayment !== null && downPayment !== undefined ? parseFloat(downPayment) : null),
      rental_duration: contractType === 'Kaufvertrag'
        ? kaufvertragPaymentMode
        : (rentalDuration || null)
    };

    if (contractType === 'Mietvertrag' || contractType === 'Leasing') {
      payload.salutation_kundendaten = salutationKundendaten;
      payload.first_name_kundendaten = firstNameKundendaten;
      payload.street_kundendaten = streetKundendaten;
      payload.zip_kundendaten = zipKundendaten;
      payload.city_kundendaten = cityKundendaten;
      
      payload.warranty = warranty;
      payload.rental_duration = rentalDuration;
      payload.included_shots = includedShots;

      payload.company_name_gewerbe = companyNameGaws;
      payload.dob_gewerbe = dobGewerbe;
      payload.last_name_gewerbe = lastNameGewerbe;
      payload.first_name_gewerbe = firstNameGewerbe;
      payload.street_gewerbe = streetGewerbe;
      payload.zip_ort_gewerbe = zipOrtGewerbe;
      payload.phone_gewerbe = phoneGewerbe;
      payload.mobile_gewerbe = mobileGewerbe;
      payload.email_gewerbe = emailGewerbe;
      payload.country_gewerbe = countryGewerbe;
      payload.monthly_rent = parseFloat(monthlyRent) || 0;
      payload.deposit = parseFloat(deposit) || 0;

      payload.guarantor_last_name = guarantorLastName;
      payload.guarantor_first_name = guarantorFirstName;
      payload.guarantor_dob = guarantorDob;
      payload.guarantor_street = guarantorStreet;
      payload.guarantor_zip_ort = guarantorZipOrt;
      payload.guarantor_phone = guarantorPhone;
      payload.guarantor_email = guarantorEmail;
      
      // Override total amount for rental contract with monthly Rent if total amount isn't explicitly wanted
      payload.amount = parseFloat(monthlyRent) || 0;  
    }
    
    if (contractType === 'Ratenkaufvertrag') {
      payload.installment_duration = installmentDuration !== '' && installmentDuration !== null && installmentDuration !== undefined ? parseInt(installmentDuration) : null;
      payload.down_payment = downPayment !== '' && downPayment !== null && downPayment !== undefined ? parseFloat(downPayment) : null;
      payload.guarantor_last_name = guarantorLastName;
      payload.guarantor_first_name = guarantorFirstName;
      payload.guarantor_dob = guarantorDob;
      payload.guarantor_street = guarantorStreet;
      payload.guarantor_zip_ort = guarantorZipOrt;
      payload.guarantor_phone = guarantorPhone;
      payload.guarantor_email = guarantorEmail;
    }

    try {
      if (editingContract) {
        await axios.put(`/api/contracts/${editingContract.id}`, payload);
      } else {
        await axios.post('/api/contracts', payload);
      }
      setIsModalOpen(false);
      fetchData();
    } catch (error: any) {
      console.error('Error saving contract', error);
      alert(error.response?.data?.error || 'Fehler beim Speichern des Vertrags.');
    }
  };

  const filteredContracts = (contracts || []).filter(c => {
    const query = searchQuery.toLowerCase();
    const matchesQuery = !query || (
      (c.title && c.title.toLowerCase().includes(query)) ||
      (c.contract_number && c.contract_number.toLowerCase().includes(query)) ||
      (c.customer?.company_name && c.customer.company_name.toLowerCase().includes(query)) ||
      (c.customer?.contact_person && c.customer.contact_person.toLowerCase().includes(query)) ||
      (c.customer?.first_name && c.customer.first_name.toLowerCase().includes(query)) ||
      (c.customer?.last_name && c.customer.last_name.toLowerCase().includes(query)) ||
      (c.product?.name && c.product.name.toLowerCase().includes(query))
    );

    const matchesType = selectedTypeFilter === 'alle' || c.contract_type === selectedTypeFilter;
    const matchesStatus = selectedStatusFilter === 'alle' || c.status === selectedStatusFilter;

    return matchesQuery && matchesType && matchesStatus;
  });

  const { sortedData, sortField, sortDirection, handleSort } = useTableSort(filteredContracts, 'createdAt', 'desc');

  const renderSortIcon = (field: keyof Contract) => {
    if (sortField !== field) return <ArrowDown size={14} style={{ opacity: 0.2 }} />;
    if (sortDirection === 'asc') return <ArrowUp size={14} />;
    if (sortDirection === 'desc') return <ArrowDown size={14} />;
    return null;
  };

  return (
    <div className="animate-fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
        <h1>Vertragsmanagement</h1>
        <button className="btn btn-primary" onClick={handleNewClick}>
          <Plus size={16} /> Neuer Vertrag
        </button>
      </div>
      <p className="page-subtitle">Verwalten und überwachen Sie Kauf- und Mietverträge, Laufzeiten und Vertragswerte.</p>

      <div className="glass-panel">
        <div style={{ display: 'flex', gap: '16px', marginBottom: '24px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: '240px', maxWidth: '400px' }}>
            <Search size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
            <input 
              type="text" 
              className="form-control" 
              placeholder="Verträge, Kunden, Produkte suchen..." 
              style={{ paddingLeft: '44px' }} 
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Filter size={16} style={{ color: 'var(--text-secondary)' }} />
            <select 
              className="form-control" 
              value={selectedTypeFilter} 
              onChange={e => setSelectedTypeFilter(e.target.value)}
              style={{ width: 'auto' }}
            >
              <option value="alle">Alle Vertragstypen</option>
              <option value="Kaufvertrag">Kaufverträge</option>
              <option value="Ratenkaufvertrag">Ratenkaufverträge</option>
              <option value="Mietvertrag">Mietverträge</option>
              <option value="Leasing">Leasingverträge</option>
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <select 
              className="form-control" 
              value={selectedStatusFilter} 
              onChange={e => setSelectedStatusFilter(e.target.value)}
              style={{ width: 'auto' }}
            >
              <option value="alle">Alle Status</option>
              <option value="Entwurf">Entwurf</option>
              <option value="Aktiv">Aktiv</option>
              <option value="Abgeschlossen">Abgeschlossen</option>
              <option value="Gekündigt">Gekündigt</option>
              <option value="Abgelaufen">Abgelaufen</option>
            </select>
          </div>
        </div>

        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th onClick={() => handleSort('contract_number')} style={{ cursor: 'pointer' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>Vertrags-Nr. {renderSortIcon('contract_number')}</div>
                </th>
                <th onClick={() => handleSort('title')} style={{ cursor: 'pointer' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>Bezeichnung {renderSortIcon('title')}</div>
                </th>
                <th>Kunde</th>
                <th onClick={() => handleSort('start_date')} style={{ cursor: 'pointer' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>Start {renderSortIcon('start_date')}</div>
                </th>
                <th>Ende</th>
                <th onClick={() => handleSort('amount')} style={{ cursor: 'pointer' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>Wert {renderSortIcon('amount')}</div>
                </th>
                <th>Status</th>
                <th>Dokument</th>
                <th>Aktionen</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={9} style={{ textAlign: 'center' }}>Lade Verträge...</td></tr>
              ) : sortedData.length === 0 ? (
                <tr><td colSpan={9} style={{ textAlign: 'center' }}>Keine Verträge gefunden.</td></tr>
              ) : (
                sortedData.map(c => (
                  <tr key={c.id}>
                    <td><strong>{c.contract_number}</strong></td>
                    <td style={{ fontWeight: 500 }}>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                        {c.product ? c.product.name : (c.title || 'Vertrag')}
                      </div>
                      <div style={{ fontSize: '12px', color: (c.contract_type === 'Mietvertrag' || c.contract_type === 'Leasing') ? 'var(--accent-secondary)' : 'var(--text-secondary)', marginTop: '2px', fontWeight: 500 }}>
                        {c.contract_type === 'Kaufvertrag' ? (
                          (c.rental_duration === 'anzahlung_restzahlung' || ((c.down_payment ?? 0) > 0))
                            ? `Gewerblicher Kaufvertrag (Anzahlung €${(c.down_payment || 0).toLocaleString('de-DE', {minimumFractionDigits: 2})} + Restzahlung)`
                            : 'Gewerblicher Kaufvertrag (100% Vorkasse)'
                        ) : c.contract_type}
                      </div>
                    </td>
                    <td>
                      <div>{c.customer?.company_name || c.customer?.contact_person}</div>
                      {c.customer?.company_name && <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{c.customer.contact_person}</div>}
                    </td>
                    <td>{c.start_date ? new Date(c.start_date).toLocaleDateString('de-DE') : '-'}</td>
                    <td>{c.end_date ? new Date(c.end_date).toLocaleDateString('de-DE') : (c.contract_type === 'Mietvertrag' || c.contract_type === 'Leasing') ? 'Unbefristet' : 'Unbegrenzt'}</td>
                    <td style={{ fontWeight: 600, color: 'var(--accent-primary)' }}>
                      €{(c.amount ?? 0).toFixed(2)} {(c.contract_type === 'Mietvertrag' || c.contract_type === 'Leasing') && '/ Mon.'}
                    </td>
                    <td>
                      <span className="badge" style={{
                        background: c.status === 'Aktiv' ? 'rgba(16, 185, 129, 0.15)' :
                                    c.status === 'Abgeschlossen' ? 'rgba(59, 130, 246, 0.15)' :
                                    c.status === 'Entwurf' ? 'rgba(255, 255, 255, 0.08)' :
                                    c.status === 'Gekündigt' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                        color: c.status === 'Aktiv' ? 'var(--success)' :
                               c.status === 'Abgeschlossen' ? 'var(--accent-primary)' :
                               c.status === 'Entwurf' ? 'var(--text-secondary)' :
                               c.status === 'Gekündigt' ? 'var(--danger)' : 'var(--warning)',
                        border: 'none',
                        fontWeight: 600
                      }}>
                        {c.status}
                      </span>
                    </td>
                    <td>
                      {c.file_path ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          {c.file_path.split(',').filter(Boolean).map((path, idx) => {
                            const fileName = path.split('/').pop() || `Datei ${idx + 1}`;
                            return (
                              <div key={idx} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                <a 
                                  href={`${path}`} 
                                  target="_blank" 
                                  rel="noreferrer"
                                  className="badge"
                                  style={{ background: 'rgba(59, 130, 246, 0.15)', color: 'var(--accent-primary)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                  title={fileName}
                                >
                                  {fileName.length > 20 ? fileName.substring(0, 17) + '...' : fileName} <ExternalLink size={10} />
                                </a>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteContractFile(c, idx)}
                                  style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', padding: '2px', opacity: 0.8 }}
                                  title="Dokument löschen"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <span style={{ color: 'var(--text-secondary)', fontStyle: 'italic', fontSize: '12px' }}>Keines</span>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <label 
                          className="btn btn-secondary" 
                          style={{ padding: '6px 12px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer', margin: 0 }}
                          title="Dokument zu diesem Vertrag hochladen"
                        >
                          <Upload size={14} /> Upload
                          <input 
                            type="file" 
                            accept="application/pdf,image/*,.doc,.docx"
                            multiple
                            style={{ display: 'none' }}
                            onChange={(e) => handleDirectContractFileUpload(c, e)} 
                          />
                        </label>
                        <button 
                          className="btn btn-secondary" 
                          onClick={() => handleGenerateInvoice(c)}
                          style={{ padding: '6px 12px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--success)' }}
                          title="Rechnung aus Vertrag generieren"
                        >
                          <FileText size={14} /> Rechnung
                        </button>
                        <button 
                          className="btn btn-secondary" 
                          onClick={() => handlePrintContract(c)} 
                          style={{ padding: '6px 12px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                        >
                          <Printer size={14} /> Drucken
                        </button>
                        <button className="btn btn-secondary" onClick={() => handleEditClick(c)} style={{ padding: '6px 12px', fontSize: '12px' }}>Bearbeiten</button>
                        <button 
                          style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', opacity: 0.7 }}
                          onClick={() => handleDeleteContract(c.id)}
                          title="Vertrag löschen"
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
          paddingTop: '60px', paddingBottom: '60px', overflowY: 'auto', zIndex: 100000
        }}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: (contractType === 'Mietvertrag' || contractType === 'Leasing') ? '920px' : '520px', position: 'relative', transition: 'max-width 0.3s ease' }}>
            <button 
              onClick={() => setIsModalOpen(false)}
              style={{ position: 'absolute', right: '20px', top: '20px', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}
            >
              <X size={20} />
            </button>
            <h2 style={{ marginBottom: '24px' }}>{editingContract ? 'Vertrag bearbeiten' : 'Neuen Vertrag erfassen'}</h2>
            
            <form onSubmit={handleSubmit}>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px', borderBottom: '1px solid var(--border-color)', paddingBottom: '16px' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Vertrags-Typ</label>
                  <select 
                    className="form-control" 
                    value={contractType} 
                    onChange={e => setContractType(e.target.value)}
                    style={{ border: '1px solid var(--accent-secondary)' }}
                  >
                    <option value="Kaufvertrag">Gewerblicher Kaufvertrag (B2B) / Verbindliche Bestellung</option>
                    <option value="Ratenkaufvertrag">Ratenkaufvertrag</option>
                    <option value="Mietvertrag">Mietvertrag</option>
                    <option value="Leasing">Leasing</option>
                  </select>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Vertragspartner (Kunde)*</label>
                  <select 
                    className="form-control" 
                    value={selectedCustomerId} 
                    onChange={e => handleCustomerChange(e.target.value)}
                    required
                  >
                    <option value="">-- Partner wählen --</option>
                    {customers.filter(cust => cust.contact_person.toLowerCase() !== 'unbekannt').map(cust => (
                      <option key={cust.id} value={cust.id}>
                        {cust.company_name ? `${cust.company_name} (${cust.contact_person})` : cust.contact_person}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {(contractType === 'Kaufvertrag' || contractType === 'Ratenkaufvertrag') ? (
                /* ================= KAUFVERTRAG FORM ================= */
                <div>
                  {/* Title field removed, auto-generated on submit */}

                  <div className="form-group">
                    <label>Vertragsnummer*</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      value={contractNumber} 
                      onChange={e => setContractNumber(e.target.value)} 
                      required 
                    />
                  </div>

                  <div className="form-group">
                    <label>Gerät (CRM-Produktliste)*</label>
                    <select className="form-control" value={selectedProductId} onChange={e => handleProductChange(e.target.value)} required>
                      <option value="">-- Produkt wählen --</option>
                      {products.map(p => (
                        <option key={p.id} value={p.id}>{p.name} (SKU: {p.sku})</option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Zubehör, Handstücke, kostenlose Zugaben</label>
                    <textarea 
                      className="form-control" 
                      value={zubehoerText} 
                      onChange={e => setZubehoerText(e.target.value)} 
                      placeholder="z.B. 1x Handstück extra, Schutzbrillen..."
                      rows={2}
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                    <div className="form-group">
                      <label>Seriennummer</label>
                      <input 
                        type="text" 
                        className="form-control" 
                        value={serialNumber} 
                        onChange={e => setSerialNumber(e.target.value)} 
                        placeholder="S/N..." 
                      />
                    </div>
                    <div className="form-group">
                      <label>Garantiezeit</label>
                      <input 
                        type="text" 
                        className="form-control" 
                        value={warranty} 
                        onChange={e => setWarranty(e.target.value)} 
                        placeholder="z.B. 24 Monate (oder 2 Jahre)" 
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label>Datum der Vertragserstellung*</label>
                    <input 
                      type="date" 
                      className="form-control" 
                      value={startDate} 
                      onChange={e => setStartDate(e.target.value)} 
                      required 
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                    <div className="form-group">
                      <label>Kaufpreis (Gesamtwert €)*</label>
                      <input 
                        type="number" 
                        step="0.01" 
                        className="form-control" 
                        value={amount} 
                        onChange={e => {
                          const val = e.target.value;
                          setAmount(val);
                          if (contractType === 'Kaufvertrag' && kaufvertragPaymentMode === 'anzahlung_restzahlung') {
                            const tot = parseFloat(val) || 0;
                            const pct = parseFloat(kaufvertragDownPaymentPercent) || 0;
                            if (tot > 0 && pct > 0) {
                              setDownPayment(((tot * pct) / 100).toFixed(2));
                            }
                          }
                        }} 
                        required 
                      />
                    </div>
                    <div className="form-group">
                      <label>Status*</label>
                      <select 
                        className="form-control" 
                        value={status} 
                        onChange={e => setStatus(e.target.value)}
                        required
                      >
                        <option value="Entwurf">Entwurf</option>
                        <option value="Aktiv">Aktiv</option>
                        <option value="Abgeschlossen">Abgeschlossen</option>
                        <option value="Gekündigt">Gekündigt</option>
                        <option value="Abgelaufen">Abgelaufen</option>
                      </select>
                    </div>
                  </div>

                  {contractType === 'Kaufvertrag' && (
                    <div style={{ 
                      marginTop: '16px', 
                      marginBottom: '16px', 
                      padding: '16px', 
                      background: 'rgba(255, 255, 255, 0.03)', 
                      borderRadius: '8px', 
                      border: '1px solid var(--border-color)' 
                    }}>
                      <label style={{ fontWeight: 600, display: 'block', marginBottom: '10px' }}>Zahlungsmodalität</label>
                      <div style={{ display: 'flex', gap: '24px', marginBottom: '14px' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                          <input 
                            type="radio" 
                            name="kaufvertragPaymentMode" 
                            checked={kaufvertragPaymentMode === 'vorkasse'} 
                            onChange={() => {
                              setKaufvertragPaymentMode('vorkasse');
                              setDownPayment('');
                            }}
                          />
                          <span>100% Vorkasse</span>
                        </label>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                          <input 
                            type="radio" 
                            name="kaufvertragPaymentMode" 
                            checked={kaufvertragPaymentMode === 'anzahlung_restzahlung'} 
                            onChange={() => {
                              setKaufvertragPaymentMode('anzahlung_restzahlung');
                              const tot = parseFloat(amount) || 0;
                              const pct = parseFloat(kaufvertragDownPaymentPercent) || 30;
                              if (tot > 0) {
                                setDownPayment((tot * pct / 100).toFixed(2));
                              }
                            }}
                          />
                          <span>Anzahlung &amp; Restzahlung vor Lieferung</span>
                        </label>
                      </div>

                      {kaufvertragPaymentMode === 'anzahlung_restzahlung' && (
                        <div>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                            <div className="form-group" style={{ marginBottom: '8px' }}>
                              <label>Anzahlung in Prozent (%)</label>
                              <div style={{ position: 'relative' }}>
                                <input 
                                  type="number" 
                                  min="0" 
                                  max="100" 
                                  step="0.1" 
                                  className="form-control" 
                                  value={kaufvertragDownPaymentPercent} 
                                  onChange={e => handleKaufvertragPercentChange(e.target.value)}
                                  placeholder="z.B. 30"
                                />
                                <span style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }}>%</span>
                              </div>
                            </div>
                            <div className="form-group" style={{ marginBottom: '8px' }}>
                              <label>Anzahlung als Betrag (€)</label>
                              <div style={{ position: 'relative' }}>
                                <input 
                                  type="number" 
                                  min="0" 
                                  step="0.01" 
                                  className="form-control" 
                                  value={downPayment} 
                                  onChange={e => handleKaufvertragAmountChange(e.target.value)}
                                  placeholder="0.00"
                                  required={kaufvertragPaymentMode === 'anzahlung_restzahlung'}
                                />
                                <span style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }}>€</span>
                              </div>
                            </div>
                          </div>

                          {(() => {
                            const tot = parseFloat(amount) || 0;
                            const down = parseFloat(downPayment) || 0;
                            const rest = Math.max(0, tot - down);
                            const downPct = tot > 0 ? (down / tot * 100) : 0;
                            const restPct = Math.max(0, 100 - downPct);
                            return (
                              <div style={{ 
                                marginTop: '10px', 
                                padding: '10px 14px', 
                                background: 'rgba(59, 130, 246, 0.08)', 
                                borderLeft: '3px solid var(--accent-primary)', 
                                borderRadius: '4px',
                                fontSize: '13px' 
                              }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', flexWrap: 'wrap', gap: '8px' }}>
                                  <span><strong>Anzahlung (sofort):</strong> {down.toLocaleString('de-DE', {minimumFractionDigits: 2, maximumFractionDigits: 2})} € ({downPct.toFixed(1)}%)</span>
                                  <span><strong>Restzahlung (vor Lieferung):</strong> {rest.toLocaleString('de-DE', {minimumFractionDigits: 2, maximumFractionDigits: 2})} € ({restPct.toFixed(1)}%)</span>
                                </div>
                                <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                                  Gesamtsumme: {tot.toLocaleString('de-DE', {minimumFractionDigits: 2, maximumFractionDigits: 2})} € netto &bull; Auslieferung erfolgt erst nach vollständigem Zahlungseingang der Restzahlung.
                                </div>
                              </div>
                            );
                          })()}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="form-group" style={{ marginTop: '16px' }}>
                    <label>Liefertermin (Tage nach Zahlungseingang)</label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <input
                        id="contract-delivery-days"
                        type="number"
                        min="0"
                        className="form-control"
                        style={{ maxWidth: '140px' }}
                        value={deliveryDays}
                        onChange={e => setDeliveryDays(e.target.value)}
                        placeholder="z.B. 14"
                      />
                      <span style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>Tage nach Zahlungseingang</span>
                    </div>
                  </div>

                  {contractType === 'Ratenkaufvertrag' && (
                    <>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginTop: '16px' }}>
                        <div className="form-group">
                          <label>Laufzeit in Monaten*</label>
                          <input 
                            type="number" 
                            min="1"
                            className="form-control" 
                            value={installmentDuration} 
                            onChange={e => setInstallmentDuration(e.target.value)} 
                            required 
                          />
                        </div>
                        <div className="form-group">
                          <label>Anzahlung (€)*</label>
                          <input 
                            type="number" 
                            step="0.01" 
                            className="form-control" 
                            value={downPayment} 
                            onChange={e => setDownPayment(e.target.value)} 
                            required 
                          />
                        </div>
                      </div>

                      <h3 style={{ fontSize: '15px', color: 'var(--accent-primary)', borderBottom: '1px solid var(--border-color)', paddingBottom: '6px', marginBottom: '12px', marginTop: '20px' }}>Angaben zum Bürgen</h3>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                        <div className="form-group">
                          <label>Name (Bürge)</label>
                          <input type="text" className="form-control" value={guarantorLastName} onChange={e => setGuarantorLastName(e.target.value)} />
                        </div>
                        <div className="form-group">
                          <label>Vorname (Bürge)</label>
                          <input type="text" className="form-control" value={guarantorFirstName} onChange={e => setGuarantorFirstName(e.target.value)} />
                        </div>
                      </div>
                      <div className="form-group">
                        <label>Geburtsdatum (Bürge)</label>
                        <input type="text" className="form-control" value={guarantorDob} onChange={e => setGuarantorDob(e.target.value)} placeholder="TT.MM.JJJJ" />
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '12px' }}>
                        <div className="form-group">
                          <label>Straße (Bürge)</label>
                          <input type="text" className="form-control" value={guarantorStreet} onChange={e => setGuarantorStreet(e.target.value)} />
                        </div>
                        <div className="form-group">
                          <label>PLZ / Ort (Bürge)</label>
                          <input type="text" className="form-control" value={guarantorZipOrt} onChange={e => setGuarantorZipOrt(e.target.value)} />
                        </div>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                        <div className="form-group">
                          <label>Telefon (Bürge)</label>
                          <input type="text" className="form-control" value={guarantorPhone} onChange={e => setGuarantorPhone(e.target.value)} />
                        </div>
                        <div className="form-group">
                          <label>E-Mail (Bürge)</label>
                          <input type="email" className="form-control" value={guarantorEmail} onChange={e => setGuarantorEmail(e.target.value)} />
                        </div>
                      </div>
                    </>
                  )}

                  {/* Additional Products Section */}
                  <div style={{ marginTop: '20px', borderTop: '1px solid var(--border-color)', paddingTop: '20px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                      <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 600 }}>Weitere Produkte / Zubehör</h4>
                      <button 
                        type="button" 
                        className="btn btn-secondary" 
                        onClick={addAdditionalProduct}
                        style={{ padding: '4px 10px', fontSize: '12px' }}
                      >
                        + Produkt hinzufügen
                      </button>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                       {additionalProducts.map((ap, index) => (
                        <div key={index} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1.2fr auto', gap: '8px', alignItems: 'center' }}>
                          <div>
                            <select 
                              className="form-control" 
                              value={ap.productId} 
                              onChange={e => updateAdditionalProduct(index, 'productId', e.target.value)}
                              required
                            >
                              <option value="">-- Produkt wählen --</option>
                              {products.map(p => (
                                <option key={p.id} value={p.id}>{p.name} (SKU: {p.sku})</option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <input 
                              type="number" 
                              min="1" 
                              className="form-control" 
                              placeholder="Menge" 
                              value={ap.quantity} 
                              onChange={e => updateAdditionalProduct(index, 'quantity', parseInt(e.target.value) || 1)}
                              required
                            />
                          </div>
                          <div>
                            <input 
                              type="number" 
                              step="0.01" 
                              className="form-control" 
                              placeholder="Preis €" 
                              value={ap.price || 0} 
                              onChange={e => updateAdditionalProduct(index, 'price', parseFloat(e.target.value) || 0)}
                              disabled={ap.isGift}
                            />
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <input 
                              type="checkbox" 
                              id={`gift-chk-${index}`}
                              checked={ap.isGift || false} 
                              onChange={e => {
                                updateAdditionalProduct(index, 'isGift', e.target.checked);
                              }}
                              style={{ cursor: 'pointer' }}
                            />
                            <label htmlFor={`gift-chk-${index}`} style={{ fontSize: '12px', margin: 0, cursor: 'pointer', userSelect: 'none', whiteSpace: 'nowrap' }}>Geschenk</label>
                          </div>
                          <div>
                            <button 
                              type="button" 
                              style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', padding: '4px' }} 
                              onClick={() => removeAdditionalProduct(index)}
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>
                      ))}
                      {additionalProducts.length === 0 && (
                        <div style={{ fontSize: '12px', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                          Keine zusätzlichen Produkte hinzugefügt.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                /* ================= MIETVERTRAG FORM ================= */
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px' }}>
                  
                  {/* Left Column: Stammdaten, Kundendaten, Device details */}
                  <div>
                    <h3 style={{ fontSize: '15px', color: 'var(--accent-primary)', borderBottom: '1px solid var(--border-color)', paddingBottom: '6px', marginBottom: '12px' }}>1. Vertrags-Stammdaten</h3>
                    
                    {/* Title field removed, auto-generated on submit */}

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <div className="form-group">
                        <label>Vertragsnummer*</label>
                        <input type="text" className="form-control" value={contractNumber} onChange={e => setContractNumber(e.target.value)} required />
                      </div>
                      <div className="form-group">
                        <label>Status*</label>
                        <select className="form-control" value={status} onChange={e => setStatus(e.target.value)} required>
                          <option value="Entwurf">Entwurf</option>
                          <option value="Aktiv">Aktiv</option>
                          <option value="Abgeschlossen">Abgeschlossen</option>
                          <option value="Gekündigt">Gekündigt</option>
                          <option value="Abgelaufen">Abgelaufen</option>
                        </select>
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <div className="form-group">
                        <label>{(contractType === 'Kaufvertrag' || contractType === 'Ratenkaufvertrag') ? 'Datum der Vertragserstellung*' : 'Startdatum*'}</label>
                        <input type="date" className="form-control" value={startDate} onChange={e => setStartDate(e.target.value)} required />
                      </div>
                      {!(contractType === 'Kaufvertrag' || contractType === 'Ratenkaufvertrag') && (
                        <div className="form-group">
                          <label>Enddatum (optional)</label>
                          <input type="date" className="form-control" value={endDate} onChange={e => setEndDate(e.target.value)} />
                        </div>
                      )}
                    </div>

                    <h3 style={{ fontSize: '15px', color: 'var(--accent-primary)', borderBottom: '1px solid var(--border-color)', paddingBottom: '6px', marginBottom: '12px', marginTop: '20px' }}>2. Mietgegenstand &amp; Konditionen</h3>
                    
                    <div className="form-group">
                      <label>Gerät (CRM-Produktliste)*</label>
                      <select className="form-control" value={selectedProductId} onChange={e => handleProductChange(e.target.value)} required>
                        <option value="">-- Produkt wählen --</option>
                        {products.map(p => (
                          <option key={p.id} value={p.id}>{p.name} (SKU: {p.sku})</option>
                        ))}
                      </select>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <div className="form-group">
                        <label>Seriennummer</label>
                        <input type="text" className="form-control" value={serialNumber} onChange={e => setSerialNumber(e.target.value)} placeholder="S/N..." />
                      </div>
                      <div className="form-group">
                        <label>Garantiezeit</label>
                        <input type="text" className="form-control" value={warranty} onChange={e => setWarranty(e.target.value)} placeholder="z.B. 24 Monate" />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <div className="form-group">
                        <label>Mietlaufzeit</label>
                        <input type="text" className="form-control" value={rentalDuration} onChange={e => setRentalDuration(e.target.value)} placeholder="z.B. 12 Monate" />
                      </div>
                      <div className="form-group">
                        <label>Inkl. Schüsse</label>
                        <input type="text" className="form-control" value={includedShots} onChange={e => setIncludedShots(e.target.value)} placeholder="z.B. 50.000" />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <div className="form-group">
                        <label>Mietzins mtl. (exkl. MwSt)*</label>
                        <input type="number" step="0.01" className="form-control" value={monthlyRent} onChange={e => setMonthlyRent(e.target.value)} required />
                      </div>
                      <div className="form-group">
                        <label>Mietkaution einmalig</label>
                        <input type="number" step="0.01" className="form-control" value={deposit} onChange={e => setDeposit(e.target.value)} />
                      </div>
                    </div>

                    {/* Additional Products Section */}
                    <div style={{ marginTop: '20px', borderTop: '1px solid var(--border-color)', paddingTop: '20px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                        <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 600 }}>Weitere Produkte / Zubehör</h4>
                        <button 
                          type="button" 
                          className="btn btn-secondary" 
                          onClick={addAdditionalProduct}
                          style={{ padding: '4px 10px', fontSize: '12px' }}
                        >
                          + Produkt hinzufügen
                        </button>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {additionalProducts.map((ap, index) => (
                          <div key={index} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr auto', gap: '8px', alignItems: 'center' }}>
                            <div>
                              <select 
                                className="form-control" 
                                value={ap.productId} 
                                onChange={e => updateAdditionalProduct(index, 'productId', e.target.value)}
                                required
                              >
                                <option value="">-- Produkt wählen --</option>
                                {products.map(p => (
                                  <option key={p.id} value={p.id}>{p.name} (SKU: {p.sku})</option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <input 
                                type="number" 
                                min="1" 
                                className="form-control" 
                                placeholder="Menge" 
                                value={ap.quantity} 
                                onChange={e => updateAdditionalProduct(index, 'quantity', parseInt(e.target.value) || 1)}
                                required
                              />
                            </div>
                            <div>
                              <input 
                                type="text" 
                                className="form-control" 
                                placeholder="Seriennummer" 
                                value={ap.serialNumber || ''} 
                                onChange={e => updateAdditionalProduct(index, 'serialNumber', e.target.value)}
                              />
                            </div>
                            <div>
                              <input 
                                type="number" 
                                step="0.01" 
                                className="form-control" 
                                placeholder="Preis €" 
                                value={ap.price || 0} 
                                onChange={e => updateAdditionalProduct(index, 'price', parseFloat(e.target.value) || 0)}
                              />
                            </div>
                            <div>
                              <button 
                                type="button" 
                                style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', padding: '4px' }} 
                                onClick={() => removeAdditionalProduct(index)}
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </div>
                        ))}
                        {additionalProducts.length === 0 && (
                          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                            Keine zusätzlichen Produkte hinzugefügt.
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Gewerbe details, Bürge details */}
                  <div>
                    <h3 style={{ fontSize: '15px', color: 'var(--accent-primary)', borderBottom: '1px solid var(--border-color)', paddingBottom: '6px', marginBottom: '12px' }}>3. Kundendaten (Gewerbe)</h3>
                    
                    <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px' }}>
                      <div className="form-group">
                        <label>Unternehmen</label>
                        <input type="text" className="form-control" value={companyNameGaws} onChange={e => setCompanyNameGewerbe(e.target.value)} />
                      </div>
                      <div className="form-group">
                        <label>Geburtsdatum</label>
                        <input type="text" className="form-control" value={dobGewerbe} onChange={e => setDobGewerbe(e.target.value)} placeholder="TT.MM.JJJJ" />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <div className="form-group">
                        <label>Name (Nachname)</label>
                        <input type="text" className="form-control" value={lastNameGewerbe} onChange={e => setLastNameGewerbe(e.target.value)} />
                      </div>
                      <div className="form-group">
                        <label>Vorname</label>
                        <input type="text" className="form-control" value={firstNameGewerbe} onChange={e => setFirstNameGewerbe(e.target.value)} />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px' }}>
                      <div className="form-group">
                        <label>Straße</label>
                        <input type="text" className="form-control" value={streetGewerbe} onChange={e => setStreetGewerbe(e.target.value)} />
                      </div>
                      <div className="form-group">
                        <label>PLZ / Ort</label>
                        <input type="text" className="form-control" value={zipOrtGewerbe} onChange={e => setZipOrtGewerbe(e.target.value)} />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <div className="form-group">
                        <label>Telefon</label>
                        <input type="text" className="form-control" value={phoneGewerbe} onChange={e => setPhoneGewerbe(e.target.value)} />
                      </div>
                      <div className="form-group">
                        <label>Mobil</label>
                        <input type="text" className="form-control" value={mobileGewerbe} onChange={e => setMobileGewerbe(e.target.value)} />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px' }}>
                      <div className="form-group">
                        <label>E-Mail</label>
                        <input type="email" className="form-control" value={emailGewerbe} onChange={e => setEmailGewerbe(e.target.value)} />
                      </div>
                      <div className="form-group">
                        <label>Land</label>
                        <input type="text" className="form-control" value={countryGewerbe} onChange={e => setCountryGewerbe(e.target.value)} />
                      </div>
                    </div>

                    <h3 style={{ fontSize: '15px', color: 'var(--accent-primary)', borderBottom: '1px solid var(--border-color)', paddingBottom: '6px', marginBottom: '12px', marginTop: '20px' }}>4. Angaben zum Bürgen</h3>
                    
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <div className="form-group">
                        <label>Name (Bürge)</label>
                        <input type="text" className="form-control" value={guarantorLastName} onChange={e => setGuarantorLastName(e.target.value)} />
                      </div>
                      <div className="form-group">
                        <label>Vorname (Bürge)</label>
                        <input type="text" className="form-control" value={guarantorFirstName} onChange={e => setGuarantorFirstName(e.target.value)} />
                      </div>
                    </div>

                    <div className="form-group">
                      <label>Geburtsdatum (Bürge)</label>
                      <input type="text" className="form-control" value={guarantorDob} onChange={e => setGuarantorDob(e.target.value)} placeholder="TT.MM.JJJJ" />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '2fr 1.5fr', gap: '12px' }}>
                      <div className="form-group">
                        <label>Straße (Bürge)</label>
                        <input type="text" className="form-control" value={guarantorStreet} onChange={e => setGuarantorStreet(e.target.value)} />
                      </div>
                      <div className="form-group">
                        <label>PLZ / Ort (Bürge)</label>
                        <input type="text" className="form-control" value={guarantorZipOrt} onChange={e => setGuarantorZipOrt(e.target.value)} />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <div className="form-group">
                        <label>Telefon (Bürge)</label>
                        <input type="text" className="form-control" value={guarantorPhone} onChange={e => setGuarantorPhone(e.target.value)} />
                      </div>
                      <div className="form-group">
                        <label>E-Mail (Bürge)</label>
                        <input type="email" className="form-control" value={guarantorEmail} onChange={e => setGuarantorEmail(e.target.value)} />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="form-group" style={{ marginTop: '20px', borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
                <label>Dokumenten-Upload (PDF, Bilder, DOCX)</label>
                <input 
                  type="file" 
                  accept="application/pdf,image/*,.doc,.docx"
                  className="form-control" 
                  multiple
                  onChange={handleFileUpload} 
                  disabled={uploadingFile}
                  style={{ padding: '6px', fontSize: '12px' }}
                />
                {uploadingFile && <p style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '4px' }}>Lade hoch...</p>}
                {filePath && (
                  <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {filePath.split(',').filter(Boolean).map((path, idx) => {
                      const fileName = path.split('/').pop() || `Dokument ${idx + 1}`;
                      return (
                        <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <a href={`${path}`} target="_blank" rel="noopener noreferrer" style={{ fontSize: '11px', color: 'var(--accent-primary)', textDecoration: 'none' }}>
                            {fileName} <ExternalLink size={10} />
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              const remaining = filePath.split(',').filter((_, i) => i !== idx).join(',') || null;
                              setFilePath(remaining);
                            }}
                            style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', padding: '2px', opacity: 0.8 }}
                            title="Aus Auswahl entfernen"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {(contractType === 'Kaufvertrag' || contractType === 'Ratenkaufvertrag') && (
                <div className="form-group">
                  <label>Notizen / Vereinbarungen</label>
                  <textarea 
                    className="form-control" 
                    rows={3} 
                    value={notes} 
                    onChange={e => setNotes(e.target.value)} 
                    placeholder="Zahlungsbedingungen, Sonderregelungen..."
                    style={{ resize: 'none' }}
                  />
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsModalOpen(false)}>Abbrechen</button>
                <button type="submit" className="btn btn-primary">{editingContract ? 'Speichern' : 'Vertrag anlegen'}</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default Contracts;
