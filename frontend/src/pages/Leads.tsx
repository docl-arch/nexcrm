import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import axios from 'axios';
import Papa from 'papaparse';
import { Plus, Search, Mail, Phone, X, Trash2, CheckCircle, UserCheck, Upload, ArrowUp, ArrowDown, MessageSquare, Calendar, Edit3, MapPin } from 'lucide-react';
import { useTableSort } from '../hooks/useTableSort';
import { DropZone } from '../components/DropZone';
import { useTenant } from '../context/TenantContext';

interface Interaction {
  id: string;
  type: string;
  notes: string | null;
  date: string;
}

interface User {
  id: string;
  name: string;
}

interface Customer {
  id: string;
  type: string;
  company_name: string;
  contact_person: string;
  email: string;
  phone: string;
  address: string;
  street?: string | null;
  country_code?: string | null;
  zip?: string | null;
  city?: string | null;
  salutation?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  customer_number?: string | null;
  createdAt: string;
  lead_status?: string | null;
  reminder_date?: string | null;
  platform?: string | null;
  form_name?: string | null;
  form_id?: string | null;
  fb_lead_id?: string | null;
  ad_id?: string | null;
  ad_name?: string | null;
  adset_id?: string | null;
  adset_name?: string | null;
  campaign_id?: string | null;
  campaign_name?: string | null;
  is_organic?: boolean | null;
  customer_description?: string | null;
  planned_purchase?: string | null;
  financing_type?: string | null;
  reach_time?: string | null;
  phone_verified?: boolean | null;
  notes?: string | null;
  assigned_user_id?: string | null;
  assigned_user?: User | null;
  interactions?: Interaction[];
  contact_date?: string | null;
  contact_status?: string | null;
  whatsapp_sent?: boolean | null;
  phone_called?: boolean | null;
  phone_date?: string | null;
  onsite_visit?: boolean | null;
  onsite_visit_date?: string | null;
  appointment_status?: string | null;
  appointment_note?: string | null;
}

