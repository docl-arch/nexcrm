import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import Papa from 'papaparse';
import { Plus, Search, Mail, Phone, X, Trash2, CheckCircle, UserCheck, Upload, ArrowUp, ArrowDown, MessageSquare, Calendar, Edit3 } from 'lucide-react';
import { useTableSort } from '../hooks/useTableSort';

interface Interaction {
  id: string;
  type: string;
  notes: string | null;
  date: string;
}

interface Customer {
  id: string;
  type: string;
  company_name: string;
  contact_person: string;
  email: string;
  phone: string;
  address: string;
  createdAt: string;
  lead_status?: string | null;
  reminder_date?: string | null;
  platform?: string | null;
  form_name?: string | null;
  interactions?: Interaction[];
}

const Leads = () => {
  const [leads, setLeads] = useState<Customer[]>([]);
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
  const [zip, setZip] = useState('');
  const [city, setCity] = useState('');
  const [salutation, setSalutation] = useState('');
  const [customerNumber, setCustomerNumber] = useState('');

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
  const [editZip, setEditZip] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editFormName, setEditFormName] = useState('');

  // New Lead Contact details states
  const [contactDate, setContactDate] = useState('');
  const [contactStatus, setContactStatus] = useState('');
  const [whatsappSent, setWhatsappSent] = useState(false);
  const [platform, setPlatform] = useState('');
  const [editPlatform, setEditPlatform] = useState('');

  // Bulk Edit States
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [isBulkEditModalOpen, setIsBulkEditModalOpen] = useState(false);
  const [bulkLeadStatus, setBulkLeadStatus] = useState('');
  const [bulkPlatform, setBulkPlatform] = useState('');
  const [bulkContactStatus, setBulkContactStatus] = useState('');

  useEffect(() => {
    fetchLeads();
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
  }, []);

  const fetchLeads = async () => {
    try {
      const response = await axios.get('http://localhost:3001/api/customers');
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
    setZip('');
    setCity('');
    setSalutation('');
    setCustomerNumber('');
    setPlatform('');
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
      await axios.post('http://localhost:3001/api/customers/bulk-update', {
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
      await axios.post('http://localhost:3001/api/customers/bulk-delete', {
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
        platform: platform || undefined,
        type: 'lead' // Always create as lead on this page
      });
      setIsModalOpen(false);
      resetForm();
      fetchLeads();
    } catch (error) {
      console.error('Error creating lead', error);
      alert('Fehler beim Erstellen des Leads.');
    }
  };

  const handleDeleteLead = async (id: string) => {
    if (!confirm('Möchten Sie diesen Lead wirklich löschen? Alle verknüpften Notizen und Kanban-Karten werden gelöscht.')) {
      return;
    }
    try {
      await axios.delete(`http://localhost:3001/api/customers/${id}`);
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
      await axios.put(`http://localhost:3001/api/customers/${id}`, {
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
      const response = await axios.get(`http://localhost:3001/api/customers/${lead.id}`);
      const data = response.data;
      setSelectedLead(data);
      setLeadStatus(data.lead_status || 'Neu');
      setReminderDate(data.reminder_date ? data.reminder_date.substring(0, 16) : '');
      setContactDate(data.contact_date ? data.contact_date.split('T')[0] : '');
      setContactStatus(data.contact_status || 'Noch nicht kontaktiert');
      setWhatsappSent(Boolean(data.whatsapp_sent));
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
      setEditZip(data.zip || '');
      setEditCity(data.city || '');
      setEditFormName(data.form_name || '');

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
        reminder_date: reminderDate || null,
        contact_date: contactDate || null,
        contact_status: contactStatus,
        whatsapp_sent: whatsappSent,
        platform: editPlatform || null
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
        updatePayload.zip = editZip || null;
        updatePayload.city = editCity || null;
        updatePayload.form_name = editFormName || null;
      }

      await axios.put(`http://localhost:3001/api/customers/${selectedLead.id}`, updatePayload);
      setIsDetailModalOpen(false);
      fetchLeads();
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
      await axios.post(`http://localhost:3001/api/interactions`, {
        customer_id: selectedLead.id,
        type: 'comment',
        notes: newNote
      });
      setNewNote('');
      // Refresh lead details to show new note
      const response = await axios.get(`http://localhost:3001/api/customers/${selectedLead.id}`);
      setSelectedLead(response.data);
    } catch (error) {
      console.error('Error adding note', error);
      alert('Fehler beim Hinzufügen der Notiz.');
    }
  };

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        try {
          const leadsToImport = results.data.map((row: any) => {
            const getVal = (keys: string[]) => {
              for (const k of keys) {
                if (row[k] !== undefined && row[k] !== null) {
                  return String(row[k]).trim();
                }
              }
              return undefined;
            };

            const rawName = getVal(['Name', 'name']) || 'Unbekannt';
            const nameParts = rawName.split(/\s+/);
            const first_name = nameParts[0] || '';
            const last_name = nameParts.slice(1).join(' ') || '';

            const kanal = getVal(['Kanal', 'kanal']);
            const eigentuemer = getVal(['Eigentümer', 'eigentümer', 'Eigentuemer', 'eigentuemer']);
            const labels = getVal(['Labels', 'labels']);
            const secPhone = getVal(['Sekundäre Telefonnummer', 'sekundäre telefonnummer', 'Sekundaere Telefonnummer', 'sekundaere telefonnummer']);
            const whatsapp = getVal(['WhatsApp-Nummer', 'whatsapp-nummer', 'WhatsApp Nummer', 'whatsapp nummer']);

            let extraInfo = [];
            if (kanal) extraInfo.push(`Kanal: ${kanal}`);
            if (eigentuemer) extraInfo.push(`Eigentümer: ${eigentuemer}`);
            if (labels) extraInfo.push(`Labels: ${labels}`);
            if (secPhone) extraInfo.push(`Sekundäre Tel: ${secPhone}`);
            if (whatsapp) extraInfo.push(`WhatsApp: ${whatsapp}`);
            const address = extraInfo.join('\n') || undefined;

            const rawErstellt = getVal(['Erstellt', 'erstellt']);
            let parsedDate = undefined;
            if (rawErstellt) {
              const d = new Date(rawErstellt);
              if (!isNaN(d.getTime())) {
                parsedDate = d.toISOString();
              }
            }

            return {
              type: 'lead',
              contact_person: rawName,
              first_name: first_name || undefined,
              last_name: last_name || undefined,
              email: getVal(['E-Mail', 'e-mail', 'Email', 'email']) || undefined,
              phone: getVal(['Telefonnummer', 'telefonnummer', 'Telefon', 'telefon', 'Phone', 'phone']) || undefined,
              address: address,
              platform: getVal(['Quelle', 'quelle', 'Source', 'source']) || undefined,
              form_name: getVal(['Formular', 'formular', 'Form', 'form']) || undefined,
              lead_status: getVal(['Phase', 'phase', 'Status', 'status']) || undefined,
              createdAt: parsedDate
            };
          });

          const response = await axios.post('http://localhost:3001/api/customers/import', leadsToImport);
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

  // Filter leads based on search query
  const filteredLeads = leads.filter(lead => {
    const query = searchQuery.toLowerCase();
    return (
      (lead.company_name && lead.company_name.toLowerCase().includes(query)) ||
      (lead.contact_person && lead.contact_person.toLowerCase().includes(query)) ||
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
        <h1>Leads (Interessenten)</h1>
        <div style={{ display: 'flex', gap: '12px' }}>
          <input 
            type="file" 
            accept=".csv" 
            ref={fileInputRef} 
            onChange={handleFileChange} 
            style={{ display: 'none' }} 
          />
          <button 
            className="btn btn-secondary" 
            onClick={handleImportClick}
            disabled={isImporting}
          >
            <Upload size={16} /> {isImporting ? 'Importiere...' : 'CSV Importieren'}
          </button>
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
                <tr><td colSpan={9} style={{ textAlign: 'center' }}>Lade Leads...</td></tr>
              ) : sortedData.length === 0 ? (
                <tr><td colSpan={9} style={{ textAlign: 'center' }}>Keine Leads gefunden.</td></tr>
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
                      {lead.salutation && `${lead.salutation} `}
                      {lead.contact_person}
                    </td>
                    <td>
                      {lead.form_name ? (
                        <span style={{ fontSize: '13px' }}>{lead.form_name}</span>
                      ) : (
                        <span style={{ color: 'var(--text-secondary)', fontStyle: 'italic', fontSize: '12px' }}>ohne</span>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '12px', color: 'var(--text-secondary)', alignItems: 'center' }}>
                        {lead.email && (
                          <a href={`mailto:${lead.email}`} style={{ color: 'inherit' }} title={lead.email}>
                            <Mail size={16} />
                          </a>
                        )}
                        {lead.phone && (
                          <a href={`tel:${lead.phone}`} style={{ color: 'inherit' }} title={lead.phone}>
                            <Phone size={16} />
                          </a>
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
              <div className="form-group">
                <label>Quelle (Plattform)</label>
                <select className="form-control" value={platform} onChange={e => setPlatform(e.target.value)}>
                  <option value="">-- Quelle wählen --</option>
                  <option value="Google">Google</option>
                  <option value="Facebook">Facebook</option>
                  <option value="Instagram">Instagram</option>
                  <option value="TikTok">TikTok</option>
                  <option value="Linkedin">Linkedin</option>
                </select>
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
                    onChange={e => setLeadStatus(e.target.value)}
                  >
                    <option value="Neu">Neu</option>
                    <option value="In Kontakt">In Kontakt</option>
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
                  </select>
                </div>

                {!isAdmin && selectedLead.form_name && (
                  <div className="form-group">
                    <label>Formular</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      value={selectedLead.form_name} 
                      disabled 
                      style={{ background: 'rgba(255,255,255,0.05)', color: 'var(--text-secondary)' }}
                    />
                  </div>
                )}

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

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '12px' }}>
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
                      onChange={e => setContactStatus(e.target.value)}
                    >
                      <option value="Noch nicht kontaktiert">Noch nicht kontaktiert</option>
                      <option value="nicht erreicht">nicht erreicht</option>
                      <option value="Urlaub">Urlaub</option>
                      <option value="keine Zeit">keine Zeit</option>
                      <option value="kein interesse">kein interesse</option>
                      <option value="recall">recall</option>
                    </select>
                  </div>

                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', marginTop: '12px' }}>
                    <input 
                      type="checkbox" 
                      checked={whatsappSent} 
                      onChange={e => setWhatsappSent(e.target.checked)}
                      style={{ cursor: 'pointer' }}
                    />
                    WhatsApp Nachricht gesendet
                  </label>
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
