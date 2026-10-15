import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';

export interface InspectionChecklistItem {
  category: string;
  item: string;
  requirement: string;
  actual_value?: string;
  result: 'pass' | 'fail' | 'na';
}

export interface InspectionPdfData {
  inspection_number: string;
  inspection_type: string;
  standard: string;
  inspection_date: string;
  inspector_name: string;
  overall_result: 'pass' | 'fail' | 'conditional';
  release_status: 'freigegeben' | 'gesperrt';
  release_note?: string;
  notes?: string;
  device: {
    device_id: string;
    serial_number: string;
    lot_number?: string | null;
    model_name: string;
    device_type: string;
    risk_class: string;
    basic_udi_di?: string | null;
    udi_pi?: string | null;
    manufacturer_name?: string | null;
  };
  checklist: InspectionChecklistItem[];
}

export async function generateInspectionPdf(data: InspectionPdfData, outputPath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    // Ensure parent dir exists
    const dir = path.dirname(outputPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 40, bottom: 40, left: 40, right: 40 },
      info: {
        Title: `Prüfprotokoll ${data.inspection_number}`,
        Author: 'Doc Laser GmbH - Qualitätsmanagement',
        Subject: `MDR-Prüfbericht für ${data.device.serial_number}`
      }
    });

    const stream = fs.createWriteStream(outputPath);
    doc.pipe(stream);

    // Color definitions
    const primaryColor = '#0f172a';
    const accentColor = '#00b8ec';
    const grayText = '#475569';
    const lightBg = '#f1f5f9';
    const successColor = '#10b981';
    const dangerColor = '#ef4444';

    // Header bar
    doc.rect(40, 40, 515, 6).fill(accentColor);

    // Company Header
    doc.fillColor(primaryColor).fontSize(16).font('Helvetica-Bold')
       .text('DOC LASER GMBH', 40, 55);
    doc.fontSize(8).font('Helvetica').fillColor(grayText)
       .text('Auf dem Sand 34 • 40721 Hilden • Deutschland | Qualitätsmanagement & MDR-Dokumentation', 40, 75);

    // Document Title
    doc.fontSize(14).font('Helvetica-Bold').fillColor(primaryColor)
       .text('DIGITALES PRÜFPROTOKOLL & FREIGABEBERICHT', 40, 95);
    doc.fontSize(9).font('Helvetica').fillColor(grayText)
       .text(`Gemäß EU-MDR 2017/745 / ${data.standard || 'DIN EN 62353'}`, 40, 112);

    // Top Meta Table (2 Columns)
    doc.rect(40, 130, 515, 75).fill(lightBg);

    // Left Col: Inspection meta
    doc.fillColor(primaryColor).fontSize(8).font('Helvetica-Bold');
    doc.text('Prüfprotokoll-Nr.:', 50, 140);
    doc.font('Helvetica').text(data.inspection_number, 150, 140);

    doc.font('Helvetica-Bold').text('Prüfart:', 50, 155);
    doc.font('Helvetica').text(formatInspectionType(data.inspection_type), 150, 155);

    doc.font('Helvetica-Bold').text('Prüfdatum:', 50, 170);
    doc.font('Helvetica').text(data.inspection_date, 150, 170);

    doc.font('Helvetica-Bold').text('Prüfer / Sachkundiger:', 50, 185);
    doc.font('Helvetica').text(data.inspector_name, 150, 185);

    // Right Col: Device meta
    doc.font('Helvetica-Bold').text('Geräte-ID:', 310, 140);
    doc.font('Helvetica').text(data.device.device_id, 410, 140);

    doc.font('Helvetica-Bold').text('Seriennummer:', 310, 155);
    doc.font('Helvetica').text(data.device.serial_number, 410, 155);

    doc.font('Helvetica-Bold').text('Modell / Typ:', 310, 170);
    doc.font('Helvetica').text(`${data.device.model_name} (${data.device.device_type})`, 410, 170);

    doc.font('Helvetica-Bold').text('MDR-Klasse / UDI-DI:', 310, 185);
    doc.font('Helvetica').text(`${data.device.risk_class} | ${data.device.basic_udi_di || 'N/A'}`, 410, 185);

    // Table Header for Checklist
    let y = 220;
    doc.rect(40, y, 515, 20).fill('#1e293b');
    doc.fillColor('#ffffff').fontSize(8).font('Helvetica-Bold');
    doc.text('Nr.', 45, y + 6);
    doc.text('Kategorie / Prüfpunkt', 75, y + 6);
    doc.text('Sollwert / Anforderung', 250, y + 6);
    doc.text('Messwert / Ist', 400, y + 6);
    doc.text('Ergebnis', 490, y + 6);
    y += 24;

    // Render Checklist Rows
    data.checklist.forEach((item, index) => {
      // Check page break
      if (y > 700) {
        doc.addPage();
        y = 50;
      }

      const rowBg = index % 2 === 0 ? '#f8fafc' : '#ffffff';
      doc.rect(40, y, 515, 22).fill(rowBg);

      doc.fillColor(primaryColor).fontSize(7.5).font('Helvetica');
      doc.text(String(index + 1), 45, y + 6);
      doc.font('Helvetica-Bold').text(item.category ? `[${item.category}] ` : '', 75, y + 6, { continued: true });
      doc.font('Helvetica').text(item.item, { width: 170 });

      doc.text(item.requirement, 250, y + 6, { width: 140 });
      doc.font('Helvetica-Bold').text(item.actual_value || '-', 400, y + 6, { width: 85 });

      // Result Badge
      if (item.result === 'pass') {
        doc.fillColor(successColor).text('BESTANDEN', 490, y + 6);
      } else if (item.result === 'fail') {
        doc.fillColor(dangerColor).text('MANGEL', 490, y + 6);
      } else {
        doc.fillColor(grayText).text('N/A', 490, y + 6);
      }

      y += 24;
    });

    // Notes and Result Box
    if (y > 660) {
      doc.addPage();
      y = 50;
    } else {
      y += 15;
    }

    // Overall Result Box
    const isPass = data.overall_result === 'pass' && data.release_status === 'freigegeben';
    const boxColor = isPass ? '#ecfdf5' : '#fef2f2';
    const borderColor = isPass ? successColor : dangerColor;
    const titleColor = isPass ? '#065f46' : '#991b1b';

    doc.rect(40, y, 515, 65).fillAndStroke(boxColor, borderColor);
    doc.fillColor(titleColor).fontSize(12).font('Helvetica-Bold');
    doc.text(
      isPass ? 'GESAMTERGEBNIS: BESTANDEN – GERÄT FÜR DEN BETRIEB FREIGEGEBEN' : 'GESAMTERGEBNIS: MÄNGEL FESTGESTELLT – GERÄT GESPERRT',
      55, y + 12
    );

    doc.fontSize(8.5).font('Helvetica').fillColor(primaryColor);
    doc.text(`Freigabestatus: ${data.release_status.toUpperCase()}`, 55, y + 30);
    if (data.release_note) {
      doc.text(`Freigabevermerk: ${data.release_note}`, 55, y + 44, { width: 480 });
    } else if (data.notes) {
      doc.text(`Prüfhinweis: ${data.notes}`, 55, y + 44, { width: 480 });
    }

    y += 85;

    // Signatures Block
    doc.rect(40, y, 515, 55).stroke('#cbd5e1');
    doc.fontSize(8).fillColor(grayText).font('Helvetica');
    doc.text('Ort / Datum: Hilden, ' + data.inspection_date, 50, y + 10);
    doc.text('Prüfer-Unterschrift: ________________________________', 50, y + 35);

    doc.text('Qualitätsmanagement-Freigabe: _________________________', 300, y + 35);

    // Footer
    doc.fontSize(7).fillColor('#94a3b8')
       .text('Dieses Dokument wurde elektronisch durch das NexCRM-MDR-System erstellt und ist revisionssicher archiviert.', 40, 785, { align: 'center', width: 515 });

    doc.end();

    stream.on('finish', () => resolve(outputPath));
    stream.on('error', (err) => reject(err));
  });
}

function formatInspectionType(type: string): string {
  const map: Record<string, string> = {
    wareneingang: 'Wareneingangsprüfung',
    sichtpruefung: 'Sicht- & Vollständigkeitsprüfung',
    funktion: 'Funktions- & Leistungstest',
    elektrische_sicherheit: 'Elektrische Sicherheit (DIN EN 62353)',
    installation: 'Installations- & Übergabeprüfung',
    wartung: 'Wartungsprüfung',
    stk_mtk: 'Wiederkehrende Prüfung (STK/MTK)',
    nach_reparatur: 'Nachprüfung nach Instandsetzung'
  };
  return map[type] || type;
}
