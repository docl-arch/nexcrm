/*!
 * ZUGFeRD 2.5.2 / Factur-X 1.09.2 UN/CEFACT CII Generator & Validator
 * Profile: EN 16931 (urn:cen.eu:en16931:2017)
 */

export function escapeXML(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function formatDate102(date: Date | string | null | undefined): string {
  if (!date) return new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}${month}${day}`;
}

export interface CalculatedItem {
  id: string;
  lineId: number;
  sku: string;
  name: string;
  description: string;
  serialNumber?: string;
  warrantyPeriod?: string;
  quantity: number;
  grossUnitPrice: number;
  discountPercent: number;
  discountAmountPerUnit: number;
  netUnitPrice: number;
  lineTotalNet: number;
  taxRate: number;
}

export interface CalculatedTotals {
  lineTotal: number;
  taxBasis: number;
  taxTotal: number;
  grandTotal: number;
  totalPrepaid: number;
  duePayable: number;
}

export function calculateOrderAmounts(order: any): { items: CalculatedItem[]; totals: CalculatedTotals } {
  const isGross = Boolean(order.is_gross_prices);
  const items: CalculatedItem[] = [];

  (order.items || []).forEach((item: any, idx: number) => {
    const rawPrice = Math.round(((parseFloat(item.unit_price) || 0) + Number.EPSILON) * 100) / 100;
    const discount = Math.round(((parseFloat(item.discount_percent) || 0) + Number.EPSILON) * 100) / 100;
    const qty = Math.max(1, parseInt(item.quantity) || 1);

    let grossUnitPrice = rawPrice;
    if (isGross) {
      // If prices were entered gross (including 19% VAT), convert to net
      grossUnitPrice = Math.round(((rawPrice / 1.19) + Number.EPSILON) * 100) / 100;
    }

    const discountAmountPerUnit = discount > 0
      ? Math.round(((grossUnitPrice * (discount / 100)) + Number.EPSILON) * 100) / 100
      : 0;

    const netUnitPrice = Math.round(((grossUnitPrice - discountAmountPerUnit) + Number.EPSILON) * 100) / 100;
    const lineTotalNet = Math.round(((netUnitPrice * qty) + Number.EPSILON) * 100) / 100;

    const sku = item.product?.sku || item.sku || '';
    const name = item.name_override || item.product?.name || 'Produkt';
    
    // Build descriptive notes
    const descParts: string[] = [];
    if (item.warranty_period) descParts.push(`Gewährleistung: ${item.warranty_period}`);
    if (item.serial_number) descParts.push(`Seriennummer: ${item.serial_number}`);
    if (item.product?.description) descParts.push(item.product.description);
    if (item.product?.scope_of_delivery) descParts.push(`Lieferumfang: ${item.product.scope_of_delivery}`);
    const description = descParts.join(' | ');

    items.push({
      id: item.id || String(idx + 1),
      lineId: idx + 1,
      sku,
      name,
      description,
      serialNumber: item.serial_number || undefined,
      warrantyPeriod: item.warranty_period || undefined,
      quantity: qty,
      grossUnitPrice,
      discountPercent: discount,
      discountAmountPerUnit,
      netUnitPrice,
      lineTotalNet,
      taxRate: 19.00
    });
  });

  const lineTotal = items.reduce((sum, it) => Math.round(((sum + it.lineTotalNet) + Number.EPSILON) * 100) / 100, 0);
  const taxBasis = lineTotal;
  const taxTotal = Math.round(((taxBasis * 0.19) + Number.EPSILON) * 100) / 100;
  const grandTotal = Math.round(((taxBasis + taxTotal) + Number.EPSILON) * 100) / 100;
  const totalPrepaid = Math.round(((parseFloat(order.down_payment) || 0) + Number.EPSILON) * 100) / 100;
  const duePayable = Math.max(0, Math.round(((grandTotal - totalPrepaid) + Number.EPSILON) * 100) / 100);

  return {
    items,
    totals: {
      lineTotal,
      taxBasis,
      taxTotal,
      grandTotal,
      totalPrepaid,
      duePayable
    }
  };
}

export function generateZUGFeRDCiiXml(order: any, settings: Record<string, string>): string {
  const { items, totals } = calculateOrderAmounts(order);

  const invoiceNumber = order.invoice_number || `RE-${order.id.slice(0, 8).toUpperCase()}`;
  const issueDateFormatted = formatDate102(order.order_date || order.invoice_date || new Date());
  
  let deliveryDateFormatted = '';
  if (order.delivery_date) {
    deliveryDateFormatted = formatDate102(order.delivery_date);
  } else if (order.delivery_note_date) {
    deliveryDateFormatted = formatDate102(order.delivery_note_date);
  } else if (order.order_date || order.invoice_date) {
    deliveryDateFormatted = formatDate102(order.order_date || order.invoice_date);
  }

  // Due date (default: issue date + 14 days)
  let dueDateFormatted = '';
  const baseDate = order.order_date ? new Date(order.order_date) : (order.invoice_date ? new Date(order.invoice_date) : new Date());
  const dueDate = new Date(baseDate);
  dueDate.setDate(dueDate.getDate() + 14);
  dueDateFormatted = formatDate102(dueDate);

  // Seller info from tenant settings
  const sellerName = settings.briefkopf_company || 'Doc Laser GmbH';
  const sellerStreet = settings.briefkopf_street || 'Auf dem Sand 34';
  const sellerCity = settings.briefkopf_city || '40721 Hilden';
  const sellerZipMatch = sellerCity.match(/\b\d{5}\b/);
  const sellerZip = sellerZipMatch ? sellerZipMatch[0] : '40721';
  const sellerCityName = sellerCity.replace(/\b\d{5}\b/, '').trim() || 'Hilden';
  const sellerVatId = (settings.briefkopf_vat_id || settings.briefkopf_vatid || 'DE463746109').replace(/\s+/g, '');
  const sellerTaxId = settings.briefkopf_tax_id || settings.briefkopf_taxid || '135/5718/';
  const sellerRegister = settings.briefkopf_register || 'HRB 33975 AG Wuppertal';
  const sellerIban = (settings.briefkopf_iban || 'DE31300400000106718000').replace(/\s+/g, '');
  const sellerBic = (settings.briefkopf_bic || 'COBADEFFXXX').replace(/\s+/g, '');
  const sellerBank = settings.briefkopf_bank || 'Commerzbank Düsseldorf';
  const sellerPhone = settings.briefkopf_phone || '';
  const sellerEmail = settings.briefkopf_email || 'info@doclaser.de';

  // Buyer info
  const buyerName = order.customer_name_override || order.customer?.company_name || 
    `${order.customer?.first_name || ''} ${order.customer?.last_name || ''}`.trim() || 
    order.customer?.contact_person || 'Geschäftskunde';
  const buyerStreet = order.customer_address_override || order.customer?.street || 'Musterstraße 1';
  const buyerZip = order.customer?.zip || '10115';
  const buyerCity = order.customer?.city || 'Berlin';
  const buyerCountry = order.customer?.country || 'DE';
  const buyerVatId = (order.customer?.vat_id || order.customer?.tax_number || '').replace(/\s+/g, '');
  const buyerReference = order.leitweg_id || order.customer?.leitweg_id || order.customer?.customer_number || `KN-${(order.customer_id || order.id).slice(0, 8).toUpperCase()}`;

  const contractNumber = order.contract_number || undefined;
  const deliveryNoteNumber = order.delivery_note_number || undefined;

  // Notes
  const notes: string[] = [];
  if (order.intro_text) notes.push(order.intro_text);
  if (order.footer_text) notes.push(order.footer_text);

  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  xml += `<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100"\n`;
  xml += `                          xmlns:ccts="urn:un:unece:uncefact:documentation:standard:CoreComponentsTechnicalSpecification:2"\n`;
  xml += `                          xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100"\n`;
  xml += `                          xmlns:qdt="urn:un:unece:uncefact:data:standard:QualifiedDataType:100"\n`;
  xml += `                          xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100"\n`;
  xml += `                          xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">\n`;

  // ExchangedDocumentContext
  xml += `  <rsm:ExchangedDocumentContext>\n`;
  xml += `    <ram:GuidelineSpecifiedDocumentContextParameter>\n`;
  xml += `      <ram:ID>urn:cen.eu:en16931:2017</ram:ID>\n`;
  xml += `    </ram:GuidelineSpecifiedDocumentContextParameter>\n`;
  xml += `  </rsm:ExchangedDocumentContext>\n`;

  // ExchangedDocument
  const isStorno = Boolean(order.is_storno);
  const hasDownPayment = !isStorno && !!(totals.totalPrepaid > 0);
  const typeCode = isStorno ? '381' : (hasDownPayment ? '326' : '380');
  
  if (isStorno) {
    const origNo = order.originalOrder?.invoice_number || (order.intro_text?.match(/RE-[A-Z0-9-]+/i) || [])[0] || '';
    if (origNo) {
      notes.push(`Rechnungskorrektur / Stornorechnung zu Rechnung ${origNo}`);
    }
    if (order.cancellation_reason) {
      notes.push(`Stornierungsgrund: ${order.cancellation_reason}`);
    }
  }

  xml += `  <rsm:ExchangedDocument>\n`;
  xml += `    <ram:ID>${escapeXML(invoiceNumber)}</ram:ID>\n`;
  xml += `    <ram:TypeCode>${typeCode}</ram:TypeCode>\n`;
  xml += `    <ram:IssueDateTime>\n`;
  xml += `      <udt:DateTimeString format="102">${issueDateFormatted}</udt:DateTimeString>\n`;
  xml += `    </ram:IssueDateTime>\n`;
  notes.forEach(note => {
    xml += `    <ram:IncludedNote>\n`;
    xml += `      <ram:Content>${escapeXML(note)}</ram:Content>\n`;
    xml += `    </ram:IncludedNote>\n`;
  });
  xml += `  </rsm:ExchangedDocument>\n`;

  // SupplyChainTradeTransaction
  xml += `  <rsm:SupplyChainTradeTransaction>\n`;

  // Line items
  items.forEach(item => {
    xml += `    <ram:IncludedSupplyChainTradeLineItem>\n`;
    xml += `      <ram:AssociatedDocumentLineDocument>\n`;
    xml += `        <ram:LineID>${item.lineId}</ram:LineID>\n`;
    xml += `      </ram:AssociatedDocumentLineDocument>\n`;

    xml += `      <ram:SpecifiedTradeProduct>\n`;
    if (item.sku) {
      xml += `        <ram:SellerAssignedID>${escapeXML(item.sku)}</ram:SellerAssignedID>\n`;
    }
    xml += `        <ram:Name>${escapeXML(item.name)}</ram:Name>\n`;
    if (item.description) {
      xml += `        <ram:Description>${escapeXML(item.description)}</ram:Description>\n`;
    }
    xml += `      </ram:SpecifiedTradeProduct>\n`;

    xml += `      <ram:SpecifiedLineTradeAgreement>\n`;
    if (item.discountPercent > 0 && item.discountAmountPerUnit > 0) {
      xml += `        <ram:GrossPriceProductTradePrice>\n`;
      xml += `          <ram:ChargeAmount>${item.grossUnitPrice.toFixed(2)}</ram:ChargeAmount>\n`;
      xml += `          <ram:BasisQuantity unitCode="C62">1.0000</ram:BasisQuantity>\n`;
      xml += `          <ram:AppliedTradeAllowanceCharge>\n`;
      xml += `            <ram:ChargeIndicator>\n`;
      xml += `              <udt:Indicator>false</udt:Indicator>\n`;
      xml += `            </ram:ChargeIndicator>\n`;
      xml += `            <ram:ActualAmount>${item.discountAmountPerUnit.toFixed(2)}</ram:ActualAmount>\n`;
      xml += `          </ram:AppliedTradeAllowanceCharge>\n`;
      xml += `        </ram:GrossPriceProductTradePrice>\n`;
    }
    xml += `        <ram:NetPriceProductTradePrice>\n`;
    xml += `          <ram:ChargeAmount>${item.netUnitPrice.toFixed(2)}</ram:ChargeAmount>\n`;
    xml += `          <ram:BasisQuantity unitCode="C62">1.0000</ram:BasisQuantity>\n`;
    xml += `        </ram:NetPriceProductTradePrice>\n`;
    xml += `      </ram:SpecifiedLineTradeAgreement>\n`;

    xml += `      <ram:SpecifiedLineTradeDelivery>\n`;
    xml += `        <ram:BilledQuantity unitCode="C62">${item.quantity.toFixed(4)}</ram:BilledQuantity>\n`;
    xml += `      </ram:SpecifiedLineTradeDelivery>\n`;

    xml += `      <ram:SpecifiedLineTradeSettlement>\n`;
    xml += `        <ram:ApplicableTradeTax>\n`;
    xml += `          <ram:TypeCode>VAT</ram:TypeCode>\n`;
    xml += `          <ram:CategoryCode>S</ram:CategoryCode>\n`;
    xml += `          <ram:RateApplicablePercent>${item.taxRate.toFixed(2)}</ram:RateApplicablePercent>\n`;
    xml += `        </ram:ApplicableTradeTax>\n`;
    xml += `        <ram:SpecifiedTradeSettlementLineMonetarySummation>\n`;
    xml += `          <ram:LineTotalAmount>${item.lineTotalNet.toFixed(2)}</ram:LineTotalAmount>\n`;
    xml += `        </ram:SpecifiedTradeSettlementLineMonetarySummation>\n`;
    xml += `      </ram:SpecifiedLineTradeSettlement>\n`;

    xml += `    </ram:IncludedSupplyChainTradeLineItem>\n`;
  });

  // Header Trade Agreement
  xml += `    <ram:ApplicableHeaderTradeAgreement>\n`;
  if (buyerReference) {
    xml += `      <ram:BuyerReference>${escapeXML(buyerReference)}</ram:BuyerReference>\n`;
  }
  xml += `      <ram:SellerTradeParty>\n`;
  xml += `        <ram:Name>${escapeXML(sellerName)}</ram:Name>\n`;
  if (sellerRegister) {
    xml += `        <ram:SpecifiedLegalOrganization>\n`;
    xml += `          <ram:TradingBusinessName>${escapeXML(sellerRegister)}</ram:TradingBusinessName>\n`;
    xml += `        </ram:SpecifiedLegalOrganization>\n`;
  }
  if (sellerPhone || sellerEmail) {
    xml += `        <ram:DefinedTradeContact>\n`;
    if (settings.briefkopf_director) {
      xml += `          <ram:PersonName>${escapeXML(settings.briefkopf_director)}</ram:PersonName>\n`;
    }
    if (sellerPhone) {
      xml += `          <ram:TelephoneUniversalCommunication>\n`;
      xml += `            <ram:CompleteNumber>${escapeXML(sellerPhone)}</ram:CompleteNumber>\n`;
      xml += `          </ram:TelephoneUniversalCommunication>\n`;
    }
    if (sellerEmail) {
      xml += `          <ram:EmailURIUniversalCommunication>\n`;
      xml += `            <ram:URIID>${escapeXML(sellerEmail)}</ram:URIID>\n`;
      xml += `          </ram:EmailURIUniversalCommunication>\n`;
    }
    xml += `        </ram:DefinedTradeContact>\n`;
  }
  xml += `        <ram:PostalTradeAddress>\n`;
  xml += `          <ram:PostcodeCode>${escapeXML(sellerZip)}</ram:PostcodeCode>\n`;
  xml += `          <ram:LineOne>${escapeXML(sellerStreet)}</ram:LineOne>\n`;
  xml += `          <ram:CityName>${escapeXML(sellerCityName)}</ram:CityName>\n`;
  xml += `          <ram:CountryID>DE</ram:CountryID>\n`;
  xml += `        </ram:PostalTradeAddress>\n`;
  if (sellerVatId) {
    xml += `        <ram:SpecifiedTaxRegistration>\n`;
    xml += `          <ram:ID schemeID="VA">${escapeXML(sellerVatId)}</ram:ID>\n`;
    xml += `        </ram:SpecifiedTaxRegistration>\n`;
  }
  const cleanTaxDigits = (sellerTaxId || '').replace(/\D/g, '');
  if (cleanTaxDigits.length >= 10 || (!sellerVatId && sellerTaxId)) {
    xml += `        <ram:SpecifiedTaxRegistration>\n`;
    xml += `          <ram:ID schemeID="FC">${escapeXML(sellerTaxId)}</ram:ID>\n`;
    xml += `        </ram:SpecifiedTaxRegistration>\n`;
  }
  xml += `      </ram:SellerTradeParty>\n`;

  xml += `      <ram:BuyerTradeParty>\n`;
  xml += `        <ram:Name>${escapeXML(buyerName)}</ram:Name>\n`;
  xml += `        <ram:PostalTradeAddress>\n`;
  xml += `          <ram:PostcodeCode>${escapeXML(buyerZip)}</ram:PostcodeCode>\n`;
  xml += `          <ram:LineOne>${escapeXML(buyerStreet)}</ram:LineOne>\n`;
  xml += `          <ram:CityName>${escapeXML(buyerCity)}</ram:CityName>\n`;
  xml += `          <ram:CountryID>${escapeXML(buyerCountry || 'DE')}</ram:CountryID>\n`;
  xml += `        </ram:PostalTradeAddress>\n`;
  if (buyerVatId) {
    xml += `        <ram:SpecifiedTaxRegistration>\n`;
    xml += `          <ram:ID schemeID="VA">${escapeXML(buyerVatId)}</ram:ID>\n`;
    xml += `        </ram:SpecifiedTaxRegistration>\n`;
  }
  xml += `      </ram:BuyerTradeParty>\n`;

  if (contractNumber) {
    xml += `      <ram:ContractReferencedDocument>\n`;
    xml += `        <ram:IssuerAssignedID>${escapeXML(contractNumber)}</ram:IssuerAssignedID>\n`;
    xml += `      </ram:ContractReferencedDocument>\n`;
  }
  xml += `    </ram:ApplicableHeaderTradeAgreement>\n`;

  // Header Trade Delivery
  xml += `    <ram:ApplicableHeaderTradeDelivery>\n`;
  if (deliveryDateFormatted) {
    xml += `      <ram:ActualDeliverySupplyChainEvent>\n`;
    xml += `        <ram:OccurrenceDateTime>\n`;
    xml += `          <udt:DateTimeString format="102">${deliveryDateFormatted}</udt:DateTimeString>\n`;
    xml += `        </ram:OccurrenceDateTime>\n`;
    xml += `      </ram:ActualDeliverySupplyChainEvent>\n`;
  }
  if (deliveryNoteNumber) {
    xml += `      <ram:DeliveryNoteReferencedDocument>\n`;
    xml += `        <ram:IssuerAssignedID>${escapeXML(deliveryNoteNumber)}</ram:IssuerAssignedID>\n`;
    xml += `      </ram:DeliveryNoteReferencedDocument>\n`;
  }
  xml += `    </ram:ApplicableHeaderTradeDelivery>\n`;

  // Header Trade Settlement
  xml += `    <ram:ApplicableHeaderTradeSettlement>\n`;
  xml += `      <ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>\n`;

  xml += `      <ram:SpecifiedTradeSettlementPaymentMeans>\n`;
  xml += `        <ram:TypeCode>58</ram:TypeCode>\n`;
  xml += `        <ram:Information>${escapeXML(sellerBank || 'SEPA Überweisung')}</ram:Information>\n`;
  xml += `        <ram:PayeePartyCreditorFinancialAccount>\n`;
  xml += `          <ram:IBANID>${escapeXML(sellerIban)}</ram:IBANID>\n`;
  xml += `        </ram:PayeePartyCreditorFinancialAccount>\n`;
  if (sellerBic) {
    xml += `        <ram:PayeeSpecifiedCreditorFinancialInstitution>\n`;
    xml += `          <ram:BICID>${escapeXML(sellerBic)}</ram:BICID>\n`;
    xml += `        </ram:PayeeSpecifiedCreditorFinancialInstitution>\n`;
  }
  xml += `      </ram:SpecifiedTradeSettlementPaymentMeans>\n`;

  // ApplicableTradeTax
  xml += `      <ram:ApplicableTradeTax>\n`;
  xml += `        <ram:CalculatedAmount>${totals.taxTotal.toFixed(2)}</ram:CalculatedAmount>\n`;
  xml += `        <ram:TypeCode>VAT</ram:TypeCode>\n`;
  xml += `        <ram:BasisAmount>${totals.taxBasis.toFixed(2)}</ram:BasisAmount>\n`;
  xml += `        <ram:CategoryCode>S</ram:CategoryCode>\n`;
  xml += `        <ram:RateApplicablePercent>19.00</ram:RateApplicablePercent>\n`;
  xml += `      </ram:ApplicableTradeTax>\n`;

  // Payment terms
  const termsText = order.payment_terms || 'Zahlbar innerhalb von 14 Tagen ohne Abzug.';
  xml += `      <ram:SpecifiedTradePaymentTerms>\n`;
  xml += `        <ram:Description>${escapeXML(termsText)}</ram:Description>\n`;
  xml += `        <ram:DueDateDateTime>\n`;
  xml += `          <udt:DateTimeString format="102">${dueDateFormatted}</udt:DateTimeString>\n`;
  xml += `        </ram:DueDateDateTime>\n`;
  xml += `      </ram:SpecifiedTradePaymentTerms>\n`;

  // Monetary summation
  xml += `      <ram:SpecifiedTradeSettlementHeaderMonetarySummation>\n`;
  xml += `        <ram:LineTotalAmount>${totals.lineTotal.toFixed(2)}</ram:LineTotalAmount>\n`;
  xml += `        <ram:TaxBasisTotalAmount>${totals.taxBasis.toFixed(2)}</ram:TaxBasisTotalAmount>\n`;
  xml += `        <ram:TaxTotalAmount currencyID="EUR">${totals.taxTotal.toFixed(2)}</ram:TaxTotalAmount>\n`;
  xml += `        <ram:GrandTotalAmount>${totals.grandTotal.toFixed(2)}</ram:GrandTotalAmount>\n`;
  xml += `        <ram:TotalPrepaidAmount>${totals.totalPrepaid.toFixed(2)}</ram:TotalPrepaidAmount>\n`;
  xml += `        <ram:DuePayableAmount>${totals.duePayable.toFixed(2)}</ram:DuePayableAmount>\n`;
  xml += `      </ram:SpecifiedTradeSettlementHeaderMonetarySummation>\n`;

  xml += `    </ram:ApplicableHeaderTradeSettlement>\n`;
  xml += `  </rsm:SupplyChainTradeTransaction>\n`;
  xml += `</rsm:CrossIndustryInvoice>\n`;

  return xml;
}

export async function validateZUGFeRDXml(xml: string): Promise<{ valid: boolean; layers: any; findings: any[] }> {
  try {
    const kontor = await import('@kontor-mcp/core');
    const result = await kontor.validateInvoice(xml);
    return {
      valid: result.valid,
      layers: result.layers,
      findings: result.findings || []
    };
  } catch (err: any) {
    console.error('Validation execution error:', err);
    return {
      valid: false,
      layers: { error: err?.message || String(err) },
      findings: [{ ruleId: 'SYS-ERROR', severity: 'error', message: err?.message || String(err) }]
    };
  }
}
