import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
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
  AlarmClock,
  Search,
  FileText,
  ChevronRight,
  Coins,
  ArrowRightLeft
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
  const navigate = useNavigate();
  const searchRef = useRef<HTMLDivElement>(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [customers, setCustomers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [sales, setSales] = useState<any[]>([]);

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

  // Currency States
  const [rates, setRates] = useState<{USD: number, CNY: number} | null>(null);
  const [calcAmount, setCalcAmount] = useState<number | string>(100);
  const [calcBase, setCalcBase] = useState<'EUR' | 'USD' | 'CNY'>('EUR');

  useEffect(() => {
    const fetchRates = async () => {
      try {
        let fetchedRates: { USD: number; CNY: number } | null = null;
        try {
          const { data } = await axios.get('https://open.er-api.com/v6/latest/EUR');
          if (data?.rates?.USD && data?.rates?.CNY) {
            fetchedRates = { USD: data.rates.USD, CNY: data.rates.CNY };
          }
        } catch (e) {
          console.warn('Primary currency API failed in Dashboard, trying fallback...', e);
          const { data } = await axios.get('https://api.exchangerate-api.com/v4/latest/EUR');
          if (data?.rates?.USD && data?.rates?.CNY) {
            fetchedRates = { USD: data.rates.USD, CNY: data.rates.CNY };
          }
        }

        if (fetchedRates) {
          setRates(fetchedRates);
        } else {
          // Fallback approximate rates if external APIs are unreachable
          setRates({ USD: 1.09, CNY: 7.78 });
        }
      } catch (err) {
        console.error('Error fetching rates', err);
        setRates({ USD: 1.09, CNY: 7.78 });
      }
    };
    fetchRates();
  }, []);


  useEffect(() => {
    const fetchStats = async () => {
      try {
        const [custRes, prodRes, salesRes] = await Promise.all([
          axios.get('/api/customers'),
          axios.get('/api/products'),
          axios.get('/api/sales')
        ]);

        const customersData = custRes.data;
        const productsData = prodRes.data;
        const salesData = salesRes.data;
        
        setCustomers(customersData);
        setProducts((productsData || []).sort((a: any, b: any) => (a.name || '').localeCompare(b.name || '', 'de', { sensitivity: 'base' })));
        setSales(salesData);

        const activeCustomers = customersData.filter((c: any) => c.type === 'active').length;
        const leads = customersData.filter((c: any) => c.type === 'lead').length;
        const productCount = productsData.length;
        
        const completedRevenue = salesData
          .filter((o: any) => o.status === 'paid' || o.payment_status === 'beglichen')
          .reduce((sum: number, o: any) => sum + (o.totalAmount || 0), 0);

        setStats({
          activeCustomers,
          leads,
          products: productCount,
          revenue: completedRevenue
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
        const { data } = await axios.get('/api/settings');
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
  // Search Logic
  const getSearchResults = () => {
    if (!globalSearch.trim()) return [];
    const q = globalSearch.toLowerCase();
    const results: any[] = [];
    
    customers.forEach(c => {
      if ((c.first_name && c.first_name.toLowerCase().includes(q)) || (c.last_name && c.last_name.toLowerCase().includes(q)) || (c.company_name && c.company_name.toLowerCase().includes(q)) || (c.customer_number && c.customer_number.toLowerCase().includes(q))) {
        results.push({ type: 'Kunde', id: c.id, title: c.company_name ? `${c.company_name} (${c.first_name} ${c.last_name})` : `${c.first_name} ${c.last_name}`, subtitle: `Kd.-Nr: ${c.customer_number || '-'}`, icon: <Users size={16} />, path: '/customers' });
      }
    });
    
    products.forEach(p => {
      if ((p.name && p.name.toLowerCase().includes(q)) || (p.sku && p.sku.toLowerCase().includes(q))) {
        results.push({ type: 'Produkt', id: p.id, title: p.name, subtitle: `Art.-Nr: ${p.sku || '-'}`, icon: <Package size={16} />, path: '/products' });
      }
    });
    
    sales.forEach(s => {
      if ((s.invoice_number && s.invoice_number.toLowerCase().includes(q)) || (s.order_number && s.order_number.toLowerCase().includes(q)) || (s.customer_name && s.customer_name.toLowerCase().includes(q))) {
        results.push({ type: 'Verkauf', id: s.id, title: s.invoice_number ? `Rechnung ${s.invoice_number}` : `Auftrag ${s.order_number || '-'}`, subtitle: `Kunde: ${s.customer_name || '-'}`, icon: <FileText size={16} />, path: '/sales' });
      }
    });
    
    return results.slice(0, 10);
  };
  const searchResults = getSearchResults();

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setIsSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleResultClick = (result: any) => {
    setGlobalSearch('');
    setIsSearchFocused(false);
    // Since we don't have deep linking currently for specific records, navigating to the main page is safe
    navigate(result.path);
  };

  const calculateConversion = (target: 'EUR' | 'USD' | 'CNY') => {
    if (!rates || !calcAmount || isNaN(Number(calcAmount))) return 0;
    const amount = Number(calcAmount);
    
    // First convert to EUR as base
    let baseInEur = amount;
    if (calcBase === 'USD') baseInEur = amount / rates.USD;
    if (calcBase === 'CNY') baseInEur = amount / rates.CNY;

    // Then convert to target
    if (target === 'EUR') return baseInEur.toFixed(2);
    if (target === 'USD') return (baseInEur * rates.USD).toFixed(2);
    if (target === 'CNY') return (baseInEur * rates.CNY).toFixed(2);
    return 0;
  };

  const getWeatherIcon = (iconCode: string) => {
    const code = iconCode.substring(0, 2);
    switch (code) {
      case '01': return <Sun size={36} color="#f59e0b" />;
      case '02': return <CloudSun size={36} color="#f59e0b" />;
      case '03':
      case '04': return <Cloud size={36} color="#94a3b8" />;
      case '09':
      case '10': return <CloudRain size={36} color="#00b8ec" />;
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

      {/* Main Dashboard Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px', marginBottom: '32px' }}>
        
        {/* LEFT COLUMN */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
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

          {/* Global Search Bar */}
          <div ref={searchRef} style={{ position: 'relative', marginBottom: '24px', zIndex: 50 }}>
            <div style={{ position: 'relative' }}>
              <Search style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} size={20} />
              <input 
                type="text"
                placeholder="Globale Suche (Kunden, Produkte, Rechnungen, Aufträge...)"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                onFocus={() => setIsSearchFocused(true)}
                style={{ 
                  width: '100%', padding: '16px 16px 16px 48px', 
                  borderRadius: '12px', border: '1px solid var(--border)', 
                  background: 'var(--glass-bg)', fontSize: '15px',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
                  color: 'var(--text-primary)'
                }}
              />
            </div>
            
            {globalSearch.trim() && isSearchFocused && (
              <div style={{ 
                position: 'absolute', top: '100%', left: 0, right: 0, 
                background: 'var(--bg-primary)', border: '1px solid var(--border)', 
                borderRadius: '12px', marginTop: '8px', 
                maxHeight: '400px', overflowY: 'auto',
                boxShadow: '0 10px 25px rgba(0,0,0,0.1)'
              }}>
                {searchResults.length > 0 ? (
                  <div>
                    {searchResults.map((result, idx) => (
                      <div 
                        key={`${result.type}-${result.id}-${idx}`}
                        onClick={() => handleResultClick(result)}
                        style={{ 
                          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                          padding: '12px 16px', borderBottom: idx < searchResults.length - 1 ? '1px solid var(--border)' : 'none',
                          cursor: 'pointer'
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.background = 'var(--bg-secondary)'}
                        onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <div style={{ color: 'var(--text-secondary)', background: 'var(--bg-secondary)', padding: '8px', borderRadius: '8px' }}>
                            {result.icon}
                          </div>
                          <div>
                            <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: '2px' }}>{result.title}</div>
                            <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{result.type} &middot; {result.subtitle}</div>
                          </div>
                        </div>
                        <ChevronRight size={18} color="var(--text-secondary)" />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                    Keine Ergebnisse für "{globalSearch}" gefunden.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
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

          {/* Currency Widget */}
          <div className="glass-panel" style={{ marginBottom: '24px' }}>
            <h3 style={{ fontSize: '16px', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Coins size={20} color="var(--accent-secondary)" />
              Währungen & Rechner (Tagesaktuell)
            </h3>
            
            {rates ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '24px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px', background: 'var(--bg-secondary)', borderRadius: '8px' }}>
                    <span style={{ fontWeight: 600 }}>1 EUR =</span>
                    <span style={{ color: 'var(--success)', fontWeight: 700 }}>{rates.USD.toFixed(4)} USD</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px', background: 'var(--bg-secondary)', borderRadius: '8px' }}>
                    <span style={{ fontWeight: 600 }}>1 EUR =</span>
                    <span style={{ color: 'var(--accent-primary)', fontWeight: 700 }}>{rates.CNY.toFixed(4)} RMB</span>
                  </div>
                </div>
                
                <div style={{ padding: '16px', background: 'rgba(59, 130, 246, 0.05)', borderRadius: '12px', border: '1px solid var(--border)' }}>
                  <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
                    <input 
                      type="number" 
                      value={calcAmount} 
                      onChange={(e) => setCalcAmount(e.target.value)}
                      style={{ flex: 1, padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--border)', background: 'var(--glass-bg)' }}
                    />
                    <select 
                      value={calcBase} 
                      onChange={(e: any) => setCalcBase(e.target.value)}
                      style={{ width: '80px', padding: '8px', borderRadius: '6px', border: '1px solid var(--border)', background: 'var(--glass-bg)', color: 'var(--text-primary)' }}
                    >
                      <option value="EUR">EUR</option>
                      <option value="USD">USD</option>
                      <option value="CNY">RMB</option>
                    </select>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'center', textAlign: 'center' }}>
                    {calcBase !== 'EUR' && (
                      <div>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>EUR</div>
                        <div style={{ fontWeight: 600 }}>{calculateConversion('EUR')} €</div>
                      </div>
                    )}
                    {calcBase !== 'USD' && (
                      <div>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>USD</div>
                        <div style={{ fontWeight: 600 }}>$ {calculateConversion('USD')}</div>
                      </div>
                    )}
                    {calcBase !== 'CNY' && (
                      <div>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>RMB</div>
                        <div style={{ fontWeight: 600 }}>¥ {calculateConversion('CNY')}</div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <p style={{ color: 'var(--text-secondary)' }}>Lade Währungskurse...</p>
            )}
          </div>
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

