import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { Plus, Search, FileText, FileCheck, Edit, X, Trash2, Calendar, DollarSign, Upload, ArrowUp, ArrowDown, ExternalLink, Printer, Filter, BarChart3, UserCheck } from 'lucide-react';
import { useTableSort } from '../hooks/useTableSort';
import { openContractPrintWindow } from '../utils/contractPrintRenderer';
import { DropZone } from '../components/DropZone';
import { ContractGiftsEditor } from '../components/ContractGiftsEditor';
import { type ContractGiftSlot, createEmptyGiftSlots, parseContractGifts, getActiveGiftTexts, escapeGiftHtml } from '../utils/contractGifts';

interface User {
  id: string;
  name: string;
  email?: string;
}

interface Customer {
  id: string;
  company_name: string | null;
  contact_person: string;
  type: string;
  salutation?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  address?: string | null;
  street?: string | null;
  zip?: string | null;
  zip_code?: string | null;
  city?: string | null;
  phone?: string | null;
  mobile?: string | null;
  email?: string | null;
  customer_number?: string | null;
  country_code?: string | null;
  createdAt?: string;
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
  assigned_user_id?: string | null;
  assigned_user?: User | null;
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
  device_condition?: string | null;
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
  quantity?: number | null;
  monthly_rent?: number | null;
  deposit?: number | null;
  guarantor_last_name?: string | null;
  guarantor_first_name?: string | null;
  guarantor_dob?: string | null;
  guarantor_street?: string | null;
  guarantor_zip_ort?: string | null;
  guarantor_phone?: string | null;
  guarantor_email?: string | null;
  additional_products?: string | null;
  zubehoer_text?: string | null;
  gifts_json?: string | null;
  installment_duration?: number | null;
  down_payment?: number | null;
  template_snapshot?: string | null;
  is_finalized?: boolean;
}

