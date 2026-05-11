const router = require('express').Router();
const { Op } = require('sequelize');
const { body, query, validationResult } = require('express-validator');
const { Product, Supplier, PriceHistory } = require('../models');
const { authenticate } = require('../middleware/auth');
const PricingService = require('../services/PricingService');

router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const {
      page = 1, limit = 20, search, supplierId, category,
      stockStatus, isActive, isListed, sortBy = 'createdAt', sortDir = 'DESC',
    } = req.query;

    const where = {};
    if (search) where.title = { [Op.like]: `%${search}%` };
    if (supplierId) where.supplierId = supplierId;
    if (category) where.category = category;
    if (stockStatus) where.stockStatus = stockStatus;
    if (isActive !== undefined) where.isActive = isActive === 'true';
    if (isListed !== undefined) where.isListed = isListed === 'true';

    const { count, rows } = await Product.findAndCountAll({
      where,
      include: [{ model: Supplier, as: 'supplier', attributes: ['id', 'name', 'platform'] }],
      limit: parseInt(limit),
      offset: (parseInt(page) - 1) * parseInt(limit),
      order: [[sortBy, sortDir]],
    });

    res.json({ products: rows, total: count, page: parseInt(page), totalPages: Math.ceil(count / limit) });
  } catch (err) {
    next(err);
  }
});

router.get('/categories', async (req, res, next) => {
  try {
    const { sequelize } = require('../models');
    const categories = await Product.findAll({
      attributes: [[sequelize.fn('DISTINCT', sequelize.col('category')), 'category']],
      where: { category: { [Op.not]: null } },
    });
    res.json(categories.map((c) => c.category).filter(Boolean));
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const product = await Product.findByPk(req.params.id, {
      include: [
        { model: Supplier, as: 'supplier', attributes: ['id', 'name', 'platform'] },
        { model: PriceHistory, as: 'priceHistory', limit: 30, order: [['createdAt', 'DESC']] },
      ],
    });
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json(product);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const product = await Product.create(req.body);
    res.status(201).json(product);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const product = await Product.findByPk(req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found' });
    await product.update(req.body);
    res.json(product);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const product = await Product.findByPk(req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found' });
    await product.update({ isActive: false, isListed: false });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/reprice', async (req, res, next) => {
  try {
    const product = await Product.findByPk(req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found' });

    const { margin } = req.body;
    const newPrice = await PricingService.calculateListingPrice(product.supplierPrice, margin || product.profitMargin);
    await product.update({ listingPrice: newPrice, profitMargin: margin || product.profitMargin });

    await PriceHistory.create({
      productId: product.id,
      supplierPrice: product.supplierPrice,
      listingPrice: newPrice,
      profitMargin: margin || product.profitMargin,
      source: 'manual',
      reason: 'Manual reprice',
    });

    res.json({ product, newPrice });
  } catch (err) {
    next(err);
  }
});

router.post('/bulk/reprice', async (req, res, next) => {
  try {
    const { productIds, margin } = req.body;
    const results = await PricingService.bulkReprice(productIds, margin);
    res.json(results);
  } catch (err) {
    next(err);
  }
});

router.get('/:id/price-history', async (req, res, next) => {
  try {
    const history = await PriceHistory.findAll({
      where: { productId: req.params.id },
      order: [['createdAt', 'DESC']],
      limit: 90,
    });
    res.json(history);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
