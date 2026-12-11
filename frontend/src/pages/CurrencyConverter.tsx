import { useState, useEffect } from 'react';
import axios from 'axios';
import { ArrowRightLeft, DollarSign } from 'lucide-react';

export default function CurrencyConverter() {
  const [amount, setAmount] = useState<number | string>(1);
  const [fromCurrency, setFromCurrency] = useState('EUR');
  const [toCurrency, setToCurrency] = useState('USD');
  const [result, setResult] = useState<number | null>(null);
  const [rates, setRates] = useState<{ [key: string]: number }>({});
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState('');

  const DEFAULT_RATES: { [key: string]: number } = {
    EUR: 1,
    USD: 1.09,
    CNY: 7.78,
    GBP: 0.86,
    CHF: 0.94,
    TRY: 37.2,
    JPY: 165.5,
    PLN: 4.31,
    CAD: 1.50,
    AUD: 1.63,
  };

  // We use open.er-api with fallback to exchangerate-api
  useEffect(() => {
    const fetchRates = async () => {
      try {
        setLoading(true);
        let data: any = null;
        try {
          const response = await axios.get('https://open.er-api.com/v6/latest/EUR');
          data = response.data;
        } catch (e) {
          console.warn('Primary currency API failed, trying fallback...', e);
          const response = await axios.get('https://api.exchangerate-api.com/v4/latest/EUR');
          data = response.data;
        }

        if (data?.rates && Object.keys(data.rates).length > 0) {
          setRates(data.rates);
          setLastUpdated(data.time_last_update_utc || data.date || new Date().toISOString());
        } else {
          setRates(DEFAULT_RATES);
          setLastUpdated(new Date().toISOString());
        }
      } catch (error) {
        console.error('Error fetching currency rates', error);
        setRates(DEFAULT_RATES);
      } finally {
        setLoading(false);
      }
    };
    fetchRates();
  }, []);

  useEffect(() => {
    handleConvert();
  }, [amount, fromCurrency, toCurrency, rates]);

  const handleConvert = () => {
    if (!amount || isNaN(Number(amount)) || Object.keys(rates).length === 0) {
      setResult(null);
      return;
    }

    const numAmount = Number(amount);
    
    // Convert to EUR first (base), then to target
    if (fromCurrency === toCurrency) {
      setResult(numAmount);
      return;
    }

    const amountInEur = fromCurrency === 'EUR' ? numAmount : numAmount / rates[fromCurrency];
    const finalResult = toCurrency === 'EUR' ? amountInEur : amountInEur * rates[toCurrency];
    
    setResult(finalResult);
  };

  const swapCurrencies = () => {
    setFromCurrency(toCurrency);
    setToCurrency(fromCurrency);
  };

  const currencies = Object.keys(rates).sort();

  return (
    <div className="animate-fade-in" style={{ maxWidth: '600px', margin: '0 auto', paddingTop: '40px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '32px' }}>
        <DollarSign size={28} color="var(--accent-primary)" />
        <h1 style={{ margin: 0 }}>Währungsrechner</h1>
      </div>

      <div className="glass-panel">
        {loading && Object.keys(rates).length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px' }}>Lade Wechselkurse...</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div className="form-group">
              <label>Betrag</label>
              <input 
                type="number" 
                className="form-control" 
                value={amount} 
                onChange={e => setAmount(e.target.value)} 
                min="0"
                step="any"
                placeholder="z.B. 100"
                style={{ fontSize: '18px', padding: '12px' }}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <div className="form-group" style={{ flex: 1, margin: 0 }}>
                <label>Von</label>
                <select 
                  className="form-control" 
                  value={fromCurrency} 
                  onChange={e => setFromCurrency(e.target.value)}
                  style={{ fontSize: '16px', padding: '12px' }}
                >
                  {currencies.map(c => (
                    <option key={`from-${c}`} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <button 
                onClick={swapCurrencies}
                className="btn btn-secondary" 
                style={{ marginTop: '24px', padding: '12px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                title="Währungen tauschen"
              >
                <ArrowRightLeft size={20} />
              </button>

              <div className="form-group" style={{ flex: 1, margin: 0 }}>
                <label>Nach</label>
                <select 
                  className="form-control" 
                  value={toCurrency} 
                  onChange={e => setToCurrency(e.target.value)}
                  style={{ fontSize: '16px', padding: '12px' }}
                >
                  {currencies.map(c => (
                    <option key={`to-${c}`} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            {result !== null && (
              <div style={{ 
                marginTop: '16px', 
                padding: '24px', 
                background: 'rgba(255,255,255,0.05)', 
                borderRadius: '12px',
                textAlign: 'center',
                border: '1px solid var(--border-color)'
              }}>
                <div style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
                  {amount} {fromCurrency} entspricht
                </div>
                <div style={{ fontSize: '32px', fontWeight: 'bold', color: 'var(--accent-primary)' }}>
                  {result.toFixed(2)} {toCurrency}
                </div>
              </div>
            )}

            {lastUpdated && (
              <div style={{ textAlign: 'center', fontSize: '11px', color: 'var(--text-secondary)', marginTop: '8px' }}>
                Kurse vom: {new Date(lastUpdated).toLocaleDateString('de-DE')} (via ExchangeRate-API)
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
