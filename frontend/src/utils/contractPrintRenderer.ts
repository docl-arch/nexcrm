import axios from 'axios';
import { getActiveGiftTexts, escapeGiftHtml } from './contractGifts';

export interface PlaceholderData {
  kunde?: {
    vorname?: string;
    nachname?: string;
    firma?: string;
    strasse?: string;
    plz?: string;
    ort?: string;
    land?: string;
    email?: string;
    telefon?: string;
    geburtsdatum?: string;
    kundennummer?: string;
  };
  geraet?: {
    bezeichnung?: string;
    modell?: string;
    menge?: string | number;
    zustand?: string;
    garantie?: string;
  };
  vertrag?: {
    nummer?: string;
    datum?: string;
    gesamtbetrag?: string;
    mwst_satz?: string;
    anzahlung?: string;
    anzahlung_faellig?: string;
    restbetrag?: string;
    ratenanzahl?: string | number;
    ratenbetrag?: string;
    erste_rate?: string;
    abschlussrate?: string;
  };
  buerge?: {
    vorname?: string;
    nachname?: string;
    adresse?: string;
    geburtsdatum?: string;
    telefon?: string;
    email?: string;
  };
  firma?: {
    name?: string;
    adresse?: string;
    iban?: string;
    bic?: string;
    email?: string;
  };
  // Extra helper tokens
  GesamtbetragMwSt?: string;
  AnzahlungMwSt?: string;
  RestbetragMwSt?: string;
  FestRaten?: string | number;
  AbschlussrateMwSt?: string;
  GesamtbetragMwSt3?: string;
}

export function replacePlaceholders(template: string, data: PlaceholderData): string {
  if (!template) return '';
  let result = template;
  const flatMap: Record<string, string> = {
    'kunde.vorname': data.kunde?.vorname || '',
    'kunde.nachname': data.kunde?.nachname || '',
    'kunde.firma': data.kunde?.firma || '',
    'kunde.strasse': data.kunde?.strasse || '',
    'kunde.plz': data.kunde?.plz || '',
    'kunde.ort': data.kunde?.ort || '',
    'kunde.land': data.kunde?.land || 'Deutschland',
    'kunde.email': data.kunde?.email || '',
    'kunde.telefon': data.kunde?.telefon || '',
    'kunde.geburtsdatum': data.kunde?.geburtsdatum || '',
    'kunde.kundennummer': data.kunde?.kundennummer || '',

    'geraet.bezeichnung': data.geraet?.bezeichnung || '',
    'geraet.modell': data.geraet?.modell || data.geraet?.bezeichnung || '',
    'geraet.menge': String(data.geraet?.menge ?? 1),
    'geraet.zustand': data.geraet?.zustand || 'neu / unbenutzt',
    'geraet.garantie': data.geraet?.garantie || '2 Jahre',

    'vertrag.nummer': data.vertrag?.nummer || '',
    'vertrag.datum': data.vertrag?.datum || new Date().toLocaleDateString('de-DE'),
    'vertrag.gesamtbetrag': data.vertrag?.gesamtbetrag || '0,00 €',
    'vertrag.mwst_satz': data.vertrag?.mwst_satz || '19',
    'vertrag.anzahlung': data.vertrag?.anzahlung || '0,00 €',
    'vertrag.anzahlung_faellig': data.vertrag?.anzahlung_faellig || 'sofort nach Vertragsschluss',
    'vertrag.restbetrag': data.vertrag?.restbetrag || '0,00 €',
    'vertrag.ratenanzahl': String(data.vertrag?.ratenanzahl ?? 12),
    'vertrag.ratenbetrag': data.vertrag?.ratenbetrag || '0,00 €',
    'vertrag.erste_rate': data.vertrag?.erste_rate || 'zum 1. des Folgemonats',
    'vertrag.abschlussrate': data.vertrag?.abschlussrate || data.vertrag?.ratenbetrag || '0,00 €',

    'buerge.vorname': data.buerge?.vorname || '',
    'buerge.nachname': data.buerge?.nachname || '',
    'buerge.adresse': data.buerge?.adresse || '',
    'buerge.geburtsdatum': data.buerge?.geburtsdatum || '',
    'buerge.telefon': data.buerge?.telefon || '',
    'buerge.email': data.buerge?.email || '',

    'firma.name': data.firma?.name || 'DOC Laser GmbH',
    'firma.adresse': data.firma?.adresse || 'Auf dem Sand 34, 40721 Hilden',
    'firma.iban': data.firma?.iban || 'DE31 3004 0000 0106 7180 00',
    'firma.bic': data.firma?.bic || 'COBADEFFXXX',
    'firma.email': data.firma?.email || 'info@doclaser.de'
  };

  // Replace standard {{key}} placeholders
  for (const [key, value] of Object.entries(flatMap)) {
    const regex = new RegExp(`{{\\s*${key}\\s*}}`, 'gi');
    result = result.replace(regex, value);
  }

  // Also replace contextual helper tokens like GesamtbetragMwSt, AnzahlungMwSt etc.
  if (data.GesamtbetragMwSt) result = result.replace(/GesamtbetragMwSt3?/g, data.GesamtbetragMwSt);
  if (data.AnzahlungMwSt) result = result.replace(/AnzahlungMwSt/g, data.AnzahlungMwSt);
  if (data.RestbetragMwSt) result = result.replace(/RestbetragMwSt/g, data.RestbetragMwSt);
  if (data.FestRaten) result = result.replace(/FestRaten/g, String(data.FestRaten));
  if (data.AbschlussrateMwSt) result = result.replace(/AbschlussrateMwSt/g, data.AbschlussrateMwSt);

  return result;
}

