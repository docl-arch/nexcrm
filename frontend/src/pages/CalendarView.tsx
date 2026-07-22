import { useState, useEffect } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import Holidays from 'date-holidays';
import axios from 'axios';

export const CalendarView = () => {
  const [events, setEvents] = useState<any[]>([]);

  useEffect(() => {
    // Initialize date-holidays for Germany (DE) and China (CN)
    const hdDE = new Holidays('DE');
    const hdCN = new Holidays('CN');

    const currentYear = new Date().getFullYear();
    const nextYear = currentYear + 1;
    const prevYear = currentYear - 1;

    const getHolidays = (hd: any, year: number, country: string, color: string) => {
      const holidays = hd.getHolidays(year);
      return holidays.map((h: any) => ({
        title: `${h.name} (${country})`,
        start: h.date.split(' ')[0],
        allDay: true,
        backgroundColor: color,
        borderColor: color,
      }));
    };

    const loadEvents = async () => {
      let allEvents: any[] = [];
      [prevYear, currentYear, nextYear].forEach(year => {
        allEvents = [
          ...allEvents,
          ...getHolidays(hdDE, year, 'DE', '#e53e3e'), // Red for DE
          ...getHolidays(hdCN, year, 'CN', '#d69e2e')  // Yellow/Gold for CN
        ];
      });

      try {
        const response = await axios.get('http://localhost:3001/api/customers');
        const leadsWithReminders = response.data.filter((c: any) => c.reminder_date);
        
        const leadEvents = leadsWithReminders.map((lead: any) => ({
          title: `Follow-up: ${lead.company_name || lead.contact_person}`,
          start: lead.reminder_date,
          backgroundColor: '#3b82f6', // Blue for Leads
          borderColor: '#3b82f6',
          url: '/leads' // Clicking event could link to leads page
        }));

        allEvents = [...allEvents, ...leadEvents];
      } catch (error) {
        console.error('Error fetching leads for calendar:', error);
      }

      setEvents(allEvents);
    };

    loadEvents();
  }, []);

  return (
    <div className="animate-fade-in" style={{ height: 'calc(100vh - 80px)', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <h1>Kalender</h1>
        <div style={{ display: 'flex', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: '#e53e3e' }}></div>
            <span style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>Deutsche Feiertage</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: '#d69e2e' }}></div>
            <span style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>Chinesische Feiertage</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: '#3b82f6' }}></div>
            <span style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>Wiedervorlage (Leads)</span>
          </div>
        </div>
      </div>
      <div style={{ flex: 1, background: 'var(--bg-card)', padding: '20px', borderRadius: '12px', boxShadow: '0 4px 6px rgba(0,0,0,0.05)' }}>
        <FullCalendar
          plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
          initialView="dayGridMonth"
          headerToolbar={{
            left: 'prev,next today',
            center: 'title',
            right: 'dayGridMonth,timeGridWeek,timeGridDay'
          }}
          events={events}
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
    </div>
  );
};
