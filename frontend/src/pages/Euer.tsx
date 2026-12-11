import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { PieChart, ArrowUpRight, ArrowDownRight, Calculator } from 'lucide-react';

export default function Euer() {
  const [sales, setSales] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [salesRes, expRes] = await Promise.all([
        axios.get('/api/sales', { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } }),
        axios.get('/api/expenses', { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } })
      ]);
      
      // Only count paid invoices for EÜR (Zufluss-Abfluss-Prinzip)
      const paidSales = salesRes.data.filter((s: any) => s.payment_status === 'beglichen' || s.status === 'paid');
      
      setSales(paidSales);
      setExpenses(expRes.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div style={{ padding: '32px', textAlign: 'center' }}>Lade Daten...</div>;
  }

  // Calculate Totals
  const totalRevenueNet = sales.reduce((sum, s) => sum + s.totalAmount, 0); // Assuming sales.totalAmount is net
  const totalRevenueTax = totalRevenueNet * 0.19; // Simplified: Assuming 19% on all sales for MVP
  const totalRevenueGross = totalRevenueNet + totalRevenueTax;

  const totalExpenseNet = expenses.reduce((sum, e) => sum + e.amount_net, 0);
  const totalExpenseTax = expenses.reduce((sum, e) => sum + (e.amount_gross - e.amount_net), 0);
  const totalExpenseGross = expenses.reduce((sum, e) => sum + e.amount_gross, 0);

  const profitNet = totalRevenueNet - totalExpenseNet;

  return (
    <div style={{ padding: '32px', maxWidth: '1000px', margin: '0 auto' }}>
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '28px', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>Einnahmen-Überschuss-Rechnung (EÜR)</h1>
        <p style={{ color: 'var(--text-secondary)', marginTop: '4px' }}>Vereinfachte Gegenüberstellung von bezahlten Rechnungen und Ausgaben</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '24px', marginBottom: '32px' }}>
        <div className="glass-panel" style={{ padding: '24px', borderLeft: '4px solid var(--success)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '14px' }}>Betriebseinnahmen (Netto)</p>
              <h2 style={{ margin: '8px 0 0 0', fontSize: '32px', color: 'var(--text-primary)' }}>€{totalRevenueNet.toFixed(2)}</h2>
            </div>
            <ArrowUpRight size={24} color="var(--success)" />
          </div>
          <div style={{ marginTop: '16px', fontSize: '12px', color: 'var(--text-secondary)' }}>
            Zzgl. USt: €{totalRevenueTax.toFixed(2)} | Brutto: €{totalRevenueGross.toFixed(2)}
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '24px', borderLeft: '4px solid var(--danger)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '14px' }}>Betriebsausgaben (Netto)</p>
              <h2 style={{ margin: '8px 0 0 0', fontSize: '32px', color: 'var(--text-primary)' }}>€{totalExpenseNet.toFixed(2)}</h2>
            </div>
            <ArrowDownRight size={24} color="var(--danger)" />
          </div>
          <div style={{ marginTop: '16px', fontSize: '12px', color: 'var(--text-secondary)' }}>
            Gezahlte Vorsteuer: €{totalExpenseTax.toFixed(2)} | Brutto: €{totalExpenseGross.toFixed(2)}
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '24px', borderLeft: `4px solid ${profitNet >= 0 ? 'var(--success)' : 'var(--danger)'}` }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '14px' }}>Vorläufiger Gewinn (Netto)</p>
              <h2 style={{ margin: '8px 0 0 0', fontSize: '32px', color: profitNet >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                €{profitNet.toFixed(2)}
              </h2>
            </div>
            <Calculator size={24} color={profitNet >= 0 ? 'var(--success)' : 'var(--danger)'} />
          </div>
          <div style={{ marginTop: '16px', fontSize: '12px', color: 'var(--text-secondary)' }}>
            Umsatzsteh-Zahllast: €{(totalRevenueTax - totalExpenseTax).toFixed(2)}
          </div>
        </div>
      </div>
    </div>
  );
}
