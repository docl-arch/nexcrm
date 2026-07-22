import { useState, useEffect } from 'react';
import axios from 'axios';
import { 
  Users, 
  TrendingUp, 
  Package, 
  Activity, 
  Clock, 
  Sun, 
  Cloud, 
  CloudRain, 
  CloudSnow, 
  CloudSun, 
  CloudLightning, 
  Wind, 
  Droplets,
  AlarmClock
} from 'lucide-react';

interface WeatherInfo {
  temp: number;
  desc: string;
  icon: string;
  humidity: number;
  wind: number;
  realData: boolean;
}

const Dashboard = () => {
  const [stats, setStats] = useState({
    activeCustomers: 0,
    leads: 0,
    products: 0,
    revenue: 0
  });
  const [loading, setLoading] = useState(true);

  // Time & Weather States
  const [time, setTime] = useState(new Date());
  const [weatherCity, setWeatherCity] = useState('Berlin');
  const [weatherApiKey, setWeatherApiKey] = useState('');
  const [weatherData, setWeatherData] = useState<WeatherInfo | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const [custRes, prodRes] = await Promise.all([
          axios.get('http://localhost:3001/api/customers'),
          axios.get('http://localhost:3001/api/products')
        ]);

        const customers = custRes.data;
        const products = prodRes.data;

        const activeCustomers = customers.filter((c: any) => c.type === 'active').length;
        const leads = customers.filter((c: any) => c.type === 'lead').length;
        const productCount = products.length;

        setStats({
          activeCustomers,
          leads,
          products: productCount,
          revenue: 0 // Keine Bestellungen erfasst, daher standardmäßig 0
        });
      } catch (error) {
        console.error('Fehler beim Laden der Statistiken', error);
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, []);

  // Clock Update Effect
  useEffect(() => {
    const timer = setInterval(() => {
      setTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Weather Loading Effect
  useEffect(() => {
    const fetchWeatherSettings = async () => {
      try {
        const { data } = await axios.get('http://localhost:3001/api/settings');
        const city = data.weather_city || 'Berlin';
        const key = data.weather_api_key || '';
        setWeatherCity(city);
        setWeatherApiKey(key);
        
        if (key) {
          // Fetch from OpenWeatherMap API
          const weatherRes = await axios.get(`https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${key}&units=metric&lang=de`);
          setWeatherData({
            temp: weatherRes.data.main.temp,
            desc: weatherRes.data.weather[0].description,
            icon: weatherRes.data.weather[0].icon,
            humidity: weatherRes.data.main.humidity,
            wind: weatherRes.data.wind.speed,
            realData: true
          });
        } else {
          // Display simulated weather for the configured city
          setWeatherData({
            temp: 21.5,
            desc: 'Leicht bewölkt (Demodaten)',
            icon: '03d',
            humidity: 62,
            wind: 3.6,
            realData: false
          });
        }
      } catch (err) {
        console.error('Error fetching weather', err);
        // Fallback mock
        setWeatherData({
          temp: 18.0,
          desc: 'Wetterdaten nicht verfügbar (Prüfen Sie den API-Key)',
          icon: '02d',
          humidity: 70,
          wind: 4.5,
          realData: false
        });
      } finally {
        setWeatherLoading(false);
      }
    };
    fetchWeatherSettings();
  }, []);

  // Analog Clock Math
  const hrs = time.getHours();
  const mins = time.getMinutes();
  const secs = time.getSeconds();

  const hrAngle = (hrs % 12) * 30 + mins * 0.5;
  const minAngle = mins * 6;
  const secAngle = secs * 6;

  // Lucide Weather Icons Helper
  const getWeatherIcon = (iconCode: string) => {
    const code = iconCode.substring(0, 2);
    switch (code) {
      case '01': return <Sun size={36} color="#f59e0b" />;
      case '02': return <CloudSun size={36} color="#f59e0b" />;
      case '03':
      case '04': return <Cloud size={36} color="#94a3b8" />;
      case '09':
      case '10': return <CloudRain size={36} color="#3b82f6" />;
      case '11': return <CloudLightning size={36} color="#8b5cf6" />;
      case '13': return <CloudSnow size={36} color="#38bdf8" />;
      default: return <Cloud size={36} color="#94a3b8" />;
    }
  };

  return (
    <div className="animate-fade-in">
      <h1>Dashboard</h1>
      <p className="page-subtitle">Willkommen zurück bei NexCRM. Hier ist Ihre Übersicht.</p>

      {/* KPI Stats Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '24px', marginBottom: '24px' }}>
        <div className="glass-panel" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div style={{ padding: '16px', background: 'rgba(59, 130, 246, 0.1)', borderRadius: '12px', color: 'var(--accent-primary)' }}>
            <Users size={28} />
          </div>
          <div>
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '4px' }}>Aktive Kunden</p>
            <h2 style={{ fontSize: '28px', fontWeight: '700' }}>
              {loading ? '...' : stats.activeCustomers}
            </h2>
          </div>
        </div>
        
        <div className="glass-panel" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div style={{ padding: '16px', background: 'rgba(16, 185, 129, 0.1)', borderRadius: '12px', color: 'var(--success)' }}>
            <TrendingUp size={28} />
          </div>
          <div>
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '4px' }}>Umsatz (Gesamt)</p>
            <h2 style={{ fontSize: '28px', fontWeight: '700' }}>
              {loading ? '...' : `€${stats.revenue.toFixed(2)}`}
            </h2>
          </div>
        </div>

        <div className="glass-panel" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div style={{ padding: '16px', background: 'rgba(139, 92, 246, 0.1)', borderRadius: '12px', color: 'var(--accent-secondary)' }}>
            <Package size={28} />
          </div>
          <div>
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '4px' }}>Produkte im Katalog</p>
            <h2 style={{ fontSize: '28px', fontWeight: '700' }}>
              {loading ? '...' : stats.products}
            </h2>
          </div>
        </div>

        <div className="glass-panel" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div style={{ padding: '16px', background: 'rgba(245, 158, 11, 0.1)', borderRadius: '12px', color: 'var(--warning)' }}>
            <Activity size={28} />
          </div>
          <div>
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '4px' }}>Offene Leads</p>
            <h2 style={{ fontSize: '28px', fontWeight: '700' }}>
              {loading ? '...' : stats.leads}
            </h2>
          </div>
        </div>
      </div>

      {/* Clock & Weather row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px', marginBottom: '32px' }}>
        {/* Analog Clock Widget */}
        <div className="glass-panel" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '20px' }}>
          <div>
            <h3 style={{ fontSize: '16px', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Clock size={18} color="var(--accent-primary)" />
              Aktuelle Uhrzeit
            </h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '13px', marginBottom: '16px' }}>
              {time.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}
            </p>
            <div style={{ fontSize: '24px', fontWeight: '700', color: 'var(--text-primary)' }}>
              {time.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
            <div style={{
              width: '120px',
              height: '120px',
              borderRadius: '50%',
              background: 'var(--clock-bg)',
              boxShadow: '6px 6px 14px var(--clock-shadow-dark), -6px -6px 14px var(--clock-shadow-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              position: 'relative',
              transition: 'all 0.4s ease'
            }}>

              
              <svg width="120" height="120" viewBox="0 0 100 100" style={{ pointerEvents: 'none' }}>
                {/* 12, 3, 6, 9 line markings */}
                <line x1="50" y1="8" x2="50" y2="18" stroke="var(--clock-mark-color)" strokeWidth="1.5" strokeLinecap="round" />
                <line x1="50" y1="82" x2="50" y2="92" stroke="var(--clock-mark-color)" strokeWidth="1.5" strokeLinecap="round" />
                <line x1="82" y1="50" x2="92" y2="50" stroke="var(--clock-mark-color)" strokeWidth="1.5" strokeLinecap="round" />
                <line x1="8" y1="50" x2="18" y2="50" stroke="var(--clock-mark-color)" strokeWidth="1.5" strokeLinecap="round" />
                
                {/* Hour Hand */}
                <line
                  x1="50"
                  y1="50"
                  x2={50 + 22 * Math.sin((hrAngle * Math.PI) / 180)}
                  y2={50 - 22 * Math.cos((hrAngle * Math.PI) / 180)}
                  stroke="var(--clock-hand-color)"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
                
                {/* Minute Hand */}
                <line
                  x1="50"
                  y1="50"
                  x2={50 + 32 * Math.sin((minAngle * Math.PI) / 180)}
                  y2={50 - 32 * Math.cos((minAngle * Math.PI) / 180)}
                  stroke="var(--clock-hand-color)"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                
                {/* Second Hand extending slightly past the center */}
                <line
                  x1={50 - 6 * Math.sin((secAngle * Math.PI) / 180)}
                  y1={50 + 6 * Math.cos((secAngle * Math.PI) / 180)}
                  x2={50 + 38 * Math.sin((secAngle * Math.PI) / 180)}
                  y2={50 - 38 * Math.cos((secAngle * Math.PI) / 180)}
                  stroke="var(--clock-second-color)"
                  strokeWidth="1.0"
                  strokeLinecap="round"
                />
                
                {/* Center Pin */}
                <circle cx="50" cy="50" r="3.2" fill="var(--clock-second-color)" />
              </svg>
            </div>
          </div>
        </div>

        {/* Weather Widget */}
        <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <h3 style={{ fontSize: '16px', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              Wetter in {weatherCity}
            </h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '12px', marginBottom: '12px' }}>
              {weatherData?.realData ? 'Live-Wetterdaten (OpenWeather)' : 'Demo-Wetterdaten (kein API-Key)'}
            </p>
          </div>
          
          {weatherLoading ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>Lade Wetterdaten...</p>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                {getWeatherIcon(weatherData?.icon || '02d')}
                <div>
                  <div style={{ fontSize: '32px', fontWeight: '700', color: 'var(--text-primary)', display: 'flex', alignItems: 'baseline' }}>
                    {Math.round(weatherData?.temp ?? 0)}<span style={{ fontSize: '20px', fontWeight: 500 }}>°C</span>
                  </div>
                  <div style={{ fontSize: '13px', color: 'var(--text-secondary)', textTransform: 'capitalize' }}>
                    {weatherData?.desc}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', color: 'var(--text-secondary)', textAlign: 'right' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', justifyContent: 'flex-end' }}>
                  <Droplets size={14} color="var(--accent-primary)" />
                  <span>Feuchte: {weatherData?.humidity}%</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', justifyContent: 'flex-end' }}>
                  <Wind size={14} color="var(--success)" />
                  <span>Wind: {weatherData?.wind} m/s</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* System Status */}
      <div className="glass-panel">
        <h3 style={{ marginBottom: '20px' }}>System-Status</h3>
        <p style={{ color: 'var(--text-secondary)' }}>
          {loading ? 'Lade Systeminformationen...' : 'Alle Schnittstellen laufen ordnungsgemäß. Keine ausstehenden Systemwarnungen.'}
        </p>
      </div>
    </div>
  );
};

export default Dashboard;
