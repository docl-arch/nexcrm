import { useState, useEffect, useCallback } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import Holidays from 'date-holidays';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { 
  CheckCircle2, 
  RotateCcw, 
  XCircle, 
  AlertCircle, 
  Calendar, 
  MapPin, 
  Phone, 
  Mail, 
  ExternalLink, 
  X, 
  Save,
  Clock,
  Info
} from 'lucide-react';

export type AppointmentStatus = 'Erschienen' | 'Verschoben' | 'Abgesagt' | 'Nicht Erschienen';

const STATUS_CONFIG: Record<AppointmentStatus, { label: string; color: string; bg: string; border: string; icon: any; prefix: string }> = {
  'Erschienen': {
    label: 'Erschienen',
    color: '#10b981',
    bg: 'rgba(16, 185, 129, 0.18)',
    border: '#10b981',
    icon: CheckCircle2,
    prefix: '✓ [Erschienen] '
  },
  'Verschoben': {
    label: 'Verschoben',
    color: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.18)',
    border: '#f59e0b',
    icon: RotateCcw,
    prefix: '↻ [Verschoben] '
  },
  'Abgesagt': {
    label: 'Abgesagt',
    color: '#ef4444',
    bg: 'rgba(239, 68, 68, 0.18)',
    border: '#ef4444',
    icon: XCircle,
    prefix: '✕ [Abgesagt] '
  },
  'Nicht Erschienen': {
    label: 'Nicht Erschienen',
    color: '#8b5cf6',
    bg: 'rgba(139, 92, 246, 0.18)',
    border: '#8b5cf6',
    icon: AlertCircle,
    prefix: '⚠ [Nicht Erschienen] '
  }
};

