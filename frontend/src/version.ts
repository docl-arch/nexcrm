export interface VersionRelease {
  version: string;
  date: string;
  notes: string;
  changes: string[];
}

export const CURRENT_VERSION = 'v2.5.0';
export const RELEASE_DATE = '2026-10-15';
export const BUILD_NUMBER = '20261015.1';

export const VERSION_HISTORY: VersionRelease[] = [
  {
    version: 'v2.5.0',
    date: '2026-10-15',
    notes: 'Major Release: EU-MDR 2017/745 & Schweizer MedDO Geräteverwaltung',
    changes: [
      'Vollständiges Modul für MDR-pflichtige Medizinprodukte gemäß EU-MDR 2017/745.',
      'Gerätedatenbank für physische Einzelgeräte mit Seriennummern, LOT, UDI-DI und UDI-PI.',
      'Digitale Produkt- und Modellakten mit Risikoklassen (I, IIa, IIb, III) und Benannter Stelle.',
      'Digitale Prüfprotokolle (DIN EN 62353, Wareneingang, STK/MTK) mit automatischer Revisions-PDF-Erzeugung.',
      'Zertifikatsverwaltung mit automatischer 30-Tage und 90-Tage Ablaufwarnung.',
      'Revisionssichere Dokumentenablage für Belege, IFUs, Serviceberichte und Zolldokumente mit Browser-Vorschau und Download.',
      'Wartungskalender & STK-Prüfterminüberwachung mit Dringlichkeitsstufen.',
      'Schweizer MedDO-Compliance-Tracking (CH-REP, Swissmedic-Notifizierungsstatus, Zolldokumentation).',
      'Lückenloser, manipulationssicherer Audit-Trail aller Gerätebewegungen und Freigaben.',
      'Direkte Verknüpfung der Geräteakten in Kunden-, Artikel- und Lieferantenstammdaten.',
      'Kaufvertrags-Layoutoptimierung: Vollständige Behebung von Fußzeilen-Überlappungen und optimierte AGB-Seitenaufteilung.',
      'Landeskürzel-Feld für Kunden und Leads in allen Druckversionen integriert.',
      'Währungsrechner in Dashboard und ERP reaktiviert; Menü-Bereinigung durchgeführt.'
    ]
  },
  {
    version: 'v2.4.1',
    date: '2026-07-24',
    notes: 'Hotfix: PDF Druck & Kundenverwaltung',
    changes: [
      'PDF-Druck für Angebote nutzt nun direkte Druckfenster (wie Verträge) zur Vermeidung von Popup-Blocker-Problemen.',
      'Kundennummer-Präfix in der Kundenverwaltung auf KD-Nr. korrigiert.'
    ]
  },
  {
    version: 'v2.4.0',
    date: '2026-07-24',
    notes: 'Angebotsmodul & Erweiterte Verkaufsabwicklung',
    changes: [
      'Neues Angebots-Modul (Angebote erstellen, verwalten & stornieren)',
      'PDF-Druck & Vorschau für Angebote im sauberen A4 Briefformat',
      'Ein-Klick-Umwandlung von Angeboten in echte Kundenbestellungen',
      'Vollständige Bearbeitbarkeit von Verkaufseinträgen in Sales',
      'Vollständige Anschrift & Anrede-Darstellung im Empfängerfeld',
      'Zentrale Versionsverwaltung in den Einstellungen'
    ]
  },
  {
    version: 'v2.3.0',
    date: '2026-07-20',
    notes: 'Meta Lead Integration & Netzwerkleistung',
    changes: [
      'Automatischer Sync von Facebook & Instagram Leads',
      'Docker Host-Networking zur Vermeidung von Port-Konflikten',
      'Optimierte SQLite Datenbank-Performance'
    ]
  },
  {
    version: 'v2.2.0',
    date: '2026-07-17',
    notes: 'Vertragsverwaltung & SEPA QR-Codes',
    changes: [
      'PDF-Generierung für Miet- und Kaufverträge',
      'GiroCode / SEPA-Bezahl-QR-Codes auf Verträgen & Rechnungen',
      'Textbausteine für Bürgschaften, AGB & Mietbedingungen'
    ]
  },
  {
    version: 'v2.0.0',
    date: '2026-07-01',
    notes: 'NexCRM 2.0 Major Release',
    changes: [
      'Moderne Benutzeroberfläche mit Darkmode & Glassmorphism',
      'Kunden-, Lead- und Produktverwaltung',
      'Interaktives Kanban-Board für Vertriebspipelines'
    ]
  }
];