export function markdownToHtml(text: string): string {
  if (!text) return '';
  
  const trimmedText = text.trim();
  if (trimmedText.startsWith('<table') || trimmedText.startsWith('<div')) {
    return trimmedText;
  }

  const lines = text.split('\n');
  let inTable = false;
  let tableRows: string[] = [];
  let htmlLines: string[] = [];

  const flushTable = () => {
    if (tableRows.length > 0) {
      let tableHtml = '<table class="data-table" style="width: 100%; border-collapse: collapse; margin: 6px 0; font-size: 8pt;">';
      tableRows.forEach((row, idx) => {
        const rawCells = row.split('|').map(c => c.trim());
        const cells = rawCells.slice(1, rawCells.length - 1);
        if (cells.length === 0) return;
        // Ignore separator row |--|--|
        if (cells.every(c => /^:?-+:?$/.test(c))) return;

        const isHeader = idx === 0 && tableRows.length > 1 && tableRows[1].includes('---');
        const tag = isHeader ? 'th' : 'td';
        tableHtml += '<tr>';
        cells.forEach(c => {
          tableHtml += `<${tag} style="border: 1px solid #cbd5e1; padding: 3px 6px; ${isHeader ? 'background: #f1f5f9; font-weight: 600;' : ''}">${c}</${tag}>`;
        });
        tableHtml += '</tr>';
      });
      tableHtml += '</table>';
      htmlLines.push(tableHtml);
      tableRows = [];
    }
    inTable = false;
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      inTable = true;
      tableRows.push(trimmed);
    } else {
      if (inTable) flushTable();
      if (trimmed.startsWith('- ') || trimmed.startsWith('• ') || trimmed.startsWith('* ')) {
        htmlLines.push(`<li style="margin-left: 16px; margin-bottom: 1px; font-size: 8pt;">${trimmed.substring(2)}</li>`);
      } else if (trimmed === '') {
        htmlLines.push('<div style="height: 4px;"></div>');
      } else {
        // Tab-separated columns (e.g. Geschenk1 \t Geschenk6 or signature fields)
        if (line.includes('\t')) {
          const parts = line.split('\t').filter(Boolean);
          if (parts.length > 1) {
            const colsHtml = parts.map(p => `<div style="flex: 1; min-width: 0;">${p.trim()}</div>`).join('');
            htmlLines.push(`<div style="display: flex; gap: 14px; margin-bottom: 2px; font-size: 8pt;">${colsHtml}</div>`);
            continue;
          }
        }
        htmlLines.push(`<div style="margin-bottom: 3px; font-size: 8pt;">${trimmed}</div>`);
      }
    }
  }

  if (inTable) flushTable();

  return htmlLines.join('\n');
}

export interface ContractModuleItem {
  id: string;
  code: string;
  title: string;
  section: string;
  content: string;
  sort_order: number;
  is_active: boolean;
}

export const isModuleActive = (m: any): boolean => {
  if (!m) return false;
  if (m.is_active === false || m.is_active === 0 || m.is_active === '0' || m.is_active === 'false') return false;
  return Boolean(m.is_active);
};

export async function fetchContractModules(contractType: string = 'Ratenkaufvertrag'): Promise<ContractModuleItem[]> {
  try {
    let res = await axios.get(`/api/contract-modules?contract_type=${encodeURIComponent(contractType)}`);
    if ((!res.data || res.data.length === 0) && contractType !== 'Ratenkaufvertrag') {
      res = await axios.get('/api/contract-modules?contract_type=Ratenkaufvertrag');
    }
    return res.data;
  } catch (error) {
    console.error('Error fetching contract modules:', error);
    return [];
  }
}

