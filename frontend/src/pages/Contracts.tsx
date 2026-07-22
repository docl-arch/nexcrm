import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { Plus, Search, FileText, X, Trash2, Calendar, DollarSign, Upload, ArrowUp, ArrowDown, ExternalLink, Printer } from 'lucide-react';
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
  city?: string | null;
  phone?: string | null;
  email?: string | null;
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

  const [guarantorLastName, setGuarantorLastName] = useState('');
  const [guarantorFirstName, setGuarantorFirstName] = useState('');
  const [guarantorDob, setGuarantorDob] = useState('');
  const [guarantorStreet, setGuarantorStreet] = useState('');
  const [guarantorZipOrt, setGuarantorZipOrt] = useState('');
  const [guarantorPhone, setGuarantorPhone] = useState('');
  const [guarantorEmail, setGuarantorEmail] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [additionalProducts, setAdditionalProducts] = useState<{ productId: string; quantity: number; serialNumber?: string; price?: number; isGift?: boolean }[]>([]);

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
        axios.get('http://localhost:3001/api/contracts'),
        axios.get('http://localhost:3001/api/customers'),
        axios.get('http://localhost:3001/api/products'),
        axios.get('http://localhost:3001/api/settings')
      ]);
      setContracts(contractsRes.data);
      setCustomers(customersRes.data);
      setProducts(productsRes.data);

      const s = settingsRes.data || {};
      setContractTermsMietvertrag(s.contract_terms_mietvertrag || '');
      setContractTermsBuergschaft(s.contract_terms_buergschaft || '');
      setContractTermsFooter(s.contract_terms_footer || '');
      setContractTermsKaufvertrag(s.contract_terms_kaufvertrag || '');
      setContractTermsDeclaration(s.contract_terms_declaration || '');
      setContractTermsKaufvertragAgb(s.contract_terms_kaufvertrag_agb || '');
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
    if (prod && contractType === 'Kaufvertrag') {
      setAmount(prod.price.toString());
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('entity_type', 'contract');

    setUploadingFile(true);
    try {
      const response = await axios.post('http://localhost:3001/api/uploads', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setFilePath(response.data.file_path);
    } catch (error) {
      console.error('Error uploading contract file', error);
      alert('Fehler beim Hochladen des Vertrag-Dokuments.');
    } finally {
      setUploadingFile(false);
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
    setAdditionalProducts(c.additional_products ? JSON.parse(c.additional_products) : []);

    setIsModalOpen(true);
  };

  const handlePrintContract = (c: Contract) => {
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
  };

  const handleDeleteContract = async (id: string) => {
    if (!confirm('Möchten Sie diesen Vertrag wirklich löschen?')) return;
    try {
      await axios.delete(`http://localhost:3001/api/contracts/${id}`);
      fetchData();
    } catch (error) {
      console.error('Error deleting contract', error);
      alert('Fehler beim Löschen des Vertrags.');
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
      additional_products: additionalProducts.length > 0 ? JSON.stringify(additionalProducts) : null
    };

    if (contractType === 'Mietvertrag' || contractType === 'Leasing') {
      payload.salutation_kundendaten = salutationKundendaten;
      payload.first_name_kundendaten = firstNameKundendaten;
      payload.street_kundendaten = streetKundendaten;
      payload.zip_kundendaten = zipKundendaten;
      payload.city_kundendaten = cityKundendaten;
      
      payload.serial_number = serialNumber;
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

    try {
      if (editingContract) {
        await axios.put(`http://localhost:3001/api/contracts/${editingContract.id}`, payload);
      } else {
        await axios.post('http://localhost:3001/api/contracts', payload);
      }
      setIsModalOpen(false);
      fetchData();
    } catch (error: any) {
      console.error('Error saving contract', error);
      alert(error.response?.data?.error || 'Fehler beim Speichern des Vertrags.');
    }
  };

  const filteredContracts = contracts.filter(c => {
    const query = searchQuery.toLowerCase();
    return (
      c.title.toLowerCase().includes(query) ||
      c.contract_number.toLowerCase().includes(query) ||
      (c.customer?.company_name && c.customer.company_name.toLowerCase().includes(query)) ||
      (c.customer?.contact_person && c.customer.contact_person.toLowerCase().includes(query))
    );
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
        <div style={{ display: 'flex', gap: '16px', marginBottom: '24px' }}>
          <div style={{ position: 'relative', flex: 1, maxWidth: '400px' }}>
            <Search size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
            <input 
              type="text" 
              className="form-control" 
              placeholder="Verträge suchen..." 
              style={{ paddingLeft: '44px' }} 
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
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
                <th>Typ</th>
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
                <tr><td colSpan={10} style={{ textAlign: 'center' }}>Lade Verträge...</td></tr>
              ) : sortedData.length === 0 ? (
                <tr><td colSpan={10} style={{ textAlign: 'center' }}>Keine Verträge gefunden.</td></tr>
              ) : (
                sortedData.map(c => (
                  <tr key={c.id}>
                    <td><strong>{c.contract_number}</strong></td>
                    <td style={{ fontWeight: 500 }}>
                      <div>{c.title}</div>
                      {c.product && (
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                          Gerät: {c.product.name} {c.serial_number && `(S/N: ${c.serial_number})`}
                        </div>
                      )}
                    </td>
                    <td>
                      <div>{c.customer?.company_name || c.customer?.contact_person}</div>
                      {c.customer?.company_name && <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{c.customer.contact_person}</div>}
                    </td>
                    <td>
                      <span style={{ fontSize: '12px', fontWeight: 600, color: (c.contract_type === 'Mietvertrag' || c.contract_type === 'Leasing') ? 'var(--accent-secondary)' : 'var(--text-secondary)' }}>
                        {c.contract_type === 'Kaufvertrag' ? 'Gewerblicher Kaufvertrag (B2B) / Verbindliche Bestellung' : c.contract_type}
                      </span>
                    </td>
                    <td>{new Date(c.start_date).toLocaleDateString('de-DE')}</td>
                    <td>{c.end_date ? new Date(c.end_date).toLocaleDateString('de-DE') : (c.contract_type === 'Mietvertrag' || c.contract_type === 'Leasing') ? 'Unbefristet' : 'Unbegrenzt'}</td>
                    <td style={{ fontWeight: 600, color: 'var(--accent-primary)' }}>
                      €{c.amount.toFixed(2)} {(c.contract_type === 'Mietvertrag' || c.contract_type === 'Leasing') && '/ Mon.'}
                    </td>
                    <td>
                      <span className="badge" style={{
                        background: c.status === 'Aktiv' ? 'rgba(16, 185, 129, 0.15)' :
                                    c.status === 'Entwurf' ? 'rgba(255, 255, 255, 0.08)' :
                                    c.status === 'Gekündigt' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                        color: c.status === 'Aktiv' ? 'var(--success)' :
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
                        <a 
                          href={`http://localhost:3001${c.file_path}`} 
                          target="_blank" 
                          rel="noreferrer"
                          className="badge"
                          style={{ background: 'rgba(59, 130, 246, 0.15)', color: 'var(--accent-primary)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                        >
                          PDF <ExternalLink size={10} />
                        </a>
                      ) : (
                        <span style={{ color: 'var(--text-secondary)', fontStyle: 'italic', fontSize: '12px' }}>Keines</span>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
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

              {contractType === 'Kaufvertrag' ? (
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

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                    <div className="form-group">
                      <label>Startdatum*</label>
                      <input 
                        type="date" 
                        className="form-control" 
                        value={startDate} 
                        onChange={e => setStartDate(e.target.value)} 
                        required 
                      />
                    </div>
                    <div className="form-group">
                      <label>Enddatum (optional)</label>
                      <input 
                        type="date" 
                        className="form-control" 
                        value={endDate} 
                        onChange={e => setEndDate(e.target.value)} 
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                    <div className="form-group">
                      <label>Kaufpreis (Gesamtwert €)*</label>
                      <input 
                        type="number" 
                        step="0.01" 
                        className="form-control" 
                        value={amount} 
                        onChange={e => setAmount(e.target.value)} 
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
                        <option value="Gekündigt">Gekündigt</option>
                        <option value="Abgelaufen">Abgelaufen</option>
                      </select>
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
                          <option value="Gekündigt">Gekündigt</option>
                          <option value="Abgelaufen">Abgelaufen</option>
                        </select>
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <div className="form-group">
                        <label>Startdatum*</label>
                        <input type="date" className="form-control" value={startDate} onChange={e => setStartDate(e.target.value)} required />
                      </div>
                      <div className="form-group">
                        <label>Enddatum (optional)</label>
                        <input type="date" className="form-control" value={endDate} onChange={e => setEndDate(e.target.value)} />
                      </div>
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
                        <label>Garantie</label>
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
                <label>Dokumenten-Upload (PDF)</label>
                <input 
                  type="file" 
                  accept="application/pdf"
                  className="form-control" 
                  onChange={handleFileUpload} 
                  disabled={uploadingFile}
                  style={{ padding: '6px', fontSize: '12px' }}
                />
                {uploadingFile && <p style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '4px' }}>Lade hoch...</p>}
                {filePath && <a href={`http://localhost:3001${filePath}`} target="_blank" rel="noopener noreferrer" style={{ fontSize: '11px', color: 'var(--accent-primary)', display: 'block', marginTop: '4px' }}>Hochgeladenes Dokument ansehen</a>}
              </div>

              {contractType === 'Kaufvertrag' && (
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
