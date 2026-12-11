import { Router } from 'express';
import { prisma } from '../index';
import { getTenantId, getTenantFilter } from '../utils/tenant';
import path from 'path';
import fs from 'fs';

const router = Router();

// Get all products
router.get('/', async (req, res) => {
  try {
    const tenantId = getTenantId(req);
    const products = await prisma.product.findMany({
      where: getTenantFilter(tenantId),
      include: { category: true, manufacturer: true },
      orderBy: { name: 'asc' }
    });

    const attachments = await prisma.fileAttachment.findMany({
      where: { entity_type: 'product_document' },
      orderBy: { uploaded_at: 'desc' }
    });

    const docsByProduct = new Map<string, any[]>();
    for (const att of attachments) {
      const list = docsByProduct.get(att.entity_id) || [];
      list.push(att);
      docsByProduct.set(att.entity_id, list);
    }

    const productsWithDocs = products.map((p: any) => ({
      ...p,
      documents: docsByProduct.get(p.id) || []
    }));

    productsWithDocs.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'de', { sensitivity: 'base' }));
    res.json(productsWithDocs);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error fetching products' });
  }
});

// Create a new product
router.post('/', async (req, res) => {
  try {
    const tenantId = req.body.tenant_id || getTenantId(req);
    let { category_id, manufacturer_id, sku, name, description, scope_of_delivery, price, cost, stock_quantity, image_url, hs_code } = req.body;

    if (!sku || !String(sku).trim()) {
      const allProducts = await prisma.product.findMany({
        where: getTenantFilter(tenantId),
        select: { sku: true }
      });
      let maxSku = 0;
      for (const p of allProducts) {
        const match = (p.sku || '').match(/\d+/);
        if (match) {
          const num = parseInt(match[0], 10);
          if (!isNaN(num) && num > maxSku) {
            maxSku = num;
          }
        }
      }
      sku = String(maxSku + 1).padStart(4, '0');
    } else {
      sku = String(sku).trim();
      const existing = await prisma.product.findFirst({
        where: {
          ...getTenantFilter(tenantId),
          sku
        }
      });
      if (existing) {
        return res.status(400).json({ error: `Ein Artikel mit der Artikel-Nr. "${sku}" existiert bereits für diesen Mandanten.` });
      }
    }

    const product = await prisma.product.create({
      data: {
        sku,
        name,
        description,
        scope_of_delivery,
        price,
        cost,
        stock_quantity,
        image_url: image_url || null,
        hs_code: hs_code || null,
        category_id: category_id || null,
        manufacturer_id: manufacturer_id || null,
        tenant_id: tenantId
      },
      include: { category: true, manufacturer: true }
    });
    res.json(product);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error creating product' });
  }
});

// Bulk import products
router.post('/bulk', async (req, res) => {
  try {
    const productsData = req.body;
    if (!Array.isArray(productsData)) {
      return res.status(400).json({ error: 'Data must be an array of products' });
    }

    const tenantId = req.body.tenant_id || getTenantId(req);

    // 1. Resolve Categories: find or create categories by name
    const uniqueCategoryNames = Array.from(new Set(
      productsData
        .map((p: any) => p.category_name)
        .filter(Boolean)
        .map((name: string) => name.trim())
    )) as string[];

    const categoryMap = new Map<string, string>(); // name -> id
    for (const name of uniqueCategoryNames) {
      let category = await prisma.category.findFirst({
        where: { name }
      });
      if (!category) {
        category = await prisma.category.create({
          data: { name }
        });
      }
      categoryMap.set(name, category.id);
    }

    // 2. Fetch existing SKUs to avoid duplication crashes on SQLite
    const existingProducts = await prisma.product.findMany({
      where: getTenantFilter(tenantId),
      select: { sku: true }
    });
    const existingSkus = new Set(existingProducts.map(p => p.sku));

    // 3. Filter incoming products to only include new SKUs
    const newProducts = productsData.filter((p: any) => p.sku && !existingSkus.has(String(p.sku)));

    if (newProducts.length === 0) {
      return res.json({ success: true, count: 0 });
    }

    // 4. Create products with resolved category_id
    const created = await prisma.product.createMany({
      data: newProducts.map((p: any) => {
        const catName = p.category_name ? String(p.category_name).trim() : '';
        const category_id = catName ? categoryMap.get(catName) : null;
        
        return {
          sku: String(p.sku),
          name: String(p.name),
          description: p.description ? String(p.description) : null,
          price: parseFloat(p.price) || 0,
          cost: parseFloat(p.cost) || 0,
          stock_quantity: parseInt(p.stock_quantity) || 0,
          category_id: category_id || null,
          tenant_id: p.tenant_id || tenantId
        };
      })
    });

    res.json({ success: true, count: created.count });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error importing products' });
  }
});
// Update a product
router.put('/:id', async (req, res) => {
  console.log(`PUT /api/products/${req.params.id} called with payload:`, JSON.stringify(req.body, null, 2));
  try {
    const { category_id, manufacturer_id, sku, name, description, scope_of_delivery, price, cost, stock_quantity, image_url, hs_code } = req.body;
    
    if (sku && String(sku).trim()) {
      const cleanSku = String(sku).trim();
      const currentProduct = await prisma.product.findUnique({ where: { id: req.params.id } });
      if (currentProduct) {
        const targetTenant = req.body.tenant_id || currentProduct.tenant_id || 'doclaser';
        const duplicate = await prisma.product.findFirst({
          where: {
            ...getTenantFilter(targetTenant),
            sku: cleanSku,
            id: { not: req.params.id }
          }
        });
        if (duplicate) {
          return res.status(400).json({ error: `Ein Artikel mit der Artikel-Nr. "${cleanSku}" existiert bereits für diesen Mandanten.` });
        }
      }
    }

    const product = await prisma.product.update({
      where: { id: req.params.id },
      data: {
        sku: sku ? String(sku).trim() : undefined,
        name,
        description,
        scope_of_delivery,
        price: price !== undefined ? parseFloat(price) : undefined,
        cost: cost !== undefined ? parseFloat(cost) : undefined,
        stock_quantity: stock_quantity !== undefined ? parseInt(stock_quantity) : undefined,
        image_url: image_url === undefined ? undefined : (image_url || null),
        hs_code: hs_code === undefined ? undefined : (hs_code || null),
        category_id: category_id === '' ? null : category_id,
        manufacturer_id: manufacturer_id === '' ? null : manufacturer_id,
        tenant_id: req.body.tenant_id !== undefined ? req.body.tenant_id : undefined
      },
      include: { category: true, manufacturer: true }
    });
    res.json(product);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error updating product' });
  }
});

// Delete a product
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if referenced in SalesOrderItem
    const soCount = await prisma.salesOrderItem.count({
      where: { product_id: id }
    });
    // Check if referenced in Procurement
    const poCount = await prisma.procurement.count({
      where: { product_id: id }
    });

    // Delete associated documents
    try {
      const attachments = await prisma.fileAttachment.findMany({
        where: { entity_type: 'product_document', entity_id: id }
      });
      for (const att of attachments) {
        const filename = path.basename(att.file_path);
        const fullPath = path.join(__dirname, '../../uploads', filename);
        if (fs.existsSync(fullPath)) {
          try { fs.unlinkSync(fullPath); } catch (e) { /* ignore */ }
        }
      }
      await prisma.fileAttachment.deleteMany({
        where: { entity_type: 'product_document', entity_id: id }
      });
    } catch (e) {
      console.warn('Error cleaning up product attachments:', e);
    }

    await prisma.product.delete({
      where: { id }
    });
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error deleting product' });
  }
});

export default router;