export async function generateContractPrintHtml(contract: any, modulesOverride?: ContractModuleItem[]): Promise<string> {
  let modules: ContractModuleItem[] = [];

  // Check if contract has an immutable template_snapshot
  if (contract.template_snapshot) {
    try {
      const parsed = typeof contract.template_snapshot === 'string'
        ? JSON.parse(contract.template_snapshot)
        : contract.template_snapshot;
      if (Array.isArray(parsed) && parsed.length > 0) {
        modules = parsed;
      }
    } catch (e) {
      console.error('Failed to parse contract template_snapshot:', e);
    }
  }

  // Otherwise use override or fetch live from backend
  if (modules.length === 0) {
    if (modulesOverride && modulesOverride.length > 0) {
      modules = modulesOverride;
    } else {
      modules = await fetchContractModules(contract.contract_type || 'Ratenkaufvertrag');
    }
  }

  // Live inactive check: fetch current state of modules so that if a module is deactivated globally,
  // it is also omitted from snapshot contracts
  const liveInactiveCodes = new Set<string>();
  try {
    const liveModules = await fetchContractModules('Ratenkaufvertrag');
    if (Array.isArray(liveModules)) {
      liveModules.forEach(lm => {
        if (!isModuleActive(lm)) {
          liveInactiveCodes.add(lm.code);
        }
      });
    }
  } catch (err) {
    console.error('Error fetching live modules for inactive check:', err);
  }

  // Filter active modules and sort
  const activeModules = modules
    .filter(m => isModuleActive(m) && !liveInactiveCodes.has(m.code))
    .sort((a, b) => {
      if (a.section !== b.section) return a.section.localeCompare(b.section);
      return (a.sort_order || 0) - (b.sort_order || 0);
    });

  // Calculate pricing & installments
  const baseAmount = parseFloat(contract.amount) || 0;
  let additionalTotal = 0;
  const giftItems: string[] = [...getActiveGiftTexts(contract.gifts_json)];

  if (contract.additional_products) {
    try {
      const addProds = JSON.parse(contract.additional_products);
      if (Array.isArray(addProds)) {
        addProds.forEach((ap: any) => {
          if (ap.isGift) {
            giftItems.push(`${ap.name || 'Gratis-Zugabe'} (${ap.quantity || 1}x)`);
          } else {
            additionalTotal += (ap.quantity || 1) * (ap.price || 0);
          }
        });
      }
    } catch (e) {
      console.error('Error parsing additional_products', e);
    }
  }

  const totalNet = baseAmount + additionalTotal;
  const vatRate = 0.19;
  const vat = totalNet * vatRate;
  const totalGross = totalNet + vat;

  const installmentDur = contract.installment_duration || 12;
  const downPaymentNet = contract.down_payment !== undefined && contract.down_payment !== null ? parseFloat(contract.down_payment) : 0;
  const downPaymentGross = downPaymentNet * 1.19;

  const restNet = Math.max(0, totalNet - downPaymentNet);
  const restGross = restNet * 1.19;

  const monthlyRateGross = installmentDur > 0 ? restGross / installmentDur : 0;
  const monthlyRateNet = monthlyRateGross / 1.19;
  const abschlussRateGross = monthlyRateGross;

  const customerLastName = (contract.last_name_gewerbe || contract.customer?.last_name || contract.customer?.contact_person || '').trim();
  const customerFirstName = (contract.first_name_gewerbe || contract.customer?.first_name || '').trim();
  const customerFullName = `${customerFirstName} ${customerLastName}`.trim();

  const nameParts = [customerFirstName, customerLastName].filter(Boolean);
  const displayName = nameParts.length > 0 ? nameParts.join(' ') : (contract.company_name_gewerbe || contract.customer?.company_name || 'Kunde');
  const pdfTitle = [displayName, contract.contract_number].filter(Boolean).join(' ');

  const formattedStartDate = contract.start_date ? new Date(contract.start_date).toLocaleDateString('de-DE') : new Date().toLocaleDateString('de-DE');

  // Prepare placeholder data
  const placeholderData: PlaceholderData = {
    kunde: {
      vorname: customerFirstName,
      nachname: customerLastName,
      firma: contract.company_name_gewerbe || contract.customer?.company_name || customerFullName,
      strasse: contract.street_gewerbe || contract.customer?.street || '',
      plz: contract.zip_ort_gewerbe ? contract.zip_ort_gewerbe.split(' ')[0] : (contract.customer?.zip || contract.customer?.zip_code || ''),
      ort: contract.zip_ort_gewerbe ? contract.zip_ort_gewerbe.split(' ').slice(1).join(' ') : (contract.customer?.city || ''),
      land: contract.country_gewerbe || (contract.customer?.country_code === 'DE' ? 'Deutschland' : contract.customer?.country_code) || 'Deutschland',
      email: contract.email_gewerbe || contract.customer?.email || '',
      telefon: contract.phone_gewerbe || contract.customer?.phone || contract.customer?.mobile || '',
      geburtsdatum: contract.dob_gewerbe || '',
      kundennummer: contract.customer?.customer_number || '—'
    },
    geraet: {
      bezeichnung: contract.product?.name || contract.title || 'DOC Laser System',
      modell: contract.product?.model || contract.product?.name || 'DOC Laser System',
      menge: (contract as any).quantity || 1,
      zustand: contract.device_condition || contract.product_condition || 'neu / unbenutzt',
      garantie: contract.warranty || '2 Jahre'
    },
    vertrag: {
      nummer: contract.contract_number || 'VTR-ENTWURF',
      datum: formattedStartDate,
      gesamtbetrag: `${totalGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`,
      mwst_satz: '19',
      anzahlung: `${downPaymentGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`,
      anzahlung_faellig: 'sofort nach Vertragsschluss',
      restbetrag: `${restGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`,
      ratenanzahl: installmentDur,
      ratenbetrag: `${monthlyRateGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`,
      erste_rate: 'am Anfang des Folgemonats nach Zustellung',
      abschlussrate: `${abschlussRateGross.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`
    },
    buerge: {
      vorname: contract.guarantor_first_name || '',
      nachname: contract.guarantor_last_name || '',
      adresse: [contract.guarantor_street, contract.guarantor_zip_ort].filter(Boolean).join(', '),
      geburtsdatum: contract.guarantor_dob || '',
      telefon: contract.guarantor_phone || '',
      email: contract.guarantor_email || ''
    },
    firma: {
      name: 'DOC Laser GmbH',
      adresse: 'Auf dem Sand 34, 40721 Hilden',
      iban: 'DE31 3004 0000 0106 7180 00',
      bic: 'COBADEFFXXX',
      email: 'info@doclaser.de'
    },
    GesamtbetragMwSt: `${vat.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`,
    AnzahlungMwSt: `${(downPaymentGross - downPaymentNet).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`,
    RestbetragMwSt: `${(restGross - restNet).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`,
    FestRaten: installmentDur,
    AbschlussrateMwSt: `${(monthlyRateGross - monthlyRateNet).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`,
    GesamtbetragMwSt3: `${vat.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`
  };

  // Generate QR Code for Payment notice (EPC / GiroCode)
  let qrDataUrl = '';
  try {
    const QRCode = (await import('qrcode')).default;
    const cleanIban = 'DE31300400000106718000';
    const amountVal = downPaymentGross > 0 ? downPaymentGross.toFixed(2) : totalGross.toFixed(2);
    const epcString = `BCD\n002\n1\nSCT\nCOBADEFFXXX\nDOC Laser GmbH\n${cleanIban}\nEUR${amountVal}\n\n\nKD ${placeholderData.kunde?.kundennummer || ''} ${contract.contract_number || ''}\n`;
    qrDataUrl = await QRCode.toDataURL(epcString, { width: 140, margin: 1 });
  } catch (err) {
    console.error('QR code generation failed:', err);
  }

  // Filter modules helper
  const getModulesByCodes = (codes: string[]): ContractModuleItem[] => {
    return codes.map(c => activeModules.find(m => m.code === c)).filter(Boolean) as ContractModuleItem[];
  };

  // Split modules across 11 discrete DIN A4 pages
  // Page 1: Kaufvertrag Teil 1 (Bestellung, Leistungen, Geschenke, Fertigung, Käuferdaten)
  const page1Codes = [
    'ratenkauf_kv_header',
    'ratenkauf_kv_leistungen',
    'ratenkauf_kv_geschenke',
    'ratenkauf_kv_auftragsfertigung',
    'ratenkauf_kv_gewerblich'
  ];

  // Page 2: Kaufvertrag Teil 2 (Ratenzahlungsplan & Vertragsklauseln)
  const page2Codes = [
    'ratenkauf_kv_ratenzahlung',
    'ratenkauf_kv_bank',
    'ratenkauf_kv_eigentumsvorbehalt',
    'ratenkauf_kv_weiterverkauf',
    'ratenkauf_kv_buergschaft_schufa',
    'ratenkauf_kv_vorzeitige_zahlung',
    'ratenkauf_kv_zahlungsverzug',
    'ratenkauf_kv_herausgabe',
    'ratenkauf_kv_inkasso',
    'ratenkauf_kv_mitteilungspflicht'
  ];

  // Page 3: Kaufvertrag Teil 3 (Betriebsbedingungen & Unterschriften)
  const page3Codes = [
    'ratenkauf_kv_software_reparatur',
    'ratenkauf_kv_wartungsbindung',
    'ratenkauf_kv_transportbox',
    'ratenkauf_kv_leihgeraet',
    'ratenkauf_kv_behandlungserfolg',
    'ratenkauf_kv_rechtsverbindlichkeit',
    'ratenkauf_kv_agb_einbeziehung',
    'ratenkauf_kv_unterschriften'
  ];

  // Page 4: Auftragsbestätigung (Section B)
  const page4Codes = [
    'ratenkauf_ab_title',
    'ratenkauf_ab_anrede',
    'ratenkauf_ab_intro',
    'ratenkauf_ab_tabelle',
    'ratenkauf_ab_verweis',
    'ratenkauf_ab_lieferung',
    'ratenkauf_ab_abschluss',
    'ratenkauf_ab_unterschriften'
  ];

  // Page 5: Selbstschuldnerische Bürgschaft (Section C)
  const page5Codes = [
    'ratenkauf_bg_title',
    'ratenkauf_bg_hauptschuldner',
    'ratenkauf_bg_umfang_hoehe',
    'ratenkauf_bg_nebenforderungen',
    'ratenkauf_bg_verzicht_einreden',
    'ratenkauf_bg_bonitaet',
    'ratenkauf_bg_gerichtsstand',
    'ratenkauf_bg_identitaet',
    'ratenkauf_bg_eigentumsvorbehalt',
    'ratenkauf_bg_schufa',
    'ratenkauf_bg_verzug',
    'ratenkauf_bg_herausgabe',
    'ratenkauf_bg_inkasso',
    'ratenkauf_bg_mitteilung',
    'ratenkauf_bg_unterschriften'
  ];

  // Page 6: Zahlungshinweise & GiroCode (Section D)
  const page6Codes = [
    'ratenkauf_zh_verwendungszweck',
    'ratenkauf_zh_angaben'
  ];

  // Page 7: Garantie-Einverständniserklärung (Section E)
  const page7Codes = [
    'ratenkauf_ga_siegel',
    'ratenkauf_ga_wartung',
    'ratenkauf_ga_service',
    'ratenkauf_ga_kenntnisnahme',
    'ratenkauf_ga_unterschriften'
  ];

  // Page 8: AGB Teil 1 (Kapitel I bis III)
  const page8Codes = [
    'ratenkauf_agb_1',
    'ratenkauf_agb_2',
    'ratenkauf_agb_3'
  ];

  // Page 9: AGB Teil 2 (Kapitel IV bis VI)
  const page9Codes = [
    'ratenkauf_agb_4',
    'ratenkauf_agb_5',
    'ratenkauf_agb_6'
  ];

  // Page 10: AGB Teil 3 (Kapitel VII Teil 1 - rendered via agb7Part1Html)
  // Page 11: AGB Teil 4 (Kapitel VII Teil 2 - rendered via agb7Part2Html)

  // Page 12: AGB Teil 5 (Kapitel VIII bis X)
  const page12Codes = [
    'ratenkauf_agb_8',
    'ratenkauf_agb_9',
    'ratenkauf_agb_10'
  ];

  // Page 13: AGB Teil 6 (Kapitel XI: Mängelhaftung)
  const page13Codes = [
    'ratenkauf_agb_11'
  ];

  // Page 14: AGB Teil 7 (Kapitel XII bis XIII: Handstück & Haftung)
  const page14Codes = [
    'ratenkauf_agb_12',
    'ratenkauf_agb_13'
  ];

  // Page 15: AGB Teil 8 (Kapitel XIV Teil 1 - rendered via agb14Part1Html)
  // Page 16: AGB Teil 9 (Kapitel XIV Teil 2 - rendered via agb14Part2Html)

  // Page 17: AGB Teil 10 (Kapitel XV bis XVIII & Abschluss)
  const page17Codes = [
    'ratenkauf_agb_15',
    'ratenkauf_agb_16',
    'ratenkauf_agb_17',
    'ratenkauf_agb_18'
  ];

  const renderSingleModule = (m: ContractModuleItem, customTitle?: string, customContent?: string): string => {
    let contentToRender = customContent !== undefined ? customContent : m.content;
    const titleToRender = customTitle !== undefined ? customTitle : m.title;

    // Geschenkartikel-Block: nur anzeigen, wenn mindestens ein Geschenk aktiviert und ausgefüllt ist
    if (m.code === 'ratenkauf_kv_geschenke') {
      if (giftItems.length === 0) {
        return '';
      }

      // Extract Bemerkung section from module content if present
      const bemerkungMatch = contentToRender.match(/Bemerkung:\s*([\s\S]*)$/i);
      const bemerkungText = bemerkungMatch
        ? bemerkungMatch[1].trim()
        : 'Geschenkartikel der Firma DOC Laser GmbH sind von der Gewährleistungspflicht sowie von der Garantie ausgeschlossen. Für die Geschenkartikel kann eine Lieferzeit nicht zugesichert werden. Für längere Lieferzeiten und daraus resultierendem Schaden wird keine Haftung übernommen.';

      const useTwoCols = giftItems.length > 5;
      let giftsGridHtml = '';
      if (useTwoCols) {
        const half = Math.ceil(giftItems.length / 2);
        const leftItems = giftItems.slice(0, half);
        const rightItems = giftItems.slice(half);
        const rowsHtml = leftItems.map((leftGift, idx) => {
          const rightGift = rightItems[idx];
          return `
            <tr>
              <td style="width: 50%; padding: 2px 10px 2px 0; vertical-align: top;"><strong>${idx + 1}.</strong> ${escapeGiftHtml(leftGift)}</td>
              <td style="width: 50%; padding: 2px 0 2px 10px; vertical-align: top;">${rightGift ? `<strong>${half + idx + 1}.</strong> ${escapeGiftHtml(rightGift)}` : ''}</td>
            </tr>
          `;
        }).join('');
        giftsGridHtml = `<table style="width: 100%; border-collapse: collapse; margin: 4px 0 6px 0; font-size: 8pt;">${rowsHtml}</table>`;
      } else {
        const listHtml = giftItems.map((g, idx) => `<div style="margin-bottom: 2px;"><strong>${idx + 1}.</strong> ${escapeGiftHtml(g)}</div>`).join('');
        giftsGridHtml = `<div style="margin: 4px 0 6px 8px; font-size: 8pt;">${listHtml}</div>`;
      }

      contentToRender = `<div style="font-size: 8pt;">
  <div style="font-weight: 600; margin-bottom: 3px;">Geschenkartikel:</div>
  ${giftsGridHtml}
  <div style="margin-top: 5px; font-size: 7.5pt; color: #334155;"><strong>Bemerkung:</strong> ${escapeGiftHtml(bemerkungText).replace(/\n/g, '<br>')}</div>
</div>`;
    }

    // Clean, professional layout for signature blocks
    if (m.code === 'ratenkauf_kv_unterschriften' && (contentToRender.includes('\t') || !contentToRender.includes('<table'))) {
      contentToRender = `<table style="width: 100%; border-collapse: collapse; margin-top: 18px; font-size: 8pt;">
  <tr>
    <td style="width: 48%; vertical-align: top; padding-right: 15px;">
      <div style="font-weight: 700; color: #0f172a; margin-bottom: 6px; border-bottom: 1.5px solid #00B8EC; padding-bottom: 3px;">Käufer (Kunde)</div>
      <div style="line-height: 1.6; margin-bottom: 16px; color: #1e293b;">
        <strong>Name:</strong> {{kunde.nachname}}, {{kunde.vorname}}<br>
        <strong>Straße:</strong> {{kunde.strasse}}<br>
        <strong>Ort:</strong> {{kunde.plz}} / {{kunde.ort}}
      </div>
      <div style="margin-top: 26px;">
        <div style="border-bottom: 1px solid #0f172a; height: 1px; margin-bottom: 5px;"></div>
        <div style="display: flex; justify-content: space-between; font-size: 7.5pt; color: #475569; font-weight: 600;">
          <span>Ort / Datum</span>
          <span>Unterschrift des Kunden</span>
        </div>
      </div>
    </td>
    <td style="width: 4%;">&nbsp;</td>
    <td style="width: 48%; vertical-align: top; padding-left: 15px; border-left: 1px solid #e2e8f0;">
      <div style="font-weight: 700; color: #0f172a; margin-bottom: 6px; border-bottom: 1.5px solid #00B8EC; padding-bottom: 3px;">{{firma.name}} (Verkäufer)</div>
      <div style="line-height: 1.6; margin-bottom: 16px; color: #1e293b;">
        <strong>Sachbearbeiter:</strong> <span style="display: inline-block; border-bottom: 1px dotted #94a3b8; width: 140px;">&nbsp;</span><br>
        <strong>Empfehlung von:</strong> <span style="display: inline-block; border-bottom: 1px dotted #94a3b8; width: 140px;">&nbsp;</span>
      </div>
      <div style="margin-top: 26px;">
        <div style="border-bottom: 1px solid #0f172a; height: 1px; margin-bottom: 5px;"></div>
        <div style="display: flex; justify-content: space-between; font-size: 7.5pt; color: #475569; font-weight: 600;">
          <span>Ort / Datum</span>
          <span>Unterschrift {{firma.name}}</span>
        </div>
      </div>
    </td>
  </tr>
</table>`;
    } else if (m.code === 'ratenkauf_ab_unterschriften' && (contentToRender.includes('\t') || !contentToRender.includes('<table'))) {
      contentToRender = `<table style="width: 100%; border-collapse: collapse; margin-top: 24px; font-size: 8pt;">
  <tr>
    <td style="width: 48%; vertical-align: top;">
      <div style="margin-top: 25px;">
        <div style="border-bottom: 1px solid #0f172a; height: 1px; margin-bottom: 5px;"></div>
        <div style="font-size: 7.5pt; color: #475569; font-weight: 600;">Ort / Datum, Unterschrift der Firma ({{firma.name}})</div>
      </div>
    </td>
    <td style="width: 4%;">&nbsp;</td>
    <td style="width: 48%; vertical-align: top;">
      <div style="margin-top: 25px;">
        <div style="border-bottom: 1px solid #0f172a; height: 1px; margin-bottom: 5px;"></div>
        <div style="font-size: 7.5pt; color: #475569; font-weight: 600;">Ort / Datum, Unterschrift des Kunden</div>
      </div>
    </td>
  </tr>
</table>`;
    } else if (m.code === 'ratenkauf_bg_unterschriften' && !contentToRender.includes('border-bottom')) {
      contentToRender = `<div style="margin-top: 25px; max-width: 320px;">
  <div style="border-bottom: 1px solid #0f172a; height: 1px; margin-bottom: 5px;"></div>
  <div style="font-size: 7.5pt; color: #475569; font-weight: 600;">Ort, Datum (Unterschrift Bürge)</div>
</div>`;
    } else if (m.code === 'ratenkauf_ga_unterschriften' && !contentToRender.includes('border-bottom')) {
      contentToRender = `<div style="margin-top: 25px; max-width: 320px;">
  <div style="border-bottom: 1px solid #0f172a; height: 1px; margin-bottom: 5px;"></div>
  <div style="font-size: 7.5pt; color: #475569; font-weight: 600;">Datum und Unterschrift des Kunden</div>
</div>`;
    }

    const rendered = replacePlaceholders(contentToRender, placeholderData);
    const contentHtml = markdownToHtml(rendered);
    const isUnterschrift = ['ratenkauf_kv_unterschriften', 'ratenkauf_ab_unterschriften', 'ratenkauf_bg_unterschriften', 'ratenkauf_ga_unterschriften'].includes(m.code) || ['Unterschriftenbereich', 'Unterschrift', 'Unterschriften'].includes(titleToRender);

    return `
      <div class="contract-clause-block" id="clause-${m.code}">
        ${titleToRender && !isUnterschrift && !['Verbindliche Bestellung', 'Kaufvertrag', 'Auftragsbestätigung', 'Vertragsüberschrift und Einleitung', 'Überschrift', 'Bürgschaftserklärung'].includes(titleToRender) ? `<div class="clause-title">${titleToRender}</div>` : ''}
        <div class="clause-body">${contentHtml}</div>
      </div>
    `;
  };

  const renderModuleList = (mods: ContractModuleItem[]): string => {
    return mods.map(m => renderSingleModule(m)).join('\n');
  };

  // Split AGB 7 (Preise und Zahlungsbedingungen) across 2 pages
  const agb7Mod = activeModules.find(m => m.code === 'ratenkauf_agb_7');
  let agb7Part1Html = '';
  let agb7Part2Html = '';
  if (agb7Mod) {
    const regex7 = /(?=\n\s*9\.\s)/;
    const parts7 = agb7Mod.content.split(regex7);
    if (parts7.length >= 2) {
      agb7Part1Html = renderSingleModule(agb7Mod, agb7Mod.title ? `${agb7Mod.title} (Teil 1: Punkte 1 bis 8)` : 'VII. Preise und Zahlungsbedingungen (Teil 1)', parts7[0].trim());
      agb7Part2Html = renderSingleModule(agb7Mod, agb7Mod.title ? `${agb7Mod.title} (Teil 2: Punkte 9 bis 17)` : 'VII. Preise und Zahlungsbedingungen (Fortsetzung)', parts7.slice(1).join('\n').trim());
    } else {
      const lines = agb7Mod.content.split('\n');
      const mid = Math.floor(lines.length / 2);
      agb7Part1Html = renderSingleModule(agb7Mod, agb7Mod.title ? `${agb7Mod.title} (Teil 1)` : 'VII. Preise und Zahlungsbedingungen (Teil 1)', lines.slice(0, mid).join('\n'));
      agb7Part2Html = renderSingleModule(agb7Mod, agb7Mod.title ? `${agb7Mod.title} (Teil 2)` : 'VII. Preise und Zahlungsbedingungen (Fortsetzung)', lines.slice(mid).join('\n'));
    }
  }

  // Split AGB 14 (Garantie) across 2 pages
  const agb14Mod = activeModules.find(m => m.code === 'ratenkauf_agb_14');
  let agb14Part1Html = '';
  let agb14Part2Html = '';
  if (agb14Mod) {
    const marker = 'Hinweis: Der Kunde verliert';
    const idx = agb14Mod.content.indexOf(marker);
    if (idx !== -1) {
      agb14Part1Html = renderSingleModule(agb14Mod, agb14Mod.title ? `${agb14Mod.title} (Garantieumfang & Garantiegeber)` : 'XIV. Garantie (Garantieumfang & Garantiegeber)', agb14Mod.content.substring(0, idx).trim());
      agb14Part2Html = renderSingleModule(agb14Mod, agb14Mod.title ? `${agb14Mod.title} (Garantieausschluss & Haftung)` : 'XIV. Garantie (Fortsetzung: Garantieausschluss & Haftung)', agb14Mod.content.substring(idx).trim());
    } else {
      const lines = agb14Mod.content.split('\n');
      const mid = Math.floor(lines.length / 2);
      agb14Part1Html = renderSingleModule(agb14Mod, agb14Mod.title ? `${agb14Mod.title} (Teil 1)` : 'XIV. Garantie (Teil 1)', lines.slice(0, mid).join('\n'));
      agb14Part2Html = renderSingleModule(agb14Mod, agb14Mod.title ? `${agb14Mod.title} (Teil 2)` : 'XIV. Garantie (Fortsetzung)', lines.slice(mid).join('\n'));
    }
  }

  // DIN A4 Page Header generator
  const renderPageHeader = (title: string, subtitle: string) => `
    <div class="page-header">
      <div class="header-flex">
        <div class="header-left">
          <div class="header-doc-title">${title}</div>
          <div class="header-doc-subtitle">${subtitle}</div>
        </div>
        <div class="header-right">
          <img src="/doclaser_logo_new.png" alt="DOC LASER" class="header-logo" onerror="this.src='/logo.png'">
          <div class="header-company-info">
            <strong>DOC Laser GmbH</strong> &middot; Auf dem Sand 34 &middot; 40721 Hilden<br>
            Tel: 0155 66812810 &middot; info@doclaser.de &middot; www.doclaser.de
          </div>
        </div>
      </div>
    </div>
  `;

  // DIN A4 Page Footer generator (standardised legal corporate details + page numbering)
  const renderPageFooter = (pageNum: number, totalPagesNum: number = 17) => `
    <div class="page-footer">
      <div class="footer-col-left">
        <strong>DOC Laser GmbH</strong> &middot; Auf dem Sand 34 &middot; 40721 Hilden
      </div>
      <div class="footer-col-center">
        Geschäftsführung: Ali Yavuz &middot; HRB 33975 AG Wuppertal &middot; USt-IdNr.: DE463746109
      </div>
      <div class="footer-col-right">
        Vertrag: <strong>${placeholderData.vertrag?.nummer}</strong> &middot; Seite <strong>${pageNum}</strong> von <strong>${totalPagesNum}</strong>
      </div>
    </div>
  `;

  const pageSections: string[] = [];

  // Page 1: Kaufvertrag Teil 1 (Bestellung, Leistungen, Geschenke, Fertigung, Käuferdaten)
  const p1Mods = getModulesByCodes(page1Codes);
  if (p1Mods.length > 0) {
    pageSections.push(`
      ${renderPageHeader('Kaufvertrag (Ratenkauf)', `${placeholderData.geraet?.zustand || 'neu'} &middot; ${placeholderData.geraet?.bezeichnung} &middot; KD: ${placeholderData.kunde?.kundennummer}`)}
      <div class="page-body">
        ${renderModuleList(p1Mods)}
      </div>
    `);
  }

  // Page 2: Kaufvertrag Teil 2 (Ratenzahlungsplan & Vertragsklauseln)
  const p2Mods = getModulesByCodes(page2Codes);
  if (p2Mods.length > 0) {
    pageSections.push(`
      ${renderPageHeader('Kaufvertrag (Zahlungsvereinbarung & Klauseln)', `Vertragsnummer: ${placeholderData.vertrag?.nummer} &middot; Kunde: ${placeholderData.kunde?.firma || placeholderData.kunde?.nachname}`)}
      <div class="page-body">
        ${renderModuleList(p2Mods)}
      </div>
    `);
  }

  // Page 3: Kaufvertrag Teil 3 (Betriebsbedingungen & Unterschriften)
  const p3Mods = getModulesByCodes(page3Codes);
  if (p3Mods.length > 0) {
    pageSections.push(`
      ${renderPageHeader('Kaufvertrag (Vereinbarungen & Abschluss)', `Vertragsnummer: ${placeholderData.vertrag?.nummer} &middot; Unterschriften & AGB-Einbeziehung`)}
      <div class="page-body">
        ${renderModuleList(p3Mods)}
      </div>
    `);
  }

  // Page 4: Auftragsbestätigung (Section B)
  const p4Mods = getModulesByCodes(page4Codes);
  if (p4Mods.length > 0) {
    pageSections.push(`
      ${renderPageHeader('Auftragsbestätigung', `Verbindliche Bestellung &middot; Vertrag ${placeholderData.vertrag?.nummer}`)}
      <div class="page-body">
        ${renderModuleList(p4Mods)}
      </div>
    `);
  }

  // Page 5: Selbstschuldnerische Bürgschaft (Section C)
  const p5Mods = getModulesByCodes(page5Codes);
  if (p5Mods.length > 0) {
    pageSections.push(`
      ${renderPageHeader('Selbstschuldnerische Bürgschaft', `Bürgschaftserklärung &middot; Hauptschuldner: ${placeholderData.kunde?.nachname}`)}
      <div class="page-body">
        <div class="buergschaft-columns">
          ${renderModuleList(p5Mods)}
        </div>
      </div>
    `);
  }

  // Page 6: Zahlungshinweise & GiroCode (Section D)
  const p6Mods = getModulesByCodes(page6Codes);
  if (p6Mods.length > 0 || placeholderData.firma?.iban) {
    pageSections.push(`
      ${renderPageHeader('Zahlungshinweis & Bankverbindung', `KD-Nummer: ${placeholderData.kunde?.kundennummer} &middot; VTR: ${placeholderData.vertrag?.nummer}`)}
      <div class="page-body">
        ${renderModuleList(p6Mods)}

        <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 16px; margin: 16px 0; text-align: center;">
          <h3 style="margin-top: 0; font-size: 10.5pt; color: #0f172a;">Bankverbindung des Verkäufers</h3>
          <table style="width: 100%; max-width: 440px; margin: 0 auto; text-align: left; font-size: 8.5pt;">
            <tr><td style="padding: 4px; font-weight: 600;">Kontoinhaber:</td><td style="padding: 4px;">DOC Laser GmbH</td></tr>
            <tr><td style="padding: 4px; font-weight: 600;">Kreditinstitut:</td><td style="padding: 4px;">Commerzbank Düsseldorf</td></tr>
            <tr><td style="padding: 4px; font-weight: 600;">IBAN:</td><td style="padding: 4px; font-family: monospace; font-size: 9.5pt;">${placeholderData.firma?.iban}</td></tr>
            <tr><td style="padding: 4px; font-weight: 600;">BIC:</td><td style="padding: 4px; font-family: monospace;">${placeholderData.firma?.bic}</td></tr>
            <tr><td style="padding: 4px; font-weight: 600; color: #00B8EC;">Verwendungszweck:</td><td style="padding: 4px; font-weight: 700; color: #00B8EC;">KD ${placeholderData.kunde?.kundennummer} &middot; VTR ${placeholderData.vertrag?.nummer}</td></tr>
          </table>

          ${qrDataUrl ? `
          <div style="margin-top: 16px;">
            <img src="${qrDataUrl}" alt="EPC GiroCode" style="width: 130px; height: 130px; border: 1px solid #e2e8f0; padding: 6px; background: #fff;">
            <div style="font-size: 7.2pt; color: #64748b; margin-top: 4px;">Scannen Sie diesen GiroCode mit Ihrer Banking-App für eine fehlerfreie Überweisung.</div>
          </div>` : ''}
        </div>
      </div>
    `);
  }

  // Page 7: Garantie-Einverständniserklärung (Section E)
  const p7Mods = getModulesByCodes(page7Codes);
  if (p7Mods.length > 0) {
    pageSections.push(`
      ${renderPageHeader('Garantie-Einverständniserklärung', `Bestätigung der Kenntnisnahme & Wartungsvereinbarung`)}
      <div class="page-body">
        ${renderModuleList(p7Mods)}
      </div>
    `);
  }

  // Page 8: AGB Teil 1 (Kapitel I bis III)
  const p8Mods = getModulesByCodes(page8Codes);
  if (p8Mods.length > 0) {
    pageSections.push(`
      ${renderPageHeader('Allgemeine Geschäftsbedingungen (AGB)', `DOC Laser GmbH &middot; Stand 18.09.2025 &middot; Kapitel I bis III`)}
      <div class="page-body">
        <div class="agb-columns">
          ${renderModuleList(p8Mods)}
        </div>
      </div>
    `);
  }

  // Page 9: AGB Teil 2 (Kapitel IV bis VI)
  const p9Mods = getModulesByCodes(page9Codes);
  if (p9Mods.length > 0) {
    pageSections.push(`
      ${renderPageHeader('Allgemeine Geschäftsbedingungen (AGB)', `DOC Laser GmbH &middot; Stand 18.09.2025 &middot; Kapitel IV bis VI`)}
      <div class="page-body">
        <div class="agb-columns">
          ${renderModuleList(p9Mods)}
        </div>
      </div>
    `);
  }

  // Page 10: AGB Teil 3 (Kapitel VII Teil 1)
  if (agb7Part1Html && agb7Part1Html.trim().length > 0) {
    pageSections.push(`
      ${renderPageHeader('Allgemeine Geschäftsbedingungen (AGB)', `DOC Laser GmbH &middot; Stand 18.09.2025 &middot; Kapitel VII: Preise & Zahlungsbedingungen (Teil 1)`)}
      <div class="page-body">
        <div class="agb-columns">
          ${agb7Part1Html}
        </div>
      </div>
    `);
  }

  // Page 11: AGB Teil 4 (Kapitel VII Teil 2)
  if (agb7Part2Html && agb7Part2Html.trim().length > 0) {
    pageSections.push(`
      ${renderPageHeader('Allgemeine Geschäftsbedingungen (AGB)', `DOC Laser GmbH &middot; Stand 18.09.2025 &middot; Kapitel VII: Preise & Zahlungsbedingungen (Teil 2)`)}
      <div class="page-body">
        <div class="agb-columns">
          ${agb7Part2Html}
        </div>
      </div>
    `);
  }

  // Page 12: AGB Teil 5 (Kapitel VIII bis X)
  const p12Mods = getModulesByCodes(page12Codes);
  if (p12Mods.length > 0) {
    pageSections.push(`
      ${renderPageHeader('Allgemeine Geschäftsbedingungen (AGB)', `DOC Laser GmbH &middot; Stand 18.09.2025 &middot; Kapitel VIII bis X: Lieferbedingungen & Eigentumsvorbehalt`)}
      <div class="page-body">
        <div class="agb-columns">
          ${renderModuleList(p12Mods)}
        </div>
      </div>
    `);
  }

  // Page 13: AGB Teil 6 (Kapitel XI)
  const p13Mods = getModulesByCodes(page13Codes);
  if (p13Mods.length > 0) {
    pageSections.push(`
      ${renderPageHeader('Allgemeine Geschäftsbedingungen (AGB)', `DOC Laser GmbH &middot; Stand 18.09.2025 &middot; Kapitel XI: Mängelhaftung`)}
      <div class="page-body">
        <div class="agb-columns">
          ${renderModuleList(p13Mods)}
        </div>
      </div>
    `);
  }

  // Page 14: AGB Teil 7 (Kapitel XII bis XIII)
  const p14Mods = getModulesByCodes(page14Codes);
  if (p14Mods.length > 0) {
    pageSections.push(`
      ${renderPageHeader('Allgemeine Geschäftsbedingungen (AGB)', `DOC Laser GmbH &middot; Stand 18.09.2025 &middot; Kapitel XII bis XIII: Handstück & Haftung`)}
      <div class="page-body">
        <div class="agb-columns">
          ${renderModuleList(p14Mods)}
        </div>
      </div>
    `);
  }

  // Page 15: AGB Teil 8 (Kapitel XIV Teil 1)
  if (agb14Part1Html && agb14Part1Html.trim().length > 0) {
    pageSections.push(`
      ${renderPageHeader('Allgemeine Geschäftsbedingungen (AGB)', `DOC Laser GmbH &middot; Stand 18.09.2025 &middot; Kapitel XIV: Garantie (Teil 1)`)}
      <div class="page-body">
        <div class="agb-columns">
          ${agb14Part1Html}
        </div>
      </div>
    `);
  }

  // Page 16: AGB Teil 9 (Kapitel XIV Teil 2)
  if (agb14Part2Html && agb14Part2Html.trim().length > 0) {
    pageSections.push(`
      ${renderPageHeader('Allgemeine Geschäftsbedingungen (AGB)', `DOC Laser GmbH &middot; Stand 18.09.2025 &middot; Kapitel XIV: Garantie (Teil 2)`)}
      <div class="page-body">
        <div class="agb-columns">
          ${agb14Part2Html}
        </div>
      </div>
    `);
  }

  // Page 17: AGB Teil 10 (Kapitel XV bis XVIII & Abschluss)
  const p17Mods = getModulesByCodes(page17Codes);
  if (p17Mods.length > 0) {
    pageSections.push(`
      ${renderPageHeader('Allgemeine Geschäftsbedingungen (AGB)', `DOC Laser GmbH &middot; Stand 18.09.2025 &middot; Kapitel XV bis XVIII &middot; Schlussbestimmungen`)}
      <div class="page-body">
        <div class="agb-columns">
          ${renderModuleList(p17Mods)}
        </div>
        <div style="margin-top: 24px; border-top: 1px solid #000; padding-top: 5px; display: flex; justify-content: space-between; font-size: 7.5pt; break-inside: avoid;">
          <div>Datum und Unterschrift des Kunden</div>
          <div>DOC Laser GmbH</div>
        </div>
      </div>
    `);
  }

  const calculatedTotalPages = pageSections.length;
  const renderedPagesHtml = pageSections.map((pageContent, idx) => `
  <div class="page">
    ${pageContent}
    ${renderPageFooter(idx + 1, calculatedTotalPages)}
  </div>
  `).join('\n');

  const html = `<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8">
  <title>${pdfTitle}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');

    /* DIN A4 Standard Page Setup */
    @page {
      size: A4 portrait;
      margin: 0;
    }

    * {
      box-sizing: border-box;
    }

    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      font-size: 8pt;
      line-height: 1.35;
      color: #0f172a;
      background: #f1f5f9;
      margin: 0;
      padding: 20px 0;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    @media print {
      html, body {
        width: 210mm !important;
        height: 297mm !important;
        background: #fff !important;
        padding: 0 !important;
        margin: 0 !important;
      }
      .page {
        margin: 0 !important;
        box-shadow: none !important;
        border-radius: 0 !important;
        page-break-after: always !important;
        break-after: page !important;
        page-break-inside: avoid !important;
        break-inside: avoid !important;
        width: 210mm !important;
        height: 297mm !important;
        min-height: 297mm !important;
        max-height: 297mm !important;
      }
      .page:last-child {
        page-break-after: avoid !important;
        break-after: avoid !important;
      }
    }

    .page {
      box-sizing: border-box;
      width: 210mm;
      height: 297mm;
      min-height: 297mm;
      max-height: 297mm;
      margin: 0 auto 30px auto;
      padding: 0;
      background: #fff;
      box-shadow: 0 4px 15px rgba(0, 0, 0, 0.08);
      border-radius: 4px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      position: relative;
      overflow: hidden;
    }

    /* Header - edge to edge across DIN A4 width */
    .page-header {
      flex: 0 0 auto;
      width: 100%;
      box-sizing: border-box;
      padding: 2.5mm 14mm 1.5mm 14mm;
      border-bottom: 1.5px solid #00B8EC;
      background: #fff;
    }

    .header-flex {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .header-left {
      flex: 1;
    }

    .header-doc-title {
      font-size: 10pt;
      font-weight: 700;
      color: #0b192c;
      margin: 0;
      line-height: 1.1;
      letter-spacing: -0.2px;
    }

    .header-doc-subtitle {
      font-size: 6.8pt;
      color: #00B8EC;
      font-weight: 600;
      margin-top: 1px;
    }

    .header-right {
      text-align: right;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
    }

    .header-logo {
      height: 16px;
      width: auto;
      margin-bottom: 1px;
    }

    .header-company-info {
      font-size: 5.8pt;
      color: #64748b;
      line-height: 1.1;
    }

    /* Body - inset with 14mm horizontal padding matching header and footer */
    .page-body {
      flex: 1 1 auto;
      padding: 2mm 14mm 6mm 14mm;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      justify-content: flex-start;
      overflow: hidden;
    }

    /* Footer - edge to edge across DIN A4 width */
    .page-footer {
      flex: 0 0 auto;
      width: 100%;
      box-sizing: border-box;
      margin-top: auto;
      padding: 2mm 14mm 2.5mm 14mm;
      border-top: 1px solid #cbd5e1;
      background: #f8fafc;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 6pt;
      color: #64748b;
      line-height: 1.1;
      z-index: 10;
    }

    .footer-col-left {
      flex: 1;
      text-align: left;
    }

    .footer-col-center {
      flex: 1.5;
      text-align: center;
    }

    .footer-col-right {
      flex: 1;
      text-align: right;
    }

    /* Content Typography & Tables */
    .contract-clause-block {
      margin-bottom: 6px;
    }

    .clause-title {
      font-size: 8.5pt;
      font-weight: 700;
      color: #0f172a;
      margin: 4px 0 2px 0;
    }

    .clause-body {
      font-size: 8pt;
      text-align: justify;
      color: #1e293b;
      line-height: 1.35;
    }

    table.data-table {
      width: 100%;
      border-collapse: collapse;
      margin: 6px 0;
      font-size: 8pt;
    }

    table.data-table th, table.data-table td {
      border: 1px solid #cbd5e1;
      padding: 3px 6px;
      text-align: left;
    }

    table.data-table th {
      background: #f1f5f9;
      font-weight: 600;
      color: #0f172a;
    }

    /* Bürgschaft 2-column layout to prevent footer overlap */
    .buergschaft-columns {
      column-count: 2;
      column-gap: 12px;
      font-size: 6.8pt;
      line-height: 1.2;
      text-align: justify;
    }

    .buergschaft-columns .clause-title {
      font-size: 7.2pt;
      font-weight: 700;
      color: #0f172a;
      margin-top: 2.5px;
      margin-bottom: 1px;
      break-after: avoid;
    }

    .buergschaft-columns .clause-body {
      font-size: 6.8pt;
      color: #1e293b;
      line-height: 1.2;
      margin-bottom: 2.5px;
    }

    /* AGB 3-column layout comfortably distributed across Pages 8 to 15 */
    .agb-columns {
      column-count: 3;
      column-gap: 10px;
      font-size: 5.6pt;
      line-height: 1.18;
      text-align: justify;
    }

    .agb-columns .clause-title {
      font-size: 6.4pt;
      font-weight: 700;
      color: #0f172a;
      margin-top: 2.5px;
      margin-bottom: 0.5px;
      break-after: avoid;
    }

    .agb-columns .clause-body {
      font-size: 5.6pt;
      color: #334155;
      margin-bottom: 2px;
    }
  </style>
</head>
<body>
  ${renderedPagesHtml}
</body>
</html>`;

  return html;
}

