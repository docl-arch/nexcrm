import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import {
  FileText, Check, RotateCcw, Eye, History, Sparkles,
  Search, Save, AlertTriangle, Layers, Printer, Clock, User,
  ChevronDown, X, Copy, RefreshCw, FileCheck
} from 'lucide-react';

export interface ContractModuleVersion {
  id: string;
  version: number;
  content: string;
  changed_by?: string | null;
  comment?: string | null;
  createdAt: string;
}

export interface ContractModule {
  id: string;
  code: string;
  title: string;
  contract_type: string;
  section: string;
  content: string;
  default_content: string;
  is_active: boolean;
  sort_order: number;
  version: number;
  updated_by?: string | null;
  createdAt: string;
  updatedAt: string;
  versions?: ContractModuleVersion[];
  _count?: { versions: number };
}

// Sample placeholder data for realistic preview
export const SAMPLE_PLACEHOLDER_DATA = {
  kunde: {
    vorname: 'Sabine',
    nachname: 'Musterfrau',
    firma: 'Aesthetik Lounge GmbH',
    strasse: 'Königsallee 42',
    plz: '40212',
    ort: 'Düsseldorf',
    land: 'Deutschland',
    email: 'sabine@aesthetik-lounge.de',
    telefon: '0211 / 1234567',
    geburtsdatum: '14.05.1985',
    kundennummer: 'KD-10492'
  },
  geraet: {
    bezeichnung: '4W Zeus Diodenlaser 2026',
    modell: 'Zeus-Pro-V4',
    menge: '1',
    zustand: 'Neu / unbenutzt',
    garantie: '2 Jahre Gerätegarantie (DOC Laser GmbH)'
  },
  vertrag: {
    nummer: 'VTR-2026-9042',
    datum: new Date().toLocaleDateString('de-DE'),
    gesamtbetrag: '17.850,00 €',
    mwst_satz: '19',
    anzahlung: '3.570,00 €',
    anzahlung_faellig: 'sofort nach Vertragsschluss',
    restbetrag: '14.280,00 €',
    ratenanzahl: '12',
    ratenbetrag: '1.190,00 €',
    erste_rate: '01. des Folgemonats',
    abschlussrate: '1.190,00 €'
  },
  buerge: {
    vorname: 'Michael',
    nachname: 'Musterfrau',
    adresse: 'Königsallee 42, 40212 Düsseldorf',
    geburtsdatum: '22.09.1982',
    telefon: '0171 / 9876543',
    email: 'michael.musterfrau@web.de'
  },
  firma: {
    name: 'DOC Laser GmbH',
    adresse: 'Auf dem Sand 34, 40721 Hilden',
    iban: 'DE31 3004 0000 0106 7180 00',
    bic: 'COBADEFFXXX',
    email: 'info@doclaser.de'
  }
};

