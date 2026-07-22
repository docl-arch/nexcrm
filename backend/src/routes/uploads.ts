import { Router } from 'express';
import multer from 'multer';
import { prisma } from '../index';
import path from 'path';

const router = Router();

// Configure storage for multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../../uploads'));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + '-' + file.originalname);
  }
});

const upload = multer({ storage });

router.post('/', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const { entity_type, entity_id } = req.body;

    const fileAttachment = await prisma.fileAttachment.create({
      data: {
        file_name: req.file.originalname,
        file_path: `/uploads/${req.file.filename}`,
        mime_type: req.file.mimetype,
        entity_type: entity_type || 'general',
        entity_id: entity_id || 'none'
      }
    });

    res.json(fileAttachment);
  } catch (error) {
    res.status(500).json({ error: 'Error uploading file' });
  }
});

router.get('/:entity_type/:entity_id', async (req, res) => {
  try {
    const { entity_type, entity_id } = req.params;
    const files = await prisma.fileAttachment.findMany({
      where: { entity_type, entity_id }
    });
    res.json(files);
  } catch (error) {
    res.status(500).json({ error: 'Error fetching files' });
  }
});

export default router;
