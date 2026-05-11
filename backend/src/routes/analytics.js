const router = require('express').Router();
const { Op } = require('sequelize');
const { Order, Product, Supplier, PriceHistory } = require('../models');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);

router.get('/overview', async (req, res, next) => {
  try {
    const { sequelize } = require('../models');
    const { days = 30 } = req.query;
    const since = new Date();
    since.setDate(since.getDate() - parseInt(days));

    const [orders, products, suppliers, revenue] = await Promise.all([
      Order.count({ where: { createdAt: { [Op.gte]: since }, status: { [Op.notIn]: ['cancelled', 'failed'] } } }),
      Product.count({ where: { isActive: true } }),
      Supplier.count({ where: { isActive: true } }),
      Order.findAll({
        attributes: [
          [sequelize.fn('SUM', sequelize.col('total')), 'revenue'],
          [sequelize.fn('SUM', sequelize.col('profit')), 'profit'],
          [sequelize.fn('SUM', sequelize.col('supplierTotal')), 'cost'],
          [sequelize.fn('COUNT', sequelize.col('id')), 'count'],
        ],
        where: { createdAt: { [Op.gte]: since }, status: { [Op.notIn]: ['cancelled', 'failed', 'refunded'] } },
        raw: true,
      }),
    ]);

    const rev = revenue[0] || {};
    res.json({
      period: parseInt(days),
      orders,
      activeProducts: products,
      activeSuppliers: suppliers,
      revenue: parseFloat(rev.revenue || 0),
      profit: parseFloat(rev.profit || 0),
      cost: parseFloat(rev.cost || 0),
      margin: rev.revenue > 0 ? (rev.profit / rev.revenue) * 100 : 0,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/revenue-chart', async (req, res, next) => {
  try {
    const { sequelize } = require('../models');
    const { days = 30 } = req.query;
    const since = new Date();
    since.setDate(since.getDate() - parseInt(days));

    const rows = await sequelize.query(
      `SELECT date(createdAt) as date,
              SUM(total) as revenue,
              SUM(profit) as profit,
              COUNT(*) as orders
       FROM Orders
       WHERE createdAt >= ? AND status NOT IN ('cancelled','failed','refunded')
       GROUP BY date(createdAt)
       ORDER BY date ASC`,
      { replacements: [since.toISOString()], type: sequelize.QueryTypes.SELECT }
    );

    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.get('/top-products', async (req, res, next) => {
  try {
    const { limit = 10, days = 30 } = req.query;
    const since = new Date();
    since.setDate(since.getDate() - parseInt(days));

    const products = await Product.findAll({
      where: { isActive: true, totalSold: { [Op.gt]: 0 } },
      order: [['totalRevenue', 'DESC']],
      limit: parseInt(limit),
      include: [{ model: Supplier, as: 'supplier', attributes: ['name', 'platform'] }],
    });

    res.json(products);
  } catch (err) {
    next(err);
  }
});

router.get('/supplier-performance', async (req, res, next) => {
  try {
    const suppliers = await Supplier.findAll({
      where: { isActive: true },
      include: [{ model: Product, as: 'products', attributes: ['id', 'totalSold', 'totalRevenue', 'isActive'] }],
    });

    const result = suppliers.map((s) => {
      const prods = s.products || [];
      return {
        id: s.id,
        name: s.name,
        platform: s.platform,
        stats: s.stats,
        productCount: prods.length,
        activeProducts: prods.filter((p) => p.isActive).length,
        totalSold: prods.reduce((acc, p) => acc + (p.totalSold || 0), 0),
        totalRevenue: prods.reduce((acc, p) => acc + parseFloat(p.totalRevenue || 0), 0),
      };
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/inventory-alerts', async (req, res, next) => {
  try {
    const lowStock = await Product.findAll({
      where: {
        isActive: true,
        stockStatus: { [Op.in]: ['low_stock', 'out_of_stock'] },
      },
      include: [{ model: Supplier, as: 'supplier', attributes: ['name', 'platform'] }],
      order: [['stockQuantity', 'ASC']],
      limit: 50,
    });
    res.json(lowStock);
  } catch (err) {
    next(err);
  }
});

router.get('/order-status-breakdown', async (req, res, next) => {
  try {
    const { sequelize } = require('../models');
    const rows = await sequelize.query(
      `SELECT status, COUNT(*) as count FROM Orders GROUP BY status`,
      { type: sequelize.QueryTypes.SELECT }
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
