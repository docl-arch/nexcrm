import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Upload, Plus, Trash2, Search } from 'lucide-react';
import { DropZone } from '../components/DropZone';

export default function Expenses() {
  const [expenses, setExpenses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // New Expense form
  const [showModal, setShowModal] = useState(false);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [supplier, setSupplier] = useState('');
  const [category, setCategory] = useState('Sonstiges');
  const [amountNet, setAmountNet] = useState('');
  const [taxRate, setTaxRate] = useState('19');
  const [notes, setNotes] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);

  useEffect(() => {
    fetchExpenses();
  }, []);

  const fetchExpenses = async () => {
    try {
      const res = await axios.get('/api/expenses', {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      setExpenses(res.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      let receipt_url = '';
      if (receiptFile) {
        const formData = new FormData();
        formData.append('file', receiptFile);
        formData.append('entity_type', 'expense');
        const uploadRes = await axios.post('/api/uploads', formData, {
          headers: { 
            'Content-Type': 'multipart/form-data',
            Authorization: `Bearer ${localStorage.getItem('token')}`
          }
        });
        receipt_url = uploadRes.data.file_path;
      }

      await axios.post('/api/expenses', {
        date,
        supplier,
        category,
        amount_net: parseFloat(amountNet),
        tax_rate: parseFloat(taxRate),
        notes,
        receipt_url
      }, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      setShowModal(false);
      resetForm();
      fetchExpenses();
    } catch (e) {
      console.error(e);
      alert('Fehler beim Speichern');
    }
  };

  const resetForm = () => {
    setDate(new Date().toISOString().split('T')[0]);
    setSupplier('');
    setCategory('Sonstiges');
    setAmountNet('');
    setTaxRate('19');
    setNotes('');
    setReceiptFile(null);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Ausgabe wirklich löschen?')) return;
    try {
      await axios.delete(`/api/expenses/${id}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      fetchExpenses();
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div style={{ padding: '32px', maxWidth: '1200px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h1 style={{ fontSize: '28px', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>Belegerfassung & Ausgaben</h1>
          <p style={{ color: 'var(--text-secondary)', marginTop: '4px' }}>Eingangsrechnungen und Kassenbelege verwalten</p>
        </div>
        <button className="c-button c-button--primary" onClick={() => setShowModal(true)}>
          <Plus size={18} style={{ marginRight: '8px' }} />
          Beleg erfassen
        </button>
      </div>

      <div className="glass-panel" style={{ overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: 'rgba(255, 255, 255, 0.02)', borderBottom: '1px solid var(--border-color)' }}>
              <th style={{ padding: '14px 16px', textAlign: 'left' }}>Datum</th>
              <th style={{ padding: '14px 16px', textAlign: 'left' }}>Lieferant / Empfänger</th>
              <th style={{ padding: '14px 16px', textAlign: 'left' }}>Kategorie</th>
              <th style={{ padding: '14px 16px', textAlign: 'right' }}>Betrag (Netto)</th>
              <th style={{ padding: '14px 16px', textAlign: 'right' }}>Betrag (Brutto)</th>
              <th style={{ padding: '14px 16px', textAlign: 'center' }}>Beleg</th>
              <th style={{ padding: '14px 16px', textAlign: 'center' }}>Aktionen</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} style={{ textAlign: 'center', padding: '24px' }}>Lade...</td></tr>
            ) : expenses.length === 0 ? (
              <tr><td colSpan={7} style={{ textAlign: 'center', padding: '24px' }}>Keine Belege vorhanden.</td></tr>
            ) : (
              expenses.map(exp => (
                <tr key={exp.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                  <td style={{ padding: '14px 16px' }}>{new Date(exp.date).toLocaleDateString('de-DE')}</td>
                  <td style={{ padding: '14px 16px', fontWeight: 500 }}>{exp.supplier}</td>
                  <td style={{ padding: '14px 16px' }}>{exp.category}</td>
                  <td style={{ padding: '14px 16px', textAlign: 'right' }}>€{exp.amount_net.toFixed(2)}</td>
                  <td style={{ padding: '14px 16px', textAlign: 'right', fontWeight: 600 }}>€{exp.amount_gross.toFixed(2)}</td>
                  <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                    {exp.receipt_url ? (
                      <a href={`/api${exp.receipt_url}`} target="_blank" rel="noreferrer" style={{ color: 'var(--accent-primary)' }}>Ansehen</a>
                    ) : '-'}
                  </td>
                  <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                    <button onClick={() => handleDelete(exp.id)} style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer' }}>
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)',
          display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000
        }}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: '500px', padding: '32px' }}>
            <h2 style={{ marginTop: 0, marginBottom: '24px' }}>Neuer Beleg</h2>
            <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', gap: '16px' }}>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', marginBottom: '8px', fontSize: '13px' }}>Datum</label>
                  <input type="date" value={date} onChange={e => setDate(e.target.value)} required style={{ width: '100%', padding: '10px', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-color)', color: 'white' }} />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', marginBottom: '8px', fontSize: '13px' }}>Lieferant / Geschäftspartner</label>
                  <input type="text" value={supplier} onChange={e => setSupplier(e.target.value)} required placeholder="z.B. Telekom" style={{ width: '100%', padding: '10px', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-color)', color: 'white' }} />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '16px' }}>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', marginBottom: '8px', fontSize: '13px' }}>Nettobetrag (€)</label>
                  <input type="number" step="0.01" value={amountNet} onChange={e => setAmountNet(e.target.value)} required style={{ width: '100%', padding: '10px', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-color)', color: 'white' }} />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', marginBottom: '8px', fontSize: '13px' }}>Steuersatz (%)</label>
                  <select value={taxRate} onChange={e => setTaxRate(e.target.value)} style={{ width: '100%', padding: '10px', borderRadius: '8px', background: 'rgba(0,0,0,0.5)', border: '1px solid var(--border-color)', color: 'white' }}>
                    <option value="19">19% (Regelsteuersatz)</option>
                    <option value="7">7% (Ermäßigt)</option>
                    <option value="0">0% (Steuerfrei)</option>
                  </select>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontSize: '13px' }}>Kategorie</label>
                <select value={category} onChange={e => setCategory(e.target.value)} style={{ width: '100%', padding: '10px', borderRadius: '8px', background: 'rgba(0,0,0,0.5)', border: '1px solid var(--border-color)', color: 'white' }}>
                  <option value="Wareneinkauf">Wareneinkauf</option>
                  <option value="Büromaterial">Büromaterial</option>
                  <option value="Software/Lizenzen">Software / Lizenzen</option>
                  <option value="Reisekosten">Reisekosten</option>
                  <option value="Miete">Miete</option>
                  <option value="Porto/Telefon">Porto / Telefon</option>
                  <option value="Sonstiges">Sonstiges</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontSize: '13px' }}>Beleg (PDF/Bild)</label>
                <DropZone
                  variant="area"
                  accept="application/pdf,image/*"
                  selectedFiles={receiptFile}
                  onClearSelected={() => setReceiptFile(null)}
                  onFilesSelected={files => setReceiptFile(files[0] || null)}
                  label="Beleg hier ablegen oder klicken"
                  hint="PDF oder Bilddatei (PNG, JPG)"
                />
              </div>

              <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '16px' }}>
                <button type="button" onClick={() => setShowModal(false)} style={{ padding: '10px 16px', background: 'transparent', border: '1px solid var(--border-color)', color: 'white', borderRadius: '8px', cursor: 'pointer' }}>
                  Abbrechen
                </button>
                <button type="submit" className="c-button c-button--primary">
                  Speichern
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
