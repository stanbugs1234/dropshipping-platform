const router = require('express').Router();
const { body, validationResult } = require('express-validator');
const { Supplier, Product } = require('../models');
const { authenticate } = require('../middleware/auth');
const SupplierFactory = require('../services/suppliers/SupplierFactory');

router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const suppliers = await Supplier.findAll({
      include: [{ model: Product, as: 'products', attributes: ['id', 'isActive'] }],
    });
    const result = suppliers.map((s) => ({
      ...s.toJSON(),
      credentials: undefined,
      productCount: s.products?.length || 0,
      activeProducts: s.products?.filter((p) => p.isActive).length || 0,
    }));
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const supplier = await Supplier.findByPk(req.params.id);
    if (!supplier) return res.status(404).json({ error: 'Supplier not found' });
    const { credentials, ...safe } = supplier.toJSON();
    res.json({ ...safe, hasCredentials: Object.keys(credentials || {}).length > 0 });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  [body('name').trim().notEmpty(), body('platform').isIn(['amazon', 'bestbuy', 'walmart', 'ebay', 'aliexpress', 'custom'])],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

      const supplier = await Supplier.create(req.body);
      res.status(201).json(supplier);
    } catch (err) {
      next(err);
    }
  }
);

router.put('/:id', async (req, res, next) => {
  try {
    const supplier = await Supplier.findByPk(req.params.id);
    if (!supplier) return res.status(404).json({ error: 'Supplier not found' });
    await supplier.update(req.body);
    res.json(supplier);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const supplier = await Supplier.findByPk(req.params.id);
    if (!supplier) return res.status(404).json({ error: 'Supplier not found' });
    await supplier.update({ isActive: false });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/test-connection', async (req, res, next) => {
  try {
    const supplier = await Supplier.findByPk(req.params.id);
    if (!supplier) return res.status(404).json({ error: 'Supplier not found' });

    const service = SupplierFactory.create(supplier);
    const result = await service.testConnection();
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/:id/sync', async (req, res, next) => {
  try {
    const supplier = await Supplier.findByPk(req.params.id);
    if (!supplier) return res.status(404).json({ error: 'Supplier not found' });

    const service = SupplierFactory.create(supplier);
    const result = await service.syncProducts();
    await supplier.update({ lastSyncedAt: new Date() });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