export async function openContractPrintWindow(contract: any, modulesOverride?: ContractModuleItem[]) {
  const customerLastName = (contract.last_name_gewerbe || contract.customer?.last_name || contract.customer?.contact_person || '').trim();
  const customerFirstName = (contract.first_name_gewerbe || contract.customer?.first_name || '').trim();
  const nameParts = [customerFirstName, customerLastName].filter(Boolean);
  const displayName = nameParts.length > 0 ? nameParts.join(' ') : (contract.company_name_gewerbe || contract.customer?.company_name || 'Kunde');
  const pdfTitle = [displayName, contract.contract_number].filter(Boolean).join(' ');

  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    alert('Bitte erlauben Sie Popups für diese Website, um die Vertragsvorschau zu öffnen.');
    return;
  }

  printWindow.document.write(`<!DOCTYPE html><html><head><title>${pdfTitle}</title></head><body style="font-family: sans-serif; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; background: #0f172a; color: #fff;"><h3>Vertrag wird für DIN A4 Druck generiert...</h3></body></html>`);

  const html = await generateContractPrintHtml(contract, modulesOverride);

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.document.title = pdfTitle;

  printWindow.onload = () => {
    printWindow.document.title = pdfTitle;
    printWindow.focus();
    printWindow.print();
  };
}