export const AVAILABLE_PLACEHOLDERS = [
  {
    category: 'Kundendaten',
    items: [
      { key: '{{kunde.vorname}}', label: 'Vorname', example: 'Sabine' },
      { key: '{{kunde.nachname}}', label: 'Nachname', example: 'Musterfrau' },
      { key: '{{kunde.firma}}', label: 'Firma / Unternehmen', example: 'Aesthetik Lounge GmbH' },
      { key: '{{kunde.strasse}}', label: 'Straße & Hausnr.', example: 'Königsallee 42' },
      { key: '{{kunde.plz}}', label: 'Postleitzahl', example: '40212' },
      { key: '{{kunde.ort}}', label: 'Ort / Stadt', example: 'Düsseldorf' },
      { key: '{{kunde.land}}', label: 'Land', example: 'Deutschland' },
      { key: '{{kunde.email}}', label: 'E-Mail-Adresse', example: 'sabine@aesthetik-lounge.de' },
      { key: '{{kunde.telefon}}', label: 'Telefonnummer', example: '0211 / 1234567' },
      { key: '{{kunde.geburtsdatum}}', label: 'Geburtsdatum', example: '14.05.1985' },
      { key: '{{kunde.kundennummer}}', label: 'Kundennummer', example: 'KD-10492' }
    ]
  },
  {
    category: 'Gerätedaten',
    items: [
      { key: '{{geraet.bezeichnung}}', label: 'Gerätebezeichnung / Name', example: '4W Zeus Diodenlaser 2026' },
      { key: '{{geraet.modell}}', label: 'Modell', example: 'Zeus-Pro-V4' },
      { key: '{{geraet.menge}}', label: 'Menge / Anzahl', example: '1' },
      { key: '{{geraet.zustand}}', label: 'Gerätezustand', example: 'Neu / unbenutzt' },
      { key: '{{geraet.garantie}}', label: 'Garantiedauer / Text', example: '2 Jahre Gerätegarantie' }
    ]
  },
  {
    category: 'Vertrags- und Zahlungsdaten',
    items: [
      { key: '{{vertrag.nummer}}', label: 'Vertragsnummer', example: 'VTR-2026-9042' },
      { key: '{{vertrag.datum}}', label: 'Vertragsdatum', example: '16.10.2026' },
      { key: '{{vertrag.gesamtbetrag}}', label: 'Gesamtbetrag brutto', example: '17.850,00 €' },
      { key: '{{vertrag.mwst_satz}}', label: 'MwSt.-Satz (%)', example: '19' },
      { key: '{{vertrag.anzahlung}}', label: 'Anzahlungsbetrag brutto', example: '3.570,00 €' },
      { key: '{{vertrag.anzahlung_faellig}}', label: 'Fälligkeit der Anzahlung', example: 'sofort nach Vertragsschluss' },
      { key: '{{vertrag.restbetrag}}', label: 'Restbetrag brutto', example: '14.280,00 €' },
      { key: '{{vertrag.ratenanzahl}}', label: 'Laufzeit / Ratenanzahl', example: '12' },
      { key: '{{vertrag.ratenbetrag}}', label: 'Monatliche Rate brutto', example: '1.190,00 €' },
      { key: '{{vertrag.erste_rate}}', label: 'Fälligkeit 1. Rate', example: '01. des Folgemonats' },
      { key: '{{vertrag.abschlussrate}}', label: 'Abschlussrate', example: '1.190,00 €' }
    ]
  },
  {
    category: 'Bürgschaftsdaten',
    items: [
      { key: '{{buerge.vorname}}', label: 'Vorname Bürge', example: 'Michael' },
      { key: '{{buerge.nachname}}', label: 'Nachname Bürge', example: 'Musterfrau' },
      { key: '{{buerge.adresse}}', label: 'Anschrift Bürge', example: 'Königsallee 42, 40212 Düsseldorf' },
      { key: '{{buerge.geburtsdatum}}', label: 'Geburtsdatum Bürge', example: '22.09.1982' },
      { key: '{{buerge.telefon}}', label: 'Telefon Bürge', example: '0171 / 9876543' },
      { key: '{{buerge.email}}', label: 'E-Mail Bürge', example: 'michael.musterfrau@web.de' }
    ]
  },
  {
    category: 'Unternehmensdaten (DOC Laser)',
    items: [
      { key: '{{firma.name}}', label: 'Unternehmensname', example: 'DOC Laser GmbH' },
      { key: '{{firma.adresse}}', label: 'Anschrift', example: 'Auf dem Sand 34, 40721 Hilden' },
      { key: '{{firma.iban}}', label: 'IBAN', example: 'DE31 3004 0000 0106 7180 00' },
      { key: '{{firma.bic}}', label: 'BIC', example: 'COBADEFFXXX' },
      { key: '{{firma.email}}', label: 'E-Mail', example: 'info@doclaser.de' }
    ]
  }
];