const Contracts = () => {
  const navigate = useNavigate();
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [users, setUsers] = useState<User[]>([]);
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
  const [assignedUserId, setAssignedUserId] = useState('');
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
  const [quantity, setQuantity] = useState('1');
  const [serialNumber, setSerialNumber] = useState('');
  const [warranty, setWarranty] = useState('');
  const [deviceCondition, setDeviceCondition] = useState('neu / unbenutzt');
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
  const [selectedUserFilter, setSelectedUserFilter] = useState('alle');
  const [activeTab, setActiveTab] = useState<'contracts' | 'report'>('contracts');
  const [reportMonth, setReportMonth] = useState<string>(String(new Date().getMonth() + 1));
  const [reportYear, setReportYear] = useState<number>(new Date().getFullYear());
  const [reportUserFilter, setReportUserFilter] = useState<string>('alle');
  const [reportTypeFilter, setReportTypeFilter] = useState<string>('alle');
  const [zubehoerText, setZubehoerText] = useState('');
  const [giftSlots, setGiftSlots] = useState<ContractGiftSlot[]>(createEmptyGiftSlots());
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
      const [contractsRes, customersRes, productsRes, settingsRes, usersRes] = await Promise.all([
        axios.get('/api/contracts'),
        axios.get('/api/customers'),
        axios.get('/api/products'),
        axios.get('/api/settings'),
        axios.get('/api/users').catch(() => ({ data: [] }))
      ]);
      setContracts(contractsRes.data);
      setCustomers(customersRes.data);
      const sortedProds = (productsRes.data || []).sort((a: any, b: any) => (a.name || '').localeCompare(b.name || '', 'de', { sensitivity: 'base' }));
      setProducts(sortedProds);
      setUsers(usersRes.data || []);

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

      const custName = customer.company_name || customer.last_name || customer.contact_person || '';
      setTitle(`${contractType} - ${contractNumber} ${custName}`.trim());
    }
  };

  const handleProductChange = (productId: string) => {
    setSelectedProductId(productId);
    if (!productId) return;
    const prod = products.find(p => p.id === productId);
    if (prod && (contractType === 'Kaufvertrag' || contractType === 'Ratenkaufvertrag')) {
      const q = parseInt(quantity) || 1;
      const newTotal = (prod.price * q).toFixed(2);
      setAmount(newTotal);
      if (contractType === 'Kaufvertrag' && kaufvertragPaymentMode === 'anzahlung_restzahlung') {
        const pct = parseFloat(kaufvertragDownPaymentPercent) || 0;
        if (pct > 0) {
          setDownPayment(((parseFloat(newTotal) * pct) / 100).toFixed(2));
        }
      }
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

  const processFilesUpload = async (files: File[]) => {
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

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    processFilesUpload(files);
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

  const processDirectContractFileUpload = async (contract: Contract, files: File[]) => {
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

  const handleDirectContractFileUpload = async (contract: Contract, e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    processDirectContractFileUpload(contract, files);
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
    setAssignedUserId('');
    setFilePath(null);
    setNotes('');

    // Reset Rental details
    setSalutationKundendaten('');
    setFirstNameKundendaten('');
    setStreetKundendaten('');
    setZipKundendaten('');
    setCityKundendaten('');

    setSelectedProductId('');
    setQuantity('1');
    setSerialNumber('');
    setWarranty('');
    setDeviceCondition('neu / unbenutzt');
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
    setGiftSlots(createEmptyGiftSlots());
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
    const resolvedType = c.contract_type || 'Kaufvertrag';
    setContractType(resolvedType);
    let loadedTitle = c.title || '';
    if (/^(?:Kaufvertrag|Ratenkaufvertrag|Mietvertrag|Leasing)/i.test(loadedTitle)) {
      const cust = customers.find(cu => cu.id === c.customer_id);
      const custName = cust ? (cust.company_name || cust.last_name || cust.contact_person || '') : '';
      loadedTitle = `${resolvedType} - ${c.contract_number} ${custName}`.trim();
    }
    setTitle(loadedTitle);
    setContractNumber(c.contract_number);
    setSelectedCustomerId(c.customer_id);
    setStartDate(new Date(c.start_date).toISOString().split('T')[0]);
    setEndDate(c.end_date ? new Date(c.end_date).toISOString().split('T')[0] : '');
    setAmount(c.amount.toString());
    setStatus(c.status);
    setAssignedUserId(c.assigned_user_id || '');
    setFilePath(c.file_path);
    setNotes(c.notes || '');
    setZubehoerText(c.zubehoer_text || '');
    setGiftSlots(parseContractGifts(c.gifts_json));

    // Set rental fields
    setSalutationKundendaten(c.salutation_kundendaten || '');
    setFirstNameKundendaten(c.first_name_kundendaten || '');
    setStreetKundendaten(c.street_kundendaten || '');
    setZipKundendaten(c.zip_kundendaten || '');
    setCityKundendaten(c.city_kundendaten || '');

    setSelectedProductId(c.product_id || '');
    setQuantity(c.quantity ? c.quantity.toString() : '1');
    setSerialNumber(c.serial_number || '');
    setWarranty(c.warranty || '');
    setDeviceCondition(c.device_condition || 'neu / unbenutzt');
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

    printWindow.document.write(`<!DOCTYPE html><html><head><title>Vertrag wird generiert...</title></head><body style="font-family: sans-serif; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; background: #0f172a; color: #fff;"><h3>Vertrag wird für DIN A4 Druck generiert...</h3></body></html>`);

    let contractModules: any[] = [];
    try {
      const res = await axios.get('/api/contract-modules?contract_type=Ratenkaufvertrag');
      contractModules = res.data || [];
    } catch (e) {
      console.error('Failed to load contract modules for print', e);
    }

    const isModuleActive = (code: string): boolean => {
      const mod = contractModules.find(m => m.code === code);
      if (!mod) return true;
      if (mod.is_active === false || mod.is_active === 0 || mod.is_active === '0' || mod.is_active === 'false') return false;
      return Boolean(mod.is_active);
    };

    const renderAgbClause = (code: string, fallbackTitle: string, fallbackHtml: string): string => {
      if (!isModuleActive(code)) return '';
      const mod = contractModules.find(m => m.code === code);
      if (mod && mod.content) {
        let text = mod.content.trim();
        if (text.startsWith(mod.title)) text = text.substring(mod.title.length).trim();
        text = text.replace(/\[Gerät\]/g, c.product?.name || '')
                   .replace(/\[Kunde_Name\]/g, `${customerFirstName} ${customerLastName}`.trim())
                   .replace(/\[KD\]/g, c.customer?.customer_number || '')
                   .replace(/\[VTR\]/g, c.contract_number)
                   .replace(/\[Datum\]/g, formattedStartDate);
        const paragraphs = text.includes('<p>') ? text : text.split('\n\n').filter(Boolean).map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
        return `<h3>${mod.title || fallbackTitle}</h3>\n${paragraphs}`;
      }
      return `<h3>${fallbackTitle}</h3>\n${fallbackHtml}`;
    };

    const formattedStartDate = new Date(c.start_date).toLocaleDateString('de-DE');
    const formattedEndDate = c.contract_type === 'Kaufvertrag' ? '24 Monate nach Zahlungseingang' : (c.end_date ? new Date(c.end_date).toLocaleDateString('de-DE') : 'unbefristet');
    const formattedCreatedDate = new Date(c.createdAt || new Date()).toLocaleDateString('de-DE');

    const monthlyRentFormatted = c.monthly_rent ? c.monthly_rent.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ',- €' : '_______ €';
    const depositFormatted = c.deposit ? c.deposit.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ',- €' : '_______ €';
    const amountFormatted = c.amount ? c.amount.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ',- €' : '_______ €';

    const customerLastName = (c.last_name_gewerbe || c.customer?.last_name || c.customer?.contact_person || '').trim();
    const customerFirstName = (c.first_name_gewerbe || c.customer?.first_name || '').trim();
    const nameParts = [customerFirstName, customerLastName].filter(Boolean);
    const pdfTitle = [nameParts.length > 0 ? nameParts.join(' ') : (c.company_name_gewerbe || c.customer?.company_name || 'Kunde'), c.contract_number].filter(Boolean).join(' ');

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

    // Geschenkartikel: aktivierte & ausgefüllte 10 Geschenke-Checkboxen + ggf. Freitext / als Geschenk markierte Zusatzprodukte
    const checkboxGifts = getActiveGiftTexts(c.gifts_json);
    const giftItems: string[] = [
      ...checkboxGifts,
      ...(c.zubehoer_text || '')
        .split(/\r?\n/)
        .map(s => s.trim())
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
    const giftLinesHtml = giftItems.length > 0
      ? (giftItems.length > 5
        ? `<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 4px 16px;">${giftItems.map((g, i) => `<div>${i + 1}. <span class="underline-field" style="width: 170px;">${escapeGiftHtml(g)}</span></div>`).join('')}</div>`
        : giftItems.map((g, i) => `${i + 1}. <span class="underline-field" style="width: 300px;">${escapeGiftHtml(g)}</span>`).join('<br>'))
      : '';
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

    const rawWarranty = (c.warranty || '').trim();
    let cleanWarranty = rawWarranty ? rawWarranty.replace(/\s*garantie\s*$/i, '').trim() : '';
    if (cleanWarranty && /^\d+$/.test(cleanWarranty)) {
      cleanWarranty = `${cleanWarranty} Monate`;
    }
    const finalWarranty = cleanWarranty || '24 Monate';
    const isNoWarranty = /^(keine|ohne|0|0\s*monate)/i.test(finalWarranty);

    const warrantyClauseText = isNoWarranty
      ? 'Für das verkaufte Gerät wird keine über die gesetzlichen Mängelrechte hinausgehende zusätzliche Garantie gewährt.'
      : `Sie gewährt für das verkaufte Gerät zusätzlich zu den gesetzlichen Mängelrechten eine Garantie für ${finalWarranty} ab Ablieferung.`;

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
          <title>${pdfTitle || 'Vertrag ' + c.contract_number}</title>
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
                <h1>Kaufvertrag über ${(c.quantity && c.quantity > 1) ? `${c.quantity}x ` : ''}Gerät Modell: <span class="underline-field" style="width:250px;">${c.product?.name || ''}</span></h1>
                <div style="font-size: 11pt; font-weight: 600; margin-bottom: 15px;">Vertragsnr.: <span class="underline-field" style="width:150px;">${c.contract_number}</span></div>
                
                <div style="margin-bottom: 10px;">Der unten genannte Kaufpreis beinhaltet:</div>
                <ul style="margin-top: 5px; margin-bottom: 15px; padding-left: 20px;">
                  <li style="margin-bottom: 5px;">Menge: <span class="underline-field" style="width:80px; font-weight: 600;">${c.quantity || 1} Stück</span></li>
                  <li style="margin-bottom: 5px;">Gerät / Modell: <span class="underline-field" style="width:250px;">${c.product?.name || ''}</span></li>
                  <li style="margin-bottom: 5px;">${isNoWarranty ? 'Keine zusätzliche Garantie' : `${finalWarranty} Garantie`} <span style="font-size: 7pt;">(Die Garantiebedingungen ergeben sich aus unseren AGB)</span></li>
                  <li style="margin-bottom: 5px;">Schulung / Einweisung &middot; Ort und Umfang: <span class="underline-field" style="width:200px;"></span></li>
                </ul>
                
                ${giftItems.length > 0 ? `
                <div style="font-weight: 600; margin-bottom: 5px;">Geschenkartikel:</div>
                <div style="margin-bottom: 15px; padding-left: 20px;">
                  ${giftLinesHtml}
                </div>
                ` : ''}
                
                <div style="font-weight: 600; margin-bottom: 5px;">Bemerkung:</div>
                <div style="font-size: 8pt; margin-bottom: 15px;">
                  ${giftItems.length > 0 ? 'Für mitvereinbarte kostenlose Zugaben gelten die gesetzlichen Mängelrechte. ' : ''}Lieferumfang und<br>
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
              Gesamtpreis brutto: <span class="underline-field" style="width: 80px;">${totalGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span> € 
              (netto: <span class="underline-field" style="width: 80px;">${totalNet.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span> €; 
              USt. <span class="underline-field" style="width: 30px;">19</span> %: 
              <span class="underline-field" style="width: 80px;">${vat.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span> €)
            </div>
            
            ${hasAnzahlung ? `
            <div style="margin-bottom: 8px;">
              <strong>Zahlungsbedingungen:</strong> Anzahlung &amp; Restzahlung vor Lieferung<br>
              <div style="margin-top: 4px; padding: 6px 10px; background-color: #f9f9f9; border: 1px solid #000; font-size: 8.5pt;">
                &bull; <strong>Anzahlung (${downPaymentPercent.toLocaleString('de-DE', {minimumFractionDigits: 0, maximumFractionDigits: 1})}%):</strong> 
                <strong>${downPaymentGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € brutto</strong> 
                (netto: ${downPaymentNet.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € zzgl. 19% USt.: ${downPaymentVat.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €) &ndash; <em>fällig sofort nach Vertragsschluss</em><br>
                &bull; <strong>Restzahlung (${restPercent.toLocaleString('de-DE', {minimumFractionDigits: 0, maximumFractionDigits: 1})}%):</strong> 
                <strong>${restGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € brutto</strong> 
                (netto: ${restNet.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € zzgl. 19% USt.: ${restVat.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €) &ndash; <em>fällig vor Auslieferung / Versand</em>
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
                    <td style="text-align: center; border-bottom: none; padding: 3px 6px;"><span class="underline-field" style="width: 30px; border-bottom-color: #999;">${c.quantity || 1}</span></td>
                    <td style="border-bottom: none; padding: 3px 6px;">
                      <span class="underline-field" style="width: 90px; border-bottom-color: #999;">${((c.quantity && c.quantity > 1) ? (baseAmount * 1.19 / c.quantity) : totalGross).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span> € brutto
                      ${(c.quantity && c.quantity > 1) ? `<div style="font-size: 7pt; color: #444; margin-top: 2px;">(Gesamt: ${totalGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € brutto)</div>` : ''}
                    </td>
                  </tr>
                  <tr>
                    <td style="border-top: none; padding: 2px 6px;"></td>
                    <td style="border-top: none; padding: 2px 6px;"></td>
                    <td style="border-top: none; padding: 2px 6px;">
                      USt. <span class="underline-field" style="width: 25px; border-bottom-color: #999;">19</span> %: 
                      <span class="underline-field" style="width: 75px; border-bottom-color: #999;">${vat.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span> €
                    </td>
                  </tr>
                  ${hasAnzahlung ? `
                  <tr>
                    <td colspan="2" style="font-weight: 600; background-color: #f8f9fa; padding: 3px 6px;">
                      Vereinbarte Anzahlung (${downPaymentPercent.toLocaleString('de-DE', {minimumFractionDigits: 0, maximumFractionDigits: 1})}%):
                    </td>
                    <td style="font-weight: 600; background-color: #f8f9fa; padding: 3px 6px;">
                      ${downPaymentGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € brutto
                    </td>
                  </tr>
                  <tr>
                    <td colspan="2" style="font-weight: 600; background-color: #f8f9fa; padding: 3px 6px;">
                      Restzahlung vor Lieferung (${restPercent.toLocaleString('de-DE', {minimumFractionDigits: 0, maximumFractionDigits: 1})}%):
                    </td>
                    <td style="font-weight: 600; background-color: #f8f9fa; padding: 3px 6px;">
                      ${restGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € brutto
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

          ${(() => {
            const agbPage1 = [
              renderAgbClause('ratenkauf_agb_1', 'I. Allgemeiner Geltungsbereich', '<p>Diese AGB gelten für den im Kaufvertrag bezeichneten Gerätekauf durch Unternehmer gemäß § 14 BGB. Individuelle Vereinbarungen haben Vorrang. Im Übrigen gehen die konkret ausgefüllten Regelungen des Kaufvertrags diesen AGB vor. Abweichende Bedingungen des Käufers gelten nur bei ausdrücklicher Zustimmung des Verkäufers. Eine gesonderte Unterschrift macht vorformulierte Bedingungen nicht zu individuell ausgehandelten Abreden.</p><p>Personenbezogene Daten werden nur im Rahmen der geltenden Datenschutzvorschriften verarbeitet. Der Verkäufer stellt die erforderlichen Datenschutzinformationen nach Art. 13 beziehungsweise Art. 14 DSGVO gesondert bereit. Dieser Vertrag enthält keine pauschale Einwilligung in Bonitätsabfragen, Werbung oder die Anfertigung von Ausweiskopien.</p>'),
              renderAgbClause('ratenkauf_agb_2', 'II. Auskünfte Beratung und Vertragsschluss', '<p>Geschuldet sind das vereinbarte Gerät, seine vereinbarte Beschaffenheit und die im Vertrag und seinen Anlagen aufgeführten Leistungen. Die gesetzlichen Anforderungen an die Mangelfreiheit bleiben unberührt. Änderungen des Modells, der wesentlichen technischen Eigenschaften oder des Lieferumfangs bedürfen einer Vereinbarung. Der Verkäufer übergibt die für das konkrete Gerät gesetzlich erforderlichen Anleitungen, Sicherheitsinformationen und Konformitätsunterlagen.</p><p>Ein bestimmter Behandlungs- oder wirtschaftlicher Erfolg wird nur geschuldet, wenn dies ausdrücklich vereinbart wurde. Vereinbarte Leistungsmerkmale sowie die gesetzlichen Mängel- und Haftungsansprüche werden dadurch nicht eingeschränkt. Der Käufer darf das Gerät nur bestimmungsgemäß und unter Beachtung der geltenden Betreiber- und Anwendungsvorschriften einsetzen.</p><p>Der Vertrag kommt durch Unterzeichnung beider Parteien zustande. Maßgeblich sind die im Kaufvertrag bezeichneten Leistungen und Anlagen. Jede Partei erhält eine vollständige Ausfertigung.</p>'),
              renderAgbClause('ratenkauf_agb_3', 'III. Bürgschaft', '<p>Durch diesen Kaufvertrag wird keine Bürgschaftspflicht begründet. Zusätzliche Sicherheiten bedürfen einer gesonderten Vereinbarung.</p>'),
              renderAgbClause('ratenkauf_agb_4', 'IV. Rücksendung und Transportverpackung', '<p>Die mitgelieferte Transportverpackung geht, sofern keine gesonderte Leihvereinbarung geschlossen wird, mit dem Gerät in das Eigentum des Käufers über. Für Rücksendungen ist eine geeignete Schutzverpackung zu verwenden; die Parteien stimmen den Transport zuvor ab. Die gesetzliche Kosten- und Gefahrtragung bei Nacherfüllung bleibt unberührt.</p>'),
              renderAgbClause('ratenkauf_agb_5', 'V. Widerruf und gesetzlicher Rücktritt', '<p>Dieser Vertrag richtet sich ausschließlich an Unternehmer gemäß § 14 BGB. Ein verbraucherrechtliches Widerrufsrecht wird durch diesen Vertrag nicht eingeräumt. Gesetzliche Rücktrittsrechte, insbesondere wegen Mängeln oder Leistungsstörungen, bleiben unberührt.</p>'),
              renderAgbClause('ratenkauf_agb_6', 'VI. Mietverhältnisse', '<p>Dieser Kaufvertrag enthält keine Mietvereinbarung. Eine Vermietung oder Finanzierung ist gesondert zu regeln.</p>')
            ].filter(Boolean).join('\n');

            const agbPage2 = [
              renderAgbClause('ratenkauf_agb_7', 'VII. Preise und Zahlungsbedingungen', '<p>Es gelten die im Kaufvertrag ausgewiesenen Preise. Weitere Entgelte werden nur bei entsprechender Vereinbarung geschuldet. Der Verkäufer ist nicht zu einer einseitigen Preiserhöhung berechtigt. Fälligkeit und Zahlungsmodalitäten (vollständige Vorkasse oder Anzahlung mit Restzahlung vor Lieferung) richten sich nach den Bestimmungen des jeweiligen Kaufvertrags. Ist eine Anzahlung und Restzahlung vor Lieferung vereinbart, ist die vereinbarte Anzahlung unverzüglich nach Vertragsschluss und Rechnungsstellung zur Zahlung fällig; der verbleibende Restbetrag ist rechtzeitig vor der Auslieferung bzw. dem Versand des Kaufgegenstandes vollständig auszugleichen. Ein Ratenkauf, eine Finanzierung oder ein Leasinggeschäft ist nicht Gegenstand dieser Vorlage und bedarf gesonderter Vereinbarungen.</p><p>Bei Zahlungsverzug gelten die gesetzlichen Voraussetzungen und Rechtsfolgen, insbesondere §§ 286 und 288 BGB. Bei Entgeltforderungen zwischen Unternehmern beträgt der gesetzliche Verzugszinssatz neun Prozentpunkte über dem Basiszinssatz. Die gesetzliche Verzugspauschale und weitere Schäden können nur im gesetzlich zulässigen Umfang geltend gemacht werden; eine doppelte Erstattung von Rechtsverfolgungskosten ist ausgeschlossen.</p><p>Die gesetzlichen Aufrechnungs-, Leistungsverweigerungs- und Zurückbehaltungsrechte des Käufers bleiben bestehen. Eine Vertragsstrafe oder pauschale Stornogebühr wird nicht vereinbart. Etwaige Schadensersatzansprüche richten sich nach den gesetzlichen Voraussetzungen.</p>'),
              renderAgbClause('ratenkauf_agb_8', 'VIII. Lieferbedingungen', '<p>Lieferort, Lieferfrist und der Umfang von Aufbau, Inbetriebnahme und Einweisung ergeben sich aus dem Kaufvertrag. Nicht vereinbarte Zusatzleistungen werden nicht vorausgesetzt. Soweit Vorkasse oder eine Restzahlung vor Lieferung vereinbart ist, setzt der Beginn der Auslieferung und Übergabe des Gerätes den vollständigen Eingang der fälligen Zahlung (bei Anzahlungsvereinbarungen den vollständigen Eingang der Restzahlung) auf dem Geschäftskonto des Verkäufers voraus. Der Verkäufer ist bis zum vollständigen Ausgleich der geschuldeten Beträge zur Zurückbehaltung der Lieferung berechtigt. Bei absehbaren Verzögerungen informiert der Verkäufer den Käufer unverzüglich über Ursache und voraussichtliche Dauer. Rechte bei Verzug oder Unmöglichkeit richten sich nach dem Gesetz; eine pauschale Verlängerung von Lieferfristen wird nicht vereinbart.</p>'),
              renderAgbClause('ratenkauf_agb_9', 'IX. Gefahrübergang', '<p>Bei Abholung geht die Gefahr des zufälligen Untergangs oder der zufälligen Verschlechterung mit Übergabe über. Bei einem Versendungskauf auf Verlangen des Käufers gilt § 447 BGB. Der Verkäufer bleibt für ordnungsgemäße Verpackung und die sorgfältige Auswahl des Transporteurs verantwortlich. Individuell vereinbarte Pflichten zur Aufstellung oder Inbetriebnahme bleiben unberührt.</p>'),
              renderAgbClause('ratenkauf_agb_10', 'X. Eigentumsvorbehalt', '<p>Das Gerät bleibt bis zur vollständigen Erfüllung sämtlicher Kaufpreisforderungen (einschließlich aller Anzahlungs- und Restzahlungsbeträge) Eigentum des Verkäufers. Die Leistung einer Anzahlung begründet keinen Eigentumsübergang vor vollständiger Bezahlung der Restsumme. Bis zum vollständigen Eigentumsübergang darf der Käufer das Gerät ohne vorherige Zustimmung des Verkäufers weder veräußern noch verpfänden oder zur Sicherheit übereignen. Zugriffe Dritter auf das unter Eigentumsvorbehalt stehende Gerät sind unverzüglich mitzuteilen. Rücktritt und Herausgabe richten sich nach den gesetzlichen Voraussetzungen, insbesondere § 449 BGB.</p>'),
              renderAgbClause('ratenkauf_agb_11', 'XI. Mängelhaftung', '<p>Bei Sach- und Rechtsmängeln gelten die gesetzlichen Rechte und Verjährungsfristen, insbesondere §§ 434 ff. BGB. Die regelmäßige Verjährungsfrist für Mängelansprüche bei beweglichen Sachen beträgt zwei Jahre ab Ablieferung; gesetzliche Sonderregelungen bleiben unberührt. Der Verkäufer gewährt Nacherfüllung nach den gesetzlichen Vorschriften und trägt die hierfür gesetzlich geschuldeten Kosten.</p><p>Ein unbegrenztes Nachbesserungsrecht wird nicht vereinbart. Rücktritt, Minderung sowie Schadens- und Aufwendungsersatz bleiben unter den jeweiligen gesetzlichen Voraussetzungen möglich. Auch Handstücke, Zubehör und im Vertrag enthaltene kostenlose Zugaben unterliegen den gesetzlichen Mängelrechten. Normaler Verschleiß oder ein erst nach Gefahrübergang vom Käufer verursachter Schaden begründet für sich allein keinen Sachmangel bei Gefahrübergang.</p><p>Ein gebrochenes Siegel, die Wartung durch einen Dritten oder das Fehlen der Originalverpackung führt nicht pauschal zum Verlust gesetzlicher Mängelrechte. Verantwortlichkeit und Ursächlichkeit sind nach den gesetzlichen Regeln zu beurteilen. Ist der Kauf für beide Seiten ein Handelsgeschäft, gelten die Untersuchungs- und Rügepflichten nach § 377 HGB. Dies gilt nicht allein deshalb, weil der Käufer Unternehmer ist.</p>'),
              renderAgbClause('ratenkauf_agb_12', 'XII. Handstücke', '<p>Auch für Handstücke gelten die gesetzlichen Mängelrechte. Normaler Verschleiß ist von einem bei Gefahrübergang vorliegenden Mangel zu unterscheiden. Ein unbegrenztes Recht auf Nachbesserung oder ein pauschaler Ausschluss des Rücktritts wird nicht vereinbart. Handstücke sind nur von der zusätzlichen Garantie gemäß Abschnitt XIV ausgenommen.</p>')
            ].filter(Boolean).join('\n');

            const agbPage3 = [
              renderAgbClause('ratenkauf_agb_13', 'XIII. Haftung', '<p>Der Verkäufer haftet unbeschränkt bei Vorsatz und grober Fahrlässigkeit, bei schuldhafter Verletzung von Leben, Körper oder Gesundheit, bei arglistigem Verschweigen eines Mangels sowie nach zwingenden gesetzlichen Vorschriften, insbesondere dem Produkthaftungsgesetz. Für übernommene Garantien haftet sie im Umfang der jeweiligen Garantie.</p><p>Bei einfacher Fahrlässigkeit haftet der Verkäufer für die Verletzung wesentlicher Vertragspflichten, deren Erfüllung die ordnungsgemäße Durchführung des Vertrags erst ermöglicht und auf deren Einhaltung der Käufer regelmäßig vertrauen darf. Die Haftung ist in diesem Fall auf den vertragstypischen, vorhersehbaren Schaden begrenzt. Im Übrigen ist die Haftung bei einfacher Fahrlässigkeit ausgeschlossen. Die zwingenden und unbeschränkten Haftungsfälle des vorstehenden Absatzes bleiben stets unberührt. Diese Regelungen gelten entsprechend für gesetzliche Vertreter und Erfüllungsgehilfen.</p>'),
              renderAgbClause('ratenkauf_agb_14', 'XIV. Garantie', `<p>Garantiegeberin ist die DOC Laser GmbH, Auf dem Sand 34, 40721 Hilden, Deutschland, Telefon 015566812810. ${warrantyClauseText} Der räumliche Geltungsbereich ist Deutschland. Die gesetzlichen Rechte gegen den Verkäufer bestehen unabhängig von dieser Garantie und werden durch sie nicht eingeschränkt.</p><p>Die Garantie erfasst Material- und Herstellungsfehler an den elektrischen und elektronischen Bauteilen im Geräteinneren sowie Funktionsfehler des Displays. Die Garantiegeberin repariert betroffene Bauteile unentgeltlich oder ersetzt sie nach ihrer Wahl durch gleichwertige mangelfreie Teile. Erfasst sind die erforderlichen Arbeits- und Materialkosten sowie die erforderlichen, zuvor abgestimmten Transporte innerhalb Deutschlands.</p><p>Handstücke, Verbrauchsmaterialien und Verschleißteile sind von dieser zusätzlichen Garantie ausgenommen. Gesetzliche Mängelrechte für diese Bestandteile bleiben bestehen. Normaler Verschleiß, Unfallschäden und Schäden durch unsachgemäße Verwendung sind keine Garantiefälle. Glasbruch ist nur dann ausgeschlossen, wenn er nicht auf einem von der Garantie erfassten Fehler beruht.</p><p>Die Wartungs- und Pflegevorgaben ergeben sich ausschließlich aus den zum jeweiligen Modell übergebenen Unterlagen. Ein Garantieanspruch entfällt nur, soweit der geltend gemachte Schaden auf der Missachtung dieser Vorgaben, einem unsachgemäßen Eingriff, einer Manipulation oder nicht geeigneten Betriebsmitteln beruht. Allein das Öffnen eines Siegels oder eine fachgerechte Wartung durch einen anderen qualifizierten Betrieb beseitigt den Garantieanspruch nicht.</p><p>Während der Garantiezeit auftretende Fehler sind mit Fehlerbeschreibung, Modell, Seriennummer und Liefernachweis anzuzeigen. Eine verspätete Anzeige führt nicht allein zum Anspruchsverlust. Versand und Verpackung sind vorher abzustimmen; eine gleichwertige Ersatzverpackung genügt. Garantieleistungen verlängern die Garantiezeit nicht und lassen sie nicht neu beginnen. Gesetzliche Verjährungsregeln bleiben unberührt. Für sonstige Schadensersatzansprüche gelten die Haftungsregeln der AGB einschließlich der Ausnahmen für zwingende Haftung.</p>`),
              renderAgbClause('ratenkauf_agb_15', 'XV. Leihgerät', '<p>Ein Anspruch auf ein Leihgerät entsteht nur durch ausdrückliche Vereinbarung. Verfügbarkeit, Dauer und etwaige Nutzungskosten sind vor der Überlassung festzulegen. Gesetzliche Ansprüche des Käufers bleiben unberührt.</p>'),
              renderAgbClause('ratenkauf_agb_16', 'XVI. Wartung und Softwaresperre', '<p>Maßgeblich für Pflege, Wartung und Betriebsmittel sind die zum konkreten Gerät übergebenen Herstellerunterlagen. Kostenpflichtige Wartungs- oder Reparaturaufträge sind gesondert zu vereinbaren. Eine ausschließliche Wartungsbindung an den Verkäufer oder eine zusätzliche Fernsperre wird durch diesen Vertrag nicht vereinbart. Vorhandene sicherheitsrelevante Betriebsbegrenzungen müssen aus der vereinbarten Leistungsbeschreibung hervorgehen.</p><p>Der Käufer beachtet die geräte- und anwendungsbezogenen Vorschriften, bei anwendbarer NiSV insbesondere Betreiberpflichten, Anzeige, Dokumentation, Fachkunde und ärztliche Anwendungsvorbehalte. Eine Geräteeinweisung ersetzt diese Nachweise nicht. Produkt- und Informationspflichten des Verkäufers bleiben unberührt.</p>'),
              renderAgbClause('ratenkauf_agb_17', 'XVII. Gerichtsstand und anwendbares Recht', '<p>Es gilt deutsches Recht unter Ausschluss des UN-Kaufrechts. Es gelten die gesetzlichen Gerichtsstände. Individuelle Vereinbarungen haben unabhängig von ihrer Form Vorrang.</p>'),
              renderAgbClause('ratenkauf_agb_18', 'XVIII. Salvatorische Klausel', '<p>Für unwirksame oder nicht einbezogene AGB gelten die gesetzlichen Rechtsfolgen des § 306 BGB. Eine automatische Ersetzung durch die wirtschaftlich nächstliegende Regelung wird nicht vereinbart.</p>')
            ].filter(Boolean).join('\n');

            const agbSignatureBlock = `
              <div style="font-size: 10pt; margin-top: 25px; max-width: 800px; margin-left: auto; margin-right: auto;">
                <div style="border-bottom: 1px solid #000; display: inline-block; padding-bottom: 4px; width: 100%;">
                  Ort / Datum und <span style="position: relative; display: inline-block;"><img src="/sign_here.png" style="position: absolute; left: -30px; bottom: 3px; height: 30px;" alt="sign here" />Unterschrift des Käufers</span>:
                </div>
              </div>
            `;

            const lastAgbPage = agbPage3 ? 3 : (agbPage2 ? 2 : (agbPage1 ? 1 : 0));

            return `
              ${agbPage1 ? `
              <!-- PAGE 4 -->
              <div class="page-container">
                <div class="logo-container">
                  <img src="/doclaser_logo_new.png" alt="DOCLASER Logo" />
                </div>
                
                <div style="font-weight: 700; font-size: 10pt; margin-bottom: 5px;">Allgemeine Geschäftsbedingungen der DOC Laser GmbH (AGB)</div>
                <div style="font-size: 8.5pt; margin-bottom: 15px;">Stand 18.09.2026 &middot; Ausschließlich für Unternehmer gemäß § 14 BGB</div>
                
                <div class="agb-text">
                  ${agbPage1}
                </div>
                ${lastAgbPage === 1 ? agbSignatureBlock : ''}
                ${pageFooter}
              </div>
              ` : ''}

              ${agbPage2 ? `
              <!-- PAGE 5 -->
              <div class="page-container">
                <div class="logo-container">
                  <img src="/doclaser_logo_new.png" alt="DOCLASER Logo" />
                </div>
                
                <div class="agb-text">
                  ${agbPage2}
                </div>
                ${lastAgbPage === 2 ? agbSignatureBlock : ''}
                ${pageFooter}
              </div>
              ` : ''}

              ${agbPage3 ? `
              <!-- PAGE 6 -->
              <div class="page-container">
                <div class="logo-container" style="text-align: right; margin-bottom: 12px;">
                  <img src="/doclaser_logo_new.png" alt="DOCLASER Logo" style="height: 24px;" />
                </div>
                
                <div class="agb-text">
                  ${agbPage3}
                </div>
                ${lastAgbPage === 3 ? agbSignatureBlock : ''}
                ${pageFooter}
              </div>
              ` : ''}
            `;
          })()}

        </body>
        </html>
      `;
    } else if (c.contract_type === 'Ratenkaufvertrag') {
      const pageFooter = `
        <div class="footer">
          <div class="footer-left" style="font-size: 7pt; text-align: center; width: 100%; line-height: 1.3;">
            DOC Laser GmbH &middot; Auf dem Sand 34 &middot; 40721 Hilden &middot; Telefon 015566812810 &middot; www.doclaser.de<br>
            USt-IdNr. DE463746109 &middot; EORI DE379566878342186 &middot; AG Wuppertal &middot; HRB 33975 &middot; Geschäftsführung Ali Yavuz<br>
            Bankverbindung: Commerzbank Düsseldorf &middot; IBAN: DE31 3004 0000 0106 7180 00 &middot; BIC: COBADEFFXXX
          </div>
        </div>
      `;

      const downPaymentNet = c.down_payment || 0;
      const downPaymentVat = downPaymentNet * 0.19;
      const downPaymentGross = downPaymentNet * 1.19;
      const restNet = Math.max(0, totalNet - downPaymentNet);
      const restVat = restNet * 0.19;
      const restGross = Math.max(0, totalGross - downPaymentGross);
      const installmentDur = c.installment_duration && c.installment_duration > 0 ? c.installment_duration : 12;
      const monthlyRateGross = installmentDur > 0 ? (restGross / installmentDur) : 0;
      const monthlyRateNet = installmentDur > 0 ? (restNet / installmentDur) : 0;

      // Textbausteine & Fallbacks
      const defaultEigentum = `Bis zur vollständigen Bezahlung aller Raten und der Nebenforderungen bleibt die gelieferte Ware Eigentum der DOC Laser GmbH. Der Verkäufer widerspricht ausdrücklich jedem Weiterverkauf, jeder Verpfändung oder Sicherungsübereignung bis zur vollständigen Kaufpreisentrichtung. Bei Zahlungsverzug von mehr als zwei Raten ist der Verkäufer berechtigt, nach den gesetzlichen Bestimmungen vom Vertrag zurückzutreten und die sofortige Herausgabe des Gerätes zu fordern.`;
      const eigentumText = (contractTermsRatenkaufEigentum || defaultEigentum)
        .replace(/\[Kunde_Name\]/g, `${customerFirstName} ${customerLastName}`.trim())
        .replace(/\[KD\]/g, c.customer?.customer_number || '')
        .replace(/\[VTR\]/g, c.contract_number)
        .replace(/\[Gerät\]/g, c.product?.name || '')
        .replace(/\n/g, '<br/>');

      const defaultBuergschaft = `aus dem Ratenkaufvertrag Nr. ${c.contract_number} vom ${formattedStartDate} in Höhe von ${totalGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € (brutto inkl. MwSt.) sowie etwaiger angefallener Verzugszinsen, Mahnkosten und Lastschriftgebühren. Der Anspruch aus diesem Bürgschaftsvertrag besteht bis zur vollständigen Erfüllung sämtlicher Ansprüche der DOC Laser GmbH gegenüber ${customerFirstName} ${customerLastName} aus dem Ratenkaufvertrag vom ${formattedStartDate}. Der Bürge verzichtet ausdrücklich auf die Einreden der Anfechtbarkeit und Aufrechenbarkeit (§ 770 BGB) sowie auf die Einrede der Vorausklage (§ 771 BGB). Die Haftung des Bürgen ist unmittelbar und selbstschuldnerisch. Der Bürge bestätigt, den Vertrag zur Kenntnis genommen zu haben und bestätigt seine finanzielle Leistungsfähigkeit. Gerichtsstand ist Düsseldorf / gesetzlich. Es gilt deutsches Recht.`;
      const buergschaftText = (contractTermsRatenkaufBuergschaft || defaultBuergschaft)
        .replace(/\[Datum\]/g, formattedStartDate)
        .replace(/\[Betrag\]/g, totalGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
        .replace(/\[Kunde_Name\]/g, `${customerFirstName} ${customerLastName}`.trim())
        .replace(/\[KD\]/g, c.customer?.customer_number || '')
        .replace(/\[VTR\]/g, c.contract_number)
        .replace(/\[Gerät\]/g, c.product?.name || '')
        .replace(/\n/g, '<br/>');

      const defaultPaymentNotice = `Um Schwierigkeiten bei Ihren Zahlungseingängen zu vermeiden sowie diese korrekt zuzuordnen, bitten wir Sie <strong>bei allen Zahlungen in Bezug auf diesen Vertrag Ihren vollständigen Namen und Ihre Kundennummer / Vertragsnummer (${c.contract_number}) im Verwendungszweck</strong> anzugeben.`;
      const paymentNoticeText = (contractTermsRatenkaufPaymentNotice || defaultPaymentNotice)
        .replace(/\[Kunde_Name\]/g, `${customerFirstName} ${customerLastName}`.trim())
        .replace(/\[KD\]/g, c.customer?.customer_number || '')
        .replace(/\[VTR\]/g, c.contract_number)
        .replace(/\[Gerät\]/g, c.product?.name || '')
        .replace(/\n/g, '<br/>');

      const defaultSepa = `Ich ermächtige die DOC Laser GmbH, Zahlungen (vereinbarte monatliche Raten in Höhe von ${monthlyRateGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €) von meinem Konto mittels Lastschrift einzuziehen. Zugleich weise ich mein Kreditinstitut an, die von der DOC Laser GmbH auf mein Konto gezogenen Lastschriften einzulösen.<br><br>Hinweis: Ich kann innerhalb von 8 Wochen, beginnend mit dem Belastungsdatum, die Erstattung des belasteten Betrages verlangen. Es gelten dabei die mit meinem Kreditinstitut vereinbarten Bedingungen.`;
      const sepaText = (contractTermsRatenkaufSepa || defaultSepa)
        .replace(/\[Kunde_Name\]/g, `${customerFirstName} ${customerLastName}`.trim())
        .replace(/\[KD\]/g, c.customer?.customer_number || '')
        .replace(/\[VTR\]/g, c.contract_number)
        .replace(/\[Gerät\]/g, c.product?.name || '')
        .replace(/\n/g, '<br/>');

      const defaultDeclaration = `Sollten die an den Geräten angebrachten Sicherungssiegel aufgebrochen werden, führt dies nicht pauschal zum Verlust der gesetzlichen Mängelrechte. Die Wartungs- und Pflegevorgaben der DOC Laser GmbH sind gemäß Geräteunterlagen einzuhalten.<br><br>Ich, <strong>${customerFirstName} ${customerLastName}</strong>, habe die Geräteinformationen und die beigefügten Garantiebedingungen zur Kenntnis genommen und bin mit diesen einverstanden.`;
      const declarationText = (contractTermsRatenkaufDeclaration || defaultDeclaration)
        .replace(/\[Kunde_Name\]/g, `<strong>${customerFirstName} ${customerLastName}</strong>`.trim())
        .replace(/\[KD\]/g, c.customer?.customer_number || '')
        .replace(/\[VTR\]/g, c.contract_number)
        .replace(/\[Gerät\]/g, c.product?.name || '')
        .replace(/\n/g, '<br/>');

      printContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <title>${pdfTitle || 'Ratenkaufvertrag ' + c.contract_number}</title>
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
              font-size: 9.5pt;
              line-height: 1.35;
              background: #fff;
            }

            .page-container {
              width: 100vw;
              height: 100vh;
              padding: 14mm 15mm 28mm 15mm;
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
            
            h1 { font-size: 13pt; font-weight: 700; margin-top: 0; margin-bottom: 2px; }
            h2 { font-size: 10.5pt; font-weight: 700; margin-top: 10px; margin-bottom: 6px; }
            h3 { font-size: 8.5pt; font-weight: 700; margin-top: 6px; margin-bottom: 3px; }
            
            .header-flex { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 10px; }
            .header-left { flex: 1; }
            .header-right { width: 220px; text-align: right; }
            .logo-container { text-align: right; margin-bottom: 8px; }
            .logo-container img { height: 24px; width: auto; }
            
            .meta-bar {
              display: flex;
              justify-content: space-between;
              background: #f4f6f8;
              border: 1px solid #dcdcdc;
              padding: 4px 10px;
              font-size: 8.5pt;
              font-weight: 600;
              margin-bottom: 10px;
              border-radius: 2px;
            }

            .info-table { width: 100%; border-collapse: collapse; margin-bottom: 8px; font-size: 9pt; }
            .info-table td { padding: 2px 0; vertical-align: top; }
            
            .price-table { width: 100%; border-collapse: collapse; margin-top: 6px; margin-bottom: 10px; font-size: 8.5pt; }
            .price-table th, .price-table td { border: 1px solid #000; padding: 3px 6px; text-align: left; }
            .price-table th { font-weight: 600; background: #f8f9fa; }
            
            .highlight-box {
              background: #fdfdfd;
              border: 1px solid #000;
              padding: 6px 10px;
              margin-top: 6px;
              margin-bottom: 8px;
              font-size: 8.5pt;
              line-height: 1.35;
            }

            .signature-area { display: flex; justify-content: space-between; margin-top: 14px; margin-bottom: 6px; }
            .sig-box { width: 46%; text-align: center; }
            .sig-line { border-bottom: 1px solid #000; height: 20px; margin-bottom: 3px; }
            
            .agb-text { font-size: 7.2pt; text-align: justify; line-height: 1.25; }
            .agb-text h3 { font-size: 7.8pt; font-weight: 700; margin-top: 5px; margin-bottom: 2px; }
            .agb-text p { margin-top: 0; margin-bottom: 3px; }
            
            .underline-field { display: inline-block; border-bottom: 1px solid #000; min-width: 50px; padding: 0 4px; }
            .checkbox-box { display: inline-block; width: 11px; height: 11px; border: 1px solid #000; text-align: center; line-height: 11px; font-size: 9px; vertical-align: middle; margin-right: 4px; }
          </style>
        </head>
        <body>
          <!-- PAGE 1: VERTRAGSPARTEIEN & KAUFGEGENSTAND -->
          <div class="page-container">
            <div class="logo-container">
              <img src="/doclaser_logo_new.png" alt="DOC LASER Logo" />
            </div>
            
            <div class="header-flex">
              <div class="header-left">
                <h1>Ratenkaufvertrag für ein Gerät</h1>
                <div style="font-size: 8.5pt; color: #444; margin-bottom: 8px;">Ausschließlich für Unternehmer gemäß § 14 BGB &middot; Ratenkauf</div>
              </div>
            </div>

            <div class="meta-bar">
              <div>Vertragsnummer: <span style="font-weight: 700;">${c.contract_number}</span></div>
              <div>Vertragsdatum: <span style="font-weight: 700;">${formattedStartDate}</span></div>
              <div>Kundennummer: <span style="font-weight: 700;">${c.customer?.customer_number || '—'}</span></div>
            </div>
            
            <h2>1 Vertragsparteien</h2>
            <div style="font-size: 8.5pt; line-height: 1.35; margin-bottom: 6px;">
              <strong>Verkäufer:</strong> DOC Laser GmbH &middot; Auf dem Sand 34 &middot; 40721 Hilden &middot; Deutschland<br>
              Vertreten durch die Geschäftsführung: Ali Yavuz &middot; Telefon: 015566812810 &middot; Website: www.doclaser.de<br>
              Amtsgericht Wuppertal &middot; HRB 33975 &middot; USt-IdNr.: DE463746109 &middot; EORI: DE379566878342186 &middot; E-Mail: info@doclaser.de
            </div>

            <div style="font-size: 8.5pt; font-weight: 600; margin-top: 8px; margin-bottom: 3px;">Käufer (vollständige Firma und Rechtsform oder Name des Einzelunternehmers):</div>
            <table class="info-table">
              <tr>
                <td style="width: 18%; font-weight: 600;">Firma / Name:</td>
                <td style="width: 32%;"><span class="underline-field" style="width: 90%;">${c.customer?.company_name || customerFullName}</span></td>
                <td style="width: 18%; font-weight: 600;">Vertreten durch:</td>
                <td style="width: 32%;"><span class="underline-field" style="width: 90%;">${c.customer?.contact_person || customerFullName}</span></td>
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
                <td style="font-weight: 600;">E-Mail:</td>
                <td><span class="underline-field" style="width: 90%;">${c.customer?.email || ''}</span></td>
              </tr>
              <tr>
                <td style="font-weight: 600;">Land:</td>
                <td><span class="underline-field" style="width: 90%;">${c.customer?.country_code ? (c.customer.country_code === 'DE' ? 'Deutschland' : c.customer.country_code) : 'Deutschland'}</span></td>
                <td style="font-weight: 600;">USt-IdNr. / Reg.:</td>
                <td><span class="underline-field" style="width: 90%;">${c.customer?.vat_id || '—'}</span></td>
              </tr>
              <tr>
                <td style="font-weight: 600;">Gewerbe/Tätigkeit:</td>
                <td colspan="3"><span class="underline-field" style="width: 96%;">${c.company_name_gewerbe || c.customer?.company_name || 'Gewerbliche Kosmetik & Ästhetik'}</span></td>
              </tr>
            </table>

            <div style="font-size: 7.5pt; background: #fafafa; border-left: 3px solid #000; padding: 4px 8px; margin-bottom: 10px;">
              Der Käufer erwirbt das Gerät zur Ausübung seiner gewerblichen oder selbstständigen beruflichen Tätigkeit. Dieser Vertrag ist ausschließlich für Unternehmer im Sinne des § 14 BGB bestimmt.
            </div>

            <h2>2 Kaufgegenstand und Lieferumfang</h2>
            <table class="info-table">
              <tr>
                <td style="width: 25%; font-weight: 600;">Hersteller &middot; Modell:</td>
                <td colspan="3"><span class="underline-field" style="width: 96%; font-weight: 600;">${c.product?.name || ''}</span></td>
              </tr>
              <tr>
                <td style="font-weight: 600;">Seriennummer:</td>
                <td style="width: 35%;"><span class="underline-field" style="width: 85%;">${c.serial_number || 'Wird bei Übergabe erfasst'}</span></td>
                <td style="width: 15%; font-weight: 600;">Anzahl:</td>
                <td style="width: 25%;"><span class="underline-field" style="width: 60%;">1 Stück</span></td>
              </tr>
              <tr>
                <td style="font-weight: 600;">Gerätezustand:</td>
                <td colspan="3">
                  <span class="checkbox-box">${(!c.device_condition || c.device_condition.toLowerCase().includes('neu')) ? '&#x2713;' : ''}</span> <strong>neu / unbenutzt</strong> &nbsp;&nbsp;&nbsp;&nbsp;
                  <span class="checkbox-box">${(c.device_condition && !c.device_condition.toLowerCase().includes('neu')) ? '&#x2713;' : ''}</span> ${c.device_condition && !c.device_condition.toLowerCase().includes('neu') ? c.device_condition : 'gebraucht, Zustand gemäß beigefügter Beschreibung'}
                </td>
              </tr>
              <tr>
                <td style="font-weight: 600; vertical-align: top;">Garantie:</td>
                <td colspan="3">${isNoWarranty ? 'Keine zusätzliche Garantie' : `${finalWarranty} Garantie`} gemäß Garantiebedingungen (DOC Laser GmbH)</td>
              </tr>
            </table>

            ${giftItems.length > 0 ? `
            <div style="font-weight: 600; font-size: 8.5pt; margin-top: 6px; margin-bottom: 4px;">Geschenkartikel &middot; kostenlose Zugaben:</div>
            <div style="margin-left: 15px; font-size: 8.5pt; line-height: 1.35; margin-bottom: 8px;">
              ${giftLinesHtml}
            </div>
            ` : ''}

            <div style="font-size: 7.5pt; color: #333; line-height: 1.3;">
              <strong>Verbindliche Leistungsbeschreibung / Datenblatt mit Datum:</strong> Gemäß aktuellem Produktdatenblatt des Herstellers.<br>
              Die angegebene Leistungsbeschreibung wird als Anlage Vertragsbestandteil. Besondere Konfigurationen gelten nur, soweit sie ausdrücklich vereinbart sind.${giftItems.length > 0 ? ' Für mitvereinbarte kostenlose Zugaben gelten die gesetzlichen Mängelrechte.' : ''}
            </div>

            ${pageFooter}
          </div>

          <!-- PAGE 2: KAUFPREIS, RATENZAHLUNG, LIEFERUNG & SCHLUSS -->
          <div class="page-container">
            <div class="logo-container">
              <img src="/doclaser_logo_new.png" alt="DOC LASER Logo" />
            </div>

            <div class="meta-bar">
              <div><strong>Preis, Ratenzahlung und Lieferung</strong></div>
              <div>Vertragsnummer: <strong>${c.contract_number}</strong></div>
              <div>Kunde: <strong>${customerLastName}</strong></div>
            </div>

            <h2>3 Kaufpreis und Ratenzahlung</h2>
            <table class="price-table">
              <thead>
                <tr>
                  <th style="width: 65%;">Preisbestandteil</th>
                  <th style="width: 35%; text-align: right;">Betrag netto</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Gerätepreis gesamt netto</td>
                  <td style="text-align: right;"><span class="underline-field" style="width: 90px; text-align: right;">${baseAmount.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span> €</td>
                </tr>
                <tr>
                  <td>Zubehör und weitere Leistungen netto</td>
                  <td style="text-align: right;"><span class="underline-field" style="width: 90px; text-align: right;">${additionalTotal.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span> €</td>
                </tr>
                <tr>
                  <td>Versand und Verpackung netto</td>
                  <td style="text-align: right;"><span class="underline-field" style="width: 90px; text-align: right;">0,00</span> €</td>
                </tr>
                <tr style="font-weight: 600; background: #fafafa;">
                  <td>Gesamtnettobetrag</td>
                  <td style="text-align: right;"><span class="underline-field" style="width: 90px; text-align: right;">${totalNet.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span> €</td>
                </tr>
                <tr>
                  <td>Umsatzsteuer 19 %</td>
                  <td style="text-align: right;"><span class="underline-field" style="width: 90px; text-align: right;">${vat.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span> €</td>
                </tr>
                <tr style="font-weight: 700; font-size: 9pt; background: #f0f4f8;">
                  <td>Gesamtbetrag brutto</td>
                  <td style="text-align: right;"><span class="underline-field" style="width: 100px; text-align: right; font-weight: 700;">${totalGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span> €</td>
                </tr>
              </tbody>
            </table>

            <div class="highlight-box">
              <div style="font-weight: 700; margin-bottom: 4px; font-size: 9pt; text-decoration: underline;">Vereinbarter Ratenzahlungsplan:</div>
              <table style="width: 100%; border: none; font-size: 8.5pt;">
                <tr>
                  <td style="padding: 2px 0; width: 45%;"><strong>1. Anzahlung sofort:</strong></td>
                  <td style="padding: 2px 0; width: 55%;"><strong>${downPaymentGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € brutto</strong> (${downPaymentNet.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € netto + 19% USt) &ndash; <em>fällig sofort bei Vertragsschluss</em></td>
                </tr>
                <tr>
                  <td style="padding: 2px 0;"><strong>2. Verbleibender Restbetrag:</strong></td>
                  <td style="padding: 2px 0;"><strong>${restGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € brutto</strong> (${restNet.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € netto + 19% USt)</td>
                </tr>
                <tr>
                  <td style="padding: 2px 0;"><strong>3. Laufzeit der Raten:</strong></td>
                  <td style="padding: 2px 0;"><strong>${installmentDur} Monatsraten</strong> à <strong>${monthlyRateGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € brutto</strong> (${monthlyRateNet.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € netto)</td>
                </tr>
                <tr>
                  <td style="padding: 2px 0;"><strong>4. Fälligkeit der Monatsraten:</strong></td>
                  <td style="padding: 2px 0;">Jeweils zum 1. eines jeden Monats (per Überweisung oder SEPA-Lastschrift)</td>
                </tr>
              </table>
              <div style="margin-top: 4px; font-size: 7.5pt; color: #444;">
                ${paymentNoticeText}
              </div>
            </div>

            <div style="display: flex; justify-content: space-between; align-items: center; border: 1px solid #ccc; padding: 4px 8px; margin-bottom: 8px; font-size: 7.5pt;">
              <div>
                <strong>Bankverbindung des Verkäufers für Anzahlung und Raten:</strong><br>
                Kontoinhaber: DOC Laser GmbH &middot; Bank: Commerzbank Düsseldorf<br>
                IBAN: <strong>DE31 3004 0000 0106 7180 00</strong> &middot; BIC: <strong>COBADEFFXXX</strong>
              </div>
              ${qrDataUrl ? `
              <div style="display: flex; align-items: center; gap: 6px;">
                <img src="${qrDataUrl}" alt="EPC QR Code" style="width: 44px; height: 44px;" />
                <span style="font-size: 6.5pt; color: #555; max-width: 110px; line-height: 1.1;">Banking-App Scan für Anzahlung</span>
              </div>` : ''}
            </div>

            <h2>4 Lieferung und Einweisung</h2>
            <table class="info-table" style="font-size: 8.5pt;">
              <tr>
                <td style="width: 25%; font-weight: 600;">Lieferanschrift:</td>
                <td colspan="3"><span class="underline-field" style="width: 96%;">${c.delivery_address || 'Gemäß Rechnungsanschrift des Käufers'}</span></td>
              </tr>
              <tr>
                <td style="font-weight: 600;">Lieferart:</td>
                <td><span class="checkbox-box">&#x2713;</span> Versand / Spedition &nbsp;&nbsp; <span class="checkbox-box"></span> Abholung</td>
                <td style="font-weight: 600;">Leistungsort:</td>
                <td><span class="underline-field" style="width: 80%;">${c.customer?.city || 'Hilden'}</span></td>
              </tr>
              <tr>
                <td style="font-weight: 600;">Lieferfrist / Termin:</td>
                <td colspan="3"><span class="underline-field" style="width: 96%;">${c.delivery_days ? `${c.delivery_days} Werktage nach Eingang der vereinbarten Anzahlung` : 'Nach Vereinbarung'}</span></td>
              </tr>
              <tr>
                <td style="font-weight: 600;">Lieferumfang vor Ort:</td>
                <td colspan="3"><span class="checkbox-box"></span> Bordsteinkante &nbsp;&nbsp; <span class="checkbox-box">&#x2713;</span> Aufstellung &nbsp;&nbsp; <span class="checkbox-box">&#x2713;</span> Einweisung</td>
              </tr>
              <tr>
                <td style="font-weight: 600;">Einweisung / Schulung:</td>
                <td colspan="3">Umfassende Schulung &amp; Einweisung im Gesamtpreis enthalten (Termin nach Absprache)</td>
              </tr>
            </table>

            <div style="font-size: 7.5pt; text-align: justify; margin-bottom: 6px; line-height: 1.25;">
              ${eigentumText}
            </div>

            <h2>5 Weitere Vereinbarungen und Vertragsschluss</h2>
            <div style="font-size: 8pt; margin-bottom: 4px;">
              <strong>Besondere Abreden:</strong> ${c.notes ? `<span class="underline-field" style="width: 80%;">${c.notes.replace(/\n/g, '<br>')}</span>` : 'Keine weiteren Nebenabreden.'}
            </div>
            <div style="font-size: 7.2pt; text-align: justify; margin-bottom: 10px; line-height: 1.2;">
              Die AGB auf den folgenden zwei Seiten und die Garantiebedingungen mit Betriebshinweisen auf der anschließenden Seite sind Bestandteil dieses Vertrags. Der Vertrag kommt mit Unterzeichnung durch beide Parteien zustande. Jede Partei erhält eine vollständige Ausfertigung einschließlich Anlagen.
            </div>

            <div class="signature-area">
              <div class="sig-box">
                <div class="sig-line"></div>
                <strong style="font-size: 7.5pt;">Ort / Datum &nbsp;&middot;&nbsp; <span style="position: relative; display: inline-block;"><img src="/sign_here.png" style="position: absolute; left: -24px; bottom: 2px; height: 22px;" alt="sign here" />Unterschrift Käufer</span></strong><br>
                <span style="font-size: 7pt; color: #555;">${customerFirstName} ${customerLastName}</span>
              </div>
              <div class="sig-box">
                <div class="sig-line"></div>
                <strong style="font-size: 7.5pt;">Ort / Datum &nbsp;&middot;&nbsp; Unterschrift DOC Laser GmbH</strong><br>
                <span style="font-size: 7pt; color: #555;">Ali Yavuz (Geschäftsführung)</span>
              </div>
            </div>

            ${pageFooter}
          </div>

          <!-- PAGE 3: ALLGEMEINE GESCHÄFTSBEDINGUNGEN (TEIL 1 - ZIFFER 1 BIS 5) -->
          <div class="page-container">
            <div class="logo-container">
              <img src="/doclaser_logo_new.png" alt="DOC LASER Logo" />
            </div>

            <div style="font-weight: 700; font-size: 10pt; margin-bottom: 2px;">Allgemeine Geschäftsbedingungen der DOC Laser GmbH</div>
            <div style="font-size: 8pt; color: #444; margin-bottom: 8px;">Gerätekauf zwischen Unternehmern &middot; Stand 18. September 2026 &middot; Ausschließlich für Unternehmer gemäß § 14 BGB</div>

            <div class="agb-text">
              <h3>1 Geltung und Rangfolge</h3>
              <p>Diese AGB gelten für den im Kaufvertrag bzw. Ratenkaufvertrag bezeichneten Gerätekauf durch Unternehmer gemäß § 14 BGB. Individuelle Vereinbarungen bleiben stets vorrangig. Im Übrigen gehen die im Vertrag ausgefüllten Regelungen diesen AGB vor. Abweichende Bedingungen des Käufers gelten nur bei ausdrücklicher Bestätigung. Personenbezogene Daten werden nur nach den geltenden Vorschriften verarbeitet.</p>

              <h3>2 Beschaffenheit und Nutzungszweck</h3>
              <p>Geschuldet sind das vereinbarte Gerät, seine vereinbarte Beschaffenheit und die im Vertrag und seinen Anlagen aufgeführten Leistungen. Die gesetzlichen Anforderungen an die Mangelfreiheit bleiben unberührt. Änderungen des Modells, der wesentlichen technischen Eigenschaften oder des Lieferumfangs bedürfen einer Vereinbarung. Der Verkäufer übergibt die für das konkrete Gerät gesetzlich erforderlichen Anleitungen, Sicherheitsinformationen und Konformitätsunterlagen.</p>
              <p>Ein bestimmter Behandlungs- oder wirtschaftlicher Erfolg wird nur geschuldet, wenn dies ausdrücklich vereinbart wurde. Vereinbarte Leistungsmerkmale sowie die gesetzlichen Mängel- und Haftungsansprüche werden dadurch nicht eingeschränkt. Der Käufer darf das Gerät nur bestimmungsgemäß und unter Beachtung der geltenden Betreiber- und Anwendungsvorschriften einsetzen.</p>

              <h3>3 Preise Zahlung und Verzug</h3>
              <p>Es gelten die im Kaufvertrag ausgewiesenen Preise. Weitere Entgelte werden nur bei entsprechender Vereinbarung geschuldet. Bei Zahlungsverzug gelten die gesetzlichen Vorschriften, insbesondere Verzugszinsen und Pauschalen nach §§ 286, 288 BGB. Der Käufer behält seine gesetzlichen Aufrechnungs-, Leistungsverweigerungs- und Zurückbehaltungsrechte. Vertragsstrafen oder pauschale Stornogebühren werden nicht vereinbart.</p>

              <h3>4 Lieferung Transport und Verzögerungen</h3>
              <p>Lieferort, Lieferfrist und der Umfang von Aufbau, Inbetriebnahme und Einweisung ergeben sich aus dem Kaufvertrag. Nicht vereinbarte Zusatzleistungen werden nicht vorausgesetzt. Soweit Ratenzahlung oder Anzahlung vereinbart ist, setzt die Auslieferung des Gerätes den vollständigen Eingang der vereinbarten Anzahlung auf dem Geschäftskonto des Verkäufers voraus.</p>
              <p>Bei absehbaren Verzögerungen informiert der Verkäufer den Käufer unverzüglich über Ursache und voraussichtliche Dauer. Bei Abholung geht die Gefahr mit Übergabe über. Bei Versendung auf Verlangen des Käufers gilt § 447 BGB. Der Verkäufer haftet für sorgfältige Verpackung und Auswahl des Transporteurs.</p>

              <h3>5 Eigentumsvorbehalt</h3>
              <p>Das Gerät bleibt bis zur vollständigen Zahlung sämtlicher Raten und des gesamten Kaufpreises Eigentum des Verkäufers. Bis dahin darf der Käufer es ohne vorherige schriftliche Zustimmung des Verkäufers weder veräußern noch verpfänden oder zur Sicherheit übereignen. Zugriffe Dritter auf das unter Eigentumsvorbehalt stehende Gerät sind dem Verkäufer unverzüglich schriftlich anzuzeigen.</p>
              <p>Bei Zahlungsverzug von mehr als zwei aufeinanderfolgenden Raten ist der Verkäufer berechtigt, nach den gesetzlichen Vorschriften vom Vertrag zurückzutreten und die Herausgabe des Gerätes zu verlangen.</p>
            </div>

            ${pageFooter}
          </div>

          <!-- PAGE 4: ALLGEMEINE GESCHÄFTSBEDINGUNGEN (TEIL 2 - ZIFFER 6 BIS 10) -->
          <div class="page-container">
            <div class="logo-container">
              <img src="/doclaser_logo_new.png" alt="DOC LASER Logo" />
            </div>

            <div style="font-weight: 700; font-size: 10pt; margin-bottom: 2px;">Allgemeine Geschäftsbedingungen der DOC Laser GmbH (Fortsetzung)</div>
            <div style="font-size: 8pt; color: #444; margin-bottom: 8px;">DOC Laser GmbH &middot; Fortsetzung AGB &middot; Stand 18. September 2026</div>

            <div class="agb-text">
              <h3>6 Gesetzliche Mängelrechte</h3>
              <p>Bei Sach- und Rechtsmängeln gelten die gesetzlichen Rechte und Verjährungsfristen, insbesondere §§ 434 ff. BGB. Die regelmäßige Verjährungsfrist für Mängelansprüche bei beweglichen Sachen beträgt zwei Jahre ab Ablieferung; gesetzliche Sonderregelungen bleiben unberührt. Der Verkäufer gewährt Nacherfüllung nach den gesetzlichen Vorschriften und trägt die hierfür gesetzlich geschuldeten Kosten.</p>
              <p>Ein unbegrenztes Nachbesserungsrecht wird nicht vereinbart. Rücktritt, Minderung sowie Schadens- und Aufwendungsersatz bleiben unter den jeweiligen gesetzlichen Voraussetzungen möglich. Auch Handstücke, Zubehör und im Vertrag enthaltene kostenlose Zugaben unterliegen den gesetzlichen Mängelrechten. Normaler Verschleiß oder ein erst nach Gefahrübergang vom Käufer verursachter Schaden begründet für sich allein keinen Sachmangel bei Gefahrübergang.</p>
              <p>Ein gebrochenes Siegel, die Wartung durch einen Dritten oder das Fehlen der Originalverpackung führt nicht pauschal zum Verlust gesetzlicher Mängelrechte. Verantwortlichkeit und Ursächlichkeit sind nach den gesetzlichen Regeln zu beurteilen. Ist der Kauf für beide Seiten ein Handelsgeschäft, gelten die Untersuchungs- und Rügepflichten nach § 377 HGB.</p>

              <h3>7 Haftung</h3>
              <p>Der Verkäufer haftet unbeschränkt bei Vorsatz und grober Fahrlässigkeit, bei schuldhafter Verletzung von Leben, Körper oder Gesundheit, bei arglistigem Verschweigen eines Mangels sowie nach zwingenden gesetzlichen Vorschriften, insbesondere dem Produkthaftungsgesetz. Für übernommene Garantien haftet sie im Umfang der jeweiligen Garantie.</p>
              <p>Bei einfacher Fahrlässigkeit haftet der Verkäufer für die Verletzung wesentlicher Vertragspflichten, deren Erfüllung die ordnungsgemäße Durchführung des Vertrags erst ermöglicht und auf deren Einhaltung der Käufer regelmäßig vertrauen darf. Die Haftung ist in diesem Fall auf den vertragstypischen, vorhersehbaren Schaden begrenzt. Im Übrigen ist die Haftung bei einfacher Fahrlässigkeit ausgeschlossen.</p>

              <h3>8 Wartung Verpackung und Ersatzgeräte</h3>
              <p>Maßgeblich für Pflege, Wartung und Betriebsmittel sind die zum konkreten Gerät übergebenen Herstellerunterlagen. Kostenpflichtige Wartungs- oder Reparaturaufträge sind gesondert zu vereinbaren. Eine ausschließliche Wartungsbindung an den Verkäufer oder eine zusätzliche Fernsperre wird durch diesen Vertrag nicht vereinbart.</p>
              <p>Die mitgelieferte Transportverpackung geht, sofern keine gesonderte Leihvereinbarung geschlossen wird, mit dem Gerät in das Eigentum des Käufers über. Für Rücksendungen ist eine geeignete Schutzverpackung zu verwenden; die Parteien stimmen den Transport zuvor ab. Die gesetzliche Kosten- und Gefahrtragung bei Nacherfüllung bleibt unberührt. Ein Anspruch auf ein Leihgerät entsteht nur durch ausdrückliche Vereinbarung; etwaige Nutzungskosten sind vorher festzulegen.</p>

              <h3>9 Datenschutz</h3>
              <p>Personenbezogene Daten werden nur im Rahmen der geltenden Datenschutzvorschriften verarbeitet. Der Verkäufer stellt die erforderlichen Datenschutzinformationen nach Art. 13 beziehungsweise Art. 14 DSGVO gesondert bereit. Dieser Vertrag enthält keine pauschale Einwilligung in Bonitätsabfragen, Werbung oder die Anfertigung von Ausweiskopien.</p>

              <h3>10 Schlussbestimmungen</h3>
              <p>Es gilt deutsches Recht unter Ausschluss des UN-Kaufrechts. Es gelten die gesetzlichen Gerichtsstände. Individuelle Vereinbarungen bleiben unabhängig von ihrer Form vorrangig. Für unwirksame oder nicht einbezogene AGB gelten die gesetzlichen Rechtsfolgen des § 306 BGB; eine automatische Ersetzung durch die wirtschaftlich nächstliegende Regelung wird nicht vereinbart.</p>
            </div>

            <div style="font-size: 8pt; margin-top: 15px; border-top: 1px solid #ccc; padding-top: 8px;">
              <div style="display: flex; justify-content: space-between; align-items: flex-end;">
                <div>Die vorstehenden Allgemeinen Geschäftsbedingungen werden vollumfänglich anerkannt.</div>
                <div style="width: 45%; text-align: center;">
                  <div class="sig-line"></div>
                  <strong style="font-size: 7.5pt;">Ort / Datum &nbsp;&middot;&nbsp; Unterschrift Käufer</strong>
                </div>
              </div>
            </div>

            ${pageFooter}
          </div>

          <!-- PAGE 5: GARANTIE UND BETRIEBSHINWEISE -->
          <div class="page-container">
            <div class="logo-container">
              <img src="/doclaser_logo_new.png" alt="DOC LASER Logo" />
            </div>

            <div class="meta-bar">
              <div><strong>Garantie und Betriebshinweise</strong></div>
              <div>Vertragsnummer: <strong>${c.contract_number}</strong></div>
              <div>Modell: <strong>${c.product?.name || ''}</strong></div>
            </div>

            <div class="agb-text" style="font-size: 8pt; line-height: 1.35;">
              <h3>1 Zusätzliche Gerätegarantie ${isNoWarranty ? '(Keine)' : `(${finalWarranty})`}</h3>
              <p>Garantiegeberin ist die DOC Laser GmbH, Auf dem Sand 34, 40721 Hilden, Deutschland, Telefon 015566812810. ${warrantyClauseText} Der räumliche Geltungsbereich ist Deutschland. Die gesetzlichen Rechte gegen den Verkäufer bestehen unabhängig von dieser Garantie und werden durch sie nicht eingeschränkt.</p>

              <h3>2 Umfang der Garantie</h3>
              <p>Die Garantie erfasst Material- und Herstellungsfehler an den elektrischen und elektronischen Bauteilen im Geräteinneren sowie Funktionsfehler des Displays. Die Garantiegeberin repariert betroffene Bauteile unentgeltlich oder ersetzt sie nach ihrer Wahl durch gleichwertige mangelfreie Teile. Erfasst sind die erforderlichen Arbeits- und Materialkosten sowie die erforderlichen, zuvor abgestimmten Transporte innerhalb Deutschlands.</p>
              <p>Handstücke, Verbrauchsmaterialien und Verschleißteile sind von dieser zusätzlichen Garantie ausgenommen. Gesetzliche Mängelrechte für diese Bestandteile bleiben bestehen. Normaler Verschleiß, Unfallschäden und Schäden durch unsachgemäße Verwendung sind keine Garantiefälle. Glasbruch ist nur dann ausgeschlossen, wenn er nicht auf einem von der Garantie erfassten Fehler beruht.</p>

              <h3>3 Wartung und Eingriffe</h3>
              <p>Die Wartungs- und Pflegevorgaben ergeben sich ausschließlich aus den zum jeweiligen Modell übergebenen Unterlagen. Ein Garantieanspruch entfällt nur, soweit der geltend gemachte Schaden auf der Missachtung dieser Vorgaben, einem unsachgemäßen Eingriff, einer Manipulation oder nicht geeigneten Betriebsmitteln beruht. Allein das Öffnen eines Siegels oder eine fachgerechte Wartung durch einen anderen qualifizierten Betrieb beseitigt den Garantieanspruch nicht.</p>

              <h3>4 Abwicklung</h3>
              <p>Während der Garantiezeit auftretende Fehler sind mit Fehlerbeschreibung, Modell, Seriennummer und Liefernachweis anzuzeigen. Eine verspätete Anzeige führt nicht allein zum Anspruchsverlust. Versand und Verpackung sind vorher abzustimmen; eine gleichwertige Ersatzverpackung genügt. Garantieleistungen verlängern die Garantiezeit nicht und lassen sie nicht neu beginnen. Gesetzliche Verjährungsregeln bleiben unberührt. Für sonstige Schadensersatzansprüche gelten die Haftungsregeln der AGB einschließlich der Ausnahmen für zwingende Haftung.</p>

              <h3>5 Einweisung und rechtmäßiger Betrieb</h3>
              <p>Der Käufer beachtet die geräte- und anwendungsbezogenen Vorschriften, bei anwendbarer NiSV insbesondere Betreiberpflichten, Anzeige, Dokumentation, Fachkunde und ärztliche Anwendungsvorbehalte. Eine Geräteeinweisung ersetzt diese Nachweise nicht. Produkt- und Informationspflichten des Verkäufers bleiben unberührt.</p>
            </div>

            <div style="font-size: 8pt; margin-top: 10px; margin-bottom: 6px; background: #fafafa; border: 1px solid #ddd; padding: 6px 10px;">
              <div><strong>Übergebene Anleitung und Wartungsplan:</strong> Modellspezifisches Benutzerhandbuch und Wartungsvorgaben</div>
              <div style="margin-top: 4px;"><strong>Einweisung / Schulung erfolgt durch / am:</strong> DOC Laser Fachteam &middot; Gemäß separater Terminvereinbarung</div>
            </div>

            <div style="font-size: 7.2pt; color: #444; margin-bottom: 8px;">
              Die folgenden Unterschriften dokumentieren die Kenntnisnahme der Garantiebedingungen sowie die tatsächliche Übergabe der Unterlagen und Einweisung.
            </div>

            <div class="signature-area" style="margin-top: 8px;">
              <div class="sig-box">
                <div class="sig-line"></div>
                <strong style="font-size: 7.5pt;">Ort / Datum &nbsp;&middot;&nbsp; Unterschrift Käufer</strong><br>
                <span style="font-size: 7pt; color: #555;">(nach tatsächlicher Übergabe / Einweisung)</span>
              </div>
              <div class="sig-box">
                <div class="sig-line"></div>
                <strong style="font-size: 7.5pt;">Ort / Datum &nbsp;&middot;&nbsp; Unterschrift DOC Laser GmbH</strong><br>
                <span style="font-size: 7pt; color: #555;">(nach tatsächlicher Übergabe / Einweisung)</span>
              </div>
            </div>

            ${pageFooter}
          </div>

          <!-- PAGE 6: AUFTRAGSBESTÄTIGUNG -->
          <div class="page-container">
            <div class="logo-container">
              <img src="/doclaser_logo_new.png" alt="DOC LASER Logo" />
            </div>

            <div class="header-flex">
              <div class="header-left">
                <h1>Auftragsbestätigung</h1>
                <div style="font-size: 8.5pt; color: #444; margin-bottom: 6px;">Zum bereits geschlossenen Ratenkaufvertrag &middot; keine Änderung der Vertragsbedingungen</div>
              </div>
            </div>

            <div class="meta-bar">
              <div>Vertragsnummer: <strong>${c.contract_number}</strong></div>
              <div>Vertragsdatum: <strong>${formattedStartDate}</strong></div>
              <div>Bestätigungsdatum: <strong>${formattedCreatedDate}</strong></div>
              <div>Kundennummer: <strong>${c.customer?.customer_number || '—'}</strong></div>
            </div>

            <table class="info-table" style="font-size: 8.5pt; margin-bottom: 8px;">
              <tr>
                <td style="width: 20%; font-weight: 600;">Käufer:</td>
                <td style="width: 80%;"><span class="underline-field" style="width: 95%;">${c.customer?.company_name || customerFullName}</span></td>
              </tr>
              <tr>
                <td style="font-weight: 600;">Rechnungsanschrift:</td>
                <td><span class="underline-field" style="width: 95%;">${c.customer?.street || ''}, ${c.customer?.country_code ? `${c.customer.country_code}-` : ''}${c.customer?.zip || ''} ${c.customer?.city || ''}</span></td>
              </tr>
              <tr>
                <td style="font-weight: 600;">Lieferanschrift:</td>
                <td><span class="underline-field" style="width: 95%;">${c.delivery_address || 'Wie Rechnungsanschrift'}</span></td>
              </tr>
            </table>

            <div style="font-size: 8pt; margin-bottom: 6px;">
              Sehr geehrte/r Kunde/in <span class="underline-field" style="width: 200px;">${customerLastName}</span>, wir danken für Ihren Auftrag, den wir wie folgt bestätigen:
            </div>

            <table class="price-table">
              <thead>
                <tr>
                  <th style="width: 50%;">Gerät / Modell</th>
                  <th style="width: 15%; text-align: center;">Anzahl</th>
                  <th style="width: 35%; text-align: right;">Einzelpreis netto</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><span class="underline-field" style="width: 95%; font-weight: 600;">${c.product?.name || ''}</span></td>
                  <td style="text-align: center;">1</td>
                  <td style="text-align: right;"><span class="underline-field" style="width: 80px; text-align: right;">${baseAmount.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span> €</td>
                </tr>
              </tbody>
            </table>

            ${giftItems.length > 0 ? `
            <div style="font-size: 8pt; margin-bottom: 6px;">
              <strong>Geschenkartikel &middot; kostenlose Zugaben laut Vertrag:</strong><br>
              <div style="margin-left: 15px; margin-top: 3px;">
                ${giftLinesHtml}
              </div>
            </div>
            ` : ''}

            <table class="price-table" style="margin-top: 6px; margin-bottom: 8px;">
              <tbody>
                <tr>
                  <td style="width: 65%;">Gesamtnettobetrag einschließlich Nebenleistungen</td>
                  <td style="width: 35%; text-align: right;"><span class="underline-field" style="width: 90px; text-align: right;">${totalNet.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span> €</td>
                </tr>
                <tr>
                  <td>Umsatzsteuer 19 %</td>
                  <td style="text-align: right;"><span class="underline-field" style="width: 90px; text-align: right;">${vat.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span> €</td>
                </tr>
                <tr style="font-weight: 700; background: #f0f4f8;">
                  <td>Gesamtbetrag brutto</td>
                  <td style="text-align: right;"><span class="underline-field" style="width: 100px; text-align: right; font-weight: 700;">${totalGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span> €</td>
                </tr>
                <tr style="background: #fafafa;">
                  <td><strong>Vereinbarte Anzahlung brutto (fällig sofort)</strong></td>
                  <td style="text-align: right; font-weight: 600;"><span class="underline-field" style="width: 90px; text-align: right;">${downPaymentGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span> €</td>
                </tr>
                <tr style="background: #fafafa;">
                  <td><strong>Monatliche Raten (${installmentDur} Monate)</strong></td>
                  <td style="text-align: right; font-weight: 600;"><span class="underline-field" style="width: 90px; text-align: right;">${monthlyRateGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span> € / Monat</td>
                </tr>
              </tbody>
            </table>

            <div style="font-size: 7.5pt; text-align: justify; line-height: 1.25; margin-bottom: 8px;">
              <strong>Zahlungsziel:</strong> Ratenzahlung (Anzahlung sofort, Rest in ${installmentDur} Monatsraten zum 1. d. M.).<br>
              <strong>Lieferfrist:</strong> ${c.delivery_days ? `${c.delivery_days} Tage nach Eingang der vereinbarten Anzahlung` : 'Nach Vereinbarung'}.<br>
              Es gelten der unterzeichnete Ratenkaufvertrag einschließlich seiner Anlagen, die darin einbezogenen AGB und die Garantiebedingungen. Im Zweifel ist der Ratenkaufvertrag maßgeblich.
            </div>

            <div style="display: flex; justify-content: space-between; align-items: flex-end; margin-top: 10px;">
              <div style="font-size: 8pt; line-height: 1.3;">
                Wir danken für das entgegengebrachte Vertrauen.<br>
                Mit freundlichen Grüßen<br>
                <strong>DOC Laser GmbH</strong>
              </div>
              <div style="width: 45%; text-align: center;">
                <div class="sig-line"></div>
                <strong style="font-size: 7.5pt;">Ort / Datum &nbsp;&middot;&nbsp; Unterschrift DOC Laser GmbH</strong><br>
                <span style="font-size: 7pt; color: #555;">Ali Yavuz (Geschäftsführung)</span>
              </div>
            </div>

            ${pageFooter}
          </div>

          <!-- PAGE 7: SEPA-BASISLASTSCHRIFTMANDAT -->
          <div class="page-container">
            <div class="logo-container">
              <img src="/doclaser_logo_new.png" alt="DOC LASER Logo" />
            </div>

            <div class="header-flex">
              <div class="header-left">
                <h1>SEPA-Basislastschriftmandat</h1>
                <div style="font-size: 8.5pt; color: #444; margin-bottom: 8px;">Wiederkehrende Zahlungen für Ratenkaufvertrag ${c.contract_number}</div>
              </div>
              <div class="header-right" style="font-size: 8pt;">
                <strong>Gläubiger-Identifikationsnummer:</strong><br>
                DE14ZZZ00002624451<br>
                <strong>Mandatsreferenz:</strong><br>
                ${c.contract_number}
              </div>
            </div>

            <div style="font-size: 8.5pt; margin-bottom: 12px; line-height: 1.4;">
              <strong>Zahlungsempfängerin:</strong> DOC Laser GmbH &middot; Auf dem Sand 34 &middot; 40721 Hilden &middot; Deutschland
            </div>

            <div class="highlight-box" style="font-size: 8.5pt;">
              <strong>Einzugsbetrag:</strong> Monatliche Rate in Höhe von <strong>${monthlyRateGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € brutto</strong> für eine Gesamtlaufzeit von <strong>${installmentDur} Monaten</strong> ab Lieferung / Vereinbarung.
            </div>

            <div style="font-size: 8.5pt; text-align: justify; line-height: 1.4; margin-bottom: 15px;">
              ${sepaText}
            </div>

            <h2 style="font-size: 9.5pt;">Kontoverbindung des Zahlungspflichtigen (Käufer):</h2>
            <table class="info-table" style="font-size: 9pt; margin-bottom: 20px;">
              <tr>
                <td style="width: 25%; font-weight: 600; padding: 5px 0;">Name des Kontoinhabers:</td>
                <td style="width: 75%; padding: 5px 0;"><span class="underline-field" style="width: 95%;">${customerFullName || c.customer?.company_name || ''}</span></td>
              </tr>
              <tr>
                <td style="font-weight: 600; padding: 5px 0;">Straße und Hausnummer:</td>
                <td style="padding: 5px 0;"><span class="underline-field" style="width: 95%;">${c.customer?.street || ''}</span></td>
              </tr>
              <tr>
                <td style="font-weight: 600; padding: 5px 0;">PLZ und Ort:</td>
                <td style="padding: 5px 0;"><span class="underline-field" style="width: 95%;">${c.customer?.country_code ? `${c.customer.country_code}-` : ''}${c.customer?.zip || ''} ${c.customer?.city || ''}</span></td>
              </tr>
              <tr>
                <td style="font-weight: 600; padding: 5px 0;">Kreditinstitut (Bank):</td>
                <td style="padding: 5px 0;"><span class="underline-field" style="width: 95%;"></span></td>
              </tr>
              <tr>
                <td style="font-weight: 600; padding: 5px 0;">IBAN:</td>
                <td style="padding: 5px 0;"><span class="underline-field" style="width: 95%; font-family: monospace; font-size: 10pt;"></span></td>
              </tr>
              <tr>
                <td style="font-weight: 600; padding: 5px 0;">BIC / SWIFT:</td>
                <td style="padding: 5px 0;"><span class="underline-field" style="width: 60%; font-family: monospace;"></span></td>
              </tr>
            </table>

            <div class="signature-area" style="margin-top: 35px;">
              <div style="width: 70%;">
                <div class="sig-line"></div>
                <strong style="font-size: 8pt;">Ort, Datum und <span style="position: relative; display: inline-block;"><img src="/sign_here.png" style="position: absolute; left: -26px; bottom: 2px; height: 24px;" alt="sign here" />Unterschrift des Kontoinhabers</span></strong>
              </div>
            </div>

            ${pageFooter}
          </div>

          <!-- PAGE 8: SELBSTSCHULDNERISCHE BÜRGSCHAFT -->
          <div class="page-container">
            <div class="logo-container">
              <img src="/doclaser_logo_new.png" alt="DOC LASER Logo" />
            </div>

            <h1>Selbstschuldnerische Bürgschaft</h1>
            <div style="font-size: 8.5pt; color: #444; margin-bottom: 8px;">Für Verbindlichkeiten aus dem Ratenkaufvertrag Nr. ${c.contract_number}</div>

            <div style="font-size: 8.5pt; font-weight: 600; margin-bottom: 3px;">Angaben zum Bürgen:</div>
            <table class="info-table" style="font-size: 8.5pt; margin-bottom: 8px;">
              <tr>
                <td style="width: 25%; font-weight: 600;">Name, Vorname des Bürgen:</td>
                <td style="width: 75%;"><span class="underline-field" style="width: 95%;">${c.guarantor_first_name || ''} ${c.guarantor_last_name || ''}</span></td>
              </tr>
              <tr>
                <td style="font-weight: 600;">Straße und Hausnummer:</td>
                <td><span class="underline-field" style="width: 95%;">${c.guarantor_street || ''}</span></td>
              </tr>
              <tr>
                <td style="font-weight: 600;">PLZ / Ort:</td>
                <td><span class="underline-field" style="width: 95%;">${c.guarantor_zip_ort || ''}</span></td>
              </tr>
              <tr>
                <td style="font-weight: 600;">Geburtsdatum:</td>
                <td><span class="underline-field" style="width: 95%;">${c.guarantor_dob || ''}</span></td>
              </tr>
              <tr>
                <td style="font-weight: 600;">Telefon / E-Mail:</td>
                <td><span class="underline-field" style="width: 95%;">${c.guarantor_phone || ''} &middot; ${c.guarantor_email || ''}</span></td>
              </tr>
            </table>

            <div style="font-size: 8pt; margin-bottom: 6px;">
              Der Bürge übernimmt die selbstschuldnerische Bürgschaft für alle gegenwärtigen und künftigen Verbindlichkeiten des Käufers:
            </div>

            <table class="info-table" style="font-size: 8.5pt; margin-bottom: 8px; background: #fafafa; border: 1px solid #ddd; padding: 4px 8px;">
              <tr>
                <td style="width: 25%; font-weight: 600;">Hauptschuldner (Käufer):</td>
                <td style="width: 75%;"><strong>${customerFullName} &middot; ${c.customer?.company_name || ''}</strong></td>
              </tr>
              <tr>
                <td style="font-weight: 600;">Anschrift des Käufers:</td>
                <td>${c.customer?.street || ''}, ${c.customer?.country_code ? `${c.customer.country_code}-` : ''}${c.customer?.zip || ''} ${c.customer?.city || ''}</td>
              </tr>
              <tr>
                <td style="font-weight: 600;">Bürgschaftsbetrag:</td>
                <td><strong>${totalGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €</strong> (Kaufpreis brutto) zzgl. Verzugszinsen und Nebenkosten</td>
              </tr>
            </table>

            <div class="agb-text" style="font-size: 8pt; line-height: 1.35; margin-bottom: 12px;">
              ${buergschaftText}
            </div>

            <div class="signature-area" style="margin-top: 25px;">
              <div style="width: 70%;">
                <div class="sig-line"></div>
                <strong style="font-size: 8pt;">Ort, Datum und <span style="position: relative; display: inline-block;"><img src="/sign_here.png" style="position: absolute; left: -26px; bottom: 2px; height: 24px;" alt="sign here" />Unterschrift des Bürgen</span></strong><br>
                <span style="font-size: 7.5pt; color: #555;">(Bitte im Original zusammen mit einer Kopie des Personalausweises einreichen)</span>
              </div>
            </div>

            ${pageFooter}
          </div>

          <!-- PAGE 9: KENNTNISNAHME & EINVERSTÄNDNISERKLÄRUNG -->
          <div class="page-container">
            <div class="logo-container" style="text-align: center; margin-bottom: 25px;">
              <img src="/doclaser_logo_new.png" alt="DOC LASER Logo" style="height: 30px;" />
            </div>

            <h1 style="text-align: center; font-size: 15pt; margin-bottom: 25px;">Bestätigung der Kenntnisnahme / Einverständniserklärung</h1>

            <div style="font-size: 11pt; line-height: 1.6; text-align: justify; margin-bottom: 30px; max-width: 800px; margin-left: auto; margin-right: auto;">
              <p style="margin-bottom: 18px;">
                Die gesetzlichen Mängelrechte bestehen unabhängig von der zusätzlichen Gerätegarantie. Ein geöffnetes Siegel führt nicht pauschal zum Verlust dieser Rechte.
              </p>
              <p style="margin-bottom: 18px;">
                Wartung, Pflege und geeignete Betriebsmittel richten sich nach den Unterlagen des jeweiligen Gerätemodells. Die darin angegebenen Vorgaben sind verbindlich zu beachten.
              </p>
              <p style="margin-bottom: 18px;">
                Ein Garantieanspruch entfällt nur, soweit der Schaden auf unsachgemäßen Eingriffen oder der Missachtung der Pflege- und Wartungsvorgaben beruht. Eine fachgerechte Fremdwartung führt allein nicht zum Anspruchsverlust.
              </p>
              <p style="margin-bottom: 40px;">
                ${declarationText}
              </p>

              <div style="font-size: 12pt; border-bottom: 1px solid #000; display: inline-block; padding-bottom: 4px; width: 85%;">
                Ort / Datum und <span style="position: relative; display: inline-block;"><img src="/sign_here.png" style="position: absolute; left: -32px; bottom: 4px; height: 32px;" alt="sign here" />Unterschrift des Käufers</span>
              </div>
            </div>

            ${pageFooter}
          </div>

        </body>
        </html>`;
    }


    printWindow.document.open();
    printWindow.document.write(printContent);
    printWindow.document.close();
    if (pdfTitle) printWindow.document.title = pdfTitle;
    
    printWindow.onload = () => {
      if (pdfTitle) printWindow.document.title = pdfTitle;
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
      const res = await axios.post(`/api/contracts/${contract.id}/invoice`);
      const invNum = res.data?.invoice_number ? ` (${res.data.invoice_number})` : '';
      fetchData();
      if (confirm(`Rechnung${invNum} erfolgreich generiert!\n\nSie finden diese unter "Verkäufe" und "Rechnungen".\n\nMöchten Sie jetzt direkt zur Rechnungsansicht wechseln?`)) {
        navigate('/sales?filter=invoices');
      }
    } catch (error: any) {
      console.error('Error generating invoice', error);
      const msg = error.response?.data?.error || error.message || 'Fehler beim Generieren der Rechnung.';
      alert(`Fehler beim Generieren der Rechnung: ${msg}`);
    }
  };

  const handlePrintOrderConfirmation = async (c: Contract) => {
    let settings: Record<string, string> = {};
    try {
      const { data } = await axios.get('/api/settings');
      settings = data;
    } catch (e) {
      console.error('Error fetching settings for AB print:', e);
    }

    const companyName = settings.briefkopf_company || 'DOC Laser GmbH';
    const street = settings.briefkopf_street || 'Auf dem Sand 34';
    const city = settings.briefkopf_city || '40721 Hilden';
    const phone = settings.briefkopf_phone || '02103 / 9165828';
    const email = settings.briefkopf_email || 'info@doclaser.de';
    const website = settings.briefkopf_website || 'www.doclaser.de';
    const iban = settings.briefkopf_iban || 'DE31 3004 0000 0106 7180 00';
    const bic = settings.briefkopf_bic || 'COBADEFFXXX';
    const bank = settings.briefkopf_bank || 'Commerzbank Düsseldorf';
    const vatid = settings.briefkopf_vatid || 'DE123456789';
    const hrb = settings.briefkopf_hrb || 'Amtsgericht Düsseldorf HRB';
    const logoUrl = settings.briefkopf_logo || '';

    // Convert logo to Base64 so it prints reliably
    let logoBase64 = '';
    const logoCandidates = [
      logoUrl,
      '/doclaser_logo_new.png',
      '/uploads/1784901770049-460608071-Doclaser_Logo_.png',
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
        console.warn('Could not load logo for AB print:', cand, err);
      }
    }

    const customerLastName = (c.last_name_gewerbe || c.customer?.last_name || c.customer?.contact_person || '').trim();
    const customerFirstName = (c.first_name_gewerbe || c.customer?.first_name || '').trim();
    const customerCompany = (c.company_name_gewerbe || c.customer?.company_name || '').trim();
    const customerFullName = [customerFirstName, customerLastName].filter(Boolean).join(' ');

    const custStreet = c.street_gewerbe || c.customer?.street || '';
    const custZipCity = c.zip_ort_gewerbe || [c.customer?.zip, c.customer?.city].filter(Boolean).join(' ');
    const custCountry = c.country_gewerbe || (c.customer?.country_code === 'DE' ? 'Deutschland' : c.customer?.country_code) || 'Deutschland';

    const formattedStartDate = new Date(c.start_date).toLocaleDateString('de-DE');
    const todayDate = new Date().toLocaleDateString('de-DE');

    const pdfTitle = `Auftragsbestaetigung_${c.contract_number}_${(customerCompany || customerLastName || 'Kunde').replace(/\s+/g, '_')}`;

    // Base amount + additional products
    const baseAmount = c.amount || 0;
    let additionalTotal = 0;
    const additionalItems: Array<{ name: string; quantity: number; price: number; isGift?: boolean }> = [];
    if (c.additional_products) {
      try {
        const addProds = JSON.parse(c.additional_products);
        if (Array.isArray(addProds)) {
          addProds.forEach((ap: any) => {
            const prodName = products.find(p => p.id === ap.productId)?.name || ap.name || 'Zusatzartikel';
            const qty = ap.quantity || 1;
            const pr = ap.price || 0;
            const isGift = !!ap.isGift;
            additionalItems.push({ name: prodName, quantity: qty, price: pr, isGift });
            if (!isGift) {
              additionalTotal += qty * pr;
            }
          });
        }
      } catch (e) {
        console.error('Error parsing additional_products', e);
      }
    }

    const totalNet = baseAmount + additionalTotal;
    const vat = totalNet * 0.19;
    const totalGross = totalNet * 1.19;

    // Free gifts / accessories
    const giftItems: string[] = [
      ...getActiveGiftTexts(c.gifts_json),
      ...(c.zubehoer_text || '')
        .split(/\r?\n/)
        .map(s => s.trim())
        .filter(Boolean)
    ];
    additionalItems.filter(it => it.isGift).forEach(it => {
      giftItems.push(`${it.quantity > 1 ? it.quantity + 'x ' : ''}${it.name}`);
    });

    const isRatenkauf = c.contract_type === 'Ratenkaufvertrag';
    const hasAnzahlung = (c.down_payment ?? 0) > 0 || c.rental_duration === 'anzahlung_restzahlung' || isRatenkauf;
    const downPaymentNet = c.down_payment || 0;
    const downPaymentGross = downPaymentNet * 1.19;
    const restGross = Math.max(0, totalGross - downPaymentGross);

    const installmentDuration = c.installment_duration || (isRatenkauf ? 12 : null);
    const monthlyRate = installmentDuration ? (restGross / installmentDuration) : (c.monthly_rent || null);

    // QR Code for bank transfer
    let qrDataUrl = '';
    try {
      const QRCode = (await import('qrcode')).default;
      const payAmount = (hasAnzahlung && downPaymentGross > 0 ? downPaymentGross : totalGross).toFixed(2);
      const purpose = `AB ${c.contract_number} KD ${c.customer?.customer_number || customerLastName}`;
      const epcString = `BCD\n002\n1\nSCT\n${bic.replace(/\s+/g, '')}\n${companyName}\n${iban.replace(/\s+/g, '')}\nEUR${payAmount}\n\n${purpose.substring(0, 140)}\n`;
      qrDataUrl = await QRCode.toDataURL(epcString, { width: 100, margin: 1 });
    } catch (e) {
      console.error('Error generating QR code for AB', e);
    }

    const mainProductName = c.product?.name || c.title || 'Medizintechnik-System';
    const mainProductQty = c.quantity || 1;
    const mainProductUnitPrice = (c.quantity && c.quantity > 1) ? (baseAmount / c.quantity) : baseAmount;

    let itemsTableRows = `
      <tr>
        <td style="padding: 7px 8px; border-bottom: 1px solid #e2e8f0; text-align: center; color: #64748b; font-weight: 600;">1</td>
        <td style="padding: 7px 8px; border-bottom: 1px solid #e2e8f0;">
          <strong style="color: #0f172a; font-size: 9.5pt;">${mainProductName}</strong>
          <div style="font-size: 8pt; color: #64748b; margin-top: 2px;">
            ${c.serial_number ? `Serien-Nr.: <strong>${c.serial_number}</strong> &middot; ` : ''}
            Zustand: ${c.device_condition || 'neu / unbenutzt'} &middot; Garantie: ${c.warranty || '24 Monate'}
          </div>
        </td>
        <td style="padding: 7px 8px; border-bottom: 1px solid #e2e8f0; text-align: center; font-weight: 600;">${mainProductQty}</td>
        <td style="padding: 7px 8px; border-bottom: 1px solid #e2e8f0; text-align: right;">€ ${mainProductUnitPrice.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
        <td style="padding: 7px 8px; border-bottom: 1px solid #e2e8f0; text-align: right; font-weight: 700;">€ ${baseAmount.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
      </tr>
    `;

    let posIdx = 2;
    additionalItems.forEach(it => {
      if (it.isGift) {
        itemsTableRows += `
          <tr>
            <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; text-align: center; color: #64748b;">${posIdx++}</td>
            <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0;">
              <strong>${it.name}</strong> <span style="display: inline-block; background: #ecfdf5; color: #047857; font-size: 7.5pt; font-weight: 700; padding: 1px 6px; border-radius: 4px; margin-left: 6px;">Kostenlose Zugabe</span>
            </td>
            <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; text-align: center;">${it.quantity}</td>
            <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; text-align: right; color: #64748b;">€ 0,00</td>
            <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; text-align: right; font-weight: 600; color: #047857;">€ 0,00</td>
          </tr>
        `;
      } else {
        const lineTotal = it.quantity * it.price;
        itemsTableRows += `
          <tr>
            <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; text-align: center; color: #64748b;">${posIdx++}</td>
            <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0;">
              <strong>${it.name}</strong>
            </td>
            <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; text-align: center;">${it.quantity}</td>
            <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; text-align: right;">€ ${it.price.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
            <td style="padding: 6px 8px; border-bottom: 1px solid #e2e8f0; text-align: right; font-weight: 600;">€ ${lineTotal.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
          </tr>
        `;
      }
    });

    const giftBoxHtml = giftItems.length > 0 ? `
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid #00B8EC; border-radius: 6px; padding: 10px 14px; margin-top: 10px; font-size: 8pt;">
        <strong style="color: #0f172a;">Im Auftrag enthaltene kostenlose Zugaben & Zubehör:</strong>
        <div style="margin-top: 4px; color: #334155; line-height: 1.5;">
          ${giftItems.map(g => `&bull; ${g}`).join('&nbsp;&nbsp;|&nbsp;&nbsp;')}
        </div>
      </div>
    ` : '';

    let paymentConditionsText = '';
    if (isRatenkauf) {
      paymentConditionsText = `<strong>Ratenkaufvereinbarung:</strong> Vereinbarte Anzahlung: <strong>€ ${downPaymentGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} brutto</strong> (fällig sofort). Der verbleibende Betrag von € ${restGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} brutto wird in <strong>${installmentDuration} monatlichen Raten</strong> zu je ca. <strong>€ ${monthlyRate ? monthlyRate.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0,00'} brutto</strong> getilgt (erste Rate zu Beginn des Folgemonats nach Zustellung).`;
    } else if (hasAnzahlung) {
      paymentConditionsText = `<strong>Kaufvertrag mit Anzahlung:</strong> Vereinbarte Anzahlung: <strong>€ ${downPaymentGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} brutto</strong> (sofort fällig). Die Restzahlung von <strong>€ ${restGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} brutto</strong> ist vor Lieferung fällig.`;
    } else {
      paymentConditionsText = `<strong>Kauf auf Rechnung / Überweisung:</strong> Der Gesamtbetrag von <strong>€ ${totalGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} brutto</strong> ist gemäß den im Kaufvertrag vereinbarten Zahlungsbedingungen fällig.`;
    }

    const deliveryAddressStr = c.delivery_address || [custStreet, custZipCity, custCountry].filter(Boolean).join(', ') || 'Wie Rechnungsanschrift';
    const deliveryDaysText = c.delivery_days ? `${c.delivery_days} Werktage` : 'ca. 14 Werktage';

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Bitte erlauben Sie Popups für diese Website, um die Auftragsbestätigung zu öffnen.');
      return;
    }

    const printContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>${pdfTitle}</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
          @page {
            size: A4;
            margin: 12mm 15mm 15mm 15mm;
          }
          * {
            box-sizing: border-box;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body {
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
            color: #0f172a;
            margin: 0;
            padding: 0;
            font-size: 8.5pt;
            line-height: 1.45;
            background: #fff;
          }
          .page-wrap {
            width: 100%;
            display: flex;
            flex-direction: column;
            min-height: calc(100vh - 27mm);
            justify-content: space-between;
          }
          .header-top {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            margin-bottom: 22px;
          }
          .sender-small {
            font-size: 7.5pt;
            color: #64748b;
            text-decoration: underline;
            text-decoration-color: #cbd5e1;
            margin-bottom: 8px;
          }
          .recipient-box {
            font-size: 9.5pt;
            line-height: 1.4;
            color: #0f172a;
            min-height: 80px;
          }
          .logo-box {
            text-align: right;
          }
          .logo-box img {
            max-height: 48px;
            max-width: 200px;
            object-fit: contain;
          }
          .meta-card {
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 8px;
            padding: 10px 14px;
            min-width: 250px;
            font-size: 8pt;
          }
          .meta-title {
            font-size: 12pt;
            font-weight: 800;
            color: #00B8EC;
            letter-spacing: 0.5px;
            margin-bottom: 6px;
            text-transform: uppercase;
          }
          .meta-row {
            display: flex;
            justify-content: space-between;
            padding: 2px 0;
          }
          .meta-label {
            color: #64748b;
            font-weight: 500;
          }
          .meta-value {
            font-weight: 700;
            color: #0f172a;
          }
          .doc-heading {
            margin: 12px 0 8px 0;
          }
          .doc-heading h1 {
            font-size: 15pt;
            font-weight: 800;
            color: #0f172a;
            margin: 0 0 2px 0;
          }
          .doc-heading .doc-sub {
            font-size: 8.5pt;
            color: #64748b;
          }
          .salutation {
            margin: 10px 0;
            font-size: 9pt;
            color: #1e293b;
          }
          .table-items {
            width: 100%;
            border-collapse: collapse;
            margin-top: 6px;
            font-size: 8.5pt;
          }
          .table-items th {
            background: #f1f5f9;
            color: #475569;
            font-weight: 700;
            text-transform: uppercase;
            font-size: 7.5pt;
            letter-spacing: 0.5px;
            padding: 6px 8px;
            border-top: 1px solid #cbd5e1;
            border-bottom: 2px solid #cbd5e1;
          }
          .conditions-card {
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 6px;
            padding: 9px 12px;
            margin: 10px 0;
            font-size: 8pt;
            line-height: 1.45;
          }
          .qr-bank-flex {
            display: flex;
            gap: 14px;
            align-items: center;
            background: #f0fdf4;
            border: 1px solid #bbf7d0;
            border-radius: 6px;
            padding: 8px 12px;
            margin: 8px 0;
          }
          .qr-bank-flex .qr-img {
            width: 70px;
            height: 70px;
            border: 1px solid #dcfce7;
            background: #fff;
            padding: 2px;
            border-radius: 4px;
          }
          .signatures-grid {
            display: flex;
            justify-content: space-between;
            margin-top: 18px;
            gap: 25px;
          }
          .sig-col {
            flex: 1;
            text-align: center;
          }
          .sig-line {
            border-bottom: 1px solid #0f172a;
            height: 24px;
            margin-bottom: 4px;
          }
          .sig-label {
            font-size: 7.5pt;
            font-weight: 700;
            color: #334155;
          }
          .sig-sub {
            font-size: 6.5pt;
            color: #64748b;
          }
          .footer {
            margin-top: 14px;
            padding-top: 8px;
            border-top: 1px solid #e2e8f0;
            font-size: 7pt;
            color: #64748b;
            text-align: center;
            line-height: 1.5;
          }
        </style>
      </head>
      <body>
        <div class="page-wrap">
          <div>
            <!-- Header Top -->
            <div class="header-top">
              <div style="flex: 1;">
                <div class="sender-small">${companyName} &middot; ${street} &middot; ${city}</div>
                <div class="recipient-box">
                  ${customerCompany ? `<strong>${customerCompany}</strong><br>` : ''}
                  ${c.customer?.contact_person ? `${c.customer.contact_person}<br>` : (customerFullName ? `${customerFullName}<br>` : '')}
                  ${custStreet ? `${custStreet}<br>` : ''}
                  ${custZipCity ? `${custZipCity}<br>` : ''}
                  ${custCountry && custCountry !== 'Deutschland' ? `${custCountry}` : ''}
                </div>
              </div>

              <div>
                <div class="logo-box" style="margin-bottom: 10px;">
                  ${logoBase64 ? `<img src="${logoBase64}" alt="Logo" />` : `<div style="font-size: 20px; font-weight: 800; color: #00B8EC;">${companyName}</div>`}
                </div>
                <div class="meta-card">
                  <div class="meta-title">Auftragsbestätigung</div>
                  <div class="meta-row">
                    <span class="meta-label">Bestätigungs-Nr.:</span>
                    <span class="meta-value">AB-${c.contract_number}</span>
                  </div>
                  <div class="meta-row">
                    <span class="meta-label">Datum:</span>
                    <span class="meta-value">${todayDate}</span>
                  </div>
                  <div class="meta-row">
                    <span class="meta-label">Vertragsnummer:</span>
                    <span class="meta-value">${c.contract_number}</span>
                  </div>
                  <div class="meta-row">
                    <span class="meta-label">Vertragsdatum:</span>
                    <span class="meta-value">${formattedStartDate}</span>
                  </div>
                  <div class="meta-row">
                    <span class="meta-label">Kundennummer:</span>
                    <span class="meta-value">${c.customer?.customer_number || '—'}</span>
                  </div>
                  <div class="meta-row">
                    <span class="meta-label">Vertragsart:</span>
                    <span class="meta-value">${c.contract_type}</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Document Title -->
            <div class="doc-heading">
              <h1>Auftragsbestätigung</h1>
              <div class="doc-sub">Verbindliche Auftragsbestätigung zu Vertrag Nr. ${c.contract_number}</div>
            </div>

            <div class="salutation">
              Sehr geehrte${customerLastName ? (c.salutation_kundendaten === 'Herr' ? 'r Herr ' : (c.salutation_kundendaten === 'Frau' ? ' Frau ' : 'r Kunde ')) + customerLastName : (customerCompany ? ' Damen und Herren' : ' Kundin, sehr geehrter Kunde')},<br>
              wir bedanken uns herzlich für Ihren Auftrag und bestätigen hiermit die Bestellung gemäß Vertrag Nr. ${c.contract_number} zu den nachstehenden Vereinbarungen und Konditionen:
            </div>

            <!-- Items Table -->
            <table class="table-items">
              <thead>
                <tr>
                  <th style="width: 35px; text-align: center;">Pos.</th>
                  <th style="text-align: left;">Artikel / Leistungsbezeichnung</th>
                  <th style="width: 50px; text-align: center;">Menge</th>
                  <th style="width: 95px; text-align: right;">Einzelpreis (netto)</th>
                  <th style="width: 95px; text-align: right;">Gesamt (netto)</th>
                </tr>
              </thead>
              <tbody>
                ${itemsTableRows}
              </tbody>
            </table>

            ${giftBoxHtml}

            <!-- Summary Table -->
            <div style="display: flex; justify-content: flex-end; margin-top: 8px;">
              <table style="width: 300px; border-collapse: collapse; font-size: 8.5pt;">
                <tr>
                  <td style="padding: 3px 0; color: #64748b;">Zwischensumme netto:</td>
                  <td style="padding: 3px 0; text-align: right; font-weight: 600;">€ ${totalNet.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                </tr>
                <tr>
                  <td style="padding: 3px 0; color: #64748b;">Umsatzsteuer (19 %):</td>
                  <td style="padding: 3px 0; text-align: right; font-weight: 600;">€ ${vat.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                </tr>
                <tr style="border-top: 2px solid #cbd5e1; border-bottom: 2px solid #cbd5e1;">
                  <td style="padding: 5px 0; font-weight: 700; font-size: 9.5pt; color: #0f172a;">Gesamtbetrag (brutto):</td>
                  <td style="padding: 5px 0; text-align: right; font-weight: 800; font-size: 10pt; color: #00B8EC;">€ ${totalGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                </tr>
                ${hasAnzahlung ? `
                <tr>
                  <td style="padding: 4px 0; color: #16a34a; font-weight: 600;">Vereinbarte Anzahlung brutto:</td>
                  <td style="padding: 4px 0; text-align: right; font-weight: 700; color: #16a34a;">€ ${downPaymentGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                </tr>
                <tr>
                  <td style="padding: 3px 0; color: #64748b; font-weight: 500;">Verbleibender Restbetrag brutto:</td>
                  <td style="padding: 3px 0; text-align: right; font-weight: 600;">€ ${restGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                </tr>
                ` : ''}
              </table>
            </div>

            <!-- Conditions Card -->
            <div class="conditions-card">
              <div style="margin-bottom: 5px;">
                ${paymentConditionsText}
              </div>
              <div style="display: flex; gap: 20px; flex-wrap: wrap; border-top: 1px solid #e2e8f0; padding-top: 5px; margin-top: 5px;">
                <div><strong>Lieferanschrift:</strong> ${deliveryAddressStr}</div>
                <div><strong>Lieferzeit:</strong> ${deliveryDaysText} nach ${hasAnzahlung ? 'Zahlungseingang der Anzahlung' : 'vollständigem Zahlungseingang'}</div>
              </div>
            </div>

            <!-- GiroCode & Bankverbindung -->
            <div class="qr-bank-flex">
              ${qrDataUrl ? `<img src="${qrDataUrl}" class="qr-img" alt="GiroCode QR" />` : ''}
              <div style="font-size: 7.5pt; color: #166534; line-height: 1.4;">
                <strong style="font-size: 8.5pt;">Bankverbindung für Überweisung / Anzahlung:</strong><br>
                Kontoinhaber: <strong>${companyName}</strong> &middot; Bank: <strong>${bank}</strong><br>
                IBAN: <strong style="font-family: monospace; font-size: 8.5pt;">${iban}</strong> &middot; BIC: <strong>${bic}</strong><br>
                Verwendungszweck: <strong>AB ${c.contract_number} KD ${c.customer?.customer_number || ''}</strong>
                ${qrDataUrl ? '<br><span style="color: #15803d; font-size: 7pt;">(Mit Banking-App scannen für direkte Überweisung)</span>' : ''}
              </div>
            </div>

            <!-- Legal note -->
            <div style="font-size: 7pt; color: #64748b; margin-top: 5px; line-height: 1.35; text-align: justify;">
              Es gelten die im Kaufvertrag ${c.contract_number} vereinbarten Bestimmungen und die Allgemeinen Geschäftsbedingungen (AGB) der ${companyName}.
              Eigentumsvorbehalt: Die gelieferte Ware bleibt bis zur vollständigen Bezahlung aller Forderungen aus diesem Rechtsgeschäft unser Eigentum.
            </div>

            <!-- Signatures -->
            <div style="margin-top: 12px; font-size: 8.5pt;">
              Wir danken für Ihren geschätzten Auftrag und freuen uns auf die angenehme Zusammenarbeit.<br>
              Mit freundlichen Grüßen<br>
              <strong>${companyName}</strong>
            </div>

            <div class="signatures-grid">
              <div class="sig-col">
                <div class="sig-line"></div>
                <div class="sig-label">${city}, den ${todayDate} &middot; ${companyName}</div>
                <div class="sig-sub">Unterschrift &middot; Stempel Verkäufer</div>
              </div>
              <div class="sig-col">
                <div class="sig-line"></div>
                <div class="sig-label">Ort, Datum &middot; ${customerCompany || customerFullName || 'Kunde'}</div>
                <div class="sig-sub">Auftragsbestätigung zur Kenntnis genommen &middot; Unterschrift Käufer</div>
              </div>
            </div>
          </div>

          <!-- Footer -->
          <div class="footer">
            <strong>${companyName}</strong> &middot; ${street} &middot; ${city} &middot; Tel: ${phone} &middot; E-Mail: ${email} &middot; Web: ${website}<br>
            Bankverbindung: ${bank} &middot; IBAN: ${iban} &middot; BIC: ${bic} &middot; ${hrb} &middot; USt-IdNr.: ${vatid}
          </div>
        </div>
      </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(printContent);
    printWindow.document.close();
    if (pdfTitle) printWindow.document.title = pdfTitle;

    printWindow.onload = () => {
      if (pdfTitle) printWindow.document.title = pdfTitle;
      printWindow.focus();
      printWindow.print();
    };

    setTimeout(() => {
      if (pdfTitle) printWindow.document.title = pdfTitle;
      printWindow.focus();
      printWindow.print();
    }, 700);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const cust = customers.find(cu => cu.id === selectedCustomerId);
    const custName = cust ? (cust.company_name || cust.last_name || cust.contact_person || '') : '';
    let finalTitle = title;
    if (!finalTitle || finalTitle.trim() === '' || /^(?:Kaufvertrag|Ratenkaufvertrag|Mietvertrag|Leasing)/i.test(finalTitle)) {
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
      assigned_user_id: assignedUserId || null,
      file_path: filePath,
      notes: notes || null,
      contract_type: contractType,
      product_id: selectedProductId || null,
      additional_products: additionalProducts.length > 0 ? JSON.stringify(additionalProducts) : null,
      serial_number: serialNumber || null,
      zubehoer_text: zubehoerText || null,
      gifts_json: JSON.stringify(giftSlots),
      warranty: warranty || '2 Jahre',
      device_condition: deviceCondition || 'neu / unbenutzt',
      delivery_days: deliveryDays !== '' ? parseInt(deliveryDays) : null,
      quantity: quantity !== '' ? parseInt(quantity) : 1,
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
      (c.product?.name && c.product.name.toLowerCase().includes(query)) ||
      (c.assigned_user?.name && c.assigned_user.name.toLowerCase().includes(query))
    );

    const matchesType = selectedTypeFilter === 'alle' || c.contract_type === selectedTypeFilter;
    const matchesStatus = selectedStatusFilter === 'alle' || c.status === selectedStatusFilter;
    const matchesUser = selectedUserFilter === 'alle' ||
      (selectedUserFilter === 'unassigned' ? !c.assigned_user_id : c.assigned_user_id === selectedUserFilter);

    return matchesQuery && matchesType && matchesStatus && matchesUser;
  });

  const { sortedData, sortField, sortDirection, handleSort } = useTableSort(filteredContracts, 'createdAt', 'desc');

  const renderSortIcon = (field: keyof Contract) => {
    if (sortField !== field) return <ArrowDown size={14} style={{ opacity: 0.2 }} />;
    if (sortDirection === 'asc') return <ArrowUp size={14} />;
    if (sortDirection === 'desc') return <ArrowDown size={14} />;
    return null;
  };

  const getCustomerDisplayName = (cust: Customer): string => {
    const person = (cust.contact_person && cust.contact_person.toLowerCase() !== 'unbekannt')
      ? cust.contact_person.trim()
      : `${cust.first_name || ''} ${cust.last_name || ''}`.trim();

    if (cust.company_name && cust.company_name.trim()) {
      return person ? `${cust.company_name.trim()} (${person})` : cust.company_name.trim();
    }
    return person || (cust.customer_number ? `Kunde #${cust.customer_number}` : 'Unbenannter Kunde');
  };

  const contractCustomers = customers.filter(cust => cust.type !== 'lead' || cust.id === selectedCustomerId);

  const newestCustomerId = contractCustomers.length > 0
    ? [...contractCustomers].sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())[0]?.id
    : null;

  const sortedContractCustomers = [...contractCustomers].sort((a, b) => {
    return getCustomerDisplayName(a).localeCompare(getCustomerDisplayName(b), 'de', { sensitivity: 'base' });
  });

  // Monatliche Auswertung für abgeschlossene Verträge
  const monthNames = [
    'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
    'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'
  ];

  const getContractDate = (c: Contract) => new Date(c.start_date || c.createdAt);

  const completedContracts = (contracts || []).filter(c => c.status === 'Abgeschlossen');

  const availableReportYears = Array.from(
    new Set([
      new Date().getFullYear(),
      ...completedContracts.map(c => getContractDate(c).getFullYear()).filter(y => !isNaN(y))
    ])
  ).sort((a, b) => b - a);

  const reportContractsForYear = completedContracts.filter(c => {
    const d = getContractDate(c);
    if (d.getFullYear() !== reportYear) return false;
    if (reportUserFilter !== 'alle') {
      if (reportUserFilter === 'unassigned' && c.assigned_user_id) return false;
      if (reportUserFilter !== 'unassigned' && c.assigned_user_id !== reportUserFilter) return false;
    }
    if (reportTypeFilter !== 'alle' && c.contract_type !== reportTypeFilter) return false;
    return true;
  });

  const reportContracts = reportContractsForYear.filter(c => {
    if (reportMonth === 'alle') return true;
    return (getContractDate(c).getMonth() + 1) === parseInt(reportMonth, 10);
  });

  const reportTotalNet = reportContracts.reduce((sum, c) => sum + (c.amount || 0), 0);
  const reportTotalGross = reportTotalNet * 1.19;
  const reportAvgNet = reportContracts.length > 0 ? reportTotalNet / reportContracts.length : 0;

  const monthlyBreakdown = monthNames.map((name, idx) => {
    const monthNum = idx + 1;
    const items = reportContractsForYear.filter(c => (getContractDate(c).getMonth() + 1) === monthNum);
    const netto = items.reduce((sum, c) => sum + (c.amount || 0), 0);
    return {
      month: monthNum,
      name,
      count: items.length,
      netto,
      brutto: netto * 1.19
    };
  });

  const userBreakdownMap = new Map<string, { id: string; name: string; count: number; netto: number; brutto: number }>();
  reportContracts.forEach(c => {
    const key = c.assigned_user_id || 'unassigned';
    const name = c.assigned_user?.name || 'Nicht zugewiesen';
    const existing = userBreakdownMap.get(key) || { id: key, name, count: 0, netto: 0, brutto: 0 };
    const amt = c.amount || 0;
    existing.count += 1;
    existing.netto += amt;
    existing.brutto += amt * 1.19;
    userBreakdownMap.set(key, existing);
  });
  const userBreakdown = Array.from(userBreakdownMap.values()).sort((a, b) => b.netto - a.netto);

  const typeBreakdownMap = new Map<string, { type: string; count: number; netto: number; brutto: number }>();
  reportContracts.forEach(c => {
    const type = c.contract_type || 'Sonstige';
    const existing = typeBreakdownMap.get(type) || { type, count: 0, netto: 0, brutto: 0 };
    const amt = c.amount || 0;
    existing.count += 1;
    existing.netto += amt;
    existing.brutto += amt * 1.19;
    typeBreakdownMap.set(type, existing);
  });
  const typeBreakdown = Array.from(typeBreakdownMap.values()).sort((a, b) => b.netto - a.netto);

  return (
    <div className="animate-fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
        <h1>Vertragsmanagement</h1>
        <button className="btn btn-primary" onClick={handleNewClick}>
          <Plus size={16} /> Neuer Vertrag
        </button>
      </div>
      <p className="page-subtitle">Verwalten und überwachen Sie Kauf- und Mietverträge, Laufzeiten und Vertragswerte.</p>

      <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', flexWrap: 'wrap' }}>
        <button
          type="button"
          className={activeTab === 'contracts' ? 'btn btn-primary' : 'btn btn-secondary'}
          onClick={() => setActiveTab('contracts')}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
        >
          <FileText size={16} /> Vertragsübersicht ({contracts.length})
        </button>
        <button
          type="button"
          className={activeTab === 'report' ? 'btn btn-primary' : 'btn btn-secondary'}
          onClick={() => setActiveTab('report')}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
        >
          <BarChart3 size={16} /> Monatliche Auswertung ({completedContracts.length})
        </button>
      </div>

      {activeTab === 'contracts' ? (
      <div className="glass-panel">
        <div style={{ display: 'flex', gap: '16px', marginBottom: '24px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: '240px', maxWidth: '400px' }}>
            <Search size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
            <input 
              type="text" 
              className="form-control" 
              placeholder="Verträge, Kunden, Produkte, Sachbearbeiter suchen..." 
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

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <select
              className="form-control"
              value={selectedUserFilter}
              onChange={e => setSelectedUserFilter(e.target.value)}
              style={{ width: 'auto' }}
            >
              <option value="alle">Alle Sachbearbeiter</option>
              <option value="unassigned">Nicht zugewiesen</option>
              {users.map(u => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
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
                <th>Sachbearbeiter</th>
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
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                        {c.product ? `${c.quantity && c.quantity > 1 ? `${c.quantity}x ` : ''}${c.product.name}` : (c.title || 'Vertrag')}
                      </div>
                      <div style={{ fontSize: '12px', color: (c.contract_type === 'Mietvertrag' || c.contract_type === 'Leasing') ? 'var(--accent-secondary)' : 'var(--text-secondary)', marginTop: '2px', fontWeight: 500 }}>
                        {c.contract_type === 'Kaufvertrag' ? (
                          (c.rental_duration === 'anzahlung_restzahlung' || ((c.down_payment ?? 0) > 0))
                            ? `Gewerblicher Kaufvertrag (Anzahlung €${(c.down_payment || 0).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} + Restzahlung)`
                            : 'Gewerblicher Kaufvertrag (100% Vorkasse)'
                        ) : c.contract_type}
                      </div>
                    </td>
                    <td>
                      <div>
                        {c.customer?.company_name ||
                          ((c.customer?.contact_person && c.customer.contact_person.toLowerCase() !== 'unbekannt')
                            ? c.customer.contact_person
                            : `${c.customer?.first_name || ''} ${c.customer?.last_name || ''}`.trim()) ||
                          'Kunde'}
                      </div>
                      {c.customer?.company_name && (
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                          {(c.customer?.contact_person && c.customer.contact_person.toLowerCase() !== 'unbekannt')
                            ? c.customer.contact_person
                            : `${c.customer?.first_name || ''} ${c.customer?.last_name || ''}`.trim()}
                        </div>
                      )}
                    </td>
                    <td>
                      {c.assigned_user ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}>
                          <UserCheck size={14} style={{ color: 'var(--accent-primary)' }} />
                          {c.assigned_user.name}
                        </span>
                      ) : (
                        <span style={{ color: 'var(--text-secondary)', fontSize: '12px' }}>—</span>
                      )}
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
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'nowrap' }}>
                        <DropZone
                          variant="button"
                          accept="application/pdf,image/*,.doc,.docx"
                          multiple
                          onFilesSelected={(files) => processDirectContractFileUpload(c, files)}
                        >
                          <span 
                            className="btn-icon" 
                            style={{ width: '30px', height: '30px', padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', margin: 0, borderRadius: '6px', background: 'rgba(148, 163, 184, 0.14)', color: 'var(--text-primary)' }}
                            title="Dokument hochladen (oder Datei hierher ziehen)"
                            aria-label="Dokument hochladen"
                          >
                            <Upload size={15} />
                          </span>
                        </DropZone>
                        <button 
                          className="btn-icon" 
                          onClick={() => handleGenerateInvoice(c)}
                          style={{ width: '30px', height: '30px', padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: '6px', background: 'rgba(16, 185, 129, 0.14)', color: 'var(--success)', border: 'none', cursor: 'pointer' }}
                          title="Rechnung aus Vertrag generieren"
                          aria-label="Rechnung aus Vertrag generieren"
                        >
                          <FileText size={15} />
                        </button>
                        <button 
                          className="btn-icon" 
                          onClick={() => handlePrintOrderConfirmation(c)} 
                          style={{ width: '30px', height: '30px', padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: '6px', background: 'rgba(2, 132, 199, 0.14)', color: '#0284c7', border: 'none', cursor: 'pointer' }}
                          title="Auftragsbestätigung drucken"
                          aria-label="Auftragsbestätigung drucken"
                        >
                          <FileCheck size={15} />
                        </button>
                        <button 
                          className="btn-icon" 
                          onClick={() => handlePrintContract(c)} 
                          style={{ width: '30px', height: '30px', padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: '6px', background: 'rgba(56, 189, 248, 0.14)', color: '#38bdf8', border: 'none', cursor: 'pointer' }}
                          title="Vertrag drucken"
                          aria-label="Vertrag drucken"
                        >
                          <Printer size={15} />
                        </button>
                        <button 
                          className="btn-icon" 
                          onClick={() => handleEditClick(c)} 
                          style={{ width: '30px', height: '30px', padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: '6px', background: 'rgba(59, 130, 246, 0.14)', color: 'var(--accent-primary)', border: 'none', cursor: 'pointer' }}
                          title="Vertrag bearbeiten"
                          aria-label="Vertrag bearbeiten"
                        >
                          <Edit size={15} />
                        </button>
                        <button 
                          className="btn-icon"
                          style={{ width: '30px', height: '30px', padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: '6px', background: 'rgba(239, 68, 68, 0.12)', color: 'var(--danger)', border: 'none', cursor: 'pointer' }}
                          onClick={() => handleDeleteContract(c.id)}
                          title="Vertrag löschen"
                          aria-label="Vertrag löschen"
                        >
                          <Trash2 size={15} />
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
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Filter Bar */}
          <div className="glass-panel" style={{ padding: '16px 20px' }}>
            <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Calendar size={16} style={{ color: 'var(--accent-primary)' }} />
                  <select
                    className="form-control"
                    value={reportMonth}
                    onChange={e => setReportMonth(e.target.value)}
                    style={{ width: 'auto' }}
                  >
                    <option value="alle">Alle Monate (Ganzes Jahr)</option>
                    {monthNames.map((name, idx) => (
                      <option key={idx + 1} value={String(idx + 1)}>{name}</option>
                    ))}
                  </select>
                </div>

                <select
                  className="form-control"
                  value={reportYear}
                  onChange={e => setReportYear(parseInt(e.target.value, 10))}
                  style={{ width: 'auto' }}
                >
                  {availableReportYears.map(y => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>

                <select
                  className="form-control"
                  value={reportUserFilter}
                  onChange={e => setReportUserFilter(e.target.value)}
                  style={{ width: 'auto' }}
                >
                  <option value="alle">Alle Sachbearbeiter</option>
                  <option value="unassigned">Nicht zugewiesen</option>
                  {users.map(u => (
                    <option key={u.id} value={u.id}>{u.name}</option>
                  ))}
                </select>

                <select
                  className="form-control"
                  value={reportTypeFilter}
                  onChange={e => setReportTypeFilter(e.target.value)}
                  style={{ width: 'auto' }}
                >
                  <option value="alle">Alle Vertragstypen</option>
                  <option value="Kaufvertrag">Kaufvertrag</option>
                  <option value="Ratenkaufvertrag">Ratenkaufvertrag</option>
                  <option value="Mietvertrag">Mietvertrag</option>
                  <option value="Leasing">Leasing</option>
                </select>
              </div>

              <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                Basis: Verträge mit Status <strong style={{ color: 'var(--accent-primary)' }}>Abgeschlossen</strong> (nach Vertrags-/Startdatum)
              </div>
            </div>
          </div>

          {/* KPI Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
            <div className="glass-panel" style={{ padding: '20px' }}>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                Abgeschlossene Verträge ({reportMonth === 'alle' ? reportYear : `${monthNames[parseInt(reportMonth, 10) - 1]} ${reportYear}`})
              </div>
              <div style={{ fontSize: '28px', fontWeight: 700, color: 'var(--accent-primary)' }}>
                {reportContracts.length}
              </div>
            </div>

            <div className="glass-panel" style={{ padding: '20px' }}>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '6px' }}>Gesamtvolumen (Netto)</div>
              <div style={{ fontSize: '28px', fontWeight: 700, color: 'var(--success)' }}>
                €{reportTotalNet.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>

            <div className="glass-panel" style={{ padding: '20px' }}>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '6px' }}>Gesamtvolumen (Brutto, inkl. 19% MwSt.)</div>
              <div style={{ fontSize: '28px', fontWeight: 700, color: 'var(--text-primary)' }}>
                €{reportTotalGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>

            <div className="glass-panel" style={{ padding: '20px' }}>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '6px' }}>Durchschnittswert (Netto)</div>
              <div style={{ fontSize: '28px', fontWeight: 700, color: 'var(--accent-secondary)' }}>
                €{reportAvgNet.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
          </div>

          {/* Breakdowns: By Sachbearbeiter & By Contract Type */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '20px' }}>
            <div className="glass-panel" style={{ padding: '20px' }}>
              <h3 style={{ fontSize: '15px', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <UserCheck size={16} style={{ color: 'var(--accent-primary)' }} /> Auswertung nach Sachbearbeiter
              </h3>
              {userBreakdown.length === 0 ? (
                <div style={{ color: 'var(--text-secondary)', fontSize: '13px', fontStyle: 'italic' }}>
                  Keine abgeschlossenen Verträge im gewählten Zeitraum.
                </div>
              ) : (
                <div className="table-container">
                  <table>
                    <thead>
                      <tr>
                        <th>Sachbearbeiter</th>
                        <th style={{ textAlign: 'right' }}>Anzahl</th>
                        <th style={{ textAlign: 'right' }}>Netto</th>
                        <th style={{ textAlign: 'right' }}>Brutto</th>
                        <th style={{ textAlign: 'right' }}>Anteil</th>
                      </tr>
                    </thead>
                    <tbody>
                      {userBreakdown.map(row => (
                        <tr key={row.id}>
                          <td style={{ fontWeight: 500 }}>{row.name}</td>
                          <td style={{ textAlign: 'right' }}>{row.count}</td>
                          <td style={{ textAlign: 'right', color: 'var(--success)', fontWeight: 600 }}>
                            €{row.netto.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            €{row.brutto.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td style={{ textAlign: 'right', color: 'var(--text-secondary)' }}>
                            {reportTotalNet > 0 ? `${((row.netto / reportTotalNet) * 100).toFixed(1)}%` : '0%'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="glass-panel" style={{ padding: '20px' }}>
              <h3 style={{ fontSize: '15px', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FileCheck size={16} style={{ color: 'var(--accent-secondary)' }} /> Auswertung nach Vertragstyp
              </h3>
              {typeBreakdown.length === 0 ? (
                <div style={{ color: 'var(--text-secondary)', fontSize: '13px', fontStyle: 'italic' }}>
                  Keine abgeschlossenen Verträge im gewählten Zeitraum.
                </div>
              ) : (
                <div className="table-container">
                  <table>
                    <thead>
                      <tr>
                        <th>Vertragstyp</th>
                        <th style={{ textAlign: 'right' }}>Anzahl</th>
                        <th style={{ textAlign: 'right' }}>Netto</th>
                        <th style={{ textAlign: 'right' }}>Brutto</th>
                      </tr>
                    </thead>
                    <tbody>
                      {typeBreakdown.map(row => (
                        <tr key={row.type}>
                          <td style={{ fontWeight: 500 }}>{row.type}</td>
                          <td style={{ textAlign: 'right' }}>{row.count}</td>
                          <td style={{ textAlign: 'right', color: 'var(--success)', fontWeight: 600 }}>
                            €{row.netto.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            €{row.brutto.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Monthly Overview for the Year */}
          <div className="glass-panel" style={{ padding: '20px' }}>
            <h3 style={{ fontSize: '15px', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <BarChart3 size={16} style={{ color: 'var(--accent-primary)' }} /> Monatsübersicht {reportYear} (klicken zum Filtern)
            </h3>
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Monat</th>
                    <th style={{ textAlign: 'right' }}>Abgeschlossene Verträge</th>
                    <th style={{ textAlign: 'right' }}>Volumen (Netto)</th>
                    <th style={{ textAlign: 'right' }}>Volumen (Brutto)</th>
                  </tr>
                </thead>
                <tbody>
                  {monthlyBreakdown.map(m => {
                    const isSelected = reportMonth === String(m.month);
                    return (
                      <tr
                        key={m.month}
                        onClick={() => setReportMonth(isSelected ? 'alle' : String(m.month))}
                        style={{
                          cursor: 'pointer',
                          background: isSelected ? 'rgba(59, 130, 246, 0.12)' : undefined
                        }}
                      >
                        <td style={{ fontWeight: isSelected ? 700 : 500, color: isSelected ? 'var(--accent-primary)' : undefined }}>
                          {m.name} {reportYear}
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: m.count > 0 ? 600 : 400 }}>{m.count}</td>
                        <td style={{ textAlign: 'right', color: m.netto > 0 ? 'var(--success)' : 'var(--text-secondary)', fontWeight: m.netto > 0 ? 600 : 400 }}>
                          €{m.netto.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td style={{ textAlign: 'right', color: m.brutto > 0 ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
                          €{m.brutto.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Detailed List of Completed Contracts in Selected Period */}
          <div className="glass-panel" style={{ padding: '20px' }}>
            <h3 style={{ fontSize: '15px', marginBottom: '14px' }}>
              Abgeschlossene Verträge im Zeitraum ({reportContracts.length})
            </h3>
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Vertrags-Nr.</th>
                    <th>Bezeichnung / Typ</th>
                    <th>Kunde</th>
                    <th>Sachbearbeiter</th>
                    <th>Datum</th>
                    <th style={{ textAlign: 'right' }}>Netto</th>
                    <th style={{ textAlign: 'right' }}>Brutto</th>
                    <th>Aktionen</th>
                  </tr>
                </thead>
                <tbody>
                  {reportContracts.length === 0 ? (
                    <tr><td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>Keine abgeschlossenen Verträge für diesen Zeitraum gefunden.</td></tr>
                  ) : (
                    reportContracts.map(c => (
                      <tr key={c.id}>
                        <td><strong>{c.contract_number}</strong></td>
                        <td>
                          <div style={{ fontWeight: 600 }}>
                            {c.product ? `${c.quantity && c.quantity > 1 ? `${c.quantity}x ` : ''}${c.product.name}` : (c.title || 'Vertrag')}
                          </div>
                          <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{c.contract_type}</div>
                        </td>
                        <td>
                          {c.customer?.company_name ||
                            ((c.customer?.contact_person && c.customer.contact_person.toLowerCase() !== 'unbekannt')
                              ? c.customer.contact_person
                              : `${c.customer?.first_name || ''} ${c.customer?.last_name || ''}`.trim()) ||
                            'Kunde'}
                        </td>
                        <td>{c.assigned_user?.name || '—'}</td>
                        <td>{c.start_date ? new Date(c.start_date).toLocaleDateString('de-DE') : '-'}</td>
                        <td style={{ textAlign: 'right', color: 'var(--success)', fontWeight: 600 }}>
                          €{(c.amount ?? 0).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          €{((c.amount ?? 0) * 1.19).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <button
                              className="btn-icon"
                              onClick={() => handlePrintContract(c)}
                              style={{ width: '28px', height: '28px', padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: '6px', background: 'rgba(56, 189, 248, 0.14)', color: '#38bdf8', border: 'none', cursor: 'pointer' }}
                              title="Vertrag drucken"
                            >
                              <Printer size={14} />
                            </button>
                            <button
                              className="btn-icon"
                              onClick={() => handleEditClick(c)}
                              style={{ width: '28px', height: '28px', padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: '6px', background: 'rgba(59, 130, 246, 0.14)', color: 'var(--accent-primary)', border: 'none', cursor: 'pointer' }}
                              title="Vertrag bearbeiten"
                            >
                              <Edit size={14} />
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
        </div>
      )}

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
                    onChange={e => {
                      const newType = e.target.value;
                      setContractType(newType);
                      const cust = customers.find(cu => cu.id === selectedCustomerId);
                      const custName = cust ? (cust.company_name || cust.last_name || cust.contact_person || '') : '';
                      setTitle(`${newType} - ${contractNumber} ${custName}`.trim());
                    }}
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
                    style={{ fontWeight: selectedCustomerId === newestCustomerId ? 'bold' : 'normal' }}
                    required
                  >
                    <option value="">-- Partner wählen --</option>
                    {sortedContractCustomers.map(cust => {
                      const isNewest = cust.id === newestCustomerId;
                      return (
                        <option 
                          key={cust.id} 
                          value={cust.id}
                          style={{
                            fontWeight: isNewest ? 'bold' : 'normal',
                            color: isNewest ? '#1d4ed8' : undefined
                          }}
                        >
                          {getCustomerDisplayName(cust)}{isNewest ? ' ★ (Neuester Kunde)' : ''}
                        </option>
                      );
                    })}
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

                  <div style={{ display: 'grid', gridTemplateColumns: '3fr 1fr', gap: '16px' }}>
                    <div className="form-group">
                      <label>Gerät (CRM-Produktliste)*</label>
                      <select className="form-control" value={selectedProductId} onChange={e => handleProductChange(e.target.value)} required>
                        <option value="">-- Produkt wählen --</option>
                        {products.map(p => (
                          <option key={p.id} value={p.id}>{p.name} (Artikel-Nr.: {p.sku})</option>
                        ))}
                      </select>
                    </div>
                    <div className="form-group">
                      <label>Menge (Stück)*</label>
                      <input 
                        type="number" 
                        min="1" 
                        step="1" 
                        className="form-control" 
                        value={quantity} 
                        onChange={e => {
                          const val = e.target.value;
                          setQuantity(val);
                          const q = parseInt(val) || 1;
                          const prevQ = parseInt(quantity) || 1;
                          const currentAmount = parseFloat(amount) || 0;
                          const prod = products.find(p => p.id === selectedProductId);
                          
                          if (q > 0) {
                            let newTotal = '0';
                            if (currentAmount > 0 && prevQ > 0) {
                              const unitPrice = currentAmount / prevQ;
                              newTotal = (unitPrice * q).toFixed(2);
                            } else if (prod) {
                              newTotal = (prod.price * q).toFixed(2);
                            }
                            if (parseFloat(newTotal) > 0) {
                              setAmount(newTotal);
                              if (contractType === 'Kaufvertrag' && kaufvertragPaymentMode === 'anzahlung_restzahlung') {
                                const pct = parseFloat(kaufvertragDownPaymentPercent) || 0;
                                if (pct > 0) {
                                  setDownPayment(((parseFloat(newTotal) * pct) / 100).toFixed(2));
                                }
                              }
                            }
                          }
                        }}
                        required 
                      />
                    </div>
                  </div>

                  <ContractGiftsEditor gifts={giftSlots} onChange={setGiftSlots} />

                  <div className="form-group">
                    <label>Zubehör, Handstücke (optionaler Freitext)</label>
                    <textarea 
                      className="form-control" 
                      value={zubehoerText} 
                      onChange={e => setZubehoerText(e.target.value)} 
                      placeholder="z.B. 1x Handstück extra..."
                      rows={2}
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' }}>
                    <div className="form-group">
                      <label>Gerätezustand</label>
                      <input 
                        type="text" 
                        list="device-condition-options" 
                        className="form-control" 
                        value={deviceCondition} 
                        onChange={e => setDeviceCondition(e.target.value)} 
                        placeholder="z.B. neu / unbenutzt" 
                      />
                      <datalist id="device-condition-options">
                        <option value="neu / unbenutzt" />
                        <option value="gebraucht" />
                        <option value="Vorführgerät" />
                        <option value="generalüberholt" />
                      </datalist>
                    </div>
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

                  <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '14px 16px', marginBottom: '16px' }}>
                    <div style={{ fontWeight: 600, fontSize: '13px', marginBottom: '8px', color: 'var(--text-primary)' }}>
                      Preiskalkulation (automatische Netto- &amp; Brutto-Umrechnung)
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                          <label style={{ margin: 0, fontSize: '12px' }}>Kaufpreis Netto (Gesamtwert €)*</label>
                          {parseInt(quantity) > 1 && (
                            <span style={{ fontSize: '11px', color: 'var(--accent-primary)', fontWeight: 500 }}>
                              {((parseFloat(amount) || 0) / (parseInt(quantity) || 1)).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € netto / Stk.
                            </span>
                          )}
                        </div>
                        <input 
                          type="number" 
                          step="0.01" 
                          className="form-control" 
                          placeholder="z.B. 4201.68"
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

                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                          <label style={{ margin: 0, fontSize: '12px' }}>Kaufpreis Brutto (€ inkl. 19% USt.)</label>
                          {parseInt(quantity) > 1 && (
                            <span style={{ fontSize: '11px', color: 'var(--accent-secondary)', fontWeight: 500 }}>
                              {(((parseFloat(amount) || 0) * 1.19) / (parseInt(quantity) || 1)).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € brutto / Stk.
                            </span>
                          )}
                        </div>
                        <input 
                          type="number" 
                          step="0.01" 
                          className="form-control" 
                          placeholder="z.B. 5000.00"
                          value={amount ? (parseFloat(amount) * 1.19).toFixed(2) : ''} 
                          onChange={e => {
                            const bruttoVal = parseFloat(e.target.value);
                            if (!isNaN(bruttoVal)) {
                              const netVal = (bruttoVal / 1.19).toFixed(2);
                              setAmount(netVal);
                              if (contractType === 'Kaufvertrag' && kaufvertragPaymentMode === 'anzahlung_restzahlung') {
                                const tot = parseFloat(netVal) || 0;
                                const pct = parseFloat(kaufvertragDownPaymentPercent) || 0;
                                if (tot > 0 && pct > 0) {
                                  setDownPayment(((tot * pct) / 100).toFixed(2));
                                }
                              }
                            } else {
                              setAmount('');
                            }
                          }} 
                        />
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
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
                    <div className="form-group">
                      <label>Sachbearbeiter</label>
                      <select
                        className="form-control"
                        value={assignedUserId}
                        onChange={e => setAssignedUserId(e.target.value)}
                      >
                        <option value="">-- Nicht zugewiesen --</option>
                        {users.map(user => (
                          <option key={user.id} value={user.id}>{user.name}</option>
                        ))}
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
                                <option key={p.id} value={p.id}>{p.name} (Artikel-Nr.: {p.sku})</option>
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

                    <div className="form-group">
                      <label>Sachbearbeiter</label>
                      <select
                        className="form-control"
                        value={assignedUserId}
                        onChange={e => setAssignedUserId(e.target.value)}
                      >
                        <option value="">-- Nicht zugewiesen --</option>
                        {users.map(user => (
                          <option key={user.id} value={user.id}>{user.name}</option>
                        ))}
                      </select>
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
                          <option key={p.id} value={p.id}>{p.name} (Artikel-Nr.: {p.sku})</option>
                        ))}
                      </select>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
                      <div className="form-group">
                        <label>Gerätezustand</label>
                        <input 
                          type="text" 
                          list="device-condition-options" 
                          className="form-control" 
                          value={deviceCondition} 
                          onChange={e => setDeviceCondition(e.target.value)} 
                          placeholder="z.B. neu / unbenutzt" 
                        />
                      </div>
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
                                  <option key={p.id} value={p.id}>{p.name} (Artikel-Nr.: {p.sku})</option>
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
                  <div style={{ gridColumn: '1 / -1' }}>
                    <ContractGiftsEditor gifts={giftSlots} onChange={setGiftSlots} />
                  </div>
                </div>
              )}

              <div className="form-group" style={{ marginTop: '20px', borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
                <label style={{ display: 'block', marginBottom: '8px' }}>Dokumenten-Upload (PDF, Bilder, DOCX)</label>
                <DropZone
                  variant="area"
                  accept="application/pdf,image/*,.doc,.docx"
                  multiple
                  disabled={uploadingFile}
                  isUploading={uploadingFile}
                  onFilesSelected={processFilesUpload}
                  hint="Dateien hier ablegen (Drag & Drop) oder klicken zum Auswählen"
                />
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
