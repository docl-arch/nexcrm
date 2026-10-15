import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { 
  Clock, 
  Search, 
  AlertTriangle, 
  CheckCircle2, 
  XCircle, 
  Calendar, 
  FileCheck, 
  Filter, 
  ChevronRight,
  Package
} from 'lucide-react';

export default function MdrMaintenance() {
  const navigate = useNavigate();
  const [schedule, setSchedule] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('ALL'); // ALL, OVERDUE, NEXT_30, NEXT_90
  const [search, setSearch] = useState('');

  const fetchData = async () => {
    setLoading(true);
    try {
      const { data } = await axios.get('/api/mdr/maintenance/schedule');
      setSchedule(data || []);
    } catch (e) {
      console.error('Error fetching maintenance schedule', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filteredSchedule = schedule.filter((item: any) => {
    const matchesSearch = 
      item.deviceId?.toLowerCase().includes(search.toLowerCase()) ||
      item.serialNumber?.toLowerCase().includes(search.toLowerCase()) ||
      item.modelName?.toLowerCase().includes(search.toLowerCase()) ||
      item.customer?.toLowerCase().includes(search.toLowerCase());

    if (!matchesSearch) return false;

    if (filter === 'OVERDUE') return item.urgency === 'OVERDUE';
    if (filter === 'NEXT_30') return item.urgency === 'OVERDUE' || item.urgency === 'URGENT';
    if (filter === 'NEXT_90') return item.urgency === 'OVERDUE' || item.urgency === 'URGENT' || item.urgency === 'UPCOMING';
    return true;
  });

  const getUrgencyBadge = (urgency: string, daysDiff: number) => {
    switch (urgency) {
      case 'OVERDUE':
        return (
          <span style={{ 
            padding: '3px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: 600,
            background: 'rgba(239, 68, 68, 0.2)', color: 'var(--danger)', display: 'inline-flex', alignItems: 'center', gap: '4px'
          }}>
            <XCircle size={12} /> Überfällig ({Math.abs(daysDiff)} Tage)
          </span>
        );
      case 'URGENT':
        return (
          <span style={{ 
            padding: '3px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: 600,
            background: 'rgba(245, 158, 11, 0.2)', color: 'var(--warning)', display: 'inline-flex', alignItems: 'center', gap: '4px'
          }}>
            <AlertTriangle size={12} /> Dringend ({daysDiff} Tage)
          </span>
        );
      case 'UPCOMING':
        return (
          <span style={{ 
            padding: '3px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: 600,
            background: 'rgba(245, 158, 11, 0.15)', color: '#d97706', display: 'inline-flex', alignItems: 'center', gap: '4px'
          }}>
            <Clock size={12} /> Anstehend ({daysDiff} Tage)
          </span>
        );
      default:
        return (
          <span style={{ 
            padding: '3px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: 600,
            background: 'rgba(16, 185, 129, 0.2)', color: 'var(--success)', display: 'inline-flex', alignItems: 'center', gap: '4px'
          }}>
            <CheckCircle2 size={12} /> Im Plan ({daysDiff} Tage)
          </span>
        );
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Clock size={26} color="var(--accent-primary)" />
            Wartung & Prüftermine (STK / MTK)
          </h1>
          <p style={{ margin: '4px 0 0 0', color: 'var(--text-secondary)', fontSize: '13px' }}>
            Fristenüberwachung für Sicherheitstechnische Kontrollen (DIN EN 62353) & wiederkehrende Prüfungen
          </p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="card" style={{ padding: '16px', display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 240px' }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
          <input 
            type="text"
            className="form-control"
            placeholder="Geräte-ID, Seriennr., Modell oder Kunde suchen..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ paddingLeft: '36px', height: '40px' }}
          />
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button 
            className={`btn ${filter === 'ALL' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '6px 12px', fontSize: '12px' }}
            onClick={() => setFilter('ALL')}
          >
            Alle ({schedule.length})
          </button>
          <button 
            className={`btn ${filter === 'OVERDUE' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '6px 12px', fontSize: '12px', color: filter !== 'OVERDUE' ? 'var(--danger)' : undefined }}
            onClick={() => setFilter('OVERDUE')}
          >
            Überfällig ({schedule.filter(s => s.urgency === 'OVERDUE').length})
          </button>
          <button 
            className={`btn ${filter === 'NEXT_30' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '6px 12px', fontSize: '12px' }}
            onClick={() => setFilter('NEXT_30')}
          >
            ≤ 30 Tage
          </button>
          <button 
            className={`btn ${filter === 'NEXT_90' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '6px 12px', fontSize: '12px' }}
            onClick={() => setFilter('NEXT_90')}
          >
            ≤ 90 Tage
          </button>
        </div>
      </div>

      {/* Schedule Table */}
      <div className="card table-container" style={{ padding: 0 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-color)', background: 'rgba(0,0,0,0.1)' }}>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Geräte-ID</th>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Modell & Seriennummer</th>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Kunde / Standort</th>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Letzte Prüfung</th>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Fälligkeit</th>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>Dringlichkeit</th>
              <th style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-secondary)', textAlign: 'right' }}>Aktion</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} style={{ padding: '32px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                  Lade Prüftermine...
                </td>
              </tr>
            ) : filteredSchedule.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                  <Clock size={36} style={{ display: 'block', margin: '0 auto 10px auto', opacity: 0.4 }} />
                  Keine Wartungstermine für diese Auswahl gefunden.
                </td>
              </tr>
            ) : (
              filteredSchedule.map((item: any) => (
                <tr key={item.id} style={{ borderBottom: '1px solid var(--border-color)' }} className="table-row-hover">
                  <td style={{ padding: '14px 16px', fontFamily: 'monospace', fontWeight: 600, color: 'var(--accent-primary)', fontSize: '13px' }}>
                    {item.deviceId}
                  </td>
                  <td style={{ padding: '14px 16px' }}>
                    <div style={{ fontWeight: 600, fontSize: '13px' }}>{item.modelName}</div>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)', fontFamily: 'monospace' }}>
                      SN: {item.serialNumber}
                    </div>
                  </td>
                  <td style={{ padding: '14px 16px', fontSize: '12px' }}>
                    {item.customer || <span style={{ color: 'var(--text-secondary)' }}>Lagerbestand</span>}
                  </td>
                  <td style={{ padding: '14px 16px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                    {item.lastInspectionDate ? new Date(item.lastInspectionDate).toLocaleDateString('de-DE') : 'Noch keine Prüfung'}
                  </td>
                  <td style={{ padding: '14px 16px', fontSize: '13px', fontWeight: 600 }}>
                    {new Date(item.dueDate).toLocaleDateString('de-DE')}
                  </td>
                  <td style={{ padding: '14px 16px' }}>
                    {getUrgencyBadge(item.urgency, item.daysDiff)}
                  </td>
                  <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                    <button 
                      className="btn btn-primary"
                      style={{ padding: '6px 12px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                      onClick={() => navigate(`/mdr/inspections?newForDevice=${item.id}`)}
                    >
                      <FileCheck size={14} /> Prüfung durchführen
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