export const replacePlaceholdersWithSampleData = (text: string): string => {
  let result = text;
  for (const cat of AVAILABLE_PLACEHOLDERS) {
    for (const item of cat.items) {
      const regex = new RegExp(item.key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
      result = result.replace(regex, item.example);
    }
  }
  return result;
};

export const ContractTemplateModulesManager: React.FC = () => {
  const [modules, setModules] = useState<ContractModule[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(null);
  const [selectedModule, setSelectedModule] = useState<ContractModule | null>(null);

  // Editor states
  const [editedContent, setEditedContent] = useState('');
  const [editedTitle, setEditedTitle] = useState('');
  const [editorTab, setEditorTab] = useState<'edit' | 'preview'>('edit');
  const [saveComment, setSaveComment] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Filter & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSectionFilter, setSelectedSectionFilter] = useState<string>('all');

  // Modals & Popovers
  const [showPlaceholderMenu, setShowPlaceholderMenu] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showFullContractPreview, setShowFullContractPreview] = useState(false);
  const [fullPreviewLoading, setFullPreviewLoading] = useState(false);
  const [fullPreviewData, setFullPreviewData] = useState<any>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Fetch all modules
  const loadModules = async (selectId?: string) => {
    try {
      setLoading(true);
      const res = await axios.get('/api/contract-modules?contract_type=Ratenkaufvertrag');
      setModules(res.data);

      const targetId = selectId || selectedModuleId || (res.data[0]?.id ?? null);
      if (targetId) {
        loadModuleDetails(targetId);
      }
    } catch (err) {
      console.error('Error fetching modules:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadModuleDetails = async (id: string) => {
    try {
      setSelectedModuleId(id);
      const res = await axios.get(`/api/contract-modules/${id}`);
      setSelectedModule(res.data);
      setEditedContent(res.data.content);
      setEditedTitle(res.data.title);
      setSaveComment('');
      setSaveSuccess(false);
    } catch (err) {
      console.error('Error fetching module details:', err);
    }
  };

  useEffect(() => {
    loadModules();
  }, []);

  const handleSave = async () => {
    if (!selectedModule) return;
    try {
      setSaving(true);
      const res = await axios.put(`/api/contract-modules/${selectedModule.id}`, {
        title: editedTitle,
        content: editedContent,
        comment: saveComment.trim() || undefined
      });
      setSelectedModule(res.data);
      setSaveComment('');
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);

      // Update in modules list
      setModules(prev => prev.map(m => m.id === res.data.id ? { ...m, ...res.data } : m));
    } catch (err) {
      console.error('Error saving module:', err);
      alert('Fehler beim Speichern des Bausteins');
    } finally {
      setSaving(false);
    }
  };

  const handleResetToDefault = async () => {
    if (!selectedModule) return;
    if (!confirm('Möchten Sie diesen Baustein wirklich auf den ursprünglichen Standardtext zurücksetzen? Eine neue Version wird dabei automatisch angelegt.')) {
      return;
    }
    try {
      setSaving(true);
      const res = await axios.post(`/api/contract-modules/${selectedModule.id}/reset`);
      setSelectedModule(res.data);
      setEditedContent(res.data.content);
      setEditedTitle(res.data.title);
      setSaveComment('');
      alert('Der Baustein wurde erfolgreich auf den Standardtext zurückgesetzt.');
      setModules(prev => prev.map(m => m.id === res.data.id ? { ...m, ...res.data } : m));
    } catch (err) {
      console.error('Error resetting module:', err);
      alert('Fehler beim Zurücksetzen des Bausteins');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async () => {
    if (!selectedModule) return;
    try {
      const res = await axios.post(`/api/contract-modules/${selectedModule.id}/toggle`);
      setSelectedModule(prev => prev ? { ...prev, is_active: res.data.is_active } : null);
      setModules(prev => prev.map(m => m.id === res.data.id ? { ...m, is_active: res.data.is_active } : m));
    } catch (err) {
      console.error('Error toggling active state:', err);
    }
  };

  const insertPlaceholder = (placeholderKey: string) => {
    if (!textareaRef.current) {
      setEditedContent(prev => prev + ' ' + placeholderKey);
      setShowPlaceholderMenu(false);
      return;
    }
    const el = textareaRef.current;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const before = editedContent.substring(0, start);
    const after = editedContent.substring(end);
    const updated = before + placeholderKey + after;
    setEditedContent(updated);
    setShowPlaceholderMenu(false);

    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + placeholderKey.length, start + placeholderKey.length);
    }, 50);
  };

  const handleOpenFullPreview = async () => {
    try {
      setShowFullContractPreview(true);
      setFullPreviewLoading(true);
      const res = await axios.post('/api/contract-modules/preview', {
        contract_type: 'Ratenkaufvertrag',
        placeholder_data: SAMPLE_PLACEHOLDER_DATA
      });
      setFullPreviewData(res.data);
    } catch (err) {
      console.error('Error fetching full preview:', err);
      alert('Fehler beim Laden der Vertragsvorschau');
    } finally {
      setFullPreviewLoading(false);
    }
  };

  // Group modules by section
  const sectionsList = Array.from(new Set(modules.map(m => m.section))).sort();

  const filteredModules = modules.filter(m => {
    if (selectedSectionFilter !== 'all' && m.section !== selectedSectionFilter) return false;
    if (searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase();
      return (
        m.title.toLowerCase().includes(q) ||
        m.id.toLowerCase().includes(q) ||
        m.content.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const isDirty = selectedModule ? (editedContent !== selectedModule.content || editedTitle !== selectedModule.title) : false;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Top Banner / Actions */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        background: 'var(--bg-secondary)', padding: '16px 20px', borderRadius: '8px',
        border: '1px solid var(--border-color)', flexWrap: 'wrap', gap: '12px'
      }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Layers size={20} color="var(--accent-primary)" />
            Vertragstextbausteine (Ratenkauf &amp; Kaufvertrag)
          </h3>
          <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--text-secondary)' }}>
            Alle Fließtexte, Klauseln, Belehrungen und AGB sind hier zentral verwaltbar und versioniert. Änderungen fließen ohne Codeanpassung direkt in neue Verträge ein.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleOpenFullPreview}
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <Eye size={16} />
            Gesamte Vertragsvorschau (Beispieldaten)
          </button>
        </div>
      </div>

      {/* Main Split Layout */}
      <div style={{ display: 'grid', gridTemplateColumns: '340px 1fr', gap: '16px', minHeight: '680px' }}>
        {/* LEFT COLUMN: MODULE LIST */}
        <div style={{
          background: 'var(--bg-secondary)',
          border: '1px solid var(--border-color)',
          borderRadius: '8px',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}>
          {/* Search & Filter Header */}
          <div style={{ padding: '12px', borderBottom: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ position: 'relative' }}>
              <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
              <input
                type="text"
                placeholder="Baustein suchen..."
                className="form-control"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                style={{ paddingLeft: '32px', fontSize: '12px', height: '32px' }}
              />
            </div>

            <select
              className="form-control"
              value={selectedSectionFilter}
              onChange={e => setSelectedSectionFilter(e.target.value)}
              style={{ fontSize: '12px', height: '32px' }}
            >
              <option value="all">Alle Vertragsabschnitte ({modules.length})</option>
              {sectionsList.map(s => {
                const count = modules.filter(m => m.section === s).length;
                return (
                  <option key={s} value={s}>{s} ({count})</option>
                );
              })}
            </select>
          </div>

          {/* Module List Body */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '6px' }}>
            {loading ? (
              <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '13px' }}>
                <RefreshCw size={18} className="animate-spin" style={{ margin: '0 auto 8px auto', display: 'block' }} />
                Bausteine werden geladen...
              </div>
            ) : filteredModules.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '13px' }}>
                Keine Bausteine gefunden.
              </div>
            ) : (
              sectionsList.map(sec => {
                const secModules = filteredModules.filter(m => m.section === sec);
                if (secModules.length === 0) return null;
                return (
                  <div key={sec} style={{ marginBottom: '12px' }}>
                    <div style={{
                      padding: '4px 8px',
                      fontSize: '11px',
                      fontWeight: 700,
                      color: 'var(--text-secondary)',
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center'
                    }}>
                      <span>{sec}</span>
                      <span style={{ fontSize: '10px', background: 'var(--bg-primary)', padding: '1px 6px', borderRadius: '10px' }}>
                        {secModules.length}
                      </span>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', marginTop: '4px' }}>
                      {secModules.map(m => {
                        const isSelected = selectedModuleId === m.id;
                        return (
                          <div
                            key={m.id}
                            onClick={() => loadModuleDetails(m.id)}
                            style={{
                              padding: '8px 10px',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              background: isSelected ? 'var(--accent-primary)' : 'transparent',
                              color: isSelected ? '#fff' : 'var(--text-primary)',
                              display: 'flex',
                              alignItems: 'flex-start',
                              justifyContent: 'space-between',
                              gap: '8px',
                              transition: 'all 0.15s ease'
                            }}
                          >
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{
                                fontSize: '12.5px',
                                fontWeight: isSelected ? 600 : 500,
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis'
                              }}>
                                {m.title}
                              </div>
                              <div style={{
                                fontSize: '10.5px',
                                opacity: isSelected ? 0.9 : 0.6,
                                marginTop: '2px',
                                fontFamily: 'monospace'
                              }}>
                                #{m.id}
                              </div>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                              {!m.is_active && (
                                <span style={{
                                  fontSize: '9.5px',
                                  padding: '1px 4px',
                                  borderRadius: '3px',
                                  background: isSelected ? 'rgba(0,0,0,0.2)' : 'var(--danger-bg, #fee2e2)',
                                  color: isSelected ? '#fff' : 'var(--danger-color, #dc2626)',
                                  fontWeight: 600
                                }}>
                                  Inaktiv
                                </span>
                              )}
                              <span style={{
                                fontSize: '10px',
                                padding: '1px 5px',
                                borderRadius: '3px',
                                background: isSelected ? 'rgba(255,255,255,0.25)' : 'var(--bg-primary)',
                                fontWeight: 600
                              }}>
                                v{m.version}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: EDITOR & PREVIEW */}
        <div style={{
          background: 'var(--bg-secondary)',
          border: '1px solid var(--border-color)',
          borderRadius: '8px',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}>
          {selectedModule ? (
            <>
              {/* Header Bar */}
              <div style={{
                padding: '14px 18px',
                borderBottom: '1px solid var(--border-color)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '12px'
              }}>
                <div style={{ flex: 1, minWidth: '220px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                    <span style={{
                      fontSize: '11px',
                      fontWeight: 600,
                      background: 'rgba(59, 130, 246, 0.1)',
                      color: 'var(--accent-primary)',
                      padding: '2px 8px',
                      borderRadius: '4px'
                    }}>
                      {selectedModule.section}
                    </span>
                    <span style={{ fontSize: '11px', color: 'var(--text-secondary)', fontFamily: 'monospace' }}>
                      ID: {selectedModule.id}
                    </span>
                    <span style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      background: 'var(--bg-primary)',
                      padding: '2px 6px',
                      borderRadius: '4px',
                      border: '1px solid var(--border-color)'
                    }}>
                      Version {selectedModule.version}
                    </span>
                  </div>

                  <input
                    type="text"
                    value={editedTitle}
                    onChange={e => setEditedTitle(e.target.value)}
                    className="form-control"
                    style={{ fontSize: '15px', fontWeight: 600, height: '34px', maxWidth: '450px' }}
                    placeholder="Titel des Bausteins"
                  />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  {/* Active / Inactive switch */}
                  <button
                    type="button"
                    onClick={handleToggleActive}
                    className={`btn ${selectedModule.is_active ? 'btn-outline-success' : 'btn-outline-secondary'}`}
                    style={{
                      fontSize: '12px',
                      padding: '5px 12px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      borderColor: selectedModule.is_active ? '#10b981' : 'var(--border-color)',
                      color: selectedModule.is_active ? '#10b981' : 'var(--text-secondary)'
                    }}
                  >
                    <span style={{
                      width: '8px', height: '8px', borderRadius: '50%',
                      background: selectedModule.is_active ? '#10b981' : '#9ca3af',
                      display: 'inline-block'
                    }} />
                    {selectedModule.is_active ? 'Aktiviert' : 'Inaktiv'}
                  </button>

                  {/* Versions history button */}
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setShowHistoryModal(true)}
                    style={{ fontSize: '12px', padding: '5px 12px', display: 'flex', alignItems: 'center', gap: '6px' }}
                  >
                    <History size={14} />
                    Historie ({selectedModule.versions?.length || 1})
                  </button>
                </div>
              </div>

              {/* Toolbar & Tabs Bar */}
              <div style={{
                padding: '8px 18px',
                borderBottom: '1px solid var(--border-color)',
                background: 'var(--bg-primary)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '8px'
              }}>
                {/* Editor / Preview Tabs */}
                <div style={{ display: 'flex', gap: '4px' }}>
                  <button
                    type="button"
                    onClick={() => setEditorTab('edit')}
                    className={`btn ${editorTab === 'edit' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ fontSize: '12px', padding: '4px 12px', display: 'flex', alignItems: 'center', gap: '5px' }}
                  >
                    <FileText size={13} />
                    Textbaustein bearbeiten
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorTab('preview')}
                    className={`btn ${editorTab === 'preview' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ fontSize: '12px', padding: '4px 12px', display: 'flex', alignItems: 'center', gap: '5px' }}
                  >
                    <Eye size={13} />
                    Live-Vorschau (Beispieldaten)
                  </button>
                </div>

                {/* Placeholder Selector Dropdown */}
                <div style={{ position: 'relative' }}>
                  <button
                    type="button"
                    onClick={() => setShowPlaceholderMenu(!showPlaceholderMenu)}
                    className="btn btn-secondary"
                    style={{ fontSize: '12px', padding: '4px 12px', display: 'flex', alignItems: 'center', gap: '6px' }}
                  >
                    <Sparkles size={14} color="var(--accent-primary)" />
                    + Platzhalter einfügen
                    <ChevronDown size={13} />
                  </button>

                  {showPlaceholderMenu && (
                    <div style={{
                      position: 'absolute',
                      right: 0,
                      top: '100%',
                      marginTop: '4px',
                      background: 'var(--bg-secondary)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '8px',
                      boxShadow: '0 8px 24px rgba(0,0,0,0.25)',
                      width: '320px',
                      maxHeight: '380px',
                      overflowY: 'auto',
                      zIndex: 100,
                      padding: '8px'
                    }}>
                      <div style={{
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                        padding: '4px 8px', borderBottom: '1px solid var(--border-color)', marginBottom: '6px'
                      }}>
                        <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-secondary)' }}>
                          CRM-PLATZHALTER AUSWÄHLEN
                        </span>
                        <X size={14} style={{ cursor: 'pointer' }} onClick={() => setShowPlaceholderMenu(false)} />
                      </div>

                      {AVAILABLE_PLACEHOLDERS.map(cat => (
                        <div key={cat.category} style={{ marginBottom: '8px' }}>
                          <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--accent-primary)', padding: '2px 6px' }}>
                            {cat.category}
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                            {cat.items.map(item => (
                              <button
                                key={item.key}
                                type="button"
                                onClick={() => insertPlaceholder(item.key)}
                                style={{
                                  background: 'transparent',
                                  border: 'none',
                                  textAlign: 'left',
                                  padding: '4px 8px',
                                  borderRadius: '4px',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  fontSize: '11.5px',
                                  color: 'var(--text-primary)'
                                }}
                                onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-primary)'}
                                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                              >
                                <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{item.key}</span>
                                <span style={{ fontSize: '10.5px', color: 'var(--text-secondary)' }}>{item.label}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Main Content Area */}
              <div style={{ flex: 1, padding: '16px 18px', overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
                {editorTab === 'edit' ? (
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                        Textinhalt (Verwenden Sie Platzhalter wie <code style={{ color: 'var(--accent-primary)' }}>{'{{kunde.nachname}}'}</code> oder <code style={{ color: 'var(--accent-primary)' }}>{'{{vertrag.gesamtbetrag}}'}</code>)
                      </label>
                      <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                        {editedContent.length} Zeichen
                      </span>
                    </div>

                    <textarea
                      ref={textareaRef}
                      value={editedContent}
                      onChange={e => setEditedContent(e.target.value)}
                      className="form-control"
                      style={{
                        flex: 1,
                        minHeight: '340px',
                        fontFamily: 'monospace',
                        fontSize: '13px',
                        lineHeight: '1.55',
                        padding: '12px',
                        resize: 'vertical'
                      }}
                      placeholder="Geben Sie hier den Vertragstext ein..."
                    />

                    {/* Version Comment Field */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
                      <span style={{ fontSize: '12px', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                        Änderungskommentar (optional):
                      </span>
                      <input
                        type="text"
                        placeholder="z.B. Klausel zur Zahlungsfrist präzisiert"
                        className="form-control"
                        value={saveComment}
                        onChange={e => setSaveComment(e.target.value)}
                        style={{ fontSize: '12px', height: '30px' }}
                      />
                    </div>
                  </div>
                ) : (
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{
                      padding: '8px 12px',
                      background: 'rgba(59, 130, 246, 0.08)',
                      border: '1px solid rgba(59, 130, 246, 0.2)',
                      borderRadius: '6px',
                      fontSize: '12px',
                      color: 'var(--text-secondary)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px'
                    }}>
                      <Sparkles size={16} color="var(--accent-primary)" />
                      <span>Vorschau mit simulierten CRM-Kundendaten (Sabine Musterfrau, 4W Zeus Laser, 17.850,00 €).</span>
                    </div>

                    <div style={{
                      flex: 1,
                      minHeight: '340px',
                      background: '#fff',
                      color: '#000',
                      padding: '18px',
                      borderRadius: '6px',
                      border: '1px solid #d1d5db',
                      fontFamily: "'Inter', Arial, sans-serif",
                      fontSize: '13.5px',
                      lineHeight: '1.6',
                      whiteSpace: 'pre-wrap',
                      overflowY: 'auto'
                    }}>
                      {replacePlaceholdersWithSampleData(editedContent)}
                    </div>
                  </div>
                )}
              </div>

              {/* Bottom Action Footer */}
              <div style={{
                padding: '12px 18px',
                borderTop: '1px solid var(--border-color)',
                background: 'var(--bg-secondary)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '10px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                  <Clock size={14} />
                  <span>
                    Letzte Änderung: {new Date(selectedModule.updatedAt).toLocaleString('de-DE')} durch <strong>{selectedModule.updated_by || 'System'}</strong>
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  {isDirty && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        setEditedContent(selectedModule.content);
                        setEditedTitle(selectedModule.title);
                        setSaveComment('');
                      }}
                      style={{ fontSize: '12.5px', padding: '6px 12px' }}
                    >
                      Änderungen verwerfen
                    </button>
                  )}

                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleResetToDefault}
                    style={{ fontSize: '12.5px', padding: '6px 12px', display: 'flex', alignItems: 'center', gap: '6px' }}
                    title="Setzt diesen Baustein auf den Originaltext aus der DOC-Laser-Vorlage zurück"
                  >
                    <RotateCcw size={14} />
                    Auf Standard zurücksetzen
                  </button>

                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleSave}
                    disabled={saving}
                    style={{
                      fontSize: '12.5px',
                      padding: '6px 18px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontWeight: 600,
                      background: saveSuccess ? '#10b981' : undefined
                    }}
                  >
                    {saveSuccess ? (
                      <>
                        <Check size={16} />
                        Gespeichert &amp; Version erhöht!
                      </>
                    ) : (
                      <>
                        <Save size={16} />
                        {saving ? 'Speichert...' : 'Baustein speichern'}
                      </>
                    )}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)' }}>
              Wählen Sie links einen Textbaustein aus, um ihn zu bearbeiten.
            </div>
          )}
        </div>
      </div>

      {/* VERSION HISTORY MODAL */}
      {showHistoryModal && selectedModule && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000,
          padding: '20px'
        }}>
          <div style={{
            background: 'var(--bg-secondary)',
            border: '1px solid var(--border-color)',
            borderRadius: '10px',
            width: '100%',
            maxWidth: '650px',
            maxHeight: '85vh',
            display: 'flex',
            flexDirection: 'column',
            boxShadow: '0 20px 40px rgba(0,0,0,0.4)',
            overflow: 'hidden'
          }}>
            <div style={{
              padding: '16px 20px',
              borderBottom: '1px solid var(--border-color)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <div>
                <h4 style={{ margin: 0, fontSize: '16px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <History size={18} color="var(--accent-primary)" />
                  Versionshistorie: {selectedModule.title}
                </h4>
                <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '2px', fontFamily: 'monospace' }}>
                  ID: {selectedModule.id} &middot; Aktuelle Version: v{selectedModule.version}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowHistoryModal(false)}
                style={{ padding: '4px 8px' }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {selectedModule.versions && selectedModule.versions.length > 0 ? (
                selectedModule.versions.map((ver, idx) => (
                  <div
                    key={ver.id}
                    style={{
                      background: 'var(--bg-primary)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '8px',
                      padding: '12px 14px'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{
                          fontWeight: 700,
                          fontSize: '12px',
                          background: idx === 0 ? 'var(--accent-primary)' : 'var(--border-color)',
                          color: idx === 0 ? '#fff' : 'var(--text-primary)',
                          padding: '2px 8px',
                          borderRadius: '4px'
                        }}>
                          Version {ver.version} {idx === 0 ? '(Aktuell)' : ''}
                        </span>
                        <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                          {new Date(ver.createdAt).toLocaleString('de-DE')}
                        </span>
                      </div>

                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                        Bearbeiter: <strong>{ver.changed_by || 'System'}</strong>
                      </div>
                    </div>

                    {ver.comment && (
                      <div style={{ fontSize: '12px', fontStyle: 'italic', color: 'var(--text-secondary)', marginBottom: '8px' }}>
                        &bdquo;{ver.comment}&ldquo;
                      </div>
                    )}

                    <div style={{
                      background: 'var(--bg-secondary)',
                      padding: '8px 10px',
                      borderRadius: '4px',
                      fontFamily: 'monospace',
                      fontSize: '11.5px',
                      lineHeight: '1.4',
                      maxHeight: '100px',
                      overflowY: 'auto',
                      whiteSpace: 'pre-wrap',
                      border: '1px solid var(--border-color)'
                    }}>
                      {ver.content}
                    </div>

                    {idx !== 0 && (
                      <div style={{ marginTop: '8px', textAlign: 'right' }}>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => {
                            if (confirm(`Möchten Sie den Textinhalt von Version ${ver.version} in den Editor laden?`)) {
                              setEditedContent(ver.content);
                              setSaveComment(`Wiederhergestellt von Version ${ver.version}`);
                              setShowHistoryModal(false);
                            }
                          }}
                          style={{ fontSize: '11px', padding: '3px 10px' }}
                        >
                          Diese Version in den Editor laden
                        </button>
                      </div>
                    )}
                  </div>
                ))
              ) : (
                <div style={{ textAlign: 'center', padding: '20px', color: 'var(--text-secondary)' }}>
                  Keine vorherigen Versionen gespeichert.
                </div>
              )}
            </div>

            <div style={{ padding: '12px 20px', borderTop: '1px solid var(--border-color)', textAlign: 'right' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowHistoryModal(false)}
              >
                Schließen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FULL CONTRACT PREVIEW MODAL */}
      {showFullContractPreview && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000,
          padding: '20px'
        }}>
          <div style={{
            background: '#fff',
            color: '#000',
            borderRadius: '10px',
            width: '100%',
            maxWidth: '900px',
            height: '90vh',
            display: 'flex',
            flexDirection: 'column',
            boxShadow: '0 25px 50px rgba(0,0,0,0.5)',
            overflow: 'hidden'
          }}>
            {/* Modal Header */}
            <div style={{
              padding: '14px 20px',
              borderBottom: '1px solid #e5e7eb',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              background: '#f9fafb'
            }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#111827' }}>
                  Gesamte Vertragsvorschau (Zusammengesetzt aus allen {modules.length} Bausteinen)
                </h3>
                <span style={{ fontSize: '12px', color: '#6b7280' }}>
                  Simuliert mit den CRM-Beispieldaten von Kunde &bdquo;Sabine Musterfrau&ldquo;
                </span>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => window.print()}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '6px',
                    padding: '6px 12px', background: '#3b82f6', color: '#fff',
                    border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 600
                  }}
                >
                  <Printer size={15} />
                  Drucken / PDF
                </button>
                <button
                  type="button"
                  onClick={() => setShowFullContractPreview(false)}
                  style={{
                    padding: '6px 12px', background: '#e5e7eb', color: '#374151',
                    border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '12px'
                  }}
                >
                  Schließen
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '30px', background: '#fff' }}>
              {fullPreviewLoading ? (
                <div style={{ textAlign: 'center', padding: '50px', color: '#6b7280' }}>
                  <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 12px auto', display: 'block' }} />
                  Vertragsdokument wird generiert...
                </div>
              ) : fullPreviewData ? (
                <div style={{ maxWidth: '800px', margin: '0 auto', fontFamily: "'Inter', Arial, sans-serif", fontSize: '10pt', lineHeight: '1.4' }}>
                  {/* Top Logo & Header */}
                  <div style={{ textAlign: 'right', marginBottom: '20px' }}>
                    <img src="/doclaser_logo_new.png" alt="DOC LASER Logo" style={{ height: '26px' }} />
                  </div>

                  {Object.entries(fullPreviewData.sections || {}).map(([secTitle, secModules]: any) => (
                    <div key={secTitle} style={{ marginBottom: '28px' }}>
                      <div style={{
                        borderBottom: '2px solid #111827',
                        paddingBottom: '4px',
                        marginBottom: '12px',
                        fontSize: '12pt',
                        fontWeight: 700,
                        color: '#111827'
                      }}>
                        {secTitle}
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {secModules.map((m: any) => (
                          <div key={m.id} style={{ marginBottom: '6px' }}>
                            <div style={{ fontSize: '9.5pt', fontWeight: 600, color: '#374151', marginBottom: '2px' }}>
                              {m.title}
                            </div>
                            <div style={{ fontSize: '9.5pt', color: '#1f2937', whiteSpace: 'pre-wrap', lineHeight: '1.45', textAlign: 'justify' }}>
                              {m.rendered_content}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ContractTemplateModulesManager;