const Leads = () => {
  const { activeTenant } = useTenant();
  const [leads, setLeads] = useState<Customer[]>([]);
  const [searchParams] = useSearchParams();
  const currentStatusParam = searchParams.get('status');

  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Modal form states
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
  const [assignedUserId, setAssignedUserId] = useState('');

  // Detail Modal States
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedLead, setSelectedLead] = useState<Customer | null>(null);
  const [leadStatus, setLeadStatus] = useState('');
  const [reminderDate, setReminderDate] = useState('');
  const [newNote, setNewNote] = useState('');
  const [savingDetails, setSavingDetails] = useState(false);

  // Admin Check
  const [isAdmin, setIsAdmin] = useState(false);

  // Admin edit states
  const [editCompanyName, setEditCompanyName] = useState('');
  const [editSalutation, setEditSalutation] = useState('');
  const [editCustomerNumber, setEditCustomerNumber] = useState('');
  const [editFirstName, setEditFirstName] = useState('');
  const [editLastName, setEditLastName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editStreet, setEditStreet] = useState('');
  const [editCountryCode, setEditCountryCode] = useState('DE');
  const [editZip, setEditZip] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editFormName, setEditFormName] = useState('');
  const [editFormId, setEditFormId] = useState('');
  const [editFbLeadId, setEditFbLeadId] = useState('');
  const [editAdId, setEditAdId] = useState('');
  const [editAdName, setEditAdName] = useState('');
  const [editAdsetName, setEditAdsetName] = useState('');
  const [editCampaignName, setEditCampaignName] = useState('');
  const [editIsOrganic, setEditIsOrganic] = useState<boolean | null>(null);
  const [editCustomerDescription, setEditCustomerDescription] = useState('');
  const [editPlannedPurchase, setEditPlannedPurchase] = useState('');
  const [editFinancingType, setEditFinancingType] = useState('');
  const [editReachTime, setEditReachTime] = useState('');
  const [editPhoneVerified, setEditPhoneVerified] = useState(false);
  const [editAssignedUserId, setEditAssignedUserId] = useState('');

  // Contact details states (Detail modal)
  const [contactDate, setContactDate] = useState('');
  const [contactStatus, setContactStatus] = useState('');
  const [whatsappSent, setWhatsappSent] = useState(false);
  const [phoneCalled, setPhoneCalled] = useState(false);
  const [phoneDate, setPhoneDate] = useState('');
  const [onsiteVisit, setOnsiteVisit] = useState(false);
  const [onsiteVisitDate, setOnsiteVisitDate] = useState('');
  const [appointmentStatus, setAppointmentStatus] = useState('');
  const [platform, setPlatform] = useState('');
  const [editPlatform, setEditPlatform] = useState('');

  // New Lead creation states for contact details
  const [newContactDate, setNewContactDate] = useState('');
  const [newContactStatus, setNewContactStatus] = useState('Noch nicht kontaktiert');
  const [newWhatsappSent, setNewWhatsappSent] = useState(false);
  const [newPhoneCalled, setNewPhoneCalled] = useState(false);
  const [newPhoneDate, setNewPhoneDate] = useState('');
  const [newOnsiteVisit, setNewOnsiteVisit] = useState(false);
  const [newOnsiteVisitDate, setNewOnsiteVisitDate] = useState('');
  const [newReminderDate, setNewReminderDate] = useState('');

  // Bulk Edit States
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [isBulkEditModalOpen, setIsBulkEditModalOpen] = useState(false);
  const [bulkLeadStatus, setBulkLeadStatus] = useState('');
  const [bulkPlatform, setBulkPlatform] = useState('');
  const [bulkContactStatus, setBulkContactStatus] = useState('');

  useEffect(() => {
    fetchLeads();
    fetchUsers();
    const userStored = localStorage.getItem('auth_user');
    if (userStored) {
      try {
        const user = JSON.parse(userStored);
        if (user.role === 'admin') {
          setIsAdmin(true);
        }
      } catch (e) {
        console.error(e);
      }
    }
  }, [activeTenant]);

  useEffect(() => {
    const handleTenantChanged = () => {
      fetchLeads();
      fetchUsers();
    };
    window.addEventListener('tenantChanged', handleTenantChanged);
    return () => window.removeEventListener('tenantChanged', handleTenantChanged);
  }, []);

  const fetchLeads = async () => {
    try {
      const response = await axios.get('/api/customers');
      // Filter for type === 'lead'
      const onlyLeads = response.data.filter((c: Customer) => c.type === 'lead');
      setLeads(onlyLeads);
      setSelectedLeadIds([]);
    } catch (error) {
      console.error('Error fetching leads', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchUsers = async () => {
    try {
      const response = await axios.get('/api/users');
      setUsers(response.data);
    } catch (error) {
      console.error('Error fetching users', error);
    }
  };

  const handleNewClick = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const resetForm = () => {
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
    setPlatform('');
    setAssignedUserId('');
    setNewContactDate('');
    setNewContactStatus('Noch nicht kontaktiert');
    setNewWhatsappSent(false);
    setNewPhoneCalled(false);
    setNewPhoneDate('');
    setNewOnsiteVisit(false);
    setNewOnsiteVisitDate('');
    setNewReminderDate('');
  };

  const handleSelectLead = (id: string) => {
    setSelectedLeadIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllLeads = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedLeadIds(sortedData.map(l => l.id));
    } else {
      setSelectedLeadIds([]);
    }
  };

  const handleBulkUpdateLeads = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedLeadIds.length === 0) return;

    const updateData: any = {};
    if (bulkLeadStatus !== '') updateData.lead_status = bulkLeadStatus;
    if (bulkPlatform !== '') updateData.platform = bulkPlatform;
    if (bulkContactStatus !== '') updateData.contact_status = bulkContactStatus;

    if (Object.keys(updateData).length === 0) {
      alert('Bitte wählen Sie mindestens ein Feld aus, das geändert werden soll.');
      return;
    }

    try {
      setSavingDetails(true);
      await axios.post('/api/customers/bulk-update', {
        ids: selectedLeadIds,
        data: updateData
      });
      setIsBulkEditModalOpen(false);
      setBulkLeadStatus('');
      setBulkPlatform('');
      setBulkContactStatus('');
      fetchLeads();
      alert('Erfolgreich! Die ausgewählten Leads wurden aktualisiert.');
    } catch (error) {
      console.error('Error bulk updating leads', error);
      alert('Fehler bei der Sammelbearbeitung.');
    } finally {
      setSavingDetails(false);
    }
  };

  const handleBulkDeleteLeads = async () => {
    if (selectedLeadIds.length === 0) return;
    if (!confirm(`Möchten Sie diese ${selectedLeadIds.length} Leads wirklich löschen? Alle verknüpften Notizen und Kanban-Karten werden gelöscht.`)) {
      return;
    }
    try {
      await axios.post('/api/customers/bulk-delete', {
        ids: selectedLeadIds
      });
      fetchLeads();
      alert('Erfolgreich gelöscht.');
    } catch (error) {
      console.error('Error bulk deleting leads', error);
      alert('Fehler beim Löschen der Leads.');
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
        platform: platform || undefined,
        assigned_user_id: assignedUserId || undefined,
        type: 'lead', // Always create as lead on this page
        tenant_id: activeTenant,
        contact_date: newContactDate ? new Date(newContactDate).toISOString() : undefined,
        contact_status: newContactStatus || undefined,
        whatsapp_sent: newWhatsappSent,
        phone_called: newPhoneCalled,
        phone_date: (newPhoneCalled && newPhoneDate) ? new Date(newPhoneDate).toISOString() : undefined,
        onsite_visit: newOnsiteVisit,
        onsite_visit_date: (newOnsiteVisit && newOnsiteVisitDate) ? new Date(newOnsiteVisitDate).toISOString() : undefined,
        reminder_date: (newContactStatus === 'recall' && newReminderDate) ? new Date(newReminderDate).toISOString() : undefined
      });
      setIsModalOpen(false);
      resetForm();
      fetchLeads();
      window.dispatchEvent(new CustomEvent('calendar-updated'));
    } catch (error: any) {
      console.error('Error creating lead', error);
      const msg = error.response?.data?.error || 'Fehler beim Erstellen des Leads.';
      alert(`Fehler beim Erstellen des Leads: ${msg}`);
    }
  };

  const handleDeleteLead = async (id: string) => {
    if (!confirm('Möchten Sie diesen Lead wirklich löschen? Alle verknüpften Notizen und Kanban-Karten werden gelöscht.')) {
      return;
    }
    try {
      await axios.delete(`/api/customers/${id}`);
      fetchLeads();
    } catch (error) {
      console.error('Error deleting lead', error);
      alert('Fehler beim Löschen des Leads.');
    }
  };

  const handleConvertToCustomer = async (id: string) => {
    if (!confirm('Möchten Sie diesen Lead in einen aktiven Kunden umwandeln?')) {
      return;
    }
    try {
      await axios.put(`/api/customers/${id}`, {
        type: 'active'
      });
      fetchLeads();
      alert('Erfolgreich! Der Lead wurde in einen aktiven Kunden umgewandelt.');
    } catch (error) {
      console.error('Error converting lead', error);
      alert('Fehler beim Umwandeln des Leads.');
    }
  };

  const openDetailModal = async (lead: Customer) => {
    try {
      const response = await axios.get(`/api/customers/${lead.id}`);
      const data = response.data;
      setSelectedLead(data);
      setLeadStatus(data.lead_status || 'Neu');
      
      // Convert UTC to local datetime for input
      let localReminder = '';
      if (data.reminder_date) {
        const d = new Date(data.reminder_date);
        const tzOffset = d.getTimezoneOffset() * 60000;
        localReminder = new Date(d.getTime() - tzOffset).toISOString().slice(0, 16);
      }
      setReminderDate(localReminder);

      setContactDate(data.contact_date ? data.contact_date.split('T')[0] : '');
      setContactStatus(data.contact_status || 'Noch nicht kontaktiert');
      setWhatsappSent(Boolean(data.whatsapp_sent));
      setPhoneCalled(Boolean(data.phone_called));
      setPhoneDate(data.phone_date ? data.phone_date.split('T')[0] : '');
      setOnsiteVisit(Boolean(data.onsite_visit || data.onsite_visit_date));

      let localOnsite = '';
      if (data.onsite_visit_date) {
        const d = new Date(data.onsite_visit_date);
        const tzOffset = d.getTimezoneOffset() * 60000;
        localOnsite = new Date(d.getTime() - tzOffset).toISOString().slice(0, 16);
      }
      setOnsiteVisitDate(localOnsite);
      setAppointmentStatus(data.appointment_status || '');

      setEditPlatform(data.platform || '');
      
      // Initialize edit fields for admins
      setEditCompanyName(data.company_name || '');
      setEditSalutation(data.salutation || '');
      setEditCustomerNumber(data.customer_number || '');
      setEditFirstName(data.first_name || '');
      setEditLastName(data.last_name || '');
      setEditEmail(data.email || '');
      setEditPhone(data.phone || '');
      setEditStreet(data.street || '');
      setEditCountryCode(data.country_code || 'DE');
      setEditZip(data.zip || '');
      setEditCity(data.city || '');
      setEditFormName(data.form_name || '');
      setEditFormId(data.form_id || '');
      setEditFbLeadId(data.fb_lead_id || '');
      setEditAdId(data.ad_id || '');
      setEditAdName(data.ad_name || '');
      setEditAdsetName(data.adset_name || '');
      setEditCampaignName(data.campaign_name || '');
      setEditIsOrganic(data.is_organic ?? null);
      setEditCustomerDescription(data.customer_description || '');
      setEditPlannedPurchase(data.planned_purchase || '');
      setEditFinancingType(data.financing_type || '');
      setEditReachTime(data.reach_time || '');
      setEditPhoneVerified(Boolean(data.phone_verified));
      setEditAssignedUserId(data.assigned_user_id || '');

      setIsDetailModalOpen(true);
    } catch (error) {
      console.error('Error fetching lead details', error);
      alert('Fehler beim Laden der Lead-Details.');
    }
  };

  const handleUpdateLeadDetails = async () => {
    if (!selectedLead) return;
    setSavingDetails(true);
    try {
      const updatePayload: any = {
        lead_status: leadStatus,
        reminder_date: reminderDate ? new Date(reminderDate).toISOString() : null,
        contact_date: contactDate || null,
        contact_status: contactStatus,
        whatsapp_sent: whatsappSent,
        phone_called: phoneCalled,
        phone_date: (phoneCalled && phoneDate) ? new Date(phoneDate).toISOString() : null,
        onsite_visit: onsiteVisit,
        onsite_visit_date: (onsiteVisit && onsiteVisitDate) ? new Date(onsiteVisitDate).toISOString() : null,
        appointment_status: appointmentStatus || null,
        platform: editPlatform || null,
        form_name: editFormName || null,
        form_id: editFormId || null,
        fb_lead_id: editFbLeadId || null,
        ad_id: editAdId || null,
        ad_name: editAdName || null,
        adset_name: editAdsetName || null,
        campaign_name: editCampaignName || null,
        is_organic: editIsOrganic,
        customer_description: editCustomerDescription || null,
        planned_purchase: editPlannedPurchase || null,
        financing_type: editFinancingType || null,
        reach_time: editReachTime || null,
        phone_verified: editPhoneVerified,
        assigned_user_id: editAssignedUserId || null
      };

      if (isAdmin) {
        updatePayload.company_name = editCompanyName || null;
        updatePayload.salutation = editSalutation || null;
        updatePayload.customer_number = editCustomerNumber || null;
        updatePayload.first_name = editFirstName || null;
        updatePayload.last_name = editLastName || null;
        updatePayload.email = editEmail || null;
        updatePayload.phone = editPhone || null;
        updatePayload.street = editStreet || null;
        updatePayload.country_code = editCountryCode.trim().toUpperCase() || 'DE';
        updatePayload.zip = editZip || null;
        updatePayload.city = editCity || null;
        updatePayload.form_name = editFormName || null;
      }

      await axios.put(`/api/customers/${selectedLead.id}`, updatePayload);
      setIsDetailModalOpen(false);
      fetchLeads();
      window.dispatchEvent(new CustomEvent('calendar-updated'));
    } catch (error: any) {
      console.error('Error updating lead details', error);
      alert(error.response?.data?.error || 'Fehler beim Speichern.');
    } finally {
      setSavingDetails(false);
    }
  };

  const handleAddNote = async () => {
    if (!selectedLead || !newNote.trim()) return;
    try {
      await axios.post(`/api/interactions`, {
        customer_id: selectedLead.id,
        type: 'comment',
        notes: newNote
      });
      setNewNote('');
      // Refresh lead details to show new note
      const response = await axios.get(`/api/customers/${selectedLead.id}`);
      setSelectedLead(response.data);
    } catch (error) {
      console.error('Error adding note', error);
      alert('Fehler beim Hinzufügen der Notiz.');
    }
  };

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const processCsvFile = (file: File) => {
    if (!file) return;

    setIsImporting(true);
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        try {
          const leadsToImport = results.data.map((row: any) => {
            const rowKeys = Object.keys(row || {});
            const getVal = (keys: string[]) => {
              for (const k of keys) {
                if (row[k] !== undefined && row[k] !== null && String(row[k]).trim() !== '') {
                  return String(row[k]).trim();
                }
              }
              for (const k of keys) {
                const normKey = k.toLowerCase().replace(/[^a-z0-9äöüß]/g, '');
                for (const rk of rowKeys) {
                  if (rk.toLowerCase().replace(/[^a-z0-9äöüß]/g, '') === normKey) {
                    if (row[rk] !== undefined && row[rk] !== null && String(row[rk]).trim() !== '') {
                      return String(row[rk]).trim();
                    }
                  }
                }
              }
              return undefined;
            };

            const fb_lead_id = getVal(['id', 'ID', 'fb_lead_id', 'lead_id', 'Lead ID', 'Lead-ID', 'Meta ID']);
            const ad_id = getVal(['ad_id', 'Ad ID', 'ad id', 'Ad-ID', 'ad-id', 'Anzeigen-ID', 'anzeigen_id']);
            const ad_name = getVal([
              'ad_name', 'Ad Name', 'ad name', 'Ad-Name', 'ad-name', 'Anzeigenname', 'anzeigenname', 'Anzeige', 'anzeige', 'Ad Title', 'ad title', 'Ad', 'ad'
            ]);
            const adset_id = getVal(['adset_id', 'adset id', 'Ad Set ID', 'ad_set_id', 'Adset ID', 'Anzeigengruppen-ID', 'anzeigengruppen_id']);
            const adset_name = getVal(['adset_name', 'adset name', 'Ad Set Name', 'ad_set_name', 'Adset Name', 'Anzeigengruppe', 'anzeigengruppe', 'Anzeigengruppenname']);
            const campaign_id = getVal(['campaign_id', 'campaign id', 'Campaign ID', 'Kampagnen-ID', 'kampagnen_id']);
            const campaign_name = getVal(['campaign_name', 'campaign name', 'Campaign Name', 'Kampagnenname', 'kampagnenname', 'Kampagne', 'kampagne']);
            const form_id = getVal(['form_id', 'form id', 'Form ID', 'Formular-ID', 'formular_id']);
            const form_name = getVal(['form_name', 'form name', 'Form Name', 'Formular', 'formular', 'Formularname', 'Form', 'form']);

            const rawIsOrganic = getVal(['is_organic', 'is organic', 'Is Organic', 'organisch', 'Organisch']);
            const is_organic = rawIsOrganic !== undefined ? (rawIsOrganic.toLowerCase() === 'true' || rawIsOrganic === '1') : undefined;

            const rawPlatform = getVal(['platform', 'Platform', 'Quelle', 'quelle', 'Source', 'source']);
            const platform = rawPlatform || (fb_lead_id || ad_id ? 'Facebook' : undefined);

            const customer_description = getVal([
              '_was_beschreibt_sie_am_besten?', '_was_beschreibt_sie_am_besten',
              'was_beschreibt_sie_am_besten?', 'was_beschreibt_sie_am_besten',
              'Was beschreibt Sie am besten?', 'Was beschreibt Sie am besten',
              'was beschreibt sie am besten?', 'was beschreibt sie am besten',
              'Tätigkeit', 'Berufsgruppe', 'Kundentyp', 'customer_description'
            ]);

            const planned_purchase = getVal([
              '_wann_planen_sie_die_anschaffung?', '_wann_planen_sie_die_anschaffung',
              'wann_planen_sie_die_anschaffung?', 'wann_planen_sie_die_anschaffung',
              'Wann planen Sie die Anschaffung?', 'Wann planen Sie die Anschaffung',
              'wann planen sie die anschaffung?', 'wann planen sie die anschaffung',
              'Planung Anschaffung', 'planung anschaffung', 'Anschaffungszeitraum', 'anschaffungszeitraum',
              'Anschaffung', 'anschaffung', 'Geplante Anschaffung', 'geplante anschaffung',
              'Zeitraum Anschaffung', 'purchase_timeline', 'purchase timeline', 'planned_purchase', 'planned purchase'
            ]);

            const financing_type = getVal([
              'wie_möchten_sie_die_anschaffung_finanzieren?', 'wie_möchten_sie_die_anschaffung_finanzieren',
              'wie_moechten_sie_die_anschaffung_finanzieren?', 'wie_moechten_sie_die_anschaffung_finanzieren',
              'Wie möchten Sie die Anschaffung finanzieren?', 'Wie möchten Sie die Anschaffung finanzieren',
              'wie möchten sie die anschaffung finanzieren?', 'wie möchten sie die anschaffung finanzieren',
              'Finanzierung', 'Finanzierungsart', 'Finanzierungswunsch', 'financing_type', 'Finanzierungsform'
            ]);

            const reach_time = getVal([
              'wann_erreichen_wir_sie_am_besten?', 'wann_erreichen_wir_sie_am_besten',
              'Wann erreichen wir Sie am besten?', 'Wann erreichen wir Sie am besten',
              'wann erreichen wir sie am besten?', 'wann erreichen wir sie am besten',
              'Wann sind Sie am besten erreichbar?', 'Wann sind Sie am besten erreichbar',
              'wann sind sie am besten erreichbar?', 'wann sind sie am besten erreichbar',
              'Wann sind Sie erreichbar?', 'Wann sind Sie erreichbar',
              'wann sind sie erreichbar?', 'wann sind sie erreichbar',
              'Wann erreichbar?', 'Wann erreichbar', 'wann erreichbar?', 'wann erreichbar',
              'Erreichbarkeit', 'erreichbarkeit', 'Beste Erreichbarkeit', 'beste erreichbarkeit',
              'reach_time', 'reach time', 'availability', 'preferred time'
            ]);

            const company_name = getVal(['company_name', 'Company Name', 'company', 'Company', 'Firma', 'firma', 'Unternehmen', 'Firmenname']);
            const rawName = getVal(['full_name', 'Full Name', 'Name', 'name', 'Vollständiger Name', 'Ansprechpartner', 'contact_person']) || company_name || 'Unbekannt';
            const nameParts = rawName.split(/\s+/);
            const first_name = nameParts[0] || '';
            const last_name = nameParts.slice(1).join(' ') || '';

            const phone = getVal(['phone_number', 'Phone Number', 'Telefonnummer', 'telefonnummer', 'Telefon', 'telefon', 'Phone', 'phone', 'Mobil', 'mobil']);
            const email = getVal(['email', 'Email', 'E-Mail', 'e-mail']);

            const rawPhoneVerified = getVal(['phone_number_verified', 'Phone Number Verified', 'phone_verified', 'Telefonnummer verifiziert']);
            const phone_verified = rawPhoneVerified !== undefined ? (rawPhoneVerified.toLowerCase() === 'true' || rawPhoneVerified === '1') : false;

            const lead_status = getVal(['lead_status', 'Lead Status', 'Status', 'status', 'Phase', 'phase']) || 'Neu';

            const kanal = getVal(['Kanal', 'kanal']);
            const eigentuemer = getVal(['Eigentümer', 'eigentümer', 'Eigentuemer', 'eigentuemer']);
            const labels = getVal(['Labels', 'labels']);
            const secPhone = getVal(['Sekundäre Telefonnummer', 'sekundäre telefonnummer', 'Sekundaere Telefonnummer', 'sekundaere telefonnummer']);
            const whatsapp = getVal(['WhatsApp-Nummer', 'whatsapp-nummer', 'WhatsApp Nummer', 'whatsapp nummer']);

            let extraInfo = [];
            if (customer_description) extraInfo.push(`Tätigkeit/Profil: ${customer_description}`);
            if (planned_purchase) extraInfo.push(`Anschaffung geplant: ${planned_purchase}`);
            if (financing_type) extraInfo.push(`Finanzierung: ${financing_type}`);
            if (reach_time) extraInfo.push(`Erreichbar: ${reach_time}`);
            if (campaign_name) extraInfo.push(`Kampagne: ${campaign_name}`);
            if (adset_name) extraInfo.push(`Anzeigengruppe: ${adset_name}`);
            if (ad_name) extraInfo.push(`Anzeige: ${ad_name}`);
            if (fb_lead_id) extraInfo.push(`Meta Lead-ID: ${fb_lead_id}`);
            if (phone_verified) extraInfo.push(`Tel. verifiziert: Ja`);
            if (kanal) extraInfo.push(`Kanal: ${kanal}`);
            if (eigentuemer) extraInfo.push(`Eigentümer: ${eigentuemer}`);
            if (labels) extraInfo.push(`Labels: ${labels}`);
            if (secPhone) extraInfo.push(`Sekundäre Tel: ${secPhone}`);
            if (whatsapp) extraInfo.push(`WhatsApp: ${whatsapp}`);
            const address = extraInfo.join('\n') || undefined;

            const rawErstellt = getVal(['created_time', 'created_at', 'Created Time', 'Erstellt', 'erstellt', 'Erstellungszeitpunkt', 'Datum', 'Date']);
            let parsedDate = undefined;
            if (rawErstellt) {
              const d = new Date(rawErstellt);
              if (!isNaN(d.getTime())) {
                parsedDate = d.toISOString();
              }
            }

            return {
              type: 'lead',
              company_name: company_name || undefined,
              contact_person: rawName,
              first_name: first_name || undefined,
              last_name: last_name || undefined,
              email: email || undefined,
              phone: phone || undefined,
              address: address,
              fb_lead_id: fb_lead_id || undefined,
              ad_id: ad_id || undefined,
              ad_name: ad_name || undefined,
              adset_id: adset_id || undefined,
              adset_name: adset_name || undefined,
              campaign_id: campaign_id || undefined,
              campaign_name: campaign_name || undefined,
              form_id: form_id || undefined,
              form_name: form_name || undefined,
              is_organic: is_organic,
              platform: platform || undefined,
              customer_description: customer_description || undefined,
              planned_purchase: planned_purchase || undefined,
              financing_type: financing_type || undefined,
              reach_time: reach_time || undefined,
              phone_verified: phone_verified,
              lead_status: lead_status,
              createdAt: parsedDate,
              tenant_id: activeTenant
            };
          });

          const response = await axios.post('/api/customers/import', leadsToImport);
          alert(`Erfolgreich importiert: ${response.data.count} neue Leads.`);
          fetchLeads();
        } catch (error) {
          console.error('Error importing leads:', error);
          alert('Fehler beim Importieren der CSV-Datei.');
        } finally {
          setIsImporting(false);
          if (fileInputRef.current) fileInputRef.current.value = '';
        }
      },
      error: (error) => {
        console.error('CSV Parsing Error:', error);
        alert('Fehler beim Einlesen der CSV-Datei.');
        setIsImporting(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processCsvFile(file);
  };

  // Filter leads based on search query and status parameter
  const filteredLeads = leads.filter(lead => {
    const leadStatus = lead.lead_status || 'Neu';
    if (currentStatusParam) {
      if (currentStatusParam === 'Recall') {
        const isRecall = leadStatus === 'Recall' || lead.contact_status === 'recall';
        if (!isRecall) return false;
      } else if (leadStatus !== currentStatusParam) {
        return false;
      }
    }

    const query = searchQuery.toLowerCase();
    return !query || (
      (lead.company_name && lead.company_name.toLowerCase().includes(query)) ||
      (lead.contact_person && lead.contact_person.toLowerCase().includes(query)) ||
      ((lead as any).first_name && (lead as any).first_name.toLowerCase().includes(query)) ||
      ((lead as any).last_name && (lead as any).last_name.toLowerCase().includes(query)) ||
      ((lead as any).customer_number && (lead as any).customer_number.toLowerCase().includes(query)) ||
      ((lead as any).city && (lead as any).city.toLowerCase().includes(query)) ||
      (lead.platform && lead.platform.toLowerCase().includes(query)) ||
      (lead.email && lead.email.toLowerCase().includes(query)) ||
      (lead.phone && lead.phone.includes(query))
    );
  });

  const { sortedData, sortField, sortDirection, handleSort } = useTableSort(filteredLeads, 'createdAt', 'desc');

  const renderSortIcon = (field: keyof Customer) => {
    if (sortField !== field) return <ArrowDown size={14} style={{ opacity: 0.2 }} />;
    if (sortDirection === 'asc') return <ArrowUp size={14} />;
    if (sortDirection === 'desc') return <ArrowDown size={14} />;
    return null;
  };

  return (
    <div className="animate-fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
        <h1 style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          Leads 
          {currentStatusParam && (
            <span style={{ fontSize: '16px', color: 'var(--text-secondary)', fontWeight: 500, background: 'rgba(255, 255, 255, 0.05)', padding: '4px 12px', borderRadius: '12px' }}>
              {currentStatusParam}
            </span>
          )}
        </h1>
        <div style={{ display: 'flex', gap: '12px' }}>
          <DropZone
            variant="button"
            accept=".csv"
            disabled={isImporting}
            isUploading={isImporting}
            uploadingText="Importiere..."
            onFilesSelected={files => processCsvFile(files[0])}
          >
            <span 
              className="btn btn-secondary" 
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}
              title="CSV-Datei hierher ziehen oder klicken zum Importieren"
            >
              <Upload size={16} /> {isImporting ? 'Importiere...' : 'CSV Importieren'}
            </span>
          </DropZone>
          <button className="btn btn-primary" onClick={handleNewClick}>
            <Plus size={16} /> Neuen Lead anlegen
          </button>
        </div>
      </div>
      <p className="page-subtitle">Verwalten Sie Leads und wandeln Sie diese bei Abschluss in aktive Kunden um.</p>

      <div className="glass-panel">
        <div style={{ display: 'flex', gap: '16px', marginBottom: '24px', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: 1, maxWidth: '400px' }}>
            <Search size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
            <input 
              type="text" 
              className="form-control" 
              placeholder="Leads suchen..." 
              style={{ paddingLeft: '44px' }} 
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>
          {selectedLeadIds.length > 0 && (
            <div style={{ display: 'flex', gap: '12px' }}>
              <button 
                className="btn btn-primary" 
                onClick={() => setIsBulkEditModalOpen(true)}
                style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '10px 16px' }}
              >
                <Edit3 size={16} /> ({selectedLeadIds.length}) Sammelbearbeitung
              </button>
              <button 
                className="btn btn-danger" 
                onClick={handleBulkDeleteLeads}
                style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '10px 16px' }}
              >
                <Trash2 size={16} /> Löschen
              </button>
            </div>
          )}
        </div>

        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th style={{ width: '40px' }}>
                  <input 
                    type="checkbox" 
                    checked={sortedData.length > 0 && selectedLeadIds.length === sortedData.length} 
                    onChange={handleSelectAllLeads} 
                    style={{ cursor: 'pointer' }}
                  />
                </th>
                <th onClick={() => handleSort('company_name')} style={{ cursor: 'pointer' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>Firma {renderSortIcon('company_name')}</div>
                </th>
                <th onClick={() => handleSort('contact_person')} style={{ cursor: 'pointer' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>Ansprechpartner {renderSortIcon('contact_person')}</div>
                </th>
                <th onClick={() => handleSort('form_name')} style={{ cursor: 'pointer' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>Formular {renderSortIcon('form_name')}</div>
                </th>
                <th>Kontakt</th>
                <th onClick={() => handleSort('platform')} style={{ cursor: 'pointer' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>Quelle {renderSortIcon('platform')}</div>
                </th>
                <th>Sachbearbeiter</th>
                <th onClick={() => handleSort('lead_status')} style={{ cursor: 'pointer' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>Status {renderSortIcon('lead_status')}</div>
                </th>
                <th onClick={() => handleSort('createdAt')} style={{ cursor: 'pointer' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>Erstellt am {renderSortIcon('createdAt')}</div>
                </th>
                <th>Aktionen</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={10} style={{ textAlign: 'center' }}>Lade Leads...</td></tr>
              ) : sortedData.length === 0 ? (
                <tr><td colSpan={10} style={{ textAlign: 'center' }}>Keine Leads gefunden.</td></tr>
              ) : (
                sortedData.map(lead => (
                  <tr key={lead.id}>
                    <td>
                      <input 
                        type="checkbox" 
                        checked={selectedLeadIds.includes(lead.id)} 
                        onChange={() => handleSelectLead(lead.id)} 
                        style={{ cursor: 'pointer' }}
                      />
                    </td>
                    <td style={{ fontWeight: 500 }}>
                      <div>{lead.company_name || 'N/A'}</div>
                      {lead.customer_number && (
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                          L-Nr: {lead.customer_number}
                        </div>
                      )}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>
                        {lead.salutation && `${lead.salutation} `}
                        {lead.contact_person}
                      </div>
                      {(lead.customer_description || lead.reach_time || lead.planned_purchase || lead.financing_type) && (
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '4px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                          {lead.customer_description && (
                            <span title="Was beschreibt Sie am besten?" style={{ color: '#10b981' }}>🏢 {lead.customer_description}</span>
                          )}
                          {lead.reach_time && (
                            <span title="Erreichbarkeit" style={{ color: '#38bdf8' }}>📞 {lead.reach_time}</span>
                          )}
                          {lead.planned_purchase && (
                            <span title="Geplante Anschaffung" style={{ color: '#a78bfa' }}>🎯 {lead.planned_purchase}</span>
                          )}
                          {lead.financing_type && (
                            <span title="Finanzierungswunsch" style={{ color: '#f59e0b' }}>💳 {lead.financing_type}</span>
                          )}
                        </div>
                      )}
                    </td>
                    <td>
                      {lead.form_name ? (
                        <span style={{ fontSize: '13px' }}>{lead.form_name}</span>
                      ) : (
                        <span style={{ color: 'var(--text-secondary)', fontStyle: 'italic', fontSize: '12px' }}>ohne</span>
                      )}
                      {lead.campaign_name && (
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '2px' }} title={`Kampagne: ${lead.campaign_name}`}>
                          📣 {lead.campaign_name}
                        </div>
                      )}
                      {lead.ad_name && (
                        <div style={{ fontSize: '11px', color: 'var(--accent-primary)', marginTop: '2px', fontWeight: 500 }} title={`Ad Name: ${lead.ad_name}`}>
                          Ad: {lead.ad_name}
                        </div>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '10px', color: 'var(--text-secondary)', alignItems: 'center' }}>
                        {lead.email && (
                          <a href={`mailto:${lead.email}`} style={{ color: 'inherit' }} title={lead.email}>
                            <Mail size={16} />
                          </a>
                        )}
                        {lead.phone && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <a href={`tel:${lead.phone}`} style={{ color: 'inherit' }} title={lead.phone}>
                              <Phone size={16} />
                            </a>
                            {lead.phone_verified && (
                              <span title="Telefonnummer verifiziert" style={{ fontSize: '10px', color: '#10b981', fontWeight: 700, background: 'rgba(16, 185, 129, 0.15)', padding: '1px 4px', borderRadius: '4px' }}>✓</span>
                            )}
                          </div>
                        )}
                      </div>
                    </td>
                    <td>
                      {lead.platform ? (
                        <span className="badge" style={{ background: 'rgba(255, 255, 255, 0.08)', color: 'var(--text-secondary)', border: 'none' }}>
                          {lead.platform}
                        </span>
                      ) : (
                        <span style={{ color: 'var(--text-secondary)', fontStyle: 'italic', fontSize: '12px' }}>ohne</span>
                      )}
                    </td>
                    <td>
                      {lead.assigned_user ? (
                        <span style={{ fontSize: '13px', color: 'var(--text-primary)' }}>{lead.assigned_user.name}</span>
                      ) : (
                        <span style={{ color: 'var(--text-secondary)', fontStyle: 'italic', fontSize: '12px' }}>Nicht zugewiesen</span>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'flex-start' }}>
                        <span className="badge badge-lead">{lead.lead_status || 'Neu'}</span>
                        {lead.contact_status && lead.contact_status !== 'Noch nicht kontaktiert' && (
                          <span style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '12px', background: 'rgba(255, 255, 255, 0.08)', color: 'var(--text-secondary)', border: '1px solid var(--border-color)' }}>
                            {lead.contact_status} {lead.contact_date && `(${new Date(lead.contact_date).toLocaleDateString('de-DE')})`}
                          </span>
                        )}
                        {lead.whatsapp_sent && (
                          <span style={{ fontSize: '10px', padding: '1px 6px', borderRadius: '4px', background: 'rgba(34, 197, 94, 0.15)', color: '#22c55e', border: '1px solid rgba(34, 197, 94, 0.3)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#22c55e' }}></span>
                            WhatsApp
                          </span>
                        )}
                        {lead.phone_called && (
                          <span style={{ fontSize: '10px', padding: '1px 6px', borderRadius: '4px', background: 'rgba(59, 130, 246, 0.15)', color: '#3b82f6', border: '1px solid rgba(59, 130, 246, 0.3)', display: 'inline-flex', alignItems: 'center', gap: '4px' }} title={lead.phone_date ? `Telefoniert am ${new Date(lead.phone_date).toLocaleDateString('de-DE')}` : 'Telefoniert'}>
                            <Phone size={10} /> Telefoniert {lead.phone_date && `(${new Date(lead.phone_date).toLocaleDateString('de-DE')})`}
                          </span>
                        )}
                        {lead.reminder_date && (
                          <span style={{ fontSize: '10px', padding: '1px 6px', borderRadius: '4px', background: 'rgba(245, 158, 11, 0.15)', color: '#f59e0b', border: '1px solid rgba(245, 158, 11, 0.3)', display: 'inline-flex', alignItems: 'center', gap: '4px' }} title={`Recall / Wiedervorlage: ${new Date(lead.reminder_date).toLocaleString('de-DE')}`}>
                            <Calendar size={10} /> Recall: {new Date(lead.reminder_date).toLocaleDateString('de-DE')} {new Date(lead.reminder_date).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        )}
                        {lead.onsite_visit_date && (
                          <span 
                            style={{ 
                              fontSize: '10px', 
                              padding: '1px 6px', 
                              borderRadius: '4px', 
                              background: lead.appointment_status === 'Erschienen' ? 'rgba(16, 185, 129, 0.2)' :
                                          lead.appointment_status === 'Verschoben' ? 'rgba(245, 158, 11, 0.2)' :
                                          lead.appointment_status === 'Abgesagt' ? 'rgba(239, 68, 68, 0.2)' :
                                          lead.appointment_status === 'Nicht Erschienen' ? 'rgba(139, 92, 246, 0.2)' :
                                          'rgba(16, 185, 129, 0.15)', 
                              color: lead.appointment_status === 'Erschienen' ? '#10b981' :
                                     lead.appointment_status === 'Verschoben' ? '#f59e0b' :
                                     lead.appointment_status === 'Abgesagt' ? '#ef4444' :
                                     lead.appointment_status === 'Nicht Erschienen' ? '#8b5cf6' :
                                     '#10b981', 
                              border: '1px solid currentColor', 
                              display: 'inline-flex', 
                              alignItems: 'center', 
                              gap: '4px' 
                            }} 
                            title={`Vor-Ort-Besuch: ${lead.appointment_status || 'Offen'}`}
                          >
                            <MapPin size={10} /> Vor-Ort: {new Date(lead.onsite_visit_date).toLocaleDateString('de-DE')}
                            {lead.appointment_status && <strong style={{ marginLeft: '2px' }}>({lead.appointment_status})</strong>}
                          </span>
                        )}
                      </div>
                    </td>
                    <td style={{ fontSize: '13px' }}>
                      {new Date(lead.createdAt).toLocaleDateString('de-DE')}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <button 
                          className="btn btn-secondary" 
                          onClick={() => openDetailModal(lead)}
                          style={{ padding: '6px 12px', fontSize: '12px' }}
                        >
                          <Edit3 size={14} style={{ marginRight: '4px' }} /> Details
                        </button>
                        <button 
                          style={{ background: 'none', border: 'none', color: 'var(--success)', cursor: 'pointer', opacity: 0.8, padding: '4px' }}
                          onClick={() => handleConvertToCustomer(lead.id)}
                          title="Als aktiven Kunden übernehmen"
                        >
                          <UserCheck size={18} />
                        </button>
                        <button 
                          style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', opacity: 0.7, padding: '4px' }}
                          onClick={() => handleDeleteLead(lead.id)}
                          title="Lead löschen"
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
            <h2 style={{ marginBottom: '24px' }}>Neuen Lead anlegen</h2>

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
                  <label>Leadnummer</label>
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
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label>Quelle (Plattform)</label>
                  <select className="form-control" value={platform} onChange={e => setPlatform(e.target.value)}>
                    <option value="">-- Quelle wählen --</option>
                    <option value="Google">Google</option>
                    <option value="Facebook">Facebook</option>
                    <option value="Instagram">Instagram</option>
                    <option value="TikTok">TikTok</option>
                    <option value="Linkedin">Linkedin</option>
                    <option value="Kontaktformular">Kontaktformular</option>
                    <option value="Telefon">Telefon</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Zuständiger Sachbearbeiter</label>
                  <select className="form-control" value={assignedUserId} onChange={e => setAssignedUserId(e.target.value)}>
                    <option value="">-- Nicht zugewiesen --</option>
                    {users.map(user => (
                      <option key={user.id} value={user.id}>{user.name}</option>
                    ))}
                  </select>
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

              {/* Kontaktaufnahme-Details bei Neuanlage */}
              <div style={{ marginTop: '20px', borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
                <h4 style={{ fontSize: '13px', color: 'var(--accent-primary)', marginBottom: '12px' }}>Kontaktaufnahme-Details</h4>
                
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div className="form-group">
                    <label>Kontaktaufnahme am</label>
                    <input 
                      type="date" 
                      className="form-control" 
                      value={newContactDate} 
                      onChange={e => setNewContactDate(e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label>Kontakt-Status</label>
                    <select 
                      className="form-control" 
                      value={newContactStatus} 
                      onChange={e => {
                        const val = e.target.value;
                        setNewContactStatus(val);
                        if (val === 'recall' && !newReminderDate) {
                          const d = new Date();
                          d.setDate(d.getDate() + 1);
                          d.setHours(10, 0, 0, 0);
                          const tzOffset = d.getTimezoneOffset() * 60000;
                          setNewReminderDate(new Date(d.getTime() - tzOffset).toISOString().slice(0, 16));
                        }
                      }}
                    >
                      <option value="Noch nicht kontaktiert">Noch nicht kontaktiert</option>
                      <option value="nicht erreicht">nicht erreicht</option>
                      <option value="Urlaub">Urlaub</option>
                      <option value="keine Zeit">keine Zeit</option>
                      <option value="kein interesse">kein interesse</option>
                      <option value="recall">recall</option>
                    </select>
                  </div>
                </div>

                {newContactStatus === 'recall' && (
                  <div style={{
                    marginTop: '12px',
                    background: 'rgba(245, 158, 11, 0.08)',
                    border: '1px solid rgba(245, 158, 11, 0.35)',
                    borderRadius: '8px',
                    padding: '12px 14px'
                  }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 700, color: '#f59e0b', marginBottom: '6px' }}>
                      <Calendar size={15} /> Recall / Rückruf-Termin (Datum &amp; Uhrzeit)
                    </label>
                    <input 
                      type="datetime-local" 
                      className="form-control" 
                      value={newReminderDate} 
                      onChange={e => setNewReminderDate(e.target.value)}
                      style={{ width: '100%', height: '38px', fontWeight: 600 }}
                    />
                    <small style={{ color: '#d97706', fontSize: '11px', marginTop: '6px', display: 'block' }}>
                      ✓ Wird automatisch als Recall-Termin im Kalender eingetragen.
                    </small>
                  </div>
                )}

                {/* Telefoniert & Datum */}
                <div style={{ marginTop: '12px', background: 'rgba(255, 255, 255, 0.03)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', fontWeight: 600 }}>
                    <input 
                      type="checkbox" 
                      checked={newPhoneCalled} 
                      onChange={e => {
                        const val = e.target.checked;
                        setNewPhoneCalled(val);
                        if (val && !newPhoneDate) {
                          setNewPhoneDate(new Date().toISOString().substring(0, 10));
                        }
                      }}
                      style={{ cursor: 'pointer' }}
                    />
                    <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Phone size={14} color="var(--accent-primary)" /> Telefoniert
                    </span>
                  </label>

                  {newPhoneCalled && (
                    <div className="form-group" style={{ marginTop: '10px', marginBottom: 0 }}>
                      <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Telefoniert am</label>
                      <input 
                        type="date" 
                        className="form-control" 
                        value={newPhoneDate} 
                        onChange={e => setNewPhoneDate(e.target.value)}
                      />
                    </div>
                  )}
                </div>

                {/* Vor-Ort-Besuch & Datum */}
                <div style={{ marginTop: '12px', background: 'rgba(16, 185, 129, 0.05)', padding: '12px', borderRadius: '8px', border: '1px solid rgba(16, 185, 129, 0.25)' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                    <input 
                      type="checkbox" 
                      checked={newOnsiteVisit} 
                      onChange={e => {
                        const val = e.target.checked;
                        setNewOnsiteVisit(val);
                        if (!val) setNewOnsiteVisitDate('');
                      }}
                      style={{ cursor: 'pointer' }}
                    />
                    <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <MapPin size={14} color="#10b981" /> Vor-Ort-Besuch vereinbart (Kalendereintrag)
                    </span>
                  </label>

                  {newOnsiteVisit && (
                    <div className="form-group" style={{ marginTop: '10px', marginBottom: 0 }}>
                      <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Calendar size={13} color="#10b981" /> Termin Vor-Ort-Besuch (Datum &amp; Uhrzeit)
                      </label>
                      <input 
                        type="datetime-local" 
                        className="form-control" 
                        value={newOnsiteVisitDate} 
                        onChange={e => setNewOnsiteVisitDate(e.target.value)}
                      />
                      <small style={{ color: '#10b981', fontSize: '11px', marginTop: '4px', display: 'block' }}>
                        ✓ Dieser Termin wird automatisch grün im Kalender eingetragen.
                      </small>
                    </div>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsModalOpen(false)}>Abbrechen</button>
                <button type="submit" className="btn btn-primary">Lead anlegen</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
      {isDetailModalOpen && selectedLead && createPortal(
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(8px)',
          display: 'flex', justifyContent: 'center', alignItems: 'flex-start',
          paddingTop: '60px', paddingBottom: '60px', overflowY: 'auto', zIndex: 100000
        }}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: isAdmin ? '850px' : '700px', position: 'relative' }}>
            <button 
              onClick={() => setIsDetailModalOpen(false)}
              style={{ position: 'absolute', right: '20px', top: '20px', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}
            >
              <X size={20} />
            </button>
            <h2 style={{ marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '12px' }}>
              Lead-Details
              <span className={`badge badge-lead`} style={{ fontSize: '12px' }}>{selectedLead.company_name || selectedLead.contact_person}</span>
            </h2>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
              <div>
                <h3 style={{ fontSize: '16px', marginBottom: '16px', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>Einstellungen</h3>
                <div className="form-group">
                  <label>Status</label>
                  <select 
                    className="form-control" 
                    value={leadStatus} 
                    onChange={e => {
                      const val = e.target.value;
                      setLeadStatus(val);
                      if (val.toLowerCase() === 'recall') {
                        setContactStatus('recall');
                        if (!reminderDate) {
                          const d = new Date();
                          d.setDate(d.getDate() + 1);
                          d.setHours(10, 0, 0, 0);
                          const tzOffset = d.getTimezoneOffset() * 60000;
                          setReminderDate(new Date(d.getTime() - tzOffset).toISOString().slice(0, 16));
                        }
                      }
                    }}
                  >
                    <option value="Neu">Neu</option>
                    <option value="In Kontakt">In Kontakt</option>
                    <option value="Recall">Recall</option>
                    <option value="Angebot gesendet">Angebot gesendet</option>
                    <option value="Verhandlung">Verhandlung</option>
                    <option value="Qualifiziert">Qualifiziert</option>
                    <option value="Verloren">Verloren</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Quelle</label>
                  <select 
                    className="form-control" 
                    value={editPlatform} 
                    onChange={e => setEditPlatform(e.target.value)}
                  >
                    <option value="">-- Keine Angabe --</option>
                    <option value="Google">Google</option>
                    <option value="Facebook">Facebook</option>
                    <option value="Instagram">Instagram</option>
                    <option value="TikTok">TikTok</option>
                    <option value="Linkedin">Linkedin</option>
                    <option value="Kontaktformular">Kontaktformular</option>
                    <option value="Telefon">Telefon</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Sachbearbeiter</label>
                  <select 
                    className="form-control" 
                    value={editAssignedUserId} 
                    onChange={e => setEditAssignedUserId(e.target.value)}
                  >
                    <option value="">-- Nicht zugewiesen --</option>
                    {users.map(user => (
                      <option key={user.id} value={user.id}>{user.name}</option>
                    ))}
                  </select>
                </div>

                <div style={{ marginTop: '16px', padding: '14px', background: 'rgba(255, 255, 255, 0.03)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                  <h4 style={{ fontSize: '13px', color: 'var(--accent-primary)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    Fragebogen &amp; Lead-Antworten
                  </h4>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div className="form-group" style={{ marginBottom: '8px' }}>
                      <label style={{ fontSize: '12px' }}>Was beschreibt Sie am besten?</label>
                      <input 
                        type="text" 
                        className="form-control" 
                        value={editCustomerDescription} 
                        onChange={e => setEditCustomerDescription(e.target.value)}
                        placeholder="z.B. Praxisinhaber / Kosmetikstudio"
                      />
                    </div>
                    <div className="form-group" style={{ marginBottom: '8px' }}>
                      <label style={{ fontSize: '12px' }}>Wann planen Sie die Anschaffung?</label>
                      <input 
                        type="text" 
                        className="form-control" 
                        value={editPlannedPurchase} 
                        onChange={e => setEditPlannedPurchase(e.target.value)}
                        placeholder="z.B. Sofort / 1-3 Monate"
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '4px' }}>
                    <div className="form-group" style={{ marginBottom: '8px' }}>
                      <label style={{ fontSize: '12px' }}>Wie möchten Sie finanzieren?</label>
                      <input 
                        type="text" 
                        className="form-control" 
                        value={editFinancingType} 
                        onChange={e => setEditFinancingType(e.target.value)}
                        placeholder="z.B. Leasing / Mietkauf / Kauf"
                      />
                    </div>
                    <div className="form-group" style={{ marginBottom: '8px' }}>
                      <label style={{ fontSize: '12px' }}>Wann erreichen wir Sie am besten?</label>
                      <input 
                        type="text" 
                        className="form-control" 
                        value={editReachTime} 
                        onChange={e => setEditReachTime(e.target.value)}
                        placeholder="z.B. Vormittags / ab 17 Uhr"
                      />
                    </div>
                  </div>

                  <div style={{ marginTop: '4px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', cursor: 'pointer' }}>
                      <input 
                        type="checkbox" 
                        checked={editPhoneVerified} 
                        onChange={e => setEditPhoneVerified(e.target.checked)} 
                      />
                      <span>Telefonnummer verifiziert (phone_number_verified)</span>
                    </label>
                  </div>

                  <h4 style={{ fontSize: '13px', color: 'var(--accent-primary)', marginTop: '16px', marginBottom: '10px' }}>
                    Meta / Kampagnen-Details
                  </h4>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div className="form-group" style={{ marginBottom: '8px' }}>
                      <label style={{ fontSize: '12px' }}>Formular</label>
                      <input 
                        type="text" 
                        className="form-control" 
                        value={editFormName} 
                        onChange={e => setEditFormName(e.target.value)}
                        placeholder="z.B. Lead-Formular Facebook"
                      />
                    </div>
                    <div className="form-group" style={{ marginBottom: '8px' }}>
                      <label style={{ fontSize: '12px' }}>Kampagnenname</label>
                      <input 
                        type="text" 
                        className="form-control" 
                        value={editCampaignName} 
                        onChange={e => setEditCampaignName(e.target.value)}
                        placeholder="z.B. Summer_Promo_2026"
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '4px' }}>
                    <div className="form-group" style={{ marginBottom: '8px' }}>
                      <label style={{ fontSize: '12px' }}>Anzeigengruppe (AdSet)</label>
                      <input 
                        type="text" 
                        className="form-control" 
                        value={editAdsetName} 
                        onChange={e => setEditAdsetName(e.target.value)}
                        placeholder="z.B. Zielgruppe_Aerzte_DE"
                      />
                    </div>
                    <div className="form-group" style={{ marginBottom: '8px' }}>
                      <label style={{ fontSize: '12px' }}>Anzeigenname (Ad Name)</label>
                      <input 
                        type="text" 
                        className="form-control" 
                        value={editAdName} 
                        onChange={e => setEditAdName(e.target.value)}
                        placeholder="z.B. Ad_Video_Laser_V1"
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '4px' }}>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label style={{ fontSize: '12px' }}>Meta Lead-ID</label>
                      <input 
                        type="text" 
                        className="form-control" 
                        value={editFbLeadId} 
                        onChange={e => setEditFbLeadId(e.target.value)}
                        placeholder="z.B. 1234567890"
                      />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0, display: 'flex', alignItems: 'center', paddingTop: '20px' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', cursor: 'pointer' }}>
                        <input 
                          type="checkbox" 
                          checked={editIsOrganic === true} 
                          onChange={e => setEditIsOrganic(e.target.checked ? true : false)} 
                        />
                        <span>Organischer Lead (is_organic)</span>
                      </label>
                    </div>
                  </div>
                </div>

                {isAdmin && (
                  <div style={{ marginTop: '24px', borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
                    <h4 style={{ fontSize: '14px', color: 'var(--accent-primary)', marginBottom: '12px' }}>Stammdaten bearbeiten (Admin)</h4>
                    
                    <div className="form-group">
                      <label>Firma / Organisation</label>
                      <input type="text" className="form-control" value={editCompanyName} onChange={e => setEditCompanyName(e.target.value)} />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <div className="form-group">
                        <label>Anrede</label>
                        <select className="form-control" value={editSalutation} onChange={e => setEditSalutation(e.target.value)}>
                          <option value="">Keine Anrede</option>
                          <option value="Herr">Herr</option>
                          <option value="Frau">Frau</option>
                          <option value="Divers">Divers</option>
                        </select>
                      </div>
                      <div className="form-group">
                        <label>Leadnummer</label>
                        <input type="text" className="form-control" value={editCustomerNumber} onChange={e => setEditCustomerNumber(e.target.value)} />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <div className="form-group">
                        <label>Vorname</label>
                        <input type="text" className="form-control" value={editFirstName} onChange={e => setEditFirstName(e.target.value)} />
                      </div>
                      <div className="form-group">
                        <label>Nachname</label>
                        <input type="text" className="form-control" value={editLastName} onChange={e => setEditLastName(e.target.value)} />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <div className="form-group">
                        <label>E-Mail</label>
                        <input type="email" className="form-control" value={editEmail} onChange={e => setEditEmail(e.target.value)} />
                      </div>
                      <div className="form-group">
                        <label>Telefon</label>
                        <input type="text" className="form-control" value={editPhone} onChange={e => setEditPhone(e.target.value)} />
                      </div>
                    </div>

                    <div className="form-group">
                      <label>Straße &amp; Hausnummer</label>
                      <input type="text" className="form-control" value={editStreet} onChange={e => setEditStreet(e.target.value)} />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '90px 110px 1fr', gap: '12px' }}>
                      <div className="form-group">
                        <label>Land</label>
                        <input type="text" className="form-control" placeholder="DE" maxLength={5} value={editCountryCode} onChange={e => setEditCountryCode(e.target.value.toUpperCase())} />
                      </div>
                      <div className="form-group">
                        <label>PLZ</label>
                        <input type="text" className="form-control" value={editZip} onChange={e => setEditZip(e.target.value)} />
                      </div>
                      <div className="form-group">
                        <label>Ort</label>
                        <input type="text" className="form-control" value={editCity} onChange={e => setEditCity(e.target.value)} />
                      </div>
                    </div>

                    <div className="form-group">
                      <label>Formularname</label>
                      <input type="text" className="form-control" value={editFormName} onChange={e => setEditFormName(e.target.value)} />
                    </div>
                  </div>
                )}



                {!(contactStatus === 'recall' || (leadStatus && leadStatus.toLowerCase() === 'recall')) && (
                  <div className="form-group">
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><Calendar size={14} /> Wiedervorlage / Erinnerung</label>
                    <input 
                      type="datetime-local" 
                      className="form-control" 
                      value={reminderDate} 
                      onChange={e => setReminderDate(e.target.value)}
                    />
                    <small style={{ color: 'var(--text-secondary)' }}>Erscheint als Termin im Kalender.</small>
                  </div>
                )}

                <div className="form-group" style={{ marginTop: '24px', borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
                  <h4 style={{ fontSize: '13px', color: 'var(--accent-primary)', marginBottom: '12px' }}>Kontaktaufnahme-Details</h4>
                  
                  <div className="form-group">
                    <label>Kontaktaufnahme am</label>
                    <input 
                      type="date" 
                      className="form-control" 
                      value={contactDate} 
                      onChange={e => setContactDate(e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label>Kontakt-Status</label>
                    <select 
                      className="form-control" 
                      value={contactStatus} 
                      onChange={e => {
                        const val = e.target.value;
                        setContactStatus(val);
                        if (val === 'recall') {
                          if (leadStatus === 'Neu') setLeadStatus('Recall');
                          if (!reminderDate) {
                            const d = new Date();
                            d.setDate(d.getDate() + 1);
                            d.setHours(10, 0, 0, 0);
                            const tzOffset = d.getTimezoneOffset() * 60000;
                            setReminderDate(new Date(d.getTime() - tzOffset).toISOString().slice(0, 16));
                          }
                        }
                      }}
                    >
                      <option value="Noch nicht kontaktiert">Noch nicht kontaktiert</option>
                      <option value="nicht erreicht">nicht erreicht</option>
                      <option value="Urlaub">Urlaub</option>
                      <option value="keine Zeit">keine Zeit</option>
                      <option value="kein interesse">kein interesse</option>
                      <option value="recall">recall</option>
                    </select>
                  </div>

                  {/* Recall Termin Datums- & Uhrzeitfeld */}
                  {(contactStatus === 'recall' || (leadStatus && leadStatus.toLowerCase() === 'recall')) && (
                    <div style={{
                      marginTop: '12px',
                      background: 'rgba(245, 158, 11, 0.08)',
                      border: '1px solid rgba(245, 158, 11, 0.35)',
                      borderRadius: '8px',
                      padding: '12px 14px'
                    }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 700, color: '#f59e0b', marginBottom: '6px' }}>
                        <Calendar size={15} /> Recall / Rückruf-Termin (Datum &amp; Uhrzeit)
                      </label>
                      <input 
                        type="datetime-local" 
                        className="form-control" 
                        value={reminderDate} 
                        onChange={e => setReminderDate(e.target.value)}
                        style={{ width: '100%', height: '38px', fontWeight: 600 }}
                      />
                      <small style={{ color: '#d97706', fontSize: '11px', marginTop: '6px', display: 'block' }}>
                        ✓ Dieser Termin wird automatisch im Kalender eingetragen und erinnert Sie rechtzeitig.
                      </small>
                    </div>
                  )}

                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', marginTop: '12px' }}>
                    <input 
                      type="checkbox" 
                      checked={whatsappSent} 
                      onChange={e => setWhatsappSent(e.target.checked)}
                      style={{ cursor: 'pointer' }}
                    />
                    WhatsApp Nachricht gesendet
                  </label>

                  {/* Telefoniert & Datum */}
                  <div style={{ marginTop: '14px', background: 'rgba(255, 255, 255, 0.03)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', fontWeight: 600 }}>
                      <input 
                        type="checkbox" 
                        checked={phoneCalled} 
                        onChange={e => {
                          const val = e.target.checked;
                          setPhoneCalled(val);
                          if (val && !phoneDate) {
                            setPhoneDate(new Date().toISOString().substring(0, 10));
                          }
                        }}
                        style={{ cursor: 'pointer' }}
                      />
                      <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Phone size={14} color="var(--accent-primary)" /> Telefoniert
                      </span>
                    </label>

                    {phoneCalled && (
                      <div className="form-group" style={{ marginTop: '10px', marginBottom: 0 }}>
                        <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Telefoniert am</label>
                        <input 
                          type="date" 
                          className="form-control" 
                          value={phoneDate} 
                          onChange={e => setPhoneDate(e.target.value)}
                        />
                      </div>
                    )}
                  </div>

                  {/* Vor-Ort-Besuch & Datum */}
                  <div style={{ marginTop: '12px', background: 'rgba(16, 185, 129, 0.05)', padding: '12px', borderRadius: '8px', border: '1px solid rgba(16, 185, 129, 0.25)' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                      <input 
                        type="checkbox" 
                        checked={onsiteVisit} 
                        onChange={e => {
                          const val = e.target.checked;
                          setOnsiteVisit(val);
                          if (!val) setOnsiteVisitDate('');
                        }}
                        style={{ cursor: 'pointer' }}
                      />
                      <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <MapPin size={14} color="#10b981" /> Vor-Ort-Besuch vereinbart (Kalendereintrag)
                      </span>
                    </label>

                    {onsiteVisit && (
                      <div className="form-group" style={{ marginTop: '10px', marginBottom: 0 }}>
                        <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Calendar size={13} color="#10b981" /> Termin Vor-Ort-Besuch (Datum &amp; Uhrzeit)
                        </label>
                        <input 
                          type="datetime-local" 
                          className="form-control" 
                          value={onsiteVisitDate} 
                          onChange={e => setOnsiteVisitDate(e.target.value)}
                        />

                        <div style={{ marginTop: '10px' }}>
                          <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>
                            Terminstatus:
                          </label>
                          <select
                            className="form-control"
                            value={appointmentStatus}
                            onChange={e => setAppointmentStatus(e.target.value)}
                            style={{ height: '36px', fontSize: '13px' }}
                          >
                            <option value="">-- Offen / Ausstehend --</option>
                            <option value="Erschienen">✓ Erschienen</option>
                            <option value="Verschoben">↻ Verschoben</option>
                            <option value="Abgesagt">✕ Abgesagt</option>
                            <option value="Nicht Erschienen">⚠ Nicht Erschienen</option>
                          </select>
                        </div>

                        <small style={{ color: '#10b981', fontSize: '11px', marginTop: '6px', display: 'block' }}>
                          ✓ Dieser Termin wird automatisch im Kalender eingetragen und synchronisiert.
                        </small>
                      </div>
                    )}
                  </div>
                </div>

                <button 
                  className="btn btn-primary" 
                  onClick={handleUpdateLeadDetails}
                  disabled={savingDetails}
                  style={{ width: '100%', marginTop: '16px' }}
                >
                  {savingDetails ? 'Speichere...' : 'Änderungen speichern'}
                </button>
              </div>

              <div>
                <h3 style={{ fontSize: '16px', marginBottom: '16px', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <MessageSquare size={16} /> Notizen &amp; Verlauf
                </h3>
                
                <div style={{ background: 'rgba(15, 23, 42, 0.4)', borderRadius: '8px', padding: '16px', maxHeight: '300px', overflowY: 'auto', marginBottom: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {selectedLead.interactions && selectedLead.interactions.length > 0 ? (
                    selectedLead.interactions.map(interaction => (
                      <div key={interaction.id} style={{ background: 'var(--bg-panel)', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                          {new Date(interaction.date).toLocaleString('de-DE')}
                        </div>
                        <div style={{ fontSize: '13px', lineHeight: '1.4' }}>{interaction.notes}</div>
                      </div>
                    ))
                  ) : (
                    <div style={{ textAlign: 'center', color: 'var(--text-secondary)', fontSize: '13px', padding: '20px 0' }}>Keine Notizen vorhanden.</div>
                  )}
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <textarea 
                    className="form-control" 
                    placeholder="Neue Notiz hinzufügen..." 
                    value={newNote}
                    onChange={e => setNewNote(e.target.value)}
                    style={{ flex: 1, minHeight: '60px', resize: 'vertical' }}
                  />
                  <button className="btn btn-secondary" onClick={handleAddNote} disabled={!newNote.trim()}>
                    <Plus size={16} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {isBulkEditModalOpen && createPortal(
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(8px)',
          display: 'flex', justifyContent: 'center', alignItems: 'flex-start',
          paddingTop: '80px', paddingBottom: '80px', overflowY: 'auto', zIndex: 100000
        }}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: '500px', position: 'relative' }}>
            <button 
              onClick={() => setIsBulkEditModalOpen(false)}
              style={{ position: 'absolute', right: '20px', top: '20px', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}
            >
              <X size={20} />
            </button>
            <h2 style={{ marginBottom: '16px' }}>Sammelbearbeitung ({selectedLeadIds.length} Leads)</h2>
            <p className="page-subtitle" style={{ marginBottom: '24px' }}>Wählen Sie die Werte aus, die Sie für alle markierten Leads gesammelt anwenden möchten. Unveränderte Felder bleiben unberührt.</p>

            <form onSubmit={handleBulkUpdateLeads}>
              <div className="form-group">
                <label>Neuer Status (Status)</label>
                <select 
                  className="form-control" 
                  value={bulkLeadStatus} 
                  onChange={e => setBulkLeadStatus(e.target.value)}
                >
                  <option value="">-- Keine Änderung --</option>
                  <option value="Neu">Neu</option>
                  <option value="In Kontakt">In Kontakt</option>
                  <option value="Angebot gesendet">Angebot gesendet</option>
                  <option value="Verhandlung">Verhandlung</option>
                  <option value="Qualifiziert">Qualifiziert</option>
                  <option value="Verloren">Verloren</option>
                </select>
              </div>

              <div className="form-group">
                <label>Neue Quelle (Quelle)</label>
                <select 
                  className="form-control" 
                  value={bulkPlatform} 
                  onChange={e => setBulkPlatform(e.target.value)}
                >
                  <option value="">-- Keine Änderung --</option>
                  <option value="Google">Google</option>
                  <option value="Facebook">Facebook</option>
                  <option value="Instagram">Instagram</option>
                  <option value="TikTok">TikTok</option>
                  <option value="Linkedin">Linkedin</option>
                  <option value="Kontaktformular">Kontaktformular</option>
                  <option value="Telefon">Telefon</option>
                </select>
              </div>

              <div className="form-group">
                <label>Neuer Kontakt-Status (Kontakt-Status)</label>
                <select 
                  className="form-control" 
                  value={bulkContactStatus} 
                  onChange={e => setBulkContactStatus(e.target.value)}
                >
                  <option value="">-- Keine Änderung --</option>
                  <option value="Noch nicht kontaktiert">Noch nicht kontaktiert</option>
                  <option value="nicht erreicht">nicht erreicht</option>
                  <option value="Urlaub">Urlaub</option>
                  <option value="keine Zeit">keine Zeit</option>
                  <option value="kein interesse">kein interesse</option>
                  <option value="recall">recall</option>
                </select>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '28px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsBulkEditModalOpen(false)}>Abbrechen</button>
                <button type="submit" className="btn btn-primary" disabled={savingDetails}>
                  {savingDetails ? 'Wird angewendet...' : 'Änderungen anwenden'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default Leads;
