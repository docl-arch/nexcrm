import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
  X, Check, AlertTriangle, FileText, Printer, Calculator, UserCheck, Shield, Gift, Sparkles, Eye, ArrowRight
} from 'lucide-react';
import { fetchContractModules, openContractPrintWindow } from '../utils/contractPrintRenderer';
import { ContractGiftsEditor } from './ContractGiftsEditor';
import { type ContractGiftSlot, createEmptyGiftSlots } from '../utils/contractGifts';

interface Product {
  id: string;
  name: string;
  price?: number;
  model?: string;
  category?: { name: string };
}

interface CreateInstallmentContractModalProps {
  isOpen: boolean;
  onClose: () => void;
  customer: any;
  onContractCreated: (contract: any) => void;
}

export const CreateInstallmentContractModal: React.FC<CreateInstallmentContractModalProps> = ({
  isOpen,
  onClose,
  customer,
  onContractCreated
}) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [customTitle, setCustomTitle] = useState<string>('');
  const [contractNumber, setContractNumber] = useState<string>('');
  const [startDate, setStartDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [basePriceNet, setBasePriceNet] = useState<number>(0);
  const [vatRate] = useState<number>(19); // 19% standard
  const [downPaymentNet, setDownPaymentNet] = useState<number>(0);
  const [installmentDuration, setInstallmentDuration] = useState<number>(12);
  const [warranty, setWarranty] = useState<string>('2 Jahre');
  const [serialNumber, setSerialNumber] = useState<string>('');
  const [deliveryDays, setDeliveryDays] = useState<number>(14);

  // Gifts (10 checkboxes with text inputs)
  const [giftSlots, setGiftSlots] = useState<ContractGiftSlot[]>(createEmptyGiftSlots());

  // Commercial / Customer overrides
  const [companyName, setCompanyName] = useState<string>('');
  const [dobGewerbe, setDobGewerbe] = useState<string>('');

  // Guarantor
  const [hasGuarantor, setHasGuarantor] = useState<boolean>(false);
  const [guarantorFirstName, setGuarantorFirstName] = useState<string>('');
  const [guarantorLastName, setGuarantorLastName] = useState<string>('');
  const [guarantorStreet, setGuarantorStreet] = useState<string>('');
  const [guarantorZipOrt, setGuarantorZipOrt] = useState<string>('');
  const [guarantorDob, setGuarantorDob] = useState<string>('');
  const [guarantorPhone, setGuarantorPhone] = useState<string>('');
  const [guarantorEmail, setGuarantorEmail] = useState<string>('');

  // Preview & Submit state
  const [loading, setLoading] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [createdContract, setCreatedContract] = useState<any | null>(null);

  useEffect(() => {
    if (isOpen && customer) {
      // Load products
      axios.get('/api/products')
        .then(res => {
          const sorted = (res.data || []).sort((a: any, b: any) => (a.name || '').localeCompare(b.name || '', 'de', { sensitivity: 'base' }));
          setProducts(sorted);
        })
        .catch(err => console.error('Failed to load products', err));

      // Generate suggested contract number
      const randomSuffix = Math.floor(1000 + Math.random() * 9000);
      setContractNumber(`RK-${new Date().getFullYear()}-${randomSuffix}`);

      // Pre-fill customer data
      setCompanyName(customer.company_name || '');
      setStartDate(new Date().toISOString().split('T')[0]);
      setGiftSlots(createEmptyGiftSlots());
      setCreatedContract(null);
      setErrorMsg('');
    }
  }, [isOpen, customer]);

  if (!isOpen || !customer) return null;

  // Pricing calculations
  const totalNet = basePriceNet;
  const vatAmount = totalNet * (vatRate / 100);
  const totalGross = totalNet + vatAmount;

  const downPaymentGross = downPaymentNet * (1 + vatRate / 100);
  const restNet = Math.max(0, totalNet - downPaymentNet);
  const restGross = restNet * (1 + vatRate / 100);

  const monthlyRateGross = installmentDuration > 0 ? restGross / installmentDuration : 0;
  const monthlyRateNet = monthlyRateGross / (1 + vatRate / 100);

  const handleProductSelect = (prodId: string) => {
    setSelectedProductId(prodId);
    const prod = products.find(p => p.id === prodId);
    if (prod) {
      setCustomTitle(prod.name);
      if (prod.price) setBasePriceNet(prod.price);
    }
  };

  const validateContract = (): boolean => {
    if (!contractNumber.trim()) {
      setErrorMsg('Bitte geben Sie eine Vertragsnummer ein.');
      return false;
    }
    if (totalNet <= 0) {
      setErrorMsg('Der Kaufpreis muss größer als 0 sein.');
      return false;
    }
    if (downPaymentNet > totalNet) {
      setErrorMsg('Die Anzahlung darf den Gesamtkaufpreis nicht übersteigen.');
      return false;
    }
    if (installmentDuration < 1) {
      setErrorMsg('Die Ratenanzahl muss mindestens 1 Monat betragen.');
      return false;
    }
    setErrorMsg('');
    return true;
  };

  const buildContractPayload = (modulesSnapshot?: any[]) => {
    return {
      title: customTitle || 'Ratenkaufvertrag für ein Gerät',
      contract_number: contractNumber,
      customer_id: customer.id,
      contract_type: 'Ratenkaufvertrag',
      start_date: startDate,
      amount: totalNet,
      installment_duration: installmentDuration,
      down_payment: downPaymentNet,
      delivery_days: deliveryDays,
      product_id: selectedProductId || null,
      serial_number: serialNumber || null,
      warranty: warranty || null,
      gifts_json: JSON.stringify(giftSlots),
      company_name_gewerbe: companyName || customer.company_name || null,
      dob_gewerbe: dobGewerbe || null,
      last_name_gewerbe: customer.last_name || customer.contact_person || null,
      first_name_gewerbe: customer.first_name || null,
      street_gewerbe: customer.street || null,
      zip_ort_gewerbe: `${customer.zip || ''} ${customer.city || ''}`.trim() || null,
      phone_gewerbe: customer.phone || customer.mobile || null,
      email_gewerbe: customer.email || null,
      country_gewerbe: customer.country_code === 'DE' ? 'Deutschland' : (customer.country_code || 'Deutschland'),
      guarantor_first_name: hasGuarantor ? guarantorFirstName : null,
      guarantor_last_name: hasGuarantor ? guarantorLastName : null,
      guarantor_street: hasGuarantor ? guarantorStreet : null,
      guarantor_zip_ort: hasGuarantor ? guarantorZipOrt : null,
      guarantor_dob: hasGuarantor ? guarantorDob : null,
      guarantor_phone: hasGuarantor ? guarantorPhone : null,
      guarantor_email: hasGuarantor ? guarantorEmail : null,
      template_snapshot: modulesSnapshot ? JSON.stringify(modulesSnapshot) : null,
      is_finalized: true
    };
  };

  const handlePreview = async () => {
    if (!validateContract()) return;

    // Fetch active modules
    const modules = await fetchContractModules('Ratenkaufvertrag');
    const mockContract = {
      ...buildContractPayload(modules),
      customer,
      product: products.find(p => p.id === selectedProductId) || { name: customTitle || 'DOC Laser Gerät' }
    };

    openContractPrintWindow(mockContract, modules);
  };

  const handleSave = async () => {
    if (!validateContract()) return;

    setSubmitting(true);
    setErrorMsg('');

    try {
      // 1. Fetch current active modules as immutable snapshot
      const activeModules = await fetchContractModules('Ratenkaufvertrag');
      
      // 2. Prepare payload with snapshot
      const payload = buildContractPayload(activeModules);

      // 3. Save to backend
      const res = await axios.post('/api/contracts', payload);
      setCreatedContract(res.data);
      onContractCreated(res.data);
    } catch (err: any) {
      console.error('Error saving contract:', err);
      setErrorMsg(err.response?.data?.error || 'Fehler beim Speichern des Vertrags.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'rgba(0, 0, 0, 0.75)',
      backdropFilter: 'blur(5px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      padding: '20px'
    }}>
      <div style={{
        background: 'var(--panel-bg, #111827)',
        border: '1px solid var(--border-color, #374151)',
        borderRadius: '12px',
        width: '100%',
        maxWidth: '920px',
        maxHeight: '92vh',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
        overflow: 'hidden'
      }}>
        {/* Header */}
        <div style={{
          padding: '16px 24px',
          borderBottom: '1px solid var(--border-color, #374151)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: 'rgba(15, 23, 42, 0.6)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <FileText size={22} color="var(--accent-primary, #00B8EC)" />
            <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 600 }}>
              Vertrag erstellen &rarr; Ratenkaufvertrag
            </h3>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-secondary, #9ca3af)',
              cursor: 'pointer',
              padding: '4px'
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Content Body */}
        <div style={{ padding: '24px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '20px' }}>

          {createdContract ? (
            /* Success confirmation screen */
            <div style={{
              textAlign: 'center',
              padding: '30px 20px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '16px'
            }}>
              <div style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                background: 'rgba(16, 185, 129, 0.2)',
                color: 'var(--success, #10b981)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <Check size={36} />
              </div>
              <h3 style={{ margin: 0, fontSize: '20px' }}>Ratenkaufvertrag erfolgreich erstellt!</h3>
              <p style={{ color: 'var(--text-secondary)', maxWidth: '500px', fontSize: '14px', margin: 0 }}>
                Der Vertrag mit der Nummer <strong>{createdContract.contract_number}</strong> wurde im Kundenprofil archiviert. Die Textbausteine wurden rechtssicher als Snapshot fest verankert.
              </p>

              <div style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => openContractPrintWindow(createdContract)}
                  style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 20px', fontSize: '14px' }}
                >
                  <Printer size={18} />
                  Jetzt drucken / PDF erzeugen
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={onClose}
                  style={{ padding: '10px 20px', fontSize: '14px' }}
                >
                  Schließen
                </button>
              </div>
            </div>
          ) : (
            <>
              {errorMsg && (
                <div style={{
                  padding: '12px 16px',
                  background: 'rgba(239, 68, 68, 0.15)',
                  borderLeft: '4px solid var(--danger, #ef4444)',
                  borderRadius: '4px',
                  color: '#fca5a5',
                  fontSize: '13px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  <AlertTriangle size={18} color="var(--danger, #ef4444)" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Customer summary */}
              <div style={{
                background: 'rgba(15, 23, 42, 0.4)',
                border: '1px solid var(--border-color)',
                borderRadius: '8px',
                padding: '14px 18px',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: '12px',
                fontSize: '13px'
              }}>
                <div>
                  <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '11px' }}>Kunde / Vertragspartner</span>
                  <strong>{customer.company_name || `${customer.first_name || ''} ${customer.last_name || customer.contact_person || ''}`}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '11px' }}>Kundennummer</span>
                  <strong>{customer.customer_number || '—'}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '11px' }}>Adresse</span>
                  <span>{customer.street}, {customer.zip} {customer.city}</span>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '11px' }}>E-Mail & Telefon</span>
                  <span>{customer.email || '—'} &middot; {customer.phone || '—'}</span>
                </div>
              </div>

              {/* Grid 2 Columns: Contract Data & Financial Calculation */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>

                {/* Left Column: Device and Contract Metadata */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <h4 style={{ margin: 0, fontSize: '14px', color: 'var(--accent-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <FileText size={16} /> Vertrags- & Gerätedaten
                  </h4>

                  <div className="form-group">
                    <label style={{ fontSize: '12px', fontWeight: 600 }}>Vertragsnummer</label>
                    <input
                      type="text"
                      className="form-control"
                      value={contractNumber}
                      onChange={e => setContractNumber(e.target.value)}
                      placeholder="z.B. RK-2026-001"
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label style={{ fontSize: '12px', fontWeight: 600 }}>Gerät aus Katalog auswählen (optional)</label>
                    <select
                      className="form-control"
                      value={selectedProductId}
                      onChange={e => handleProductSelect(e.target.value)}
                    >
                      <option value="">-- Eigenes Gerät / Manuell eingeben --</option>
                      {products.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.name} {p.price ? `(${p.price.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € netto)` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label style={{ fontSize: '12px', fontWeight: 600 }}>Gerätebezeichnung im Vertrag</label>
                    <input
                      type="text"
                      className="form-control"
                      value={customTitle}
                      onChange={e => setCustomTitle(e.target.value)}
                      placeholder="z. B. DOC Laser Titanium 4-Wellen Triple Diode"
                      required
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <div className="form-group">
                      <label style={{ fontSize: '12px', fontWeight: 600 }}>Seriennummer</label>
                      <input
                        type="text"
                        className="form-control"
                        value={serialNumber}
                        onChange={e => setSerialNumber(e.target.value)}
                        placeholder="z. B. DL-2026-X88"
                      />
                    </div>
                    <div className="form-group">
                      <label style={{ fontSize: '12px', fontWeight: 600 }}>Garantiedauer</label>
                      <input
                        type="text"
                        className="form-control"
                        value={warranty}
                        onChange={e => setWarranty(e.target.value)}
                        placeholder="2 Jahre"
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <div className="form-group">
                      <label style={{ fontSize: '12px', fontWeight: 600 }}>Vertragsdatum</label>
                      <input
                        type="date"
                        className="form-control"
                        value={startDate}
                        onChange={e => setStartDate(e.target.value)}
                      />
                    </div>
                    <div className="form-group">
                      <label style={{ fontSize: '12px', fontWeight: 600 }}>Lieferzeit (Werktage)</label>
                      <input
                        type="number"
                        className="form-control"
                        value={deliveryDays}
                        onChange={e => setDeliveryDays(parseInt(e.target.value) || 14)}
                      />
                    </div>
                  </div>

                  {/* Gifts & Included items (10 checkboxes) */}
                  <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '12px' }}>
                    <ContractGiftsEditor gifts={giftSlots} onChange={setGiftSlots} />
                  </div>

                </div>

                {/* Right Column: Pricing & Calculation Engine */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <h4 style={{ margin: 0, fontSize: '14px', color: 'var(--accent-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Calculator size={16} /> Ratenkauf-Kalkulator & Zahlungsplan
                  </h4>

                  <div className="form-group">
                    <label style={{ fontSize: '12px', fontWeight: 600 }}>Kaufpreis Netto (€)</label>
                    <input
                      type="number"
                      step="0.01"
                      className="form-control"
                      value={basePriceNet || ''}
                      onChange={e => setBasePriceNet(parseFloat(e.target.value) || 0)}
                      placeholder="0.00"
                      required
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <div className="form-group">
                      <label style={{ fontSize: '12px', fontWeight: 600 }}>Anzahlung Netto (€)</label>
                      <input
                        type="number"
                        step="0.01"
                        className="form-control"
                        value={downPaymentNet || ''}
                        onChange={e => setDownPaymentNet(parseFloat(e.target.value) || 0)}
                        placeholder="0.00"
                      />
                    </div>
                    <div className="form-group">
                      <label style={{ fontSize: '12px', fontWeight: 600 }}>Laufzeit (Monate)</label>
                      <select
                        className="form-control"
                        value={installmentDuration}
                        onChange={e => setInstallmentDuration(parseInt(e.target.value) || 12)}
                      >
                        <option value="6">6 Monate</option>
                        <option value="12">12 Monate</option>
                        <option value="18">18 Monate</option>
                        <option value="24">24 Monate</option>
                        <option value="36">36 Monate</option>
                        <option value="48">48 Monate</option>
                      </select>
                    </div>
                  </div>

                  {/* Summary Box with live calculation */}
                  <div style={{
                    background: 'rgba(0, 184, 236, 0.08)',
                    border: '1px solid rgba(0, 184, 236, 0.25)',
                    borderRadius: '8px',
                    padding: '14px',
                    fontSize: '13px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>Kaufpreis Netto:</span>
                      <span>{totalNet.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>zzgl. 19% MwSt.:</span>
                      <span>{vatAmount.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '4px' }}>
                      <span>Gesamtkaufpreis Brutto:</span>
                      <span style={{ color: 'var(--accent-primary)' }}>{totalGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#10b981', marginTop: '4px' }}>
                      <span>Anzahlung Brutto:</span>
                      <span>{downPaymentGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}>
                      <span>Offener Restbetrag Brutto:</span>
                      <span>{restGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €</span>
                    </div>
                    <div style={{
                      marginTop: '6px',
                      padding: '8px 10px',
                      background: 'rgba(16, 185, 129, 0.15)',
                      borderRadius: '6px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontWeight: 700
                    }}>
                      <span>Monatliche Rate ({installmentDuration}x):</span>
                      <span style={{ fontSize: '15px', color: 'var(--success, #10b981)' }}>
                        {monthlyRateGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € brutto
                      </span>
                    </div>
                  </div>

                  {/* Guarantor Accordion */}
                  <div style={{
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                    padding: '12px',
                    background: hasGuarantor ? 'rgba(59, 130, 246, 0.05)' : 'transparent'
                  }}>
                    <label style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      cursor: 'pointer',
                      fontWeight: 600,
                      fontSize: '13px'
                    }}>
                      <input
                        type="checkbox"
                        checked={hasGuarantor}
                        onChange={e => setHasGuarantor(e.target.checked)}
                      />
                      <Shield size={16} color="var(--accent-primary)" />
                      Selbstschuldnerischen Bürgen hinterlegen
                    </label>

                    {hasGuarantor && (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '12px' }}>
                        <input
                          type="text"
                          className="form-control"
                          placeholder="Vorname Bürge"
                          value={guarantorFirstName}
                          onChange={e => setGuarantorFirstName(e.target.value)}
                        />
                        <input
                          type="text"
                          className="form-control"
                          placeholder="Nachname Bürge"
                          value={guarantorLastName}
                          onChange={e => setGuarantorLastName(e.target.value)}
                        />
                        <input
                          type="text"
                          className="form-control"
                          placeholder="Straße & Hausnummer"
                          value={guarantorStreet}
                          onChange={e => setGuarantorStreet(e.target.value)}
                          style={{ gridColumn: 'span 2' }}
                        />
                        <input
                          type="text"
                          className="form-control"
                          placeholder="PLZ & Ort"
                          value={guarantorZipOrt}
                          onChange={e => setGuarantorZipOrt(e.target.value)}
                        />
                        <input
                          type="date"
                          className="form-control"
                          placeholder="Geburtsdatum Bürge"
                          value={guarantorDob}
                          onChange={e => setGuarantorDob(e.target.value)}
                        />
                        <input
                          type="text"
                          className="form-control"
                          placeholder="Telefon"
                          value={guarantorPhone}
                          onChange={e => setGuarantorPhone(e.target.value)}
                        />
                        <input
                          type="email"
                          className="form-control"
                          placeholder="E-Mail"
                          value={guarantorEmail}
                          onChange={e => setGuarantorEmail(e.target.value)}
                        />
                      </div>
                    )}
                  </div>

                </div>

              </div>
            </>
          )}

        </div>

        {/* Footer Actions */}
        {!createdContract && (
          <div style={{
            padding: '16px 24px',
            borderTop: '1px solid var(--border-color, #374151)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            background: 'rgba(15, 23, 42, 0.6)'
          }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handlePreview}
              style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
            >
              <Eye size={16} />
              Vollständige Vertragsvorschau anzeigen
            </button>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onClose}
              >
                Abbrechen
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSave}
                disabled={submitting}
                style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
              >
                <Check size={16} />
                {submitting ? 'Erstelle & Archiviere...' : 'Vertrag verbindlich erstellen & speichern'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
