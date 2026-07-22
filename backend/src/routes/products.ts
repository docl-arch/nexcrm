import { Router } from 'express';
import { prisma } from '../index';

const router = Router();

// Get all products
router.get('/', async (req, res) => {
  try {
    const products = await prisma.product.findMany({
      include: { category: true, manufacturer: true }
    });
    res.json(products);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error fetching products' });
  }
});

// Create a new product
router.post('/', async (req, res) => {
  try {
    const { category_id, manufacturer_id, sku, name, description, price, cost, stock_quantity, image_url } = req.body;
    const product = await prisma.product.create({
      data: {
        sku,
        name,
        description,
        price,
        cost,
        stock_quantity,
        image_url: image_url || null,
        category_id: category_id || null,
        manufacturer_id: manufacturer_id || null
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
          category_id: category_id || null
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
    const { category_id, manufacturer_id, sku, name, description, price, cost, stock_quantity, image_url } = req.body;
    const product = await prisma.product.update({
      where: { id: req.params.id },
      data: {
        sku,
        name,
        description,
        price: price !== undefined ? parseFloat(price) : undefined,
        cost: cost !== undefined ? parseFloat(cost) : undefined,
        stock_quantity: stock_quantity !== undefined ? parseInt(stock_quantity) : undefined,
        image_url: image_url === undefined ? undefined : (image_url || null),
        category_id: category_id === '' ? null : category_id,
        manufacturer_id: manufacturer_id === '' ? null : manufacturer_id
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

    if (soCount > 0 || poCount > 0) {
      return res.status(400).json({ 
        error: 'Das Produkt kann nicht gelöscht werden, da es bereits in Einkäufen oder Verkäufen verwendet wird.' 
      });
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
