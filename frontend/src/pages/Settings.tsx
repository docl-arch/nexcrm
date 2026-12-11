import { useState, useEffect } from 'react';
import axios from 'axios';
import { Plus, Trash2, FolderPlus, FileSpreadsheet, Lock, Check, Link, Play, RefreshCw, Users, Shield, Key, Building, Upload, Truck, FileText, Tag, Download, Database } from 'lucide-react';
import { CURRENT_VERSION, RELEASE_DATE, BUILD_NUMBER, VERSION_HISTORY } from '../version';
import ContractTemplateModulesManager from '../components/ContractTemplateModulesManager';
import { DropZone } from '../components/DropZone';
import { useTenant } from '../context/TenantContext';

interface Category {
  id: string;
  name: string;
}

const Settings = () => {
  const { currentTenant, activeTenant } = useTenant();
  // Authorization State
  const [isAuthorized, setIsAuthorized] = useState(() => {
    return sessionStorage.getItem('settings_authorized') === 'true';
  });
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');

  // Main Page State
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [importStatus, setImportStatus] = useState('');
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);

  // User Management State
  const [users, setUsers] = useState<any[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserRole, setNewUserRole] = useState('user');
  const [selectedUserGroup, setSelectedUserGroup] = useState('Keine');
  const [userGroups, setUserGroups] = useState<string[]>(['Vertrieb', 'Einkauf', 'Support', 'Geschäftsleitung']);
  const [newUserGroup, setNewUserGroup] = useState('');
  const [savingUserGroups, setSavingUserGroups] = useState(false);
  const [savedUserGroups, setSavedUserGroups] = useState(false);

  // User Editing State
  const [editingUser, setEditingUser] = useState<any | null>(null);

  // Group Editing State
  const [editingGroupIdx, setEditingGroupIdx] = useState<number | null>(null);
  const [editingGroupName, setEditingGroupName] = useState('');
  const [renamingGroup, setRenamingGroup] = useState(false);

  // Permissions State
  const defaultPermissions = [
    'dashboard', 'customers', 'leads', 'products', 'kanban',
    'procurement', 'sales', 'calendar', 'contracts', 'timetracking', 'nextcloud', 'ai', 'settings', 'mdr'
  ];
  const [userPermissions, setUserPermissions] = useState<string[]>(defaultPermissions);
  
  // GDPR State
  const [gdprStrict, setGdprStrict] = useState(false);
  const [activeSettingsTab, setActiveSettingsTabState] = useState<'general' | 'version' | 'integrations' | 'letterhead' | 'categories' | 'shipping' | 'users' | 'import' | 'contracts' | 'backups'>(() => {
    return (localStorage.getItem('nexcrm_settings_tab') as any) || 'version';
  });

  const setActiveSettingsTab = (tab: any) => {
    localStorage.setItem('nexcrm_settings_tab', tab);
    setActiveSettingsTabState(tab);
  };
  const [contractSubTab, setContractSubTab] = useState<'modules' | 'legacy'>('modules');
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

  const [savingContracts, setSavingContracts] = useState(false);
  const [savedContracts, setSavedContracts] = useState(false);
  const [timeTrackingUrl, setTimeTrackingUrl] = useState('');
  const [nextcloudUrl, setNextcloudUrl] = useState('');
  const [aiUrl, setAiUrl] = useState('');
  const [weatherCity, setWeatherCity] = useState('Berlin');
  const [weatherApiKey, setWeatherApiKey] = useState('');
  
  // Meta / Instagram Integration
  const [metaPageId, setMetaPageId] = useState('');
  const [metaAccessToken, setMetaAccessToken] = useState('');
  const [metaVerifyToken, setMetaVerifyToken] = useState('0815_ig_leads');
  const [syncingMeta, setSyncingMeta] = useState(false);
  const [syncResult, setSyncResult] = useState('');

  // Briefkopf States
  const [briefkopfCompany, setBriefkopfCompany] = useState('Doc Laser GmbH');
  const [briefkopfStreet, setBriefkopfStreet] = useState('Auf dem Sand 34');
  const [briefkopfCity, setBriefkopfCity] = useState('40721 Hilden');
  const [briefkopfPhone, setBriefkopfPhone] = useState('02103 / 9165828');
  const [briefkopfEmail, setBriefkopfEmail] = useState('info@doclaser.de');
  const [briefkopfWebsite, setBriefkopfWebsite] = useState('www.doclaser.de');
  const [briefkopfDirector, setBriefkopfDirector] = useState('Geschäftsführung');
  const [briefkopfRegister, setBriefkopfRegister] = useState('');
  const [briefkopfVatId, setBriefkopfVatId] = useState('');
  const [briefkopfTaxId, setBriefkopfTaxId] = useState('');
  const [briefkopfBank, setBriefkopfBank] = useState('');
  const [briefkopfIban, setBriefkopfIban] = useState('');
  const [briefkopfBic, setBriefkopfBic] = useState('');
  const [briefkopfLogo, setBriefkopfLogo] = useState('');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [savingIntegrations, setSavingIntegrations] = useState(false);
  const [savedIntegrations, setSavedIntegrations] = useState(false);
  const [savingBriefkopf, setSavingBriefkopf] = useState(false);
  const [savedBriefkopf, setSavedBriefkopf] = useState(false);

  // Invoice & Delivery Note & Storno Format States
  const [invoicePrefix, setInvoicePrefix] = useState('RE-');
  const [invoiceNextNumber, setInvoiceNextNumber] = useState('1000');
  const [deliveryPrefix, setDeliveryPrefix] = useState('LS-');
  const [deliveryNextNumber, setDeliveryNextNumber] = useState('1000');
  const [stornoPrefix, setStornoPrefix] = useState('SR-');
  const [stornoNextNumber, setStornoNextNumber] = useState('1000');
  const [vkMarginGreenMin, setVkMarginGreenMin] = useState('40');
  const [vkMarginYellowMin, setVkMarginYellowMin] = useState('35');
  const [savingVkThresholds, setSavingVkThresholds] = useState(false);
  const [savedVkThresholds, setSavedVkThresholds] = useState(false);

  // Shipping Methods
  const [shippingMethods, setShippingMethods] = useState<string[]>(['Standard Versand', 'Express Luftfracht', 'Seefracht (LCL)', 'FedEx / DHL Express']);
  const [newShippingMethod, setNewShippingMethod] = useState('');

  // Speditionen
  const [speditionen, setSpeditionen] = useState<string[]>(['DHL Global Forwarding', 'Kühne + Nagel', 'DB Schenker', 'DSV']);
  const [newSpedition, setNewSpedition] = useState('');
  const [savingSpeditionen, setSavingSpeditionen] = useState(false);
  const [savedSpeditionen, setSavedSpeditionen] = useState(false);

  const saveSetting = async (key: string, value: string) => {
    try {
      await axios.post('/api/settings', { [key]: value });
    } catch (error) {
      console.error(`Error saving setting ${key}:`, error);
      throw error;
    }
  };

  const fetchSettings = async () => {
    try {
      const { data } = await axios.get('/api/settings');
      if (data.contract_terms_mietvertrag !== undefined) setContractTermsMietvertrag(data.contract_terms_mietvertrag);
      if (data.contract_terms_buergschaft !== undefined) setContractTermsBuergschaft(data.contract_terms_buergschaft);
      if (data.contract_terms_footer !== undefined) setContractTermsFooter(data.contract_terms_footer);
      if (data.contract_terms_kaufvertrag !== undefined) setContractTermsKaufvertrag(data.contract_terms_kaufvertrag);
      if (data.contract_terms_declaration !== undefined) setContractTermsDeclaration(data.contract_terms_declaration);
      if (data.contract_terms_kaufvertrag_agb !== undefined) setContractTermsKaufvertragAgb(data.contract_terms_kaufvertrag_agb);

      if (data.contract_terms_ratenkauf_eigentum !== undefined) setContractTermsRatenkaufEigentum(data.contract_terms_ratenkauf_eigentum);
      if (data.contract_terms_ratenkauf_haftung !== undefined) setContractTermsRatenkaufHaftung(data.contract_terms_ratenkauf_haftung);
      if (data.contract_terms_ratenkauf_buergschaft !== undefined) setContractTermsRatenkaufBuergschaft(data.contract_terms_ratenkauf_buergschaft);
      if (data.contract_terms_ratenkauf_payment_notice !== undefined) setContractTermsRatenkaufPaymentNotice(data.contract_terms_ratenkauf_payment_notice);
      if (data.contract_terms_ratenkauf_sepa !== undefined) setContractTermsRatenkaufSepa(data.contract_terms_ratenkauf_sepa);
      if (data.contract_terms_ratenkauf_declaration !== undefined) setContractTermsRatenkaufDeclaration(data.contract_terms_ratenkauf_declaration);
      if (data.contract_terms_ratenkauf_agb !== undefined) setContractTermsRatenkaufAgb(data.contract_terms_ratenkauf_agb);
      
      if (data.gdpr_strict !== undefined) setGdprStrict(data.gdpr_strict === 'true');
      if (data.time_tracking_url !== undefined) setTimeTrackingUrl(data.time_tracking_url);
      if (data.nextcloud_url !== undefined) setNextcloudUrl(data.nextcloud_url);
      if (data.ai_url !== undefined) setAiUrl(data.ai_url);
      if (data.weather_city !== undefined) setWeatherCity(data.weather_city);
      if (data.weather_api_key !== undefined) setWeatherApiKey(data.weather_api_key);
      if (data.meta_page_id !== undefined) setMetaPageId(data.meta_page_id);
      if (data.meta_access_token !== undefined) setMetaAccessToken(data.meta_access_token);
      if (data.meta_verify_token !== undefined) setMetaVerifyToken(data.meta_verify_token);
      
      setBriefkopfCompany(data.briefkopf_company ?? '');
      setBriefkopfStreet(data.briefkopf_street ?? '');
      setBriefkopfCity(data.briefkopf_city ?? '');
      setBriefkopfPhone(data.briefkopf_phone ?? '');
      setBriefkopfEmail(data.briefkopf_email ?? '');
      setBriefkopfWebsite(data.briefkopf_website ?? '');
      setBriefkopfDirector(data.briefkopf_director ?? '');
      setBriefkopfRegister(data.briefkopf_register ?? '');
      setBriefkopfVatId(data.briefkopf_vatid || data.briefkopf_vat_id || '');
      setBriefkopfTaxId(data.briefkopf_taxid || data.briefkopf_tax_id || '');
      setBriefkopfBank(data.briefkopf_bank ?? '');
      setBriefkopfIban(data.briefkopf_iban ?? '');
      setBriefkopfBic(data.briefkopf_bic ?? '');
      
      let storedLogo = data.briefkopf_logo || '';
      if (storedLogo.includes('3001//uploads')) {
        storedLogo = storedLogo.replace('3001//uploads', '3001/uploads');
      }
      setBriefkopfLogo(storedLogo);
      
      setInvoicePrefix(data.invoice_prefix ?? '');
      setInvoiceNextNumber(data.invoice_next_number ?? '');
      setDeliveryPrefix(data.delivery_prefix ?? '');
      setDeliveryNextNumber(data.delivery_next_number ?? '');
      setStornoPrefix(data.storno_prefix ?? '');
      setStornoNextNumber(data.storno_next_number ?? '');
      setVkMarginGreenMin(data.vk_margin_green_min ?? '40');
      setVkMarginYellowMin(data.vk_margin_yellow_min ?? '35');
      if (data.shipping_methods !== undefined) {
        setShippingMethods(data.shipping_methods.split(',').filter((m: string) => m.trim() !== ''));
      }
      if (typeof data.speditionen === 'string') {
        setSpeditionen(data.speditionen.split(',').filter((m: string) => m.trim() !== ''));
      }
      if (typeof data.user_groups === 'string') {
        setUserGroups(data.user_groups.split(',').filter((g: string) => g.trim() !== ''));
      }
    } catch (error) {
      console.error('Error fetching settings:', error);
    }
  };

  const uploadLogoFile = async (file: File) => {
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('entity_type', 'briefkopf');

    setUploadingLogo(true);
    try {
      const response = await axios.post('/api/uploads', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const cleanPath = response.data.file_path.startsWith('/') ? response.data.file_path : `/${response.data.file_path}`;
      const fullPath = cleanPath;
      setBriefkopfLogo(fullPath);
      await saveSetting('briefkopf_logo', fullPath);
      window.dispatchEvent(new CustomEvent('logoUpdated', { detail: { logo: fullPath } }));
    } catch (error) {
      console.error('Error uploading logo', error);
      alert('Fehler beim Hochladen des Logos.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadLogoFile(file);
  };

  const handleSaveIntegrations = async () => {
    setSavingIntegrations(true);
    setSavedIntegrations(false);
    try {
      await axios.post('/api/settings', {
        time_tracking_url: timeTrackingUrl,
        nextcloud_url: nextcloudUrl,
        ai_url: aiUrl,
        weather_city: weatherCity,
        weather_api_key: weatherApiKey,
        meta_page_id: metaPageId,
        meta_access_token: metaAccessToken,
        meta_verify_token: metaVerifyToken
      });
      setSavedIntegrations(true);
      setTimeout(() => setSavedIntegrations(false), 3000);
    } catch (error) {
      console.error('Error saving integrations', error);
    } finally {
      setSavingIntegrations(false);
    }
  };

  const handleSaveBriefkopf = async () => {
    setSavingBriefkopf(true);
    setSavedBriefkopf(false);
    try {
      const payload: Record<string, string> = {
        briefkopf_company: briefkopfCompany,
        briefkopf_street: briefkopfStreet,
        briefkopf_city: briefkopfCity,
        briefkopf_phone: briefkopfPhone,
        briefkopf_email: briefkopfEmail,
        briefkopf_website: briefkopfWebsite,
        briefkopf_director: briefkopfDirector,
        briefkopf_register: briefkopfRegister,
        briefkopf_vatid: briefkopfVatId,
        briefkopf_vat_id: briefkopfVatId,
        briefkopf_taxid: briefkopfTaxId,
        briefkopf_tax_id: briefkopfTaxId,
        briefkopf_bank: briefkopfBank,
        briefkopf_iban: briefkopfIban,
        briefkopf_bic: briefkopfBic,
        briefkopf_logo: briefkopfLogo,
        invoice_prefix: invoicePrefix,
        invoice_next_number: invoiceNextNumber,
        delivery_prefix: deliveryPrefix,
        delivery_next_number: deliveryNextNumber,
        storno_prefix: stornoPrefix,
        storno_next_number: stornoNextNumber,
        vk_margin_green_min: vkMarginGreenMin,
        vk_margin_yellow_min: vkMarginYellowMin
      };

      await axios.post('/api/settings', payload);
      window.dispatchEvent(new CustomEvent('logoUpdated', { detail: { logo: briefkopfLogo } }));
      setSavedBriefkopf(true);
      setTimeout(() => setSavedBriefkopf(false), 3000);
    } catch (error) {
      console.error('Error saving briefkopf', error);
    } finally {
      setSavingBriefkopf(false);
    }
  };

  const handleSaveVkThresholds = async () => {
    const greenVal = parseFloat(String(vkMarginGreenMin).replace(',', '.'));
    const yellowVal = parseFloat(String(vkMarginYellowMin).replace(',', '.'));
    if (isNaN(greenVal) || isNaN(yellowVal) || greenVal <= 0 || greenVal >= 100 || yellowVal < 0 || yellowVal >= greenVal) {
      alert('Ungültige Schwellenwerte: Grün muss größer als Gelb sein und beide Werte müssen zwischen 0 und 99 % liegen.');
      return;
    }
    setSavingVkThresholds(true);
    setSavedVkThresholds(false);
    try {
      await axios.post('/api/settings', {
        vk_margin_green_min: String(greenVal),
        vk_margin_yellow_min: String(yellowVal)
      });
      setSavedVkThresholds(true);
      setTimeout(() => setSavedVkThresholds(false), 3000);
    } catch (error) {
      console.error('Error saving VK margin thresholds', error);
      alert('Fehler beim Speichern der Ampel-Schwellenwerte.');
    } finally {
      setSavingVkThresholds(false);
    }
  };

  const handleSyncMetaLeads = async () => {
    if (!metaPageId || !metaAccessToken) {
      alert("Bitte zuerst Page ID und Access Token speichern (siehe Integrationen).");
      return;
    }
    setSyncingMeta(true);
    setSyncResult('Synchronisiere...');
    try {
      const res = await axios.post('/api/webhooks/instagram/sync', {
        pageId: metaPageId,
        accessToken: metaAccessToken
      });
      setSyncResult(`Erfolg: ${res.data.count} neue Leads importiert.`);
    } catch (error: any) {
      console.error(error);
      setSyncResult(`Fehler: ${error.response?.data?.error || error.message}`);
    } finally {
      setSyncingMeta(false);
    }
  };

  const handleSaveSpeditionen = async () => {
    setSavingSpeditionen(true);
    setSavedSpeditionen(false);
    try {
      await saveSetting('speditionen', speditionen.join(','));
      setSavedSpeditionen(true);
      setTimeout(() => setSavedSpeditionen(false), 3000);
    } catch (error) {
      console.error('Error saving Speditionen', error);
      alert('Fehler beim Speichern der Speditionen.');
    } finally {
      setSavingSpeditionen(false);
    }
  };

  const handleSaveUserGroups = async () => {
    setSavingUserGroups(true);
    setSavedUserGroups(false);
    try {
      await saveSetting('user_groups', userGroups.join(','));
      setSavedUserGroups(true);
      setTimeout(() => setSavedUserGroups(false), 3000);
    } catch (error) {
      console.error('Error saving User Groups', error);
      alert('Fehler beim Speichern der Benutzergruppen.');
    } finally {
      setSavingUserGroups(false);
    }
  };

  const handleRemoveLogo = async () => {
    setBriefkopfLogo('');
    await saveSetting('briefkopf_logo', '');
    window.dispatchEvent(new CustomEvent('logoUpdated', { detail: { logo: '' } }));
  };

  const handleSaveContracts = async () => {
    setSavingContracts(true);
    setSavedContracts(false);
    try {
      await axios.post('/api/settings', {
        contract_terms_mietvertrag: contractTermsMietvertrag,
        contract_terms_buergschaft: contractTermsBuergschaft,
        contract_terms_footer: contractTermsFooter,
        contract_terms_kaufvertrag: contractTermsKaufvertrag,
        contract_terms_declaration: contractTermsDeclaration,
        contract_terms_kaufvertrag_agb: contractTermsKaufvertragAgb,
        contract_terms_ratenkauf_eigentum: contractTermsRatenkaufEigentum,
        contract_terms_ratenkauf_haftung: contractTermsRatenkaufHaftung,
        contract_terms_ratenkauf_buergschaft: contractTermsRatenkaufBuergschaft,
        contract_terms_ratenkauf_payment_notice: contractTermsRatenkaufPaymentNotice,
        contract_terms_ratenkauf_sepa: contractTermsRatenkaufSepa,
        contract_terms_ratenkauf_declaration: contractTermsRatenkaufDeclaration,
        contract_terms_ratenkauf_agb: contractTermsRatenkaufAgb
      });
      await fetchSettings();
      setSavedContracts(true);
      setTimeout(() => setSavedContracts(false), 3000);
    } catch (error) {
      console.error('Error saving contract terms', error);
      alert('Fehler beim Speichern der Vertragsdaten.');
    } finally {
      setSavingContracts(false);
    }
  };

  useEffect(() => {
    saveSetting('gdpr_strict', String(gdprStrict));
  }, [gdprStrict]);

  useEffect(() => {
    if (isAuthorized) {
      fetchSettings();
      fetchCategories();
      fetchUsers();
    }
  }, [isAuthorized, activeTenant]);

  useEffect(() => {
    const handleTenantChanged = () => {
      fetchSettings();
    };
    window.addEventListener('tenantChanged', handleTenantChanged);
    return () => window.removeEventListener('tenantChanged', handleTenantChanged);
  }, []);

  useEffect(() => {
    if (isAuthorized && activeSettingsTab === 'contracts') {
      fetchSettings();
    }
  }, [activeSettingsTab, isAuthorized]);

  const fetchCategories = async () => {
    try {
      const response = await axios.get('/api/categories');
      setCategories(response.data);
      setSelectedCategoryIds([]);
    } catch (error) {
      console.error('Error fetching categories', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (password === '0815') {
      setIsAuthorized(true);
      sessionStorage.setItem('settings_authorized', 'true');
      setPasswordError('');
    } else {
      setPasswordError('Falsches Passwort. Bitte versuchen Sie es erneut.');
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;

    try {
      await axios.post('/api/categories', {
        name: newCategoryName
      });
      setNewCategoryName('');
      fetchCategories();
    } catch (error) {
      console.error('Error creating category', error);
      alert('Fehler beim Erstellen der Kategorie.');
    }
  };

  const handleDeleteCategory = async (id: string) => {
    if (!confirm('Möchten Sie diese Kategorie wirklich löschen? Zugeordnete Produkte verlieren diese Kategorie (sie werden jedoch nicht gelöscht).')) {
      return;
    }
    try {
      await axios.delete(`/api/categories/${id}`);
      fetchCategories();
    } catch (error) {
      console.error('Error deleting category', error);
      alert('Fehler beim Löschen der Kategorie.');
    }
  };

  const [isDownloadingBackup, setIsDownloadingBackup] = useState(false);

  const handleDownloadBackup = async () => {
    try {
      setIsDownloadingBackup(true);
      const stored = localStorage.getItem('auth_user');
      let token = '';
      if (stored && stored !== 'undefined') {
        try {
          const user = JSON.parse(stored);
          token = user.token || '';
        } catch {}
      }
      if (!token) {
        token = localStorage.getItem('token') || '';
      }

      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const downloadUrl = token ? `/api/backup?token=${encodeURIComponent(token)}` : '/api/backup';
      const response = await fetch(downloadUrl, { headers });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || 'Fehler beim Erstellen des Backups');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `crm-backup-${new Date().toISOString().split('T')[0]}.zip`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
    } catch (err: any) {
      alert(err.message || 'Fehler beim Herunterladen des Backups');
    } finally {
      setIsDownloadingBackup(false);
    }
  };

  const [isRestoringBackup, setIsRestoringBackup] = useState(false);
  const [selectedRestoreFile, setSelectedRestoreFile] = useState<File | null>(null);

  const handleRestoreBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRestoreFile) {
      alert('Bitte wählen Sie zuerst eine Backup-Datei (.zip oder .db) aus.');
      return;
    }

    if (!confirm('ACHTUNG: Das Wiederherstellen des Backups überschreibt Ihre aktuelle Datenbank und hochgeladenen Dokumente! Möchten Sie fortfahren?')) {
      return;
    }

    try {
      setIsRestoringBackup(true);
      const stored = localStorage.getItem('auth_user');
      let token = '';
      if (stored && stored !== 'undefined') {
        try {
          const user = JSON.parse(stored);
          token = user.token || '';
        } catch {}
      }
      if (!token) {
        token = localStorage.getItem('token') || '';
      }

      const formData = new FormData();
      formData.append('file', selectedRestoreFile);

      const response = await fetch('/api/backup/restore', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      const resData = await response.json();
      if (!response.ok) {
        throw new Error(resData.error || 'Fehler beim Wiederherstellen des Backups.');
      }

      alert(resData.message || 'Backup erfolgreich wiederhergestellt! Die Seite wird neu geladen.');
      window.location.reload();
    } catch (err: any) {
      alert(err.message || 'Fehler beim Wiederherstellen des Backups.');
    } finally {
      setIsRestoringBackup(false);
    }
  };

  const handleBulkDeleteCategories = async () => {
    if (selectedCategoryIds.length === 0) return;
    if (!confirm(`Möchten Sie diese ${selectedCategoryIds.length} Kategorien wirklich löschen? Zugeordnete Produkte verlieren diese Kategorien (sie werden jedoch nicht gelöscht).`)) {
      return;
    }
    try {
      await axios.post('/api/categories/bulk-delete', {
        ids: selectedCategoryIds
      });
      fetchCategories();
    } catch (error) {
      console.error('Error bulk deleting categories', error);
      alert('Fehler beim Löschen der Kategorien.');
    }
  };

  const processCSVFile = async (file: File) => {
    if (!file) return;

    setImportStatus('Lese Datei...');
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const text = event.target?.result as string;
        if (!text) throw new Error('Datei ist leer');

        const lines = text.split('\n').map(line => line.trim()).filter(line => line.length > 0);
        if (lines.length < 2) {
          throw new Error('CSV muss eine Header-Zeile und mindestens eine Daten-Zeile enthalten.');
        }

        const headerLine = lines[0];
        const separator = headerLine.includes(';') ? ';' : ',';
        const headers = headerLine.split(separator).map(h => h.trim().replace(/^["']|["']$/g, '').toLowerCase());

        const cleanPrice = (val: string) => {
          if (!val) return 0;
          const cleaned = val.replace(',', '.').replace(/[^0-9.]/g, '');
          return parseFloat(cleaned) || 0;
        };

        const products = [];
        for (let i = 1; i < lines.length; i++) {
          const values = lines[i].split(separator).map(v => v.trim().replace(/^["']|["']$/g, ''));
          
          const row: any = {};
          headers.forEach((header, index) => {
            row[header] = values[index];
          });

          // Map the user's specific German/WordPress CSV headers
          const sku = row["artikelnummer"] || row["artikel-nr"] || row["artikelnr"] || row["artikel_nr"] || row["sku"] || row["id"];
          const name = row["name"] || row["titel"] || row["title"];

          if (!sku || !name) continue;

          products.push({
            sku: String(sku),
            name: String(name),
            description: row["beschreibung"] || row["kurzbeschreibung"] || '',
            price: cleanPrice(row["regulärer preis"] || row["regular price"] || row["preis"] || row["price"] || row["angebotspreis"]),
            stock_quantity: parseInt(row["bestand"]) || parseInt(row["stock_quantity"]) || 0,
            category_name: row["kategorien"] || row["kategorie"] || ''
          });
        }

        setImportStatus(`Kompiliere ${products.length} Produkte für Import...`);

        const res = await axios.post('/api/products/bulk', products);
        
        if (res.data.success) {
          setImportStatus(`Erfolgreich! ${res.data.count} von ${products.length} Produkten importiert.`);
          alert(`Erfolgreich! ${res.data.count} Produkte wurden hinzugefügt.`);
        } else {
          throw new Error('Import-Schnittstelle meldet Fehler');
        }

      } catch (err: any) {
        console.error(err);
        setImportStatus(`Fehler beim Import: ${err.message}`);
        alert(`Importfehler: ${err.message}`);
      }
    };
    reader.readAsText(file);
  };

  const handleCSVUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processCSVFile(file);
  };

  const fetchUsers = async () => {
    try {
      const response = await axios.get('/api/users');
      setUsers(response.data);
    } catch (error) {
      console.error('Error fetching users', error);
    } finally {
      setLoadingUsers(false);
    }
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserName.trim() || !newUserEmail.trim()) return;
    if (!editingUser && !newUserPassword.trim()) return;

    try {
      const payload = {
        name: newUserName,
        email: newUserEmail,
        password: newUserPassword,
        role: newUserRole,
        userGroup: selectedUserGroup,
        permissions: userPermissions.join(',')
      };

      if (editingUser) {
        await axios.put(`/api/users/${editingUser.id}`, payload);
        setEditingUser(null);
      } else {
        await axios.post('/api/users', payload);
      }
      setNewUserName('');
      setNewUserEmail('');
      setNewUserPassword('');
      setNewUserRole('user');
      setSelectedUserGroup('Keine');
      setUserPermissions(defaultPermissions);
      fetchUsers();
    } catch (error: any) {
      console.error('Error saving user', error);
      alert('Fehler beim Speichern des Benutzers: ' + (error.response?.data?.error || error.message));
    }
  };

  const handleEditUserClick = (u: any) => {
    setEditingUser(u);
    setNewUserName(u.name);
    setNewUserEmail(u.email);
    setNewUserPassword('');
    setNewUserRole(u.role);
    setSelectedUserGroup(u.userGroup || 'Keine');
    if (u.permissions) {
      setUserPermissions(u.permissions.split(',').map((p: string) => p.trim()));
    } else {
      setUserPermissions([]);
    }
  };

  const handleCancelEditUser = () => {
    setEditingUser(null);
    setNewUserName('');
    setNewUserEmail('');
    setNewUserPassword('');
    setNewUserRole('user');
    setSelectedUserGroup('Keine');
    setUserPermissions(defaultPermissions);
  };

  const handleRenameGroupSave = async (idx: number) => {
    const oldName = userGroups[idx];
    const newName = editingGroupName.trim();
    if (!newName || oldName === newName) {
      setEditingGroupIdx(null);
      return;
    }

    setRenamingGroup(true);
    try {
      await axios.post('/api/users/rename-group', { oldName, newName });
      
      const updated = [...userGroups];
      updated[idx] = newName;
      setUserGroups(updated);
      await axios.post('/api/settings', { user_groups: updated.join(',') });

      setEditingGroupIdx(null);
      fetchUsers();
    } catch (error) {
      console.error('Error renaming user group', error);
      alert('Fehler beim Umbenennen der Benutzergruppe.');
    } finally {
      setRenamingGroup(false);
    }
  };

  const handleDeleteUser = async (id: string) => {
    if (!confirm('Möchten Sie diesen Benutzer wirklich löschen?')) {
      return;
    }
    try {
      await axios.delete(`/api/users/${id}`);
      fetchUsers();
    } catch (error) {
      console.error('Error deleting user', error);
      alert('Fehler beim Löschen des Benutzers.');
    }
  };

  if (!isAuthorized) {
    return (
      <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', gap: '24px', padding: '20px 0' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <h1 style={{ margin: 0 }}>Einstellungen</h1>
          <span className="badge" style={{ background: 'var(--accent-primary)', color: '#fff', fontSize: '13px', fontWeight: 700, padding: '4px 10px', borderRadius: '12px' }}>
            {CURRENT_VERSION}
          </span>
        </div>
        <div className="glass-panel" style={{ width: '100%', maxWidth: '420px', textAlign: 'center' }}>
          <div style={{ padding: '16px', background: 'rgba(59, 130, 246, 0.1)', borderRadius: '50%', width: 'fit-content', margin: '0 auto 20px auto', color: 'var(--accent-primary)' }}>
            <Lock size={32} />
          </div>
          <h2 style={{ marginBottom: '8px' }}>Einstellungen geschützt</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '24px' }}>
            Dieser Bereich benötigt ein Passwort zum Entsperren.
          </p>

          <form onSubmit={handlePasswordSubmit}>
            <div className="form-group" style={{ textAlign: 'left' }}>
              <label>Passwort eingeben</label>
              <input 
                type="password" 
                className="form-control" 
                value={password} 
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••"
                required 
              />
              {passwordError && <p style={{ color: 'var(--danger)', fontSize: '12px', marginTop: '8px' }}>{passwordError}</p>}
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', marginTop: '8px' }}>
              Entsperren
            </button>
          </form>
        </div>

        {/* Patchlog & Versionshistorie direkt auf der Einstellungsseite einsehbar */}
        <div style={{ width: '100%', maxWidth: '750px' }}>
          <div className="card" style={{ padding: '20px', background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.08) 0%, rgba(15, 23, 42, 0.5) 100%)', border: '1px solid rgba(59, 130, 246, 0.25)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Tag size={20} color="var(--accent-primary)" />
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>NexCRM Versionshistorie &amp; Patchlog</h3>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span className="badge" style={{ background: 'var(--accent-primary)', color: '#fff', fontSize: '12px', fontWeight: 700, padding: '4px 10px', borderRadius: '12px' }}>
                  Aktuell: {CURRENT_VERSION}
                </span>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                  Stand: {RELEASE_DATE}
                </span>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '360px', overflowY: 'auto', paddingRight: '6px' }}>
              {VERSION_HISTORY.map((rel, idx) => (
                <div key={idx} style={{ background: 'rgba(255, 255, 255, 0.03)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', flexWrap: 'wrap', gap: '6px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontWeight: 700, color: 'var(--accent-primary)', fontSize: '13px' }}>{rel.version}</span>
                      <span style={{ fontSize: '12px', color: 'var(--text-primary)', fontWeight: 600 }}>— {rel.notes}</span>
                    </div>
                    <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{rel.date}</span>
                  </div>
                  <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                    {rel.changes.map((c, cIdx) => (
                      <li key={cIdx}>{c}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      
      {/* Page Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <h1>Einstellungen</h1>
          <span className="badge" style={{ background: 'var(--accent-primary)', color: '#fff', fontSize: '13px', fontWeight: 700, padding: '4px 10px', borderRadius: '12px' }}>
            {CURRENT_VERSION}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--success)', fontSize: '14px' }}>
          <Check size={16} /> Bereich entsperrt
        </div>
      </div>
      <p className="page-subtitle" style={{ marginTop: '-16px' }}>Verwalten Sie Ihre Systemkonfiguration, Stammdaten, Imports und Schnittstellen.</p>

      {/* Tabs navigation */}
      <div style={{ display: 'flex', gap: '12px', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', marginBottom: '8px', flexWrap: 'wrap' }}>
        <button 
          onClick={() => setActiveSettingsTab('version')}
          style={{
            background: 'none', border: 'none', padding: '8px 16px', cursor: 'pointer',
            fontWeight: 600, color: activeSettingsTab === 'version' ? 'var(--accent-primary)' : 'var(--text-secondary)',
            borderBottom: activeSettingsTab === 'version' ? '2px solid var(--accent-primary)' : 'none',
            fontSize: '15px', display: 'flex', alignItems: 'center', gap: '8px'
          }}
        >
          <Tag size={18} /> Version &amp; Patchlog ({CURRENT_VERSION})
        </button>
        <button 
          onClick={() => setActiveSettingsTab('general')}
          style={{
            background: 'none', border: 'none', padding: '8px 16px', cursor: 'pointer',
            fontWeight: 600, color: activeSettingsTab === 'general' ? 'var(--accent-primary)' : 'var(--text-secondary)',
            borderBottom: activeSettingsTab === 'general' ? '2px solid var(--accent-primary)' : 'none',
            fontSize: '15px', display: 'flex', alignItems: 'center', gap: '8px'
          }}
        >
          <Shield size={18} /> Allgemein &amp; DSGVO
        </button>
        <button 
          onClick={() => setActiveSettingsTab('integrations')}
          style={{
            background: 'none', border: 'none', padding: '8px 16px', cursor: 'pointer',
            fontWeight: 600, color: activeSettingsTab === 'integrations' ? 'var(--accent-primary)' : 'var(--text-secondary)',
            borderBottom: activeSettingsTab === 'integrations' ? '2px solid var(--accent-primary)' : 'none',
            fontSize: '15px', display: 'flex', alignItems: 'center', gap: '8px'
          }}
        >
          <Link size={18} /> Integrationen
        </button>
        <button 
          onClick={() => setActiveSettingsTab('letterhead')}
          style={{
            background: 'none', border: 'none', padding: '8px 16px', cursor: 'pointer',
            fontWeight: 600, color: activeSettingsTab === 'letterhead' ? 'var(--accent-primary)' : 'var(--text-secondary)',
            borderBottom: activeSettingsTab === 'letterhead' ? '2px solid var(--accent-primary)' : 'none',
            fontSize: '15px', display: 'flex', alignItems: 'center', gap: '8px'
          }}
        >
          <Building size={18} /> Logo, Briefkopf &amp; Fußzeile
        </button>
        <button 
          onClick={() => setActiveSettingsTab('categories')}
          style={{
            background: 'none', border: 'none', padding: '8px 16px', cursor: 'pointer',
            fontWeight: 600, color: activeSettingsTab === 'categories' ? 'var(--accent-primary)' : 'var(--text-secondary)',
            borderBottom: activeSettingsTab === 'categories' ? '2px solid var(--accent-primary)' : 'none',
            fontSize: '15px', display: 'flex', alignItems: 'center', gap: '8px'
          }}
        >
          <FolderPlus size={18} /> Kategorien
        </button>
        <button 
          onClick={() => setActiveSettingsTab('shipping')}
          style={{
            background: 'none', border: 'none', padding: '8px 16px', cursor: 'pointer',
            fontWeight: 600, color: activeSettingsTab === 'shipping' ? 'var(--accent-primary)' : 'var(--text-secondary)',
            borderBottom: activeSettingsTab === 'shipping' ? '2px solid var(--accent-primary)' : 'none',
            fontSize: '15px', display: 'flex', alignItems: 'center', gap: '8px'
          }}
        >
          <Truck size={18} /> Versandarten
        </button>
        <button 
          onClick={() => setActiveSettingsTab('users')}
          style={{
            background: 'none', border: 'none', padding: '8px 16px', cursor: 'pointer',
            fontWeight: 600, color: activeSettingsTab === 'users' ? 'var(--accent-primary)' : 'var(--text-secondary)',
            borderBottom: activeSettingsTab === 'users' ? '2px solid var(--accent-primary)' : 'none',
            fontSize: '15px', display: 'flex', alignItems: 'center', gap: '8px'
          }}
        >
          <Users size={18} /> Benutzer
        </button>
        <button 
          onClick={() => setActiveSettingsTab('import')}
          style={{
            background: 'none', border: 'none', padding: '8px 16px', cursor: 'pointer',
            fontWeight: 600, color: activeSettingsTab === 'import' ? 'var(--accent-primary)' : 'var(--text-secondary)',
            borderBottom: activeSettingsTab === 'import' ? '2px solid var(--accent-primary)' : 'none',
            fontSize: '15px', display: 'flex', alignItems: 'center', gap: '8px'
          }}
        >
          <FileSpreadsheet size={18} /> Datenimport (CSV)
        </button>
        <button 
          onClick={() => setActiveSettingsTab('contracts')}
          style={{
            background: 'none', border: 'none', padding: '8px 16px', cursor: 'pointer',
            fontWeight: 600, color: activeSettingsTab === 'contracts' ? 'var(--accent-primary)' : 'var(--text-secondary)',
            borderBottom: activeSettingsTab === 'contracts' ? '2px solid var(--accent-primary)' : 'none',
            fontSize: '15px', display: 'flex', alignItems: 'center', gap: '8px'
          }}
        >
          <FileText size={18} /> Vertragsdaten (Textbausteine)
        </button>
        <button 
          onClick={() => setActiveSettingsTab('backups')}
          style={{
            background: 'none', border: 'none', padding: '8px 16px', cursor: 'pointer',
            fontWeight: 600, color: activeSettingsTab === 'backups' ? 'var(--accent-primary)' : 'var(--text-secondary)',
            borderBottom: activeSettingsTab === 'backups' ? '2px solid var(--accent-primary)' : 'none',
            fontSize: '15px', display: 'flex', alignItems: 'center', gap: '8px'
          }}
        >
          <Database size={18} /> Backups
        </button>
      </div>

      {/* Tab contents */}
      <div className="animate-fade-in">
        {activeSettingsTab === 'version' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div className="card" style={{ padding: '24px', background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.08) 0%, rgba(15, 23, 42, 0.4) 100%)', border: '1px solid rgba(59, 130, 246, 0.25)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <div style={{ background: 'rgba(59, 130, 246, 0.15)', padding: '12px', borderRadius: '14px', color: '#60a5fa' }}>
                    <Tag size={28} />
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 700 }}>NexCRM System-Version</h2>
                      <span className="badge" style={{ background: 'var(--accent-primary)', color: '#fff', fontSize: '13px', fontWeight: 700, padding: '4px 12px', borderRadius: '12px' }}>
                        {CURRENT_VERSION}
                      </span>
                    </div>
                    <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                      Build-ID: <code>{BUILD_NUMBER}</code> · Stand: {RELEASE_DATE}
                    </p>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(16, 185, 129, 0.15)', color: 'var(--success)', border: '1px solid rgba(16, 185, 129, 0.3)', padding: '8px 16px', borderRadius: '20px', fontSize: '13px', fontWeight: 600 }}>
                  <span style={{ height: '8px', width: '8px', borderRadius: '50%', background: 'var(--success)', display: 'inline-block' }}></span>
                  System auf dem neuesten Stand
                </div>
              </div>

              {/* Change Log & Versionshistorie */}
              <div style={{ marginTop: '20px', borderTop: '1px solid rgba(255, 255, 255, 0.08)', paddingTop: '20px' }}>
                <h4 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '16px', color: 'var(--text-primary)' }}>
                  Versionshistorie &amp; Detaillierte Release Notes
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {VERSION_HISTORY.map((rel, idx) => (
                    <div key={idx} style={{ background: 'rgba(255, 255, 255, 0.03)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '16px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <span style={{ fontWeight: 700, color: 'var(--accent-primary)', fontSize: '15px' }}>{rel.version}</span>
                          <span style={{ fontSize: '14px', color: 'var(--text-primary)', fontWeight: 600 }}>— {rel.notes}</span>
                        </div>
                        <span style={{ fontSize: '12px', color: 'var(--text-secondary)', background: 'rgba(255,255,255,0.06)', padding: '2px 8px', borderRadius: '6px' }}>{rel.date}</span>
                      </div>
                      <ul style={{ margin: 0, paddingLeft: '22px', fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                        {rel.changes.map((c, cIdx) => (
                          <li key={cIdx}>{c}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeSettingsTab === 'general' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            
            {/* System & Version Information Card */}
            <div className="card" style={{ padding: '24px', background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.08) 0%, rgba(15, 23, 42, 0.4) 100%)', border: '1px solid rgba(59, 130, 246, 0.2)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{ background: 'rgba(59, 130, 246, 0.15)', padding: '10px', borderRadius: '12px', color: '#60a5fa' }}>
                    <Tag size={24} />
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 700 }}>NexCRM System-Version</h3>
                      <span className="badge" style={{ background: 'var(--accent-primary)', color: '#fff', fontSize: '13px', fontWeight: 700, padding: '4px 10px', borderRadius: '12px' }}>
                        {CURRENT_VERSION}
                      </span>
                    </div>
                    <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                      Build-ID: <code>{BUILD_NUMBER}</code> · Stand: {RELEASE_DATE}
                    </p>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(16, 185, 129, 0.15)', color: 'var(--success)', border: '1px solid rgba(16, 185, 129, 0.3)', padding: '6px 14px', borderRadius: '20px', fontSize: '13px', fontWeight: 600 }}>
                  <span style={{ height: '8px', width: '8px', borderRadius: '50%', background: 'var(--success)', display: 'inline-block' }}></span>
                  System auf dem neuesten Stand
                </div>
              </div>

              {/* Change Log & Versionshistorie */}
              <div style={{ marginTop: '20px', borderTop: '1px solid rgba(255, 255, 255, 0.08)', paddingTop: '16px' }}>
                <h4 style={{ fontSize: '14px', fontWeight: 600, marginBottom: '12px', color: 'var(--text-primary)' }}>
                  Versionshistorie &amp; Release Notes
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {VERSION_HISTORY.map((rel, idx) => (
                    <div key={idx} style={{ background: 'rgba(255, 255, 255, 0.02)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '14px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontWeight: 700, color: 'var(--accent-primary)', fontSize: '14px' }}>{rel.version}</span>
                          <span style={{ fontSize: '13px', color: 'var(--text-primary)', fontWeight: 500 }}>— {rel.notes}</span>
                        </div>
                        <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{rel.date}</span>
                      </div>
                      <ul style={{ margin: 0, paddingLeft: '20px', fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                        {rel.changes.map((c, cIdx) => (
                          <li key={cIdx}>{c}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="glass-panel">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '24px' }}>
                <Shield size={24} color="var(--accent-secondary)" />
                Richtlinien &amp; DSGVO-Konformität
              </h3>
            
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '32px', alignItems: 'start' }}>
              {/* Policy Text & System Rules */}
              <div>
                <h4 style={{ marginBottom: '12px', fontSize: '15px' }}>CRM-Systemrichtlinien (EU-DSGVO)</h4>
                <div style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: '1.6', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <p>
                    <strong>1. Datensparsamkeit:</strong> Kundendaten und Leads werden ausschließlich lokal in der SQLite-Datenbank verschlüsselt/gespeichert und dienen rein dem internen Kundenbeziehungsmanagement.
                  </p>
                  <p>
                    <strong>2. Recht auf Auskunft &amp; Löschung:</strong> Kundendaten können über das CRM-Panel vollständig gelöscht werden (z.B. beim Löschen eines Leads oder Kunden).
                  </p>
                  <p>
                    <strong>3. Passwortrichtlinie:</strong> Der Einstellungsbereich ist durch ein Passwort geschützt, um unbefugten Zugriff auf sensible Kundendaten zu sperren.
                  </p>
                </div>
              </div>

              {/* GDPR settings controls */}
              <div style={{ borderLeft: '1px solid var(--border-color)', paddingLeft: '32px' }}>
                <h4 style={{ marginBottom: '16px', fontSize: '15px' }}>Sicherheits- &amp; Datenschutz-Konfiguration</h4>
                
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', padding: '16px', background: 'rgba(15, 23, 42, 0.3)', border: '1px solid var(--border-color)', borderRadius: '8px' }}>
                  <input 
                    type="checkbox" 
                    id="gdpr-strict-toggle"
                    checked={gdprStrict} 
                    onChange={e => setGdprStrict(e.target.checked)}
                    style={{ cursor: 'pointer', marginTop: '4px' }}
                  />
                  <div>
                    <label htmlFor="gdpr-strict-toggle" style={{ fontWeight: 500, cursor: 'pointer', display: 'block', marginBottom: '4px' }}>
                      Strenger DSGVO-Modus
                    </label>
                    <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                      Aktiviert die anonymisierte Protokollierung von Kundenaktivitäten und schränkt den Datenexport für normale Benutzerrollen ein.
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '20px', padding: '12px', background: 'rgba(16, 185, 129, 0.1)', borderLeft: '3px solid var(--success)', borderRadius: '4px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                  <Check size={16} color="var(--success)" />
                  <span>Die Datenbank erfüllt lokale Datenschutzbestimmungen.</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

        {activeSettingsTab === 'integrations' && (
          <div className="glass-panel" style={{ maxWidth: '600px' }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px' }}>
              <Link size={20} color="var(--accent-secondary)" />
              Externe Integrationen verwalten
            </h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '20px' }}>
              Konfigurieren Sie Links zu externen Software-Schnittstellen für die Sidebar-Navigation.
            </p>
            
            <div className="form-group">
              <label>Zeiterfassung URL</label>
              <input 
                type="url" 
                className="form-control" 
                placeholder="https://zeiterfassung.ihre-firma.de" 
                value={timeTrackingUrl}
                onChange={e => setTimeTrackingUrl(e.target.value)}
              />
              <span style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginTop: '4px' }}>
                Geben Sie die Web-URL Ihrer Zeiterfassungs-Software ein. Der Link erscheint in der Sidebar.
              </span>
            </div>

            <div className="form-group" style={{ marginTop: '20px' }}>
              <label>Nextcloud URL</label>
              <input 
                type="url" 
                className="form-control" 
                placeholder="https://nextcloud.ihre-firma.de" 
                value={nextcloudUrl}
                onChange={e => setNextcloudUrl(e.target.value)}
              />
              <span style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginTop: '4px' }}>
                Geben Sie die Web-URL Ihrer Nextcloud-Instanz ein. Der Link erscheint in der Sidebar.
              </span>
            </div>

            <div className="form-group" style={{ marginTop: '20px' }}>
              <label>KI URL (Künstliche Intelligenz)</label>
              <input 
                type="url" 
                className="form-control" 
                placeholder="https://chatgpt.com oder lokale KI" 
                value={aiUrl}
                onChange={e => setAiUrl(e.target.value)}
              />
              <span style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginTop: '4px' }}>
                Geben Sie die Web-URL Ihrer KI-Anwendung ein. Der Link erscheint in der Sidebar.
              </span>
            </div>

            <div style={{ marginTop: '24px', paddingTop: '16px', borderTop: '1px solid var(--border-color)' }}>
              <h4 style={{ fontSize: '15px', color: 'var(--accent-primary)', marginBottom: '16px' }}>Wetter-Widget Konfiguration</h4>
              
              <div className="form-group">
                <label>Stadt für Wetterbericht</label>
                <input 
                  type="text" 
                  className="form-control" 
                  placeholder="z. B. Berlin" 
                  value={weatherCity}
                  onChange={e => setWeatherCity(e.target.value)}
                />
              </div>

              <div className="form-group" style={{ marginTop: '16px' }}>
                <label>OpenWeatherMap API-Key (Optional)</label>
                <input 
                  type="text" 
                  className="form-control" 
                  placeholder="Geben Sie Ihren API-Schlüssel ein (z. B. 4a3f...)" 
                  value={weatherApiKey}
                  onChange={e => setWeatherApiKey(e.target.value)}
                />
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginTop: '4px' }}>
                  Wird benötigt, um echte Wetterdaten für die gewählte Stadt auf dem Dashboard anzuzeigen. Wenn leer, wird ein simulierter Wetterbericht angezeigt.
                </span>
              </div>
            </div>

            <div style={{ marginTop: '24px', paddingTop: '16px', borderTop: '1px solid var(--border-color)' }}>
              <h4 style={{ fontSize: '15px', color: 'var(--accent-primary)', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <img src="/icons.svg#instagram" alt="Instagram" style={{ width: 18, height: 18, filter: 'invert(1)' }} onError={(e) => { e.currentTarget.style.display = 'none'; }} /> Meta / Instagram Lead Ads
              </h4>
              <p style={{ color: 'var(--text-secondary)', fontSize: '13px', marginBottom: '16px' }}>
                Verbinden Sie Ihre Facebook/Instagram Seite, um Leads automatisch (via Webhook) oder manuell zu importieren. Die Webhook URL für Facebook lautet: <code>http://ihre-domain/api/webhooks/instagram</code>
              </p>
              
              <div className="form-group">
                <label>Webhook Verify Token</label>
                <input 
                  type="text" 
                  className="form-control" 
                  placeholder="Eigenes Token definieren..." 
                  value={metaVerifyToken}
                  onChange={e => setMetaVerifyToken(e.target.value)}
                />
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginTop: '4px' }}>
                  Dieses Token muss identisch in der Meta Developer App bei der Webhook-Einrichtung eingetragen werden.
                </span>
              </div>

              <div className="form-group" style={{ marginTop: '16px' }}>
                <label>Facebook / Instagram Page ID</label>
                <input 
                  type="text" 
                  className="form-control" 
                  placeholder="Ihre Page ID..." 
                  value={metaPageId}
                  onChange={e => setMetaPageId(e.target.value)}
                />
              </div>

              <div className="form-group" style={{ marginTop: '16px' }}>
                <label>Meta Access Token (System User / Page Token)</label>
                <input 
                  type="password" 
                  className="form-control" 
                  placeholder="EAAB..." 
                  value={metaAccessToken}
                  onChange={e => setMetaAccessToken(e.target.value)}
                />
              </div>
              
              <div style={{ marginTop: '20px', display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <button 
                  type="button"
                  className="btn btn-secondary" 
                  onClick={handleSyncMetaLeads}
                  disabled={syncingMeta || !metaPageId || !metaAccessToken}
                  style={{ gap: '8px', background: 'rgba(59, 130, 246, 0.1)', color: 'var(--accent-primary)', borderColor: 'rgba(59, 130, 246, 0.2)' }}
                  title="Ruft verpasste Leads per Graph API nachträglich ab"
                >
                  <RefreshCw size={16} className={syncingMeta ? "spin" : ""} />
                  {syncingMeta ? 'Synchronisiere...' : 'Leads von Instagram abrufen'}
                </button>
                {syncResult && (
                  <span style={{ fontSize: '13px', fontWeight: 500, color: syncResult.startsWith('Erfolg') ? 'var(--success)' : 'var(--danger)' }}>
                    {syncResult}
                  </span>
                )}
              </div>
            </div>

            <div style={{ marginTop: '30px', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <button 
                className="btn btn-primary" 
                onClick={handleSaveIntegrations}
                disabled={savingIntegrations}
              >
                {savingIntegrations ? 'Speichere...' : 'Integrationen speichern'}
              </button>
              {savedIntegrations && (
                <span style={{ color: 'var(--success)', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px' }}>
                  <Check size={16} /> Erfolgreich gespeichert
                </span>
              )}
            </div>
          </div>
        )}

        {activeSettingsTab === 'letterhead' && (
          <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
              <div>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                  <Building size={24} color={currentTenant.color} />
                  Briefkopf &amp; Stammdaten: {currentTenant.name}
                </h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '14px', margin: 0 }}>
                  Tragen Sie hier alle Details ein, die auf Ihren Angeboten und Rechnungen (PDF-Druck) für <strong>{currentTenant.name}</strong> erscheinen sollen.
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: currentTenant.badgeBg, padding: '6px 14px', borderRadius: '8px', border: `1px solid ${currentTenant.badgeBorder}` }}>
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Aktiver Mandant:</span>
                <span style={{ fontSize: '13px', fontWeight: 700, color: currentTenant.color }}>{currentTenant.name}</span>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '24px' }}>
              {/* Spalte 1: Firmendaten */}
              <div>
                <h4 style={{ marginBottom: '16px', fontSize: '15px', color: 'var(--accent-secondary)' }}>Firmendaten</h4>
                <div className="form-group">
                  <label>Firmenname</label>
                  <input type="text" className="form-control" value={briefkopfCompany} onChange={e => setBriefkopfCompany(e.target.value)} />
                </div>
                <div className="form-group" style={{ marginTop: '12px' }}>
                  <label>Straße &amp; Hausnummer</label>
                  <input type="text" className="form-control" value={briefkopfStreet} onChange={e => setBriefkopfStreet(e.target.value)} />
                </div>
                <div className="form-group" style={{ marginTop: '12px' }}>
                  <label>PLZ &amp; Ort</label>
                  <input type="text" className="form-control" value={briefkopfCity} onChange={e => setBriefkopfCity(e.target.value)} />
                </div>
                <div className="form-group" style={{ marginTop: '12px' }}>
                  <label>Telefonnummer</label>
                  <input type="text" className="form-control" value={briefkopfPhone} onChange={e => setBriefkopfPhone(e.target.value)} />
                </div>
                <div className="form-group" style={{ marginTop: '12px' }}>
                  <label>E-Mail-Adresse</label>
                  <input type="email" className="form-control" value={briefkopfEmail} onChange={e => setBriefkopfEmail(e.target.value)} />
                </div>
                <div className="form-group" style={{ marginTop: '12px' }}>
                  <label>Website URL</label>
                  <input type="text" className="form-control" value={briefkopfWebsite} onChange={e => setBriefkopfWebsite(e.target.value)} />
                </div>
                
                <div className="form-group" style={{ marginTop: '20px' }}>
                  <label>Firmenlogo</label>
                  {briefkopfLogo ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'flex-start', background: 'rgba(255, 255, 255, 0.05)', padding: '12px', borderRadius: '8px', border: '1px dashed var(--border-color)' }}>
                      <img src={briefkopfLogo} alt="Logo Preview" style={{ maxHeight: '60px', maxWidth: '100%', objectFit: 'contain', background: '#fff', padding: '6px', borderRadius: '4px' }} />
                      <button type="button" className="btn btn-secondary" style={{ fontSize: '12px', padding: '6px 12px', background: 'rgba(239, 68, 68, 0.1)', color: 'var(--danger)', borderColor: 'rgba(239, 68, 68, 0.2)' }} onClick={handleRemoveLogo}>
                        Logo entfernen
                      </button>
                    </div>
                  ) : (
                    <DropZone
                      variant="area"
                      accept="image/*"
                      disabled={uploadingLogo}
                      isUploading={uploadingLogo}
                      uploadingText="Lade hoch..."
                      onFilesSelected={files => uploadLogoFile(files[0])}
                      label="Logo hier ablegen oder klicken"
                      hint="PNG, JPG, WEBP"
                    />
                  )}
                </div>
              </div>

              {/* Spalte 2: Rechtliche Angaben */}
              <div>
                <h4 style={{ marginBottom: '16px', fontSize: '15px', color: 'var(--accent-secondary)' }}>Rechtliche Angaben</h4>
                <div className="form-group">
                  <label>Geschäftsführer</label>
                  <input type="text" className="form-control" value={briefkopfDirector} onChange={e => setBriefkopfDirector(e.target.value)} />
                </div>
                <div className="form-group" style={{ marginTop: '12px' }}>
                  <label>Logo (URL oder Base64)</label>
                  <input type="text" className="form-control" value={briefkopfLogo} onChange={e => setBriefkopfLogo(e.target.value)} />
                </div>
                <div className="form-group" style={{ marginTop: '12px' }}>
                  <label>Handelsregister (mit Amtsgericht)</label>
                  <input type="text" className="form-control" value={briefkopfRegister} onChange={e => setBriefkopfRegister(e.target.value)} />
                </div>
                <div className="form-group" style={{ marginTop: '12px' }}>
                  <label>USt-IdNr.</label>
                  <input type="text" className="form-control" value={briefkopfVatId} onChange={e => setBriefkopfVatId(e.target.value)} />
                </div>
                <div className="form-group" style={{ marginTop: '12px' }}>
                  <label>Steuernummer</label>
                  <input type="text" className="form-control" value={briefkopfTaxId} onChange={e => setBriefkopfTaxId(e.target.value)} />
                </div>
              </div>

              {/* Spalte 3: Bankverbindung */}
              <div>
                <h4 style={{ marginBottom: '16px', fontSize: '15px', color: 'var(--accent-secondary)' }}>Bankverbindung</h4>
                <div className="form-group">
                  <label>Bankname</label>
                  <input type="text" className="form-control" value={briefkopfBank} onChange={e => setBriefkopfBank(e.target.value)} />
                </div>
                <div className="form-group" style={{ marginTop: '12px' }}>
                  <label>IBAN</label>
                  <input type="text" className="form-control" value={briefkopfIban} onChange={e => setBriefkopfIban(e.target.value)} />
                </div>
                <div className="form-group" style={{ marginTop: '12px' }}>
                  <label>BIC</label>
                  <input type="text" className="form-control" value={briefkopfBic} onChange={e => setBriefkopfBic(e.target.value)} />
                </div>
              </div>

              {/* Spalte 4: Rechnungs- & Lieferscheinformat */}
              <div>
                <h4 style={{ marginBottom: '16px', fontSize: '15px', color: 'var(--accent-secondary)' }}>Rechnungs- & Lieferscheinformat</h4>
                <div className="form-group">
                  <label>Rechnungs-Präfix (z. B. RE-2026-)</label>
                  <input type="text" className="form-control" value={invoicePrefix} onChange={e => setInvoicePrefix(e.target.value)} />
                </div>
                <div className="form-group" style={{ marginTop: '10px' }}>
                  <label>Nächste Rechnungsnummer (Zahl)</label>
                  <input type="number" className="form-control" value={invoiceNextNumber} onChange={e => setInvoiceNextNumber(e.target.value)} />
                </div>
                <div className="form-group" style={{ marginTop: '14px' }}>
                  <label>Lieferschein-Präfix (z. B. LS-2026-)</label>
                  <input type="text" className="form-control" value={deliveryPrefix} onChange={e => setDeliveryPrefix(e.target.value)} />
                </div>
                <div className="form-group" style={{ marginTop: '10px' }}>
                  <label>Nächste Lieferscheinnummer (Zahl)</label>
                  <input type="number" className="form-control" value={deliveryNextNumber} onChange={e => setDeliveryNextNumber(e.target.value)} />
                </div>
                <div className="form-group" style={{ marginTop: '14px' }}>
                  <label>Storno-Präfix (z. B. SR-)</label>
                  <input type="text" className="form-control" value={stornoPrefix} onChange={e => setStornoPrefix(e.target.value)} />
                </div>
                <div className="form-group" style={{ marginTop: '10px' }}>
                  <label>Nächste Stornonummer (Zahl)</label>
                  <input type="number" className="form-control" value={stornoNextNumber} onChange={e => setStornoNextNumber(e.target.value)} />
                </div>
              </div>
            </div>

            <div style={{ marginTop: '20px', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <button 
                className="btn btn-primary" 
                onClick={handleSaveBriefkopf}
                disabled={savingBriefkopf}
              >
                {savingBriefkopf ? 'Speichere...' : 'Briefkopf speichern'}
              </button>
              {savedBriefkopf && (
                <span style={{ color: 'var(--success)', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px' }}>
                  <Check size={16} /> Erfolgreich gespeichert
                </span>
              )}
            </div>
            
            <div style={{ padding: '12px 16px', background: 'rgba(16, 185, 129, 0.1)', borderLeft: '3px solid var(--success)', borderRadius: '4px', fontSize: '13px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '8px', marginTop: '14px' }}>
              <Check size={16} color="var(--success)" />
              <span>Die Angaben werden nach dem Speichern bei jedem PDF-Ausdruck angewendet.</span>
            </div>

            <div style={{ marginTop: '28px', paddingTop: '22px', borderTop: '1px solid var(--border-color)' }}>
              <h4 style={{ margin: '0 0 6px 0', fontSize: '16px', color: 'var(--accent-primary)' }}>
                VK-Kalkulation Import – Margen-Ampel Schwellenwerte
              </h4>
              <p style={{ margin: '0 0 16px 0', fontSize: '13px', color: 'var(--text-secondary)' }}>
                Steuert die Ampelbewertung bei der Angebotsprüfung im ERP-Modul „VK-Kalkulation Import“.
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', maxWidth: '620px' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#10b981', display: 'inline-block' }} />
                    Grün „Gut“ ab Marge (%)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="1"
                    max="99"
                    className="form-control"
                    value={vkMarginGreenMin}
                    onChange={e => setVkMarginGreenMin(e.target.value)}
                  />
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                    Standard: 40 % (≥ {vkMarginGreenMin || '40'} % = Gut)
                  </div>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#f59e0b', display: 'inline-block' }} />
                    Gelb „Knapp“ ab Marge (%)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="98"
                    className="form-control"
                    value={vkMarginYellowMin}
                    onChange={e => setVkMarginYellowMin(e.target.value)}
                  />
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                    Standard: 35 % (unter {vkMarginYellowMin || '35'} % = Rot „Zu niedrig“)
                  </div>
                </div>
              </div>

              <div style={{ marginTop: '14px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleSaveVkThresholds}
                  disabled={savingVkThresholds}
                >
                  {savingVkThresholds ? 'Speichere...' : 'Ampel-Schwellen speichern'}
                </button>
                {savedVkThresholds && (
                  <span style={{ color: 'var(--success)', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px' }}>
                    <Check size={16} /> Ampel-Schwellen gespeichert
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {activeSettingsTab === 'categories' && (
          <div className="glass-panel" style={{ maxWidth: '600px' }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px' }}>
              <FolderPlus size={20} color="var(--accent-primary)" />
              Kategorien verwalten
            </h3>

            <form onSubmit={handleAddCategory} style={{ display: 'flex', gap: '12px', marginBottom: '24px' }}>
              <input 
                type="text" 
                className="form-control" 
                placeholder="Neue Kategorie..." 
                value={newCategoryName} 
                onChange={e => setNewCategoryName(e.target.value)}
                required 
              />
              <button type="submit" className="btn btn-primary" style={{ padding: '12px 20px' }}>
                <Plus size={18} />
              </button>
            </form>

            {selectedCategoryIds.length > 0 && (
              <button 
                className="btn btn-secondary" 
                onClick={handleBulkDeleteCategories}
                style={{ 
                  width: '100%', 
                  background: 'rgba(239, 68, 68, 0.1)', 
                  borderColor: 'var(--danger)', 
                  color: 'var(--danger)',
                  marginBottom: '16px',
                  justifyContent: 'center',
                  gap: '8px'
                }}
              >
                <Trash2 size={16} />
                {selectedCategoryIds.length} ausgewählte Kategorien löschen
              </button>
            )}

            {loading ? (
              <p style={{ color: 'var(--text-secondary)' }}>Lade Kategorien...</p>
            ) : categories.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)', fontStyle: 'italic' }}>Keine Kategorien angelegt.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '350px', overflowY: 'auto' }}>
                {categories.map(category => (
                  <div 
                    key={category.id} 
                    style={{ 
                      display: 'flex', 
                      justifyContent: 'space-between', 
                      alignItems: 'center', 
                      padding: '12px 16px', 
                      background: 'rgba(15, 23, 42, 0.3)', 
                      border: '1px solid var(--border-color)', 
                      borderRadius: '8px' 
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center' }}>
                      <input 
                        type="checkbox" 
                        checked={selectedCategoryIds.includes(category.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedCategoryIds([...selectedCategoryIds, category.id]);
                          } else {
                            setSelectedCategoryIds(selectedCategoryIds.filter(id => id !== category.id));
                          }
                        }}
                        style={{ marginRight: '12px', cursor: 'pointer' }}
                      />
                      <span style={{ fontWeight: 500 }}>{category.name}</span>
                    </div>
                    <button 
                      style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', opacity: 0.7 }}
                      onClick={() => handleDeleteCategory(category.id)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeSettingsTab === 'shipping' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '32px', alignItems: 'start' }}>
            <div className="glass-panel">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px' }}>
                <Truck size={20} color="var(--accent-primary)" />
                Versandarten verwalten
              </h3>

              <div style={{ display: 'flex', gap: '12px', marginBottom: '24px' }}>
                <input 
                  type="text" 
                  className="form-control" 
                  placeholder="Neue Versandart..." 
                  value={newShippingMethod} 
                  onChange={e => setNewShippingMethod(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && newShippingMethod.trim()) {
                      e.preventDefault();
                      const newMethods = [...shippingMethods, newShippingMethod.trim()];
                      setShippingMethods(newMethods);
                      saveSetting('shipping_methods', newMethods.join(','));
                      setNewShippingMethod('');
                    }
                  }}
                />
                <button 
                  type="button" 
                  className="btn btn-primary" 
                  style={{ padding: '12px 20px' }}
                  onClick={() => {
                    if (newShippingMethod.trim()) {
                      const newMethods = [...shippingMethods, newShippingMethod.trim()];
                      setShippingMethods(newMethods);
                      saveSetting('shipping_methods', newMethods.join(','));
                      setNewShippingMethod('');
                    }
                  }}
                >
                  <Plus size={18} />
                </button>
              </div>

              {shippingMethods.length === 0 ? (
                <p style={{ color: 'var(--text-secondary)', fontStyle: 'italic' }}>Keine Versandarten konfiguriert.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '350px', overflowY: 'auto' }}>
                  {shippingMethods.map((method, idx) => (
                    <div 
                      key={idx} 
                      style={{ 
                        display: 'flex', 
                        justifyContent: 'space-between', 
                        alignItems: 'center', 
                        padding: '12px 16px', 
                        background: 'rgba(15, 23, 42, 0.3)', 
                        border: '1px solid var(--border-color)', 
                        borderRadius: '8px' 
                      }}
                    >
                      <span style={{ fontWeight: 500 }}>{method}</span>
                      <button 
                        className="btn btn-secondary" 
                        style={{ padding: '6px', color: 'var(--danger)', borderColor: 'transparent', background: 'transparent' }}
                        onClick={() => {
                          const newMethods = shippingMethods.filter((_, i) => i !== idx);
                          setShippingMethods(newMethods);
                          saveSetting('shipping_methods', newMethods.join(','));
                        }}
                        title="Löschen"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div style={{ padding: '12px 16px', background: 'rgba(16, 185, 129, 0.1)', borderLeft: '3px solid var(--success)', borderRadius: '4px', fontSize: '13px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '8px', marginTop: '24px' }}>
                <Check size={16} color="var(--success)" />
                <span>Die Versandarten stehen sofort in der Beschaffungsauswahl zur Verfügung.</span>
              </div>
            </div>

            <div className="glass-panel">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px' }}>
                <Truck size={20} color="var(--accent-primary)" />
                Speditionen verwalten
              </h3>

              <div style={{ display: 'flex', gap: '12px', marginBottom: '24px' }}>
                <input 
                  type="text" 
                  className="form-control" 
                  placeholder="Neue Spedition..." 
                  value={newSpedition} 
                  onChange={e => setNewSpedition(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && newSpedition.trim()) {
                      e.preventDefault();
                      setSpeditionen([...speditionen, newSpedition.trim()]);
                      setNewSpedition('');
                    }
                  }}
                />
                <button 
                  type="button" 
                  className="btn btn-primary" 
                  style={{ padding: '12px 20px' }}
                  onClick={() => {
                    if (newSpedition.trim()) {
                      setSpeditionen([...speditionen, newSpedition.trim()]);
                      setNewSpedition('');
                    }
                  }}
                >
                  <Plus size={18} />
                </button>
              </div>

              {speditionen.length === 0 ? (
                <p style={{ color: 'var(--text-secondary)', fontStyle: 'italic' }}>Keine Speditionen konfiguriert.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '350px', overflowY: 'auto' }}>
                  {speditionen.map((spd, idx) => (
                    <div 
                      key={idx} 
                      style={{ 
                        display: 'flex', 
                        justifyContent: 'space-between', 
                        alignItems: 'center', 
                        padding: '12px 16px', 
                        background: 'rgba(15, 23, 42, 0.3)', 
                        border: '1px solid var(--border-color)', 
                        borderRadius: '8px' 
                      }}
                    >
                      <span style={{ fontWeight: 500 }}>{spd}</span>
                      <button 
                        className="btn btn-secondary" 
                        style={{ padding: '6px', color: 'var(--danger)', borderColor: 'transparent', background: 'transparent' }}
                        onClick={() => {
                          setSpeditionen(speditionen.filter((_, i) => i !== idx));
                        }}
                        title="Löschen"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div style={{ marginTop: '24px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                <button 
                  className="btn btn-primary" 
                  onClick={handleSaveSpeditionen}
                  disabled={savingSpeditionen}
                >
                  {savingSpeditionen ? 'Speichere...' : 'Speditionen speichern'}
                </button>
                {savedSpeditionen && (
                  <span style={{ color: 'var(--success)', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px' }}>
                    <Check size={16} /> Erfolgreich gespeichert
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {activeSettingsTab === 'users' && (
          <div className="glass-panel">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px' }}>
              <Users size={24} color="var(--accent-primary)" />
              Benutzer verwalten
            </h3>

            {/* Simulation Box */}
            <div style={{ padding: '16px', background: 'rgba(59, 130, 246, 0.1)', border: '1px solid rgba(59, 130, 246, 0.3)', borderRadius: '8px', marginBottom: '28px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
              <div>
                <h4 style={{ margin: 0, fontSize: '15px', color: 'var(--accent-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Shield size={16} /> Aktiven Benutzer simulieren (Berechtigungstest)
                </h4>
                <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                  Wählen Sie einen Benutzer aus, um die Dashboard-Kategorien aus seiner Sicht live zu testen.
                </p>
              </div>
              <div>
                <select 
                  className="form-control"
                  style={{ width: '220px' }}
                  value={localStorage.getItem('simulated_user_id') || 'admin'}
                  onChange={e => {
                    const val = e.target.value;
                    if (val === 'admin') {
                      localStorage.removeItem('simulated_user_id');
                      localStorage.removeItem('simulated_user_permissions');
                    } else {
                      localStorage.setItem('simulated_user_id', val);
                      const selectedUser = users.find(u => u.id === val);
                      if (selectedUser) {
                        localStorage.setItem('simulated_user_permissions', selectedUser.permissions || '');
                      }
                    }
                    window.dispatchEvent(new Event('storage'));
                    window.location.reload();
                  }}
                >
                  <option value="admin">Admin (Alles freigeschaltet)</option>
                  {users.map(u => (
                    <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
                  ))}
                </select>
              </div>
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '32px', alignItems: 'start' }}>
              {/* List of existing Users */}
              <div>
                <h4 style={{ marginBottom: '16px', fontSize: '15px' }}>Registrierte Benutzer</h4>
                {loadingUsers ? (
                  <p style={{ color: 'var(--text-secondary)' }}>Lade Benutzer...</p>
                ) : users.length === 0 ? (
                  <p style={{ color: 'var(--text-secondary)', fontStyle: 'italic' }}>Keine Benutzer gefunden.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '400px', overflowY: 'auto' }}>
                    {users.map(u => (
                      <div 
                        key={u.id} 
                        style={{ 
                          display: 'flex', 
                          justifyContent: 'space-between', 
                          alignItems: 'center', 
                          padding: '12px 16px', 
                          background: 'rgba(15, 23, 42, 0.3)', 
                          border: '1px solid var(--border-color)', 
                          borderRadius: '8px' 
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 500, display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            {u.name}
                            <span style={{ fontSize: '10px', padding: '2px 6px', borderRadius: '4px', background: u.role === 'admin' ? 'rgba(59, 130, 246, 0.2)' : 'rgba(255, 255, 255, 0.1)', color: u.role === 'admin' ? 'var(--accent-primary)' : 'var(--text-secondary)' }}>
                              {u.role === 'admin' ? 'Admin' : 'Benutzer'}
                            </span>
                            {u.userGroup && u.userGroup !== 'Keine' && (
                              <span style={{ fontSize: '10px', padding: '2px 6px', borderRadius: '4px', background: 'rgba(16, 185, 129, 0.2)', color: 'var(--success)', border: '1px solid rgba(16, 185, 129, 0.3)' }}>
                                {u.userGroup}
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>{u.email}</div>
                        </div>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <button 
                            className="btn btn-secondary" 
                            style={{ padding: '6px 12px', fontSize: '12px' }}
                            onClick={() => handleEditUserClick(u)}
                            title="Benutzer bearbeiten"
                          >
                            Bearbeiten
                          </button>
                          <button 
                            style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', opacity: 0.7 }}
                            onClick={() => handleDeleteUser(u.id)}
                            title="Benutzer löschen"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Add User Form */}
              <div style={{ borderLeft: '1px solid var(--border-color)', paddingLeft: '32px' }}>
                <h4 style={{ marginBottom: '16px', fontSize: '15px' }}>{editingUser ? 'Benutzer bearbeiten' : 'Neuen Benutzer erstellen'}</h4>
                <form onSubmit={handleAddUser}>
                  <div className="form-group">
                    <label>Name</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      value={newUserName} 
                      onChange={e => setNewUserName(e.target.value)} 
                      required 
                    />
                  </div>
                  <div className="form-group">
                    <label>E-Mail-Adresse</label>
                    <input 
                      type="email" 
                      className="form-control" 
                      value={newUserEmail} 
                      onChange={e => setNewUserEmail(e.target.value)} 
                      required 
                    />
                  </div>
                  <div className="form-group">
                    <label>Passwort {editingUser && '(leer lassen, um nicht zu ändern)'}</label>
                    <input 
                      type="password" 
                      className="form-control" 
                      value={newUserPassword} 
                      onChange={e => setNewUserPassword(e.target.value)} 
                      required={!editingUser} 
                    />
                  </div>
                  <div className="form-group">
                    <label>Rolle</label>
                    <select 
                      className="form-control" 
                      value={newUserRole} 
                      onChange={e => setNewUserRole(e.target.value)}
                    >
                      <option value="user">Mitarbeiter / Benutzer</option>
                      <option value="admin">Administrator</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Benutzergruppe</label>
                    <select 
                      className="form-control" 
                      value={selectedUserGroup} 
                      onChange={e => setSelectedUserGroup(e.target.value)}
                    >
                      <option value="Keine">Keine Gruppe</option>
                      {userGroups.map(g => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group" style={{ marginTop: '20px' }}>
                    <label style={{ marginBottom: '10px', display: 'block' }}>Dashboard-Kategorien freigeben</label>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 16px', background: 'rgba(15, 23, 42, 0.2)', padding: '12px 16px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                      {[
                        { key: 'dashboard', label: 'Dashboard' },
                        { key: 'customers', label: 'Kunden' },
                        { key: 'leads', label: 'Leads' },
                        { key: 'products', label: 'Produkte' },
                        { key: 'kanban', label: 'Kanban (Tasks)' },
                        { key: 'procurement', label: 'Beschaffung' },
                        { key: 'sales', label: 'Sales' },
                        { key: 'contracts', label: 'Verträge' },
                        { key: 'calendar', label: 'Kalender' },
                        { key: 'converter', label: 'Währungsrechner' },
                        { key: 'timetracking', label: 'Zeiterfassung' },
                        { key: 'nextcloud', label: 'Nextcloud' },
                        { key: 'ai', label: 'KI' },
                        { key: 'mdr', label: 'MDR & Geräte' },
                        { key: 'settings', label: 'Einstellungen' }
                      ].map(item => (
                        <label key={item.key} style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', margin: 0 }}>
                          <input 
                            type="checkbox" 
                            checked={userPermissions.includes(item.key)}
                            onChange={e => {
                              if (e.target.checked) {
                                setUserPermissions([...userPermissions, item.key]);
                              } else {
                                setUserPermissions(userPermissions.filter(p => p !== item.key));
                              }
                            }}
                            style={{ cursor: 'pointer' }}
                          />
                          {item.label}
                        </label>
                      ))}
                    </div>
                  </div>
                  
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                    {editingUser && (
                      <button type="button" className="btn btn-secondary" onClick={handleCancelEditUser}>
                        Abbrechen
                      </button>
                    )}
                    <button type="submit" className="btn btn-primary" style={{ gap: '8px' }}>
                      {editingUser ? 'Speichern' : <><Plus size={16} /> Benutzer anlegen</>}
                    </button>
                  </div>
                </form>
              </div>
            </div>

            <hr style={{ margin: '40px 0 32px 0', borderColor: 'var(--border-color)', opacity: 0.5 }} />

            <div style={{ maxWidth: '600px' }}>
              <h4 style={{ marginBottom: '8px', fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Shield size={18} color="var(--accent-primary)" />
                Benutzergruppen verwalten
              </h4>
              <p style={{ color: 'var(--text-secondary)', fontSize: '13px', marginBottom: '20px' }}>
                Definieren Sie hier Ihre eigenen Benutzergruppen (z. B. Vertrieb, Einkauf, Support), um Ihre Mitarbeiter zu organisieren.
              </p>

              <div style={{ display: 'flex', gap: '12px', marginBottom: '20px' }}>
                <input 
                  type="text" 
                  className="form-control" 
                  placeholder="Neue Benutzergruppe..." 
                  value={newUserGroup} 
                  onChange={e => setNewUserGroup(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && newUserGroup.trim()) {
                      e.preventDefault();
                      setUserGroups([...userGroups, newUserGroup.trim()]);
                      setNewUserGroup('');
                    }
                  }}
                />
                <button 
                  type="button" 
                  className="btn btn-primary" 
                  style={{ padding: '12px 20px' }}
                  onClick={() => {
                    if (newUserGroup.trim()) {
                      setUserGroups([...userGroups, newUserGroup.trim()]);
                      setNewUserGroup('');
                    }
                  }}
                >
                  <Plus size={18} />
                </button>
              </div>

              {userGroups.length === 0 ? (
                <p style={{ color: 'var(--text-secondary)', fontStyle: 'italic', fontSize: '13px' }}>Keine Benutzergruppen konfiguriert.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '250px', overflowY: 'auto', marginBottom: '20px' }}>
                  {userGroups.map((g, idx) => (
                    <div 
                      key={idx} 
                      style={{ 
                        display: 'flex', 
                        justifyContent: 'space-between', 
                        alignItems: 'center', 
                        padding: '10px 14px', 
                        background: 'rgba(15, 23, 42, 0.3)', 
                        border: '1px solid var(--border-color)', 
                        borderRadius: '8px' 
                      }}
                    >
                      {editingGroupIdx === idx ? (
                        <div style={{ display: 'flex', gap: '8px', width: '100%', alignItems: 'center' }}>
                          <input 
                            type="text" 
                            className="form-control" 
                            value={editingGroupName} 
                            onChange={e => setEditingGroupName(e.target.value)}
                            style={{ flex: 1, padding: '6px 12px', fontSize: '14px' }}
                            onKeyDown={e => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleRenameGroupSave(idx);
                              } else if (e.key === 'Escape') {
                                setEditingGroupIdx(null);
                              }
                            }}
                          />
                          <button 
                            className="btn btn-primary" 
                            style={{ padding: '6px 12px' }}
                            onClick={() => handleRenameGroupSave(idx)}
                            disabled={renamingGroup}
                          >
                            Speichern
                          </button>
                          <button 
                            className="btn btn-secondary" 
                            style={{ padding: '6px 12px' }}
                            onClick={() => setEditingGroupIdx(null)}
                            disabled={renamingGroup}
                          >
                            Abbrechen
                          </button>
                        </div>
                      ) : (
                        <>
                          <span style={{ fontWeight: 500, fontSize: '14px' }}>{g}</span>
                          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                            <button 
                              className="btn btn-secondary" 
                              style={{ padding: '6px 12px', fontSize: '12px' }}
                              onClick={() => {
                                setEditingGroupIdx(idx);
                                setEditingGroupName(g);
                              }}
                              title="Gruppe umbenennen"
                            >
                              Umbenennen
                            </button>
                            <button 
                              style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', opacity: 0.7 }}
                              onClick={() => {
                                setUserGroups(userGroups.filter((_, i) => i !== idx));
                              }}
                              title="Löschen"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <button 
                  className="btn btn-primary" 
                  onClick={handleSaveUserGroups}
                  disabled={savingUserGroups}
                >
                  {savingUserGroups ? 'Speichere...' : 'Gruppen speichern'}
                </button>
                {savedUserGroups && (
                  <span style={{ color: 'var(--success)', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}>
                    <Check size={16} /> Erfolgreich gespeichert
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {activeSettingsTab === 'import' && (
          <div className="glass-panel" style={{ maxWidth: '600px' }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px' }}>
              <FileSpreadsheet size={20} color="var(--accent-secondary)" />
              Produkte importieren (CSV)
            </h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '16px' }}>
              Fügen Sie Produkte via CSV hinzu. Die Datei benötigt folgende Spaltenköpfe:
            </p>
            
            <div style={{ background: 'rgba(15, 23, 42, 0.5)', padding: '10px', borderRadius: '8px', fontFamily: 'monospace', fontSize: '12px', marginBottom: '20px', border: '1px solid var(--border-color)' }}>
              artikel-nr (oder sku), name, price, cost, stock_quantity, category_id
            </div>

            <DropZone
              variant="area"
              accept=".csv"
              icon={<FileSpreadsheet size={32} color="var(--text-secondary)" style={{ marginBottom: '8px' }} />}
              onFilesSelected={files => processCSVFile(files[0])}
              label="CSV-Datei hier ablegen oder klicken"
              hint="Trennzeichen: Komma oder Semikolon"
            />

            {importStatus && (
              <p style={{ marginTop: '12px', fontSize: '13px', fontWeight: 500, color: 'var(--accent-primary)' }}>
                Status: {importStatus}
              </p>
            )}
          </div>
        )}

        {activeSettingsTab === 'contracts' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* Sub-tab Switcher */}
            <div style={{
              display: 'flex',
              gap: '8px',
              padding: '6px',
              background: 'rgba(15, 23, 42, 0.6)',
              borderRadius: '10px',
              border: '1px solid var(--border-color)',
              width: 'fit-content'
            }}>
              <button
                type="button"
                className="btn"
                onClick={() => setContractSubTab('modules')}
                style={{
                  background: contractSubTab === 'modules' ? 'linear-gradient(135deg, #00B8EC, #0077b6)' : 'transparent',
                  color: contractSubTab === 'modules' ? '#fff' : 'var(--text-secondary)',
                  border: 'none',
                  padding: '8px 18px',
                  borderRadius: '6px',
                  fontWeight: 600,
                  fontSize: '13px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                  boxShadow: contractSubTab === 'modules' ? '0 2px 10px rgba(0, 184, 236, 0.3)' : 'none'
                }}
              >
                <FileText size={16} />
                Dynamische Textbausteine (Ratenkaufvertrag)
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => setContractSubTab('legacy')}
                style={{
                  background: contractSubTab === 'legacy' ? 'rgba(255, 255, 255, 0.12)' : 'transparent',
                  color: contractSubTab === 'legacy' ? 'var(--text-primary)' : 'var(--text-secondary)',
                  border: 'none',
                  padding: '8px 18px',
                  borderRadius: '6px',
                  fontWeight: 500,
                  fontSize: '13px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  cursor: 'pointer'
                }}
              >
                Legacy-Textfelder (Mietvertrag & Schnellvorlagen)
              </button>
            </div>

            {contractSubTab === 'modules' ? (
              <ContractTemplateModulesManager />
            ) : (
              <div className="glass-panel">
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px' }}>
                  <FileText size={24} color="var(--accent-secondary)" />
                  Legacy Vertragstext-Bausteine
                </h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '24px' }}>
                  Hier können Sie die früheren statischen Rechtstexte und Boilerplates anpassen.
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                  <div className="form-group">
                    <label style={{ fontWeight: 600, display: 'block', marginBottom: '8px' }}>
                      1. Mietvertrag: Allgemeine Bedingungen (Mietvertrag & Leasing)
                    </label>
                <textarea
                  className="form-control"
                  style={{ minHeight: '120px', fontFamily: 'monospace', fontSize: '13px', lineHeight: '1.5' }}
                  value={contractTermsMietvertrag}
                  onChange={(e) => setContractTermsMietvertrag(e.target.value)}
                  placeholder="Standard-Bedingungen für Mietverträge..."
                />
              </div>

              <div className="form-group">
                <label style={{ fontWeight: 600, display: 'block', marginBottom: '8px' }}>
                  2. Mietvertrag: Angaben zum Bürgen (Bürgschaftserklärung)
                </label>
                <textarea
                  className="form-control"
                  style={{ minHeight: '120px', fontFamily: 'monospace', fontSize: '13px', lineHeight: '1.5' }}
                  value={contractTermsBuergschaft}
                  onChange={(e) => setContractTermsBuergschaft(e.target.value)}
                  placeholder="Rechtstext für die Bürgschaftserklärung..."
                />
              </div>

              <div className="form-group">
                <label style={{ fontWeight: 600, display: 'block', marginBottom: '8px' }}>
                  3. Mietvertrag: Footer-Hinweis (Ausweiskopie)
                </label>
                <textarea
                  className="form-control"
                  style={{ minHeight: '60px', fontFamily: 'monospace', fontSize: '13px', lineHeight: '1.5' }}
                  value={contractTermsFooter}
                  onChange={(e) => setContractTermsFooter(e.target.value)}
                  placeholder="Hinweis am Ende des Bürgschaftsdokuments..."
                />
              </div>

              <div className="form-group">
                <label style={{ fontWeight: 600, display: 'block', marginBottom: '8px' }}>
                  4. Gewerblicher Kaufvertrag (B2B): Allgemeine Bedingungen
                </label>
                <textarea
                  className="form-control"
                  style={{ minHeight: '100px', fontFamily: 'monospace', fontSize: '13px', lineHeight: '1.5' }}
                  value={contractTermsKaufvertrag}
                  onChange={(e) => setContractTermsKaufvertrag(e.target.value)}
                  placeholder="Standard-Bedingungen für gewerbliche Kaufverträge (B2B)..."
                />
              </div>

              <div className="form-group">
                <label style={{ fontWeight: 600, display: 'block', marginBottom: '8px' }}>
                  5. Gewerblicher Kaufvertrag (B2B): Bestätigung der Kenntnisnahme / Einverständniserklärung
                </label>
                <textarea
                  className="form-control"
                  style={{ minHeight: '100px', fontFamily: 'monospace', fontSize: '13px', lineHeight: '1.5' }}
                  value={contractTermsDeclaration}
                  onChange={(e) => setContractTermsDeclaration(e.target.value)}
                  placeholder="Der Käufer [Kunde_Name] bestätigt die Kenntnisnahme für das Gerät [Gerät] (KD: [KD], VTR: [VTR])..."
                />
              </div>

              <div className="form-group">
                <label style={{ fontWeight: 600, display: 'block', marginBottom: '8px' }}>
                  6. Gewerblicher Kaufvertrag (B2B): Allgemeine Geschäftsbedingungen (AGB)
                </label>
                <textarea
                  className="form-control"
                  style={{ minHeight: '120px', fontFamily: 'monospace', fontSize: '13px', lineHeight: '1.5' }}
                  value={contractTermsKaufvertragAgb}
                  onChange={(e) => setContractTermsKaufvertragAgb(e.target.value)}
                  placeholder="Ausführliche AGBs für den gewerblichen Kaufvertrag (B2B)..."
                />
              </div>

              {/* SECTION: RATENKAUFVERTRÄGE */}
              <div style={{ marginTop: '16px', paddingTop: '20px', borderTop: '2px solid rgba(0, 184, 236, 0.3)' }}>
                <h4 style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--accent-primary)', fontSize: '16px', marginBottom: '8px' }}>
                  <FileText size={20} /> Ratenkaufverträge: Textbausteine & Klauseln
                </h4>
                <p style={{ color: 'var(--text-secondary)', fontSize: '13px', marginBottom: '20px' }}>
                  Diese Bausteine werden automatisch beim Erstellen und Drucken von Ratenkaufverträgen auf den jeweiligen Vertragsseiten übernommen. Unterstützte Platzhalter: <code>[Kunde_Name]</code>, <code>[Gerät]</code>, <code>[KD]</code>, <code>[VTR]</code>, <code>[Datum]</code>, <code>[Betrag]</code>.
                </p>
              </div>

              <div className="form-group">
                <label style={{ fontWeight: 600, display: 'block', marginBottom: '8px' }}>
                  7. Ratenkaufvertrag: Vereinbarung & Eigentumsvorbehalt (Seite 1)
                </label>
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '6px' }}>
                  Wird auf Seite 1 unterhalb der Ratenstaffelung als rechtlicher Eigentumsvorbehalt und Rücktrittsvorbehalt abgedruckt.
                </span>
                <textarea
                  className="form-control"
                  style={{ minHeight: '100px', fontFamily: 'monospace', fontSize: '13px', lineHeight: '1.5' }}
                  value={contractTermsRatenkaufEigentum}
                  onChange={(e) => setContractTermsRatenkaufEigentum(e.target.value)}
                  placeholder="Bis zur vollständigen Bezahlung der offenen Forderung bleibt die Ware Eigentum der Firma Doc Laser GmbH. Es wird zur Kenntnis genommen, dass die Firma Doc Laser GmbH dem Weiterverkauf der Ware bis zur vollständigen Tilgung des Kaufpreises widerspricht..."
                />
              </div>

              <div className="form-group">
                <label style={{ fontWeight: 600, display: 'block', marginBottom: '8px' }}>
                  8. Ratenkaufvertrag: Haftungsausschluss, Verbindlichkeit & Behandlungserfolg (Seite 2)
                </label>
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '6px' }}>
                  Wird auf Seite 2 oberhalb der Unterschriftenfelder für Käufer und Verkäufer platziert.
                </span>
                <textarea
                  className="form-control"
                  style={{ minHeight: '100px', fontFamily: 'monospace', fontSize: '13px', lineHeight: '1.5' }}
                  value={contractTermsRatenkaufHaftung}
                  onChange={(e) => setContractTermsRatenkaufHaftung(e.target.value)}
                  placeholder="Die Doc Laser GmbH übernimmt keine Garantie für den Erfolg der Behandlungen. Dieser ist abhängig von vielen Faktoren, die der zu behandelnde Kunde mitbringt und von der richtigen Anwendung des Gerätes..."
                />
              </div>

              <div className="form-group">
                <label style={{ fontWeight: 600, display: 'block', marginBottom: '8px' }}>
                  9. Ratenkaufvertrag: Selbstschuldnerische Bürgschaft – Rechtstext & Verzichtserklärungen (Seite 4)
                </label>
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '6px' }}>
                  Rechtstext für die Bürgschaftserklärung inkl. Verzicht auf Einreden (§ 770, § 771 BGB) und Ausweishinweis.
                </span>
                <textarea
                  className="form-control"
                  style={{ minHeight: '140px', fontFamily: 'monospace', fontSize: '13px', lineHeight: '1.5' }}
                  value={contractTermsRatenkaufBuergschaft}
                  onChange={(e) => setContractTermsRatenkaufBuergschaft(e.target.value)}
                  placeholder="aus dem Vertrag von [Datum] in Höhe von [Betrag] EUR (inkl. MwSt) sowie der angefallenen Verzugszinsen, Mahnkosten und Lastschriftgebühren. Der Anspruch aus diesem Bürgschaftsvertrag besteht bis zur vollständigen Erfüllung der Ansprüche der Doc Laser GmbH gegenüber [Kunde_Name]..."
                />
              </div>

              <div className="form-group">
                <label style={{ fontWeight: 600, display: 'block', marginBottom: '8px' }}>
                  10. Ratenkaufvertrag: Zahlungshinweis & Verwendungszweck (Seite 6)
                </label>
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '6px' }}>
                  Hinweistext auf Seite 6 oberhalb des EPC-/GiroCode QR-Codes für Banküberweisungen.
                </span>
                <textarea
                  className="form-control"
                  style={{ minHeight: '80px', fontFamily: 'monospace', fontSize: '13px', lineHeight: '1.5' }}
                  value={contractTermsRatenkaufPaymentNotice}
                  onChange={(e) => setContractTermsRatenkaufPaymentNotice(e.target.value)}
                  placeholder="Um Schwierigkeiten bei Ihren Zahlungseingängen zu vermeiden sowie diese korrekt zuzuordnen, bitten wir Sie bei allen Zahlungen in Bezug auf diesen Vertrag bitte Ihren vollständigen Namen und Ihre vollständige KD Nummer im Verwendungszweck anzugeben."
                />
              </div>

              <div className="form-group">
                <label style={{ fontWeight: 600, display: 'block', marginBottom: '8px' }}>
                  11. Ratenkaufvertrag: SEPA-Lastschriftmandat Text & Einzugsermächtigung (Seite 7)
                </label>
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '6px' }}>
                  Rechtstext des SEPA-Mandats oberhalb der Bankverbindungs- und Unterschriftszeilen.
                </span>
                <textarea
                  className="form-control"
                  style={{ minHeight: '100px', fontFamily: 'monospace', fontSize: '13px', lineHeight: '1.5' }}
                  value={contractTermsRatenkaufSepa}
                  onChange={(e) => setContractTermsRatenkaufSepa(e.target.value)}
                  placeholder="Ich ermächtige die Doc Laser GmbH, Zahlungen von meinem Konto mittels Lastschrift einzuziehen. Zugleich weise ich mein Kreditinstitut an, die von der Doc Laser GmbH auf mein Konto gezogenen Lastschriften einzulösen..."
                />
              </div>

              <div className="form-group">
                <label style={{ fontWeight: 600, display: 'block', marginBottom: '8px' }}>
                  12. Ratenkaufvertrag: Bestätigung der Kenntnisnahme, Garantiebedingungen & Wartung (Seite 8)
                </label>
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '6px' }}>
                  Garantie- und Wartungserklärung (Sicherungssiegel, jährliche Wartung, technischer Service).
                </span>
                <textarea
                  className="form-control"
                  style={{ minHeight: '120px', fontFamily: 'monospace', fontSize: '13px', lineHeight: '1.5' }}
                  value={contractTermsRatenkaufDeclaration}
                  onChange={(e) => setContractTermsRatenkaufDeclaration(e.target.value)}
                  placeholder="Sollten die an den Geräten angebrachten Sicherungssiegel aufgebrochen werden, verlieren Sie den vertraglichen Garantieanspruch. Wird ab Auslieferungsdatum eine jährliche Wartung des Geräts nicht durchgeführt, erlischt der Garantieanspruch..."
                />
              </div>

              <div className="form-group">
                <label style={{ fontWeight: 600, display: 'block', marginBottom: '8px' }}>
                  13. Ratenkaufvertrag: Allgemeine Geschäftsbedingungen (AGB) (Seiten 9-11)
                </label>
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '6px' }}>
                  Spezifische AGB für Ratenkaufverträge. (Hinweis: Wenn dieses Feld leer bleibt, werden automatisch die Standard-Kaufvertrags-AGB aus Punkt 6 verwendet).
                </span>
                <textarea
                  className="form-control"
                  style={{ minHeight: '120px', fontFamily: 'monospace', fontSize: '13px', lineHeight: '1.5' }}
                  value={contractTermsRatenkaufAgb}
                  onChange={(e) => setContractTermsRatenkaufAgb(e.target.value)}
                  placeholder="Ausführliche AGBs speziell für Ratenkaufverträge (optional)..."
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '12px' }}>
                <button
                  className="btn btn-primary"
                  onClick={handleSaveContracts}
                  disabled={savingContracts}
                >
                  {savingContracts ? 'Speichere...' : 'Vertragsdaten speichern'}
                </button>
                {savedContracts && (
                  <span style={{ color: 'var(--success)', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}>
                    <Check size={16} /> Erfolgreich gespeichert
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    )}

        {activeSettingsTab === 'backups' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px', alignItems: 'start' }}>
            {/* Export Panel */}
            <div className="glass-panel" style={{ width: '100%' }}>
              <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px', color: 'var(--text-primary)' }}>
                <Database size={20} /> System-Backup erstellen
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '24px', lineHeight: '1.5' }}>
                Laden Sie ein vollständiges Backup Ihres CRM-Systems herunter. Die generierte ZIP-Datei enthält:
                <br /><br />
                • Die komplette SQLite-Datenbank (alle Einträge, Kunden, Produkte, Aufträge)<br />
                • Alle hochgeladenen Dokumente und Bilder (aus dem <code>uploads</code> Ordner)
              </p>
              
              <div style={{ background: 'rgba(59, 130, 246, 0.05)', border: '1px solid rgba(59, 130, 246, 0.2)', borderRadius: '8px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'rgba(59, 130, 246, 0.1)', display: 'flex', justifyContent: 'center', alignItems: 'center', color: 'var(--accent-primary)' }}>
                    <Download size={20} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '14px', color: 'var(--text-primary)' }}>Gesamt-Backup herunterladen</div>
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Erstellt ein Archiv (.zip) aller Daten</div>
                  </div>
                </div>
                
                <button 
                  className="btn btn-primary" 
                  onClick={handleDownloadBackup}
                  disabled={isDownloadingBackup}
                  style={{ width: '100%', justifyContent: 'center', padding: '10px' }}
                >
                  <Download size={16} style={{ marginRight: '8px' }} />
                  {isDownloadingBackup ? 'Backup wird erstellt...' : 'Backup jetzt herunterladen'}
                </button>
              </div>
            </div>

            {/* Import Panel */}
            <div className="glass-panel" style={{ width: '100%' }}>
              <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px', color: 'var(--text-primary)' }}>
                <Upload size={20} /> Backup wiederherstellen / importieren
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '24px', lineHeight: '1.5' }}>
                Importieren Sie ein zuvor heruntergeladenes Backup (.zip oder .db), um Datenbank und Upload-Dateien einzuspielen.
                <br /><br />
                <strong style={{ color: 'var(--warning, #eab308)' }}>Wichtig:</strong> Überschreibt die aktuelle Datenbank &amp; Dokumente.
              </p>

              <form onSubmit={handleRestoreBackup} style={{ background: 'rgba(234, 179, 8, 0.05)', border: '1px solid rgba(234, 179, 8, 0.2)', borderRadius: '8px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'rgba(234, 179, 8, 0.1)', display: 'flex', justifyContent: 'center', alignItems: 'center', color: '#eab308' }}>
                    <Upload size={20} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '14px', color: 'var(--text-primary)' }}>Backup-Datei auswählen</div>
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Unterstützt .zip und .db Dateien</div>
                  </div>
                </div>

                <DropZone
                  variant="area"
                  accept=".zip,.db"
                  selectedFiles={selectedRestoreFile}
                  onClearSelected={() => setSelectedRestoreFile(null)}
                  onFilesSelected={files => setSelectedRestoreFile(files[0] || null)}
                  label="Backup-Datei hier ablegen oder klicken"
                  hint="Unterstützt .zip und .db Dateien"
                />

                <button 
                  type="submit"
                  className="btn" 
                  disabled={isRestoringBackup || !selectedRestoreFile}
                  style={{ width: '100%', justifyContent: 'center', padding: '10px', backgroundColor: '#eab308', color: '#000', border: 'none', fontWeight: 600, borderRadius: '6px', cursor: (isRestoringBackup || !selectedRestoreFile) ? 'not-allowed' : 'pointer', opacity: (isRestoringBackup || !selectedRestoreFile) ? 0.6 : 1 }}
                >
                  <Upload size={16} style={{ marginRight: '8px' }} />
                  {isRestoringBackup ? 'Wiederherstellung läuft...' : 'Backup jetzt importieren'}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Settings;