export const CalendarView = () => {
  const navigate = useNavigate();
  const [events, setEvents] = useState<any[]>([]);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedLead, setSelectedLead] = useState<any>(null);
  const [eventType, setEventType] = useState<'onsite' | 'reminder' | 'recall'>('onsite');
  const [selectedStatus, setSelectedStatus] = useState<AppointmentStatus | ''>('');
  const [rescheduledDate, setRescheduledDate] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [saving, setSaving] = useState(false);

  // Initialize date-holidays for Germany (DE) and China (CN)
  const loadEvents = useCallback(async () => {
    const hdDE = new Holidays('DE');
    const hdCN = new Holidays('CN');

    const currentYear = new Date().getFullYear();
    const nextYear = currentYear + 1;
    const prevYear = currentYear - 1;

    const getHolidays = (hd: any, year: number, country: string, color: string) => {
      const holidays = hd.getHolidays(year);
      return holidays.map((h: any) => ({
        id: `holiday-${country}-${h.name}-${h.date}`,
        title: `${h.name} (${country})`,
        start: h.date.split(' ')[0],
        allDay: true,
        backgroundColor: color,
        borderColor: color,
        extendedProps: { isHoliday: true, country }
      }));
    };

    let allEvents: any[] = [];
    [prevYear, currentYear, nextYear].forEach(year => {
      allEvents = [
        ...allEvents,
        ...getHolidays(hdDE, year, 'DE', '#e53e3e'), // Red for DE
        ...getHolidays(hdCN, year, 'CN', '#d69e2e')  // Yellow/Gold for CN
      ];
    });

    try {
      const response = await axios.get('/api/customers');
      
      // Reminders (Follow-ups & Recalls)
      const leadsWithReminders = response.data.filter((c: any) => c.reminder_date);
      const leadEvents = leadsWithReminders.map((lead: any) => {
        const isRecall = lead.contact_status === 'recall' || (lead.lead_status && lead.lead_status.toLowerCase() === 'recall');
        const status = lead.appointment_status as AppointmentStatus | undefined;
        let bg = isRecall ? '#f59e0b' : '#3b82f6';
        let border = isRecall ? '#d97706' : '#2563eb';
        let prefix = '';

        if (status && STATUS_CONFIG[status]) {
          bg = STATUS_CONFIG[status].color;
          border = STATUS_CONFIG[status].border;
          prefix = STATUS_CONFIG[status].prefix;
        }

        const typeLabel = isRecall ? '📞 Recall: ' : 'Follow-up: ';

        return {
          id: `reminder-${lead.id}`,
          title: `${prefix}${typeLabel}${lead.company_name || lead.contact_person}`,
          start: lead.reminder_date,
          backgroundColor: bg,
          borderColor: border,
          extendedProps: {
            lead,
            eventType: isRecall ? 'recall' : 'reminder',
            status: lead.appointment_status || '',
            note: lead.appointment_note || '',
            currentDate: lead.reminder_date
          }
        };
      });

      // Onsite Visits (Vor-Ort-Besuche)
      const leadsWithOnsite = response.data.filter((c: any) => c.onsite_visit_date);
      const onsiteEvents = leadsWithOnsite.map((lead: any) => {
        const status = lead.appointment_status as AppointmentStatus | undefined;
        let bg = '#10b981';
        let border = '#059669';
        let prefix = '';

        if (status && STATUS_CONFIG[status]) {
          bg = STATUS_CONFIG[status].color;
          border = STATUS_CONFIG[status].border;
          prefix = STATUS_CONFIG[status].prefix;
        }

        return {
          id: `onsite-${lead.id}`,
          title: `${prefix}📍 Vor-Ort: ${lead.company_name || lead.contact_person}`,
          start: lead.onsite_visit_date,
          backgroundColor: bg,
          borderColor: border,
          extendedProps: {
            lead,
            eventType: 'onsite',
            status: lead.appointment_status || '',
            note: lead.appointment_note || '',
            currentDate: lead.onsite_visit_date
          }
        };
      });

      allEvents = [...allEvents, ...leadEvents, ...onsiteEvents];
    } catch (error) {
      console.error('Error fetching leads for calendar:', error);
    }

    setEvents(allEvents);
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  // Click on calendar event
  const handleEventClick = (info: any) => {
    info.jsEvent.preventDefault();
    const props = info.event.extendedProps;
    if (!props || !props.lead || props.isHoliday) return;

    const lead = props.lead;
    setSelectedLead(lead);
    setEventType(props.eventType);
    setSelectedStatus((lead.appointment_status as AppointmentStatus) || '');
    setNote(lead.appointment_note || '');

    const dateStr = props.eventType === 'onsite' ? lead.onsite_visit_date : lead.reminder_date;
    if (dateStr) {
      const d = new Date(dateStr);
      const tzOffset = d.getTimezoneOffset() * 60000;
      setRescheduledDate(new Date(d.getTime() - tzOffset).toISOString().slice(0, 16));
    } else {
      setRescheduledDate('');
    }

    setIsModalOpen(true);
  };

  // Save updated status
  const handleSaveStatus = async () => {
    if (!selectedLead) return;
    setSaving(true);
    try {
      const payload: any = {
        appointment_status: selectedStatus || null,
        appointment_note: note || null
      };

      if (selectedStatus === 'Verschoben' && rescheduledDate) {
        const iso = new Date(rescheduledDate).toISOString();
        if (eventType === 'onsite') {
          payload.onsite_visit = true;
          payload.onsite_visit_date = iso;
        } else {
          payload.reminder_date = iso;
        }
      }

      await axios.put(`/api/customers/${selectedLead.id}`, payload);
      await loadEvents();
      setIsModalOpen(false);
      window.dispatchEvent(new CustomEvent('calendar-updated'));
    } catch (err) {
      console.error('Error saving appointment status:', err);
      alert('Fehler beim Speichern des Terminstatus.');
    } finally {
      setSaving(false);
    }
  };

  const formattedDate = selectedLead ? (
    eventType === 'onsite' && selectedLead.onsite_visit_date 
      ? new Date(selectedLead.onsite_visit_date).toLocaleString('de-DE', { dateStyle: 'full', timeStyle: 'short' })
      : selectedLead.reminder_date 
        ? new Date(selectedLead.reminder_date).toLocaleString('de-DE', { dateStyle: 'full', timeStyle: 'short' })
        : 'Kein Datum festgelegt'
  ) : '';

  return (
    <div className="animate-fade-in" style={{ height: 'calc(100vh - 80px)', display: 'flex', flexDirection: 'column' }}>
      {/* Header and Filter/Legend */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 700 }}>Kalender</h1>
          <p style={{ margin: '4px 0 0 0', color: 'var(--text-secondary)', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Info size={14} color="var(--accent-primary)" />
            Klicke auf einen Termin, um den Status (Erschienen, Verschoben, Abgesagt, Nicht Erschienen) zu bestätigen.
          </p>
        </div>

        {/* Legend */}
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <div style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#e53e3e' }}></div>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Feiertage (DE)</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <div style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#d69e2e' }}></div>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Feiertage (CN)</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <div style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#f59e0b' }}></div>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Recall / Rückruf</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <div style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#3b82f6' }}></div>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Follow-up</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <div style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#10b981' }}></div>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Vor-Ort-Besuch</span>
          </div>

          <div style={{ width: '1px', height: '16px', background: 'var(--border-color)', margin: '0 4px' }} />

          {/* Status Pills */}
          {(['Erschienen', 'Verschoben', 'Abgesagt', 'Nicht Erschienen'] as AppointmentStatus[]).map(st => {
            const conf = STATUS_CONFIG[st];
            return (
              <span
                key={st}
                style={{
                  fontSize: '11px',
                  padding: '2px 8px',
                  borderRadius: '12px',
                  background: conf.bg,
                  color: conf.color,
                  border: `1px solid ${conf.border}`,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontWeight: 600
                }}
              >
                <conf.icon size={11} />
                {conf.label}
              </span>
            );
          })}
        </div>
      </div>

      {/* Calendar Area */}
      <div style={{ flex: 1, background: 'var(--bg-card)', padding: '20px', borderRadius: '12px', boxShadow: '0 4px 6px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
        <FullCalendar
          plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
          initialView="dayGridMonth"
          headerToolbar={{
            left: 'prev,next today',
            center: 'title',
            right: 'dayGridMonth,timeGridWeek,timeGridDay'
          }}
          events={events}
          eventClick={handleEventClick}
          height="100%"
          locale="de"
          buttonText={{
            today: 'Heute',
            month: 'Monat',
            week: 'Woche',
            day: 'Tag'
          }}
        />
      </div>

      {/* STATUS CONFIRMATION MODAL */}
      {isModalOpen && selectedLead && (
        <div 
          className="modal-backdrop"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.6)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '20px'
          }}
          onClick={() => setIsModalOpen(false)}
        >
          <div 
            className="glass-panel modal-dialog animate-scale-in"
            style={{
              background: '#f8fafc',
              color: '#0f172a',
              border: '1px solid #cbd5e1',
              borderRadius: '14px',
              maxWidth: '560px',
              width: '100%',
              boxShadow: '0 25px 60px rgba(0, 0, 0, 0.25)',
              display: 'flex',
              flexDirection: 'column',
              maxHeight: '90vh',
              overflow: 'hidden'
            }}
            onClick={e => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            {/* Modal Header */}
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '18px 24px',
              borderBottom: '1px solid #e2e8f0',
              background: '#ffffff'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '8px',
                  background: eventType === 'onsite' ? '#dcfce7' : eventType === 'recall' ? '#fef3c7' : '#dbeafe',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: eventType === 'onsite' ? '#059669' : eventType === 'recall' ? '#d97706' : '#2563eb'
                }}>
                  {eventType === 'onsite' ? <MapPin size={20} /> : <Calendar size={20} />}
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: '#0f172a' }}>
                    Terminstatus bestätigen
                  </h3>
                  <span style={{ fontSize: '12px', color: '#64748b' }}>
                    {eventType === 'onsite' ? 'Vor-Ort-Besuch' : eventType === 'recall' ? 'Recall / Rückruf' : 'Wiedervorlage / Follow-up'}
                  </span>
                </div>
              </div>

              <button 
                type="button" 
                onClick={() => setIsModalOpen(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#64748b',
                  cursor: 'pointer',
                  padding: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '24px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '20px', background: '#f8fafc' }}>
              {/* Customer / Appointment Info Box */}
              <div style={{
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '10px',
                padding: '14px 16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>
                      {selectedLead.company_name || selectedLead.contact_person}
                    </div>
                    {selectedLead.company_name && selectedLead.contact_person && (
                      <div style={{ fontSize: '12px', color: '#64748b' }}>
                        Ansprechpartner: {selectedLead.contact_person}
                      </div>
                    )}
                  </div>
                  <span style={{
                    fontSize: '11px',
                    padding: '3px 8px',
                    borderRadius: '6px',
                    background: eventType === 'onsite' ? '#dcfce7' : eventType === 'recall' ? '#fef3c7' : '#dbeafe',
                    color: eventType === 'onsite' ? '#059669' : eventType === 'recall' ? '#b45309' : '#2563eb',
                    fontWeight: 600
                  }}>
                    {eventType === 'onsite' ? '📍 Vor-Ort' : eventType === 'recall' ? '📞 Recall' : '📞 Follow-up'}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: '#334155', marginTop: '2px' }}>
                  <Clock size={14} color="#0284c7" />
                  <span><strong>Termin:</strong> {formattedDate}</span>
                </div>

                <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                  {selectedLead.phone && (
                    <a 
                      href={`tel:${selectedLead.phone}`} 
                      style={{ color: '#0284c7', display: 'inline-flex', alignItems: 'center', gap: '4px', textDecoration: 'none', fontWeight: 500 }}
                    >
                      <Phone size={12} /> {selectedLead.phone}
                    </a>
                  )}
                  {selectedLead.email && (
                    <a 
                      href={`mailto:${selectedLead.email}`} 
                      style={{ color: '#0284c7', display: 'inline-flex', alignItems: 'center', gap: '4px', textDecoration: 'none', fontWeight: 500 }}
                    >
                      <Mail size={12} /> {selectedLead.email}
                    </a>
                  )}
                  {selectedLead.city && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <MapPin size={12} /> {selectedLead.city}
                    </span>
                  )}
                </div>
              </div>

              {/* Status Selection Buttons */}
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, marginBottom: '10px', color: '#0f172a' }}>
                  Terminstatus auswählen:
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
                  {(['Erschienen', 'Verschoben', 'Abgesagt', 'Nicht Erschienen'] as AppointmentStatus[]).map(st => {
                    const conf = STATUS_CONFIG[st];
                    const isSelected = selectedStatus === st;
                    const Icon = conf.icon;

                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setSelectedStatus(st)}
                        style={{
                          padding: '12px 14px',
                          borderRadius: '8px',
                          border: isSelected ? `2px solid ${conf.border}` : '1px solid #cbd5e1',
                          background: isSelected ? conf.bg : '#ffffff',
                          color: isSelected ? conf.color : '#334155',
                          fontWeight: isSelected ? 700 : 600,
                          fontSize: '13px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '10px',
                          transition: 'all 0.15s ease',
                          textAlign: 'left',
                          boxShadow: isSelected ? '0 2px 8px rgba(0,0,0,0.06)' : '0 1px 2px rgba(0,0,0,0.03)'
                        }}
                      >
                        <div style={{
                          width: '28px',
                          height: '28px',
                          borderRadius: '50%',
                          background: isSelected ? conf.color : '#f1f5f9',
                          color: isSelected ? '#ffffff' : conf.color,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0
                        }}>
                          <Icon size={16} />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <span>{conf.label}</span>
                          {isSelected && <span style={{ fontSize: '10px', opacity: 0.9 }}>● Ausgewählt</span>}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {selectedStatus && (
                  <button
                    type="button"
                    onClick={() => setSelectedStatus('')}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: '#64748b',
                      fontSize: '11px',
                      cursor: 'pointer',
                      marginTop: '8px',
                      textDecoration: 'underline'
                    }}
                  >
                    Status zurücksetzen (Auf "Offen" setzen)
                  </button>
                )}
              </div>

              {/* Reschedule Date/Time Picker if "Verschoben" is selected */}
              {selectedStatus === 'Verschoben' && (
                <div style={{
                  background: '#fffbeb',
                  border: '1px solid #fde68a',
                  borderRadius: '8px',
                  padding: '14px 16px'
                }}>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#b45309', marginBottom: '6px' }}>
                    Neuer Termin (Datum &amp; Uhrzeit):
                  </label>
                  <input
                    type="datetime-local"
                    className="form-control"
                    value={rescheduledDate}
                    onChange={e => setRescheduledDate(e.target.value)}
                    style={{ width: '100%', height: '40px', fontWeight: 600, background: '#ffffff', color: '#0f172a', border: '1px solid #cbd5e1' }}
                  />
                  <div style={{ fontSize: '11px', color: '#92400e', marginTop: '6px' }}>
                    Der Kalendereintrag wird automatisch auf das neue Datum umgetragen.
                  </div>
                </div>
              )}

              {/* Note / Comment Field */}
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '6px', color: '#334155' }}>
                  Interne Notiz zum Termin / Begründung (optional):
                </label>
                <textarea
                  className="form-control"
                  rows={3}
                  placeholder="z.B. Kundin bittet um Rückruf in 2 Wochen, Angebot vorgelegt..."
                  value={note}
                  onChange={e => setNote(e.target.value)}
                  style={{ width: '100%', resize: 'vertical', background: '#ffffff', color: '#0f172a', border: '1px solid #cbd5e1' }}
                />
              </div>
            </div>

            {/* Modal Footer */}
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '16px 24px',
              borderTop: '1px solid #e2e8f0',
              background: '#f1f5f9'
            }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setIsModalOpen(false);
                  navigate('/leads');
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '12px',
                  background: '#ffffff',
                  border: '1px solid #cbd5e1',
                  color: '#334155',
                  fontWeight: 600
                }}
              >
                <ExternalLink size={14} />
                Zum Lead wechseln
              </button>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setIsModalOpen(false)}
                  style={{
                    background: '#ffffff',
                    border: '1px solid #cbd5e1',
                    color: '#334155',
                    fontWeight: 600
                  }}
                >
                  Abbrechen
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleSaveStatus}
                  disabled={saving}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}
                >
                  {saving ? (
                    <>Speichern...</>
                  ) : (
                    <>
                      <Save size={16} />
                      Status speichern
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

