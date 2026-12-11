import { Router } from 'express';
const archiverModule = require('archiver');
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import AdmZip from 'adm-zip';

const router = Router();

// Configure temp upload directory for restore files
const restoreTempDir = path.join(__dirname, '../../uploads/temp_backups');
if (!fs.existsSync(restoreTempDir)) {
  fs.mkdirSync(restoreTempDir, { recursive: true });
}
const upload = multer({ dest: restoreTempDir });

// GET /api/backup -> Download zip backup
router.get('/', (req, res) => {
  try {
    const archive = new archiverModule.ZipArchive({
      zlib: { level: 9 }
    });

    archive.on('warning', (err: any) => {
      if (err.code === 'ENOENT') {
        console.warn('Archiver warning:', err);
      } else {
        throw err;
      }
    });

    archive.on('error', (err: any) => {
      console.error('Archiver error:', err);
      if (!res.headersSent) {
        res.status(500).send({ error: err.message });
      }
    });

    res.attachment(`crm-backup-${new Date().toISOString().split('T')[0]}.zip`);
    archive.pipe(res);

    const dbPath = path.join(__dirname, '../../prisma/dev.db');
    if (fs.existsSync(dbPath)) {
      archive.file(dbPath, { name: 'dev.db' });
    }

    const uploadsDir = path.join(__dirname, '../../uploads');
    if (fs.existsSync(uploadsDir)) {
      archive.directory(uploadsDir, 'uploads');
    }

    archive.finalize();
  } catch (error) {
    console.error('Error generating backup:', error);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to generate backup' });
    }
  }
});

// POST /api/backup/restore -> Import / restore backup from uploaded .zip or .db
router.post('/restore', upload.single('file'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Keine Backup-Datei hochgeladen.' });
  }

  const filePath = req.file.path;
  const originalName = req.file.originalname.toLowerCase();

  try {
    const prismaDbPath = path.join(__dirname, '../../prisma/dev.db');
    const uploadsDir = path.join(__dirname, '../../uploads');

    if (originalName.endsWith('.db')) {
      // Direct SQLite DB file replacement
      fs.copyFileSync(filePath, prismaDbPath);
      fs.unlinkSync(filePath);
      return res.json({ success: true, message: 'Datenbank erfolgreich wiederhergestellt.' });
    } else if (originalName.endsWith('.zip')) {
      // ZIP archive extraction using AdmZip
      const zip = new AdmZip(filePath);
      const tempExtractDir = path.join(__dirname, '../../uploads/temp_extract_' + Date.now());
      if (!fs.existsSync(tempExtractDir)) {
        fs.mkdirSync(tempExtractDir, { recursive: true });
      }

      zip.extractAllTo(tempExtractDir, true);

      // Search for dev.db in extracted contents
      const findFileRecursive = (dir: string, filename: string): string | null => {
        const files = fs.readdirSync(dir);
        for (const file of files) {
          const fullPath = path.join(dir, file);
          const stat = fs.statSync(fullPath);
          if (stat.isDirectory()) {
            const found = findFileRecursive(fullPath, filename);
            if (found) return found;
          } else if (file === filename) {
            return fullPath;
          }
        }
        return null;
      };

      const extractedDb = findFileRecursive(tempExtractDir, 'dev.db');
      if (extractedDb) {
        fs.copyFileSync(extractedDb, prismaDbPath);
      }

      // Search for uploads folder in extracted contents
      const findDirRecursive = (dir: string, dirname: string): string | null => {
        const files = fs.readdirSync(dir);
        for (const file of files) {
          const fullPath = path.join(dir, file);
          const stat = fs.statSync(fullPath);
          if (stat.isDirectory()) {
            if (file === dirname) return fullPath;
            const found = findDirRecursive(fullPath, dirname);
            if (found) return found;
          }
        }
        return null;
      };

      const extractedUploads = findDirRecursive(tempExtractDir, 'uploads');
      if (extractedUploads) {
        if (!fs.existsSync(uploadsDir)) {
          fs.mkdirSync(uploadsDir, { recursive: true });
        }
        const copyFolderRecursiveSync = (src: string, dest: string) => {
          const files = fs.readdirSync(src);
          for (const file of files) {
            const srcPath = path.join(src, file);
            const destPath = path.join(dest, file);
            const stat = fs.statSync(srcPath);
            if (stat.isDirectory()) {
              if (!fs.existsSync(destPath)) fs.mkdirSync(destPath, { recursive: true });
              copyFolderRecursiveSync(srcPath, destPath);
            } else {
              fs.copyFileSync(srcPath, destPath);
            }
          }
        };
        copyFolderRecursiveSync(extractedUploads, uploadsDir);
      }

      // Clean up temp extract directory and temp zip
      fs.rmSync(tempExtractDir, { recursive: true, force: true });
      fs.unlinkSync(filePath);

      return res.json({ success: true, message: 'Backup (Datenbank & Dokumente) erfolgreich wiederhergestellt.' });
    } else {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      return res.status(400).json({ error: 'Ungültiges Dateiformat. Bitte laden Sie eine .zip- oder .db-Datei hoch.' });
    }
  } catch (error: any) {
    console.error('Error restoring backup:', error);
    if (fs.existsSync(filePath)) {
      try { fs.unlinkSync(filePath); } catch {}
    }
    return res.status(500).json({ error: 'Fehler beim Wiederherstellen des Backups: ' + (error.message || 'Unbekannter Fehler') });
  }
});

export default router;
