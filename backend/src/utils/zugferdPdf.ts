/*!
 * ZUGFeRD 2.5.2 / Factur-X 1.09.2 PDF/A-3 Generator
 * Embeds UN/CEFACT CII (factur-x.xml) conforming to Profile EN 16931
 */

import fs from 'fs';
import path from 'path';
import { createHash } from 'crypto';
import { PDFDocument, PDFName, PDFString, PDFHexString, AFRelationship, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import QRCode from 'qrcode';
import sharp from 'sharp';
import { generateZUGFeRDCiiXml, calculateOrderAmounts, validateZUGFeRDXml } from './zugferdCii';

export interface GeneratePdfOptions {
  order: any;
  settings: Record<string, string>;
  now?: Date;
}

export interface GeneratePdfResult {
  pdfBuffer: Buffer;
  xmlString: string;
  filename: string;
  validation: {
    valid: boolean;
    layers: any;
    findings: any[];
  };
}

function formatEur(amount: number): string {
  return (Math.round((amount + Number.EPSILON) * 100) / 100).toLocaleString('de-DE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }) + ' €';
}

function formatDateDe(date: Date | string | null | undefined): string {
  if (!date) return new Date().toLocaleDateString('de-DE');
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return new Date().toLocaleDateString('de-DE');
  return d.toLocaleDateString('de-DE');
}

export async function generateZUGFeRDPdf(options: GeneratePdfOptions): Promise<GeneratePdfResult> {
  const { order, settings } = options;
  const now = options.now || new Date();

  // 1. Generate UN/CEFACT CII XML conforming to EN 16931
  const xmlString = generateZUGFeRDCiiXml(order, settings);

  // 2. Validate the XML with EN 16931 / Schematron / XSD validator
  const validation = await validateZUGFeRDXml(xmlString);

  // 3. Prepare visual data
  const { items, totals } = calculateOrderAmounts(order);
  const invoiceNumber = order.invoice_number || `RE-${order.id.slice(0, 8).toUpperCase()}`;
  const isStorno = Boolean(order.is_storno);
  const isPartialInvoice = !isStorno && totals.totalPrepaid > 0;
  const docType = isStorno ? 'Stornorechnung' : (isPartialInvoice ? 'Teilrechnung' : 'Rechnung');
  const filename = `${docType}_${invoiceNumber}_ZUGFeRD.pdf`;

  const invoiceDateStr = formatDateDe(order.order_date || order.invoice_date || now);
  const deliveryDateStr = formatDateDe(order.delivery_date || order.delivery_note_date || order.order_date || order.invoice_date || now);

  const baseDate = order.order_date ? new Date(order.order_date) : (order.invoice_date ? new Date(order.invoice_date) : now);
  const dueDate = new Date(baseDate);
  dueDate.setDate(dueDate.getDate() + 14);
  const dueDateStr = formatDateDe(dueDate);

  // Seller info
  const companyName = settings.briefkopf_company || 'Doc Laser GmbH';
  const street = settings.briefkopf_street || 'Auf dem Sand 34';
  const city = settings.briefkopf_city || '40721 Hilden';
  const phone = settings.briefkopf_phone || '02103 / 9165828';
  const email = settings.briefkopf_email || 'info@doclaser.de';
  const website = settings.briefkopf_website || 'www.doclaser.de';
  const director = settings.briefkopf_director || 'Geschäftsführung';
  const register = settings.briefkopf_register || 'HRB 33975 AG Wuppertal';
  const vatId = (settings.briefkopf_vat_id || settings.briefkopf_vatid || 'DE463746109').trim();
  const taxId = (settings.briefkopf_tax_id || settings.briefkopf_taxid || '135/5718/').trim();
  const bank = settings.briefkopf_bank || 'Commerzbank Düsseldorf';
  const iban = (settings.briefkopf_iban || 'DE31 3004 0000 0106 7180 00').trim();
  const bic = (settings.briefkopf_bic || 'COBADEFFXXX').trim();

  // Buyer info
  const buyerName = order.customer_name_override || order.customer?.company_name || 
    `${order.customer?.first_name || ''} ${order.customer?.last_name || ''}`.trim() || 
    order.customer?.contact_person || 'Geschäftskunde';
  const buyerStreet = order.customer_address_override || order.customer?.street || 'Musterstraße 1';
  const buyerZip = order.customer?.zip || '10115';
  const buyerCity = order.customer?.city || 'Berlin';
  const customerNumber = order.customer?.customer_number || `KN-${(order.customer_id || order.id).slice(0, 8).toUpperCase()}`;

  // 4. Create PDF Document and register fontkit
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);

  // Load bundled LiberationSans fonts
  const fontsDir = path.resolve(__dirname, '../assets/fonts');
  const regularFontBytes = fs.readFileSync(path.join(fontsDir, 'LiberationSans-Regular.ttf'));
  const boldFontBytes = fs.readFileSync(path.join(fontsDir, 'LiberationSans-Bold.ttf'));

  const fontRegular = await doc.embedFont(regularFontBytes, { subset: true });
  const fontBold = await doc.embedFont(boldFontBytes, { subset: true });

  // 5. Load and embed Logo if available
  let embeddedLogo: any = null;
  const logoRelativePath = settings.briefkopf_logo || '';
  if (logoRelativePath) {
    const cleanLogoPath = logoRelativePath.replace(/^\//, '');
    const candidatePaths = [
      path.resolve(cleanLogoPath),
      path.resolve(__dirname, '../../', cleanLogoPath),
      path.resolve(__dirname, '../../../', cleanLogoPath),
      path.resolve('/home/doclaser/Documents/crm/backend', cleanLogoPath)
    ];

    for (const p of candidatePaths) {
      if (fs.existsSync(p)) {
        try {
          const pngBuffer = await sharp(p).png().toBuffer();
          embeddedLogo = await doc.embedPng(pngBuffer);
          break;
        } catch (e) {
          console.warn('Could not process logo:', p, e);
        }
      }
    }
  }

  // 6. Generate GiroCode (EPC QR code) - omitted for Stornorechnung
  let embeddedQrCode: any = null;
  if (!isStorno) {
    try {
      const amountToPay = totals.duePayable.toFixed(2);
      const cleanIban = iban.replace(/\s+/g, '');
      const cleanBic = bic.replace(/\s+/g, '');
      const epcData = `BCD\n002\n1\nSCT\n${cleanBic}\n${companyName.slice(0, 70)}\n${cleanIban}\nEUR${amountToPay}\n\n\n${invoiceNumber}\n`;
      const qrPngBuffer = await QRCode.toBuffer(epcData, {
        type: 'png',
        margin: 1,
        width: 140,
        errorCorrectionLevel: 'M'
      });
      embeddedQrCode = await doc.embedPng(qrPngBuffer);
    } catch (e) {
      console.warn('GiroCode QR generation failed:', e);
    }
  }

  // 7. Colors
  const isDocLaser = (order.tenant_id || 'doclaser').toLowerCase() === 'doclaser';
  const brandColor = isDocLaser 
    ? rgb(0 / 255, 186 / 255, 237 / 255) // #00BAED for Doc Laser
    : rgb(168 / 255, 85 / 255, 247 / 255); // #a855f7 for AlexDeLaser

  const darkColor = rgb(0.06, 0.09, 0.16);     // #0f172a
  const bodyColor = rgb(0.12, 0.16, 0.23);     // #1e293b
  const mutedColor = rgb(0.39, 0.45, 0.55);    // #64748b
  const lightBg = rgb(0.96, 0.97, 0.98);       // #f1f5f9
  const borderLight = rgb(0.85, 0.88, 0.92);   // #cbd5e1

  // 8. Render Visual Page(s)
  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 45;
  const contentWidth = pageWidth - (margin * 2); // 505.28

  let page = doc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  // Header: Logo on left, RECHNUNG on right
  if (embeddedLogo) {
    const maxLogoW = 160;
    const maxLogoH = 50;
    const scale = Math.min(maxLogoW / embeddedLogo.width, maxLogoH / embeddedLogo.height, 1);
    const logoW = embeddedLogo.width * scale;
    const logoH = embeddedLogo.height * scale;
    page.drawImage(embeddedLogo, {
      x: margin,
      y: y - logoH,
      width: logoW,
      height: logoH
    });
  } else {
    page.drawText(companyName, {
      x: margin,
      y: y - 20,
      size: 16,
      font: fontBold,
      color: darkColor
    });
  }

  // Right side header: "RECHNUNG", "TEILRECHNUNG" or "STORNORECHNUNG"
  const titleText = isStorno ? 'STORNORECHNUNG' : (isPartialInvoice ? 'TEILRECHNUNG' : 'RECHNUNG');
  const titleColor = isStorno ? rgb(220 / 255, 38 / 255, 38 / 255) : brandColor;
  const titleWidth = fontBold.widthOfTextAtSize(titleText, 22);
  page.drawText(titleText, {
    x: pageWidth - margin - titleWidth,
    y: y - 20,
    size: 22,
    font: fontBold,
    color: titleColor
  });

  const invNumText = isStorno ? `Storno-Nr. ${invoiceNumber}` : `Nr. ${invoiceNumber}`;
  const invNumWidth = fontBold.widthOfTextAtSize(invNumText, 11);
  page.drawText(invNumText, {
    x: pageWidth - margin - invNumWidth,
    y: y - 36,
    size: 11,
    font: fontBold,
    color: mutedColor
  });

  if (isStorno) {
    const origNo = order.originalOrder?.invoice_number || (order.intro_text?.match(/RE-[A-Z0-9-]+/i) || [])[0] || '';
    if (origNo) {
      const refText = `Zu Rechnung: ${origNo}`;
      const refW = fontRegular.widthOfTextAtSize(refText, 9.5);
      page.drawText(refText, {
        x: pageWidth - margin - refW,
        y: y - 50,
        size: 9.5,
        font: fontRegular,
        color: darkColor
      });
    }
  }

  y -= (isStorno ? 85 : 75);

  // Address Area (DIN 5008 format)
  // Small sender line
  const senderLine = `${companyName} • ${street} • ${city}`;
  page.drawText(senderLine, {
    x: margin,
    y: y,
    size: 8,
    font: fontRegular,
    color: mutedColor
  });

  // Underline sender line
  const senderLineWidth = fontRegular.widthOfTextAtSize(senderLine, 8);
  page.drawLine({
    start: { x: margin, y: y - 2 },
    end: { x: margin + senderLineWidth, y: y - 2 },
    thickness: 0.5,
    color: mutedColor
  });

  y -= 15;

  // Recipient block
  page.drawText(buyerName, {
    x: margin,
    y: y,
    size: 10,
    font: fontBold,
    color: darkColor
  });
  y -= 14;
  page.drawText(buyerStreet, {
    x: margin,
    y: y,
    size: 10,
    font: fontRegular,
    color: bodyColor
  });
  y -= 14;
  page.drawText(`${buyerZip} ${buyerCity}`, {
    x: margin,
    y: y,
    size: 10,
    font: fontRegular,
    color: bodyColor
  });
  y -= 14;
  page.drawText('Deutschland', {
    x: margin,
    y: y,
    size: 10,
    font: fontRegular,
    color: bodyColor
  });

  // Right-hand metadata box
  const metaLabelsX = pageWidth - margin - 170;
  const metaValuesX = pageWidth - margin;
  let metaY = y + 42;

  const drawMetaRow = (label: string, value: string) => {
    page.drawText(label, {
      x: metaLabelsX,
      y: metaY,
      size: 9,
      font: fontRegular,
      color: mutedColor
    });
    const valWidth = fontBold.widthOfTextAtSize(value, 9);
    page.drawText(value, {
      x: metaValuesX - valWidth,
      y: metaY,
      size: 9,
      font: fontBold,
      color: darkColor
    });
    metaY -= 14;
  };

  drawMetaRow(`${docType}sdatum:`, invoiceDateStr);
  drawMetaRow('Leistungsdatum:', deliveryDateStr);
  drawMetaRow('Kunden-Nr.:', customerNumber);
  if (order.leitweg_id) drawMetaRow('Leitweg-ID:', order.leitweg_id);
  if (order.contract_number) drawMetaRow('Vertrags-Nr.:', order.contract_number);
  if (order.delivery_note_number) drawMetaRow('Lieferschein-Nr.:', order.delivery_note_number);

  y = Math.min(y - 15, metaY - 10);

  // Intro text
  const intro = order.intro_text || 'Wir bedanken uns für Ihren Auftrag und berechnen Ihnen vereinbarungsgemäß folgende Leistungen:';
  page.drawText(intro, {
    x: margin,
    y: y,
    size: 9.5,
    font: fontRegular,
    color: bodyColor
  });

  y -= 22;

  // Table Column Definitions
  const colPos = { x: margin, w: 25 };
  const colDesc = { x: margin + 25, w: 225 };
  const colQty = { x: margin + 250, w: 45 };
  const colUnit = { x: margin + 295, w: 45 };
  const colPrice = { x: margin + 340, w: 75 };
  const colTotal = { x: margin + 415, w: 90 };

  // Draw Table Header
  const tableHeaderH = 20;
  page.drawRectangle({
    x: margin,
    y: y - tableHeaderH,
    width: contentWidth,
    height: tableHeaderH,
    color: lightBg
  });
  page.drawLine({
    start: { x: margin, y: y - tableHeaderH },
    end: { x: margin + contentWidth, y: y - tableHeaderH },
    thickness: 1.5,
    color: brandColor
  });

  const headerY = y - 14;
  page.drawText('Pos.', { x: colPos.x + 3, y: headerY, size: 8.5, font: fontBold, color: brandColor });
  page.drawText('Artikel-Nr. & Bezeichnung', { x: colDesc.x + 4, y: headerY, size: 8.5, font: fontBold, color: brandColor });
  
  const qtyHeaderW = fontBold.widthOfTextAtSize('Menge', 8.5);
  page.drawText('Menge', { x: colQty.x + colQty.w - qtyHeaderW - 4, y: headerY, size: 8.5, font: fontBold, color: brandColor });

  page.drawText('Einheit', { x: colUnit.x + 6, y: headerY, size: 8.5, font: fontBold, color: brandColor });

  const priceHeaderW = fontBold.widthOfTextAtSize('Einzelpreis', 8.5);
  page.drawText('Einzelpreis', { x: colPrice.x + colPrice.w - priceHeaderW - 4, y: headerY, size: 8.5, font: fontBold, color: brandColor });

  const totalHeaderW = fontBold.widthOfTextAtSize('Gesamt Netto', 8.5);
  page.drawText('Gesamt Netto', { x: colTotal.x + colTotal.w - totalHeaderW - 4, y: headerY, size: 8.5, font: fontBold, color: brandColor });

  y -= (tableHeaderH + 8);

  // Table Body Rows
  items.forEach((item) => {
    // Check if new page is needed
    if (y < 230) {
      page = doc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin - 20;
    }

    const rowStartY = y;
    
    // Position
    page.drawText(String(item.lineId), { x: colPos.x + 4, y: rowStartY, size: 9, font: fontRegular, color: bodyColor });

    // Item title
    page.drawText(item.name, { x: colDesc.x + 4, y: rowStartY, size: 9, font: fontBold, color: darkColor });
    let textY = rowStartY - 12;

    // Sub-details
    if (item.sku) {
      page.drawText(`Artikel-Nr.: ${item.sku}`, { x: colDesc.x + 4, y: textY, size: 8, font: fontRegular, color: mutedColor });
      textY -= 11;
    }
    if (item.warrantyPeriod) {
      page.drawText(item.warrantyPeriod, { x: colDesc.x + 4, y: textY, size: 8, font: fontRegular, color: mutedColor });
      textY -= 11;
    }
    if (item.serialNumber) {
      page.drawText(`Seriennummer: ${item.serialNumber}`, { x: colDesc.x + 4, y: textY, size: 8, font: fontRegular, color: mutedColor });
      textY -= 11;
    }
    if (item.discountPercent > 0) {
      const discText = `Rabatt: -${formatEur(item.discountAmountPerUnit * item.quantity)} (${item.discountPercent} %) [Orig: ${formatEur(item.grossUnitPrice)} / Stk.]`;
      page.drawText(discText, { x: colDesc.x + 4, y: textY, size: 8, font: fontBold, color: rgb(0.85, 0.15, 0.15) });
      textY -= 11;
    }

    // Quantity, Unit, Price, Total
    const qtyText = String(item.quantity);
    const qtyW = fontRegular.widthOfTextAtSize(qtyText, 9);
    page.drawText(qtyText, { x: colQty.x + colQty.w - qtyW - 4, y: rowStartY, size: 9, font: fontRegular, color: bodyColor });

    page.drawText('Stück', { x: colUnit.x + 6, y: rowStartY, size: 9, font: fontRegular, color: bodyColor });

    const priceText = formatEur(item.netUnitPrice);
    const priceW = fontRegular.widthOfTextAtSize(priceText, 9);
    page.drawText(priceText, { x: colPrice.x + colPrice.w - priceW - 4, y: rowStartY, size: 9, font: fontRegular, color: bodyColor });

    const totalText = formatEur(item.lineTotalNet);
    const totalW = fontBold.widthOfTextAtSize(totalText, 9);
    page.drawText(totalText, { x: colTotal.x + colTotal.w - totalW - 4, y: rowStartY, size: 9, font: fontBold, color: darkColor });

    y = textY - 4;
    page.drawLine({
      start: { x: margin, y },
      end: { x: margin + contentWidth, y },
      thickness: 0.5,
      color: borderLight
    });
    y -= 10;
  });

  y -= 8;

  // Totals Box (Right aligned)
  const totalsBoxW = 210;
  const totalsBoxX = pageWidth - margin - totalsBoxW;
  const totalsLabelsX = totalsBoxX + 10;
  const totalsValuesX = pageWidth - margin - 10;

  const drawTotalLine = (label: string, value: string, isBold: boolean = false, isLarge: boolean = false, highlight: boolean = false) => {
    const fontSize = isLarge ? 11 : 9;
    const font = isBold ? fontBold : fontRegular;
    const color = isLarge ? brandColor : (isBold ? darkColor : bodyColor);

    if (highlight) {
      page.drawRectangle({
        x: totalsBoxX,
        y: y - 5,
        width: totalsBoxW,
        height: 22,
        color: lightBg
      });
      page.drawLine({
        start: { x: totalsBoxX, y: y - 5 },
        end: { x: totalsBoxX + totalsBoxW, y: y - 5 },
        thickness: 1.5,
        color: brandColor
      });
    }

    page.drawText(label, { x: totalsLabelsX, y, size: fontSize, font, color });
    const valW = font.widthOfTextAtSize(value, fontSize);
    page.drawText(value, { x: totalsValuesX - valW, y, size: fontSize, font, color });
    y -= (isLarge ? 22 : 16);
  };

  drawTotalLine('Summe Netto:', formatEur(totals.taxBasis));
  drawTotalLine('zzgl. 19% MwSt.:', formatEur(totals.taxTotal));
  drawTotalLine('Gesamtbetrag (Brutto):', formatEur(totals.grandTotal), true);

  if (totals.totalPrepaid > 0) {
    drawTotalLine('Abzgl. geleistete Anzahlung:', `-${formatEur(totals.totalPrepaid)}`, false);
    drawTotalLine('Restbetrag / Zahlungsbetrag:', formatEur(totals.duePayable), true, true, true);
  } else {
    drawTotalLine('Zahlungsbetrag:', formatEur(totals.duePayable), true, true, true);
  }

  y -= 10;

  // Payment Terms & GiroCode
  const paymentY = y;
  if (embeddedQrCode) {
    page.drawImage(embeddedQrCode, {
      x: margin,
      y: paymentY - 65,
      width: 65,
      height: 65
    });

    const qrTextX = margin + 75;
    page.drawText('Bequem per GiroCode bezahlen', {
      x: qrTextX,
      y: paymentY - 12,
      size: 9.5,
      font: fontBold,
      color: darkColor
    });
    page.drawText(`Öffnen Sie Ihre Banking-App und scannen Sie den Code.`, {
      x: qrTextX,
      y: paymentY - 26,
      size: 8.5,
      font: fontRegular,
      color: bodyColor
    });
    page.drawText(`Betrag ${formatEur(totals.duePayable)} und IBAN werden automatisch übernommen.`, {
      x: qrTextX,
      y: paymentY - 38,
      size: 8.5,
      font: fontRegular,
      color: mutedColor
    });
  }

  // Payment / Storno instruction text on right side
  const payInstructX = margin + (embeddedQrCode ? 250 : 0);
  if (isStorno) {
    const origNo = order.originalOrder?.invoice_number || (order.intro_text?.match(/RE-[A-Z0-9-]+/i) || [])[0] || '';
    page.drawText('Korrektur- & Stornohinweis:', {
      x: payInstructX,
      y: paymentY - 12,
      size: 9,
      font: fontBold,
      color: darkColor
    });
    page.drawText(`Dieser Beleg storniert die Rechnung ${origNo} vollumfänglich.`, {
      x: payInstructX,
      y: paymentY - 26,
      size: 8.5,
      font: fontRegular,
      color: bodyColor
    });
    if (order.cancellation_reason) {
      page.drawText(`Grund: ${order.cancellation_reason}`, {
        x: payInstructX,
        y: paymentY - 39,
        size: 8.5,
        font: fontRegular,
        color: bodyColor
      });
    }
  } else {
    const payTerms = order.payment_terms || `Zahlbar innerhalb von 14 Tagen ohne Abzug bis zum ${dueDateStr}.`;
    page.drawText('Zahlungsinformationen:', {
      x: payInstructX,
      y: paymentY - 12,
      size: 9,
      font: fontBold,
      color: darkColor
    });
    page.drawText(payTerms, {
      x: payInstructX,
      y: paymentY - 26,
      size: 8.5,
      font: fontRegular,
      color: bodyColor
    });
    page.drawText(`Bank: ${bank} • IBAN: ${iban} • BIC: ${bic}`, {
      x: payInstructX,
      y: paymentY - 39,
      size: 8.5,
      font: fontRegular,
      color: bodyColor
    });
    page.drawText(`Verwendungszweck: ${invoiceNumber} / ${customerNumber}`, {
      x: payInstructX,
      y: paymentY - 52,
      size: 8.5,
      font: fontBold,
      color: darkColor
    });
  }

  // Footer: 4-Column Legal Footer anchored at bottom of each page
  const pages = doc.getPages();
  const footerY = 55;
  const colW = contentWidth / 4;

  pages.forEach((p, idx) => {
    // Divider line
    p.drawLine({
      start: { x: margin, y: footerY + 22 },
      end: { x: margin + contentWidth, y: footerY + 22 },
      thickness: 0.5,
      color: borderLight
    });

    // Column 1: Company & Contact
    p.drawText(companyName, { x: margin, y: footerY + 10, size: 7.5, font: fontBold, color: darkColor });
    p.drawText(street, { x: margin, y: footerY, size: 7, font: fontRegular, color: mutedColor });
    p.drawText(city, { x: margin, y: footerY - 9, size: 7, font: fontRegular, color: mutedColor });
    p.drawText(`Tel: ${phone}`, { x: margin, y: footerY - 18, size: 7, font: fontRegular, color: mutedColor });
    p.drawText(`Email: ${email}`, { x: margin, y: footerY - 27, size: 7, font: fontRegular, color: mutedColor });

    // Column 2: Management & Web
    const c2X = margin + colW;
    p.drawText('Geschäftsführung', { x: c2X, y: footerY + 10, size: 7.5, font: fontBold, color: darkColor });
    p.drawText(director, { x: c2X, y: footerY, size: 7, font: fontRegular, color: mutedColor });
    p.drawText(`Web: ${website}`, { x: c2X, y: footerY - 9, size: 7, font: fontRegular, color: mutedColor });

    // Column 3: Register & Taxes
    const c3X = margin + colW * 2;
    p.drawText('Handelsregister & Steuern', { x: c3X, y: footerY + 10, size: 7.5, font: fontBold, color: darkColor });
    p.drawText(register || 'Amtsgericht Wuppertal', { x: c3X, y: footerY, size: 7, font: fontRegular, color: mutedColor });
    p.drawText(`USt-IdNr.: ${vatId}`, { x: c3X, y: footerY - 9, size: 7, font: fontRegular, color: mutedColor });
    if (taxId) p.drawText(`Steuer-Nr.: ${taxId}`, { x: c3X, y: footerY - 18, size: 7, font: fontRegular, color: mutedColor });

    // Column 4: Bank Details & Page Number
    const c4X = margin + colW * 3;
    p.drawText('Bankverbindung', { x: c4X, y: footerY + 10, size: 7.5, font: fontBold, color: darkColor });
    p.drawText(bank, { x: c4X, y: footerY, size: 7, font: fontRegular, color: mutedColor });
    p.drawText(`IBAN: ${iban}`, { x: c4X, y: footerY - 9, size: 7, font: fontRegular, color: mutedColor });
    p.drawText(`BIC: ${bic}`, { x: c4X, y: footerY - 18, size: 7, font: fontRegular, color: mutedColor });
    p.drawText(`Seite ${idx + 1} von ${pages.length}`, { x: c4X, y: footerY - 27, size: 7, font: fontBold, color: darkColor });
  });

  // 9. Attach factur-x.xml with /Alternative relationship (ISO 19005-3 / ZUGFeRD 2.5)
  await doc.attach(Buffer.from(xmlString, 'utf-8'), 'factur-x.xml', {
    mimeType: 'text/xml',
    description: 'Factur-X / ZUGFeRD elektronische Rechnung (EN 16931)',
    creationDate: now,
    modificationDate: now,
    afRelationship: AFRelationship.Alternative
  });

  // 10. PDF Document Info
  doc.setTitle(`${docType} ${invoiceNumber}`);
  doc.setAuthor(companyName);
  doc.setSubject(`ZUGFeRD 2.5.2 / Factur-X 1.09.2 EN 16931 ${docType} ${invoiceNumber}`);
  doc.setCreator('NexCRM');
  doc.setProducer('NexCRM (pdf-lib)');
  doc.setCreationDate(now);
  doc.setModificationDate(now);

  // 11. Add sRGB OutputIntent for PDF/A-3 compliance
  const iccPath = path.resolve(__dirname, '../assets/sRGB.icc');
  if (fs.existsSync(iccPath)) {
    const iccBuffer = fs.readFileSync(iccPath);
    const iccStream = doc.context.stream(iccBuffer, {
      N: 3,
      Alternate: 'DeviceRGB',
      Length: iccBuffer.length
    });
    const iccRef = doc.context.register(iccStream);

    const outputIntentDict = doc.context.obj({
      Type: 'OutputIntent',
      S: 'GTS_PDFA1',
      OutputConditionIdentifier: PDFString.of('sRGB IEC61966-2.1'),
      Info: PDFString.of('sRGB IEC61966-2.1'),
      RegistryName: PDFString.of('http://www.color.org'),
      DestOutputProfile: iccRef
    });
    const outputIntentRef = doc.context.register(outputIntentDict);
    doc.catalog.set(PDFName.of('OutputIntents'), doc.context.obj([outputIntentRef]));
  }

  // 12. Add standard PDF/A-3b & Factur-X extension schema XMP metadata
  const isoNow = now.toISOString().replace(/\.\d{3}Z$/, 'Z');
  const xmpMetadata = `<?xpacket begin="﻿" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
 <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
  <rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/">
   <pdfaid:part>3</pdfaid:part>
   <pdfaid:conformance>B</pdfaid:conformance>
  </rdf:Description>
  <rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/">
   <dc:title><rdf:Alt><rdf:li xml:lang="x-default">${docType} ${invoiceNumber}</rdf:li></rdf:Alt></dc:title>
   <dc:creator><rdf:Seq><rdf:li>${companyName}</rdf:li></rdf:Seq></dc:creator>
   <dc:description><rdf:Alt><rdf:li xml:lang="x-default">ZUGFeRD 2.5.2 / Factur-X 1.09.2 ${docType} (Profil EN 16931)</rdf:li></rdf:Alt></dc:description>
  </rdf:Description>
  <rdf:Description rdf:about="" xmlns:pdf="http://ns.adobe.com/pdf/1.3/">
   <pdf:Producer>NexCRM Factur-X Generator</pdf:Producer>
  </rdf:Description>
  <rdf:Description rdf:about="" xmlns:xmp="http://ns.adobe.com/xap/1.0/">
   <xmp:CreatorTool>NexCRM</xmp:CreatorTool>
   <xmp:CreateDate>${isoNow}</xmp:CreateDate>
   <xmp:ModifyDate>${isoNow}</xmp:ModifyDate>
  </rdf:Description>
  <rdf:Description rdf:about="" xmlns:pdfaExtension="http://www.aiim.org/pdfa/ns/extension/" xmlns:pdfaSchema="http://www.aiim.org/pdfa/ns/schema#" xmlns:pdfaProperty="http://www.aiim.org/pdfa/ns/property#">
   <pdfaExtension:schemas>
    <rdf:Bag>
     <rdf:li rdf:parseType="Resource">
      <pdfaSchema:schema>Factur-X PDFA Extension Schema</pdfaSchema:schema>
      <pdfaSchema:namespaceURI>urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#</pdfaSchema:namespaceURI>
      <pdfaSchema:prefix>fx</pdfaSchema:prefix>
      <pdfaSchema:property>
       <rdf:Seq>
        <rdf:li rdf:parseType="Resource"><pdfaProperty:name>DocumentFileName</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>name of the embedded XML invoice file</pdfaProperty:description></rdf:li>
        <rdf:li rdf:parseType="Resource"><pdfaProperty:name>DocumentType</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>INVOICE</pdfaProperty:description></rdf:li>
        <rdf:li rdf:parseType="Resource"><pdfaProperty:name>Version</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>The actual version of the Factur-X XML schema</pdfaProperty:description></rdf:li>
        <rdf:li rdf:parseType="Resource"><pdfaProperty:name>ConformanceLevel</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>The conformance level of the embedded Factur-X data</pdfaProperty:description></rdf:li>
       </rdf:Seq>
      </pdfaSchema:property>
     </rdf:li>
    </rdf:Bag>
   </pdfaExtension:schemas>
  </rdf:Description>
  <rdf:Description rdf:about="" xmlns:fx="urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#">
   <fx:DocumentType>INVOICE</fx:DocumentType>
   <fx:DocumentFileName>factur-x.xml</fx:DocumentFileName>
   <fx:Version>1.0</fx:Version>
   <fx:ConformanceLevel>EN 16931</fx:ConformanceLevel>
  </rdf:Description>
 </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;

  const xmpStream = doc.context.stream(Buffer.from(xmpMetadata, 'utf-8'), {
    Type: 'Metadata',
    Subtype: 'XML'
  });
  doc.catalog.set(PDFName.of('Metadata'), doc.context.register(xmpStream));

  // 13. Set deterministic ID in trailer
  const idHash = PDFHexString.of(createHash('sha256').update(xmlString).update(isoNow).digest('hex').slice(0, 32));
  doc.context.trailerInfo.ID = doc.context.obj([idHash, idHash]);

  const pdfBytes = await doc.save({ useObjectStreams: false, updateFieldAppearances: false });
  const pdfBuffer = Buffer.from(pdfBytes);

  return {
    pdfBuffer,
    xmlString,
    filename,
    validation
  };
}

export async function extractZUGFeRDXmlFromPdf(pdfBuffer: Buffer): Promise<{ filename: string; xmlString: string } | null> {
  try {
    const kontor = await import('@kontor-mcp/core');
    const detected = await kontor.detectInvoicePdf(pdfBuffer);
    if (detected && detected.xml) {
      return {
        filename: detected.filename || 'factur-x.xml',
        xmlString: Buffer.from(detected.xml).toString('utf-8')
      };
    }
  } catch (err) {
    console.warn('extractZUGFeRDXmlFromPdf via kontor failed:', err);
  }
  return null;
}
