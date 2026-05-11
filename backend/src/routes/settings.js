const router = require('express').Router();
const { Supplier, Product, Order } = require('../models');
const { authenticate, requireRole } = require('../middleware/auth');
const { getJobStatus } = require('../jobs/scheduler');
const { runPriceMonitor } = require('../jobs/priceMonitor');
const { runInventorySync } = require('../jobs/inventorySync');
const { runOrderProcessor } = require('../jobs/orderProcessor');

router.use(authenticate);

router.get('/system', async (req, res, next) => {
  try {
    const [supplierCount, productCount, orderCount] = await Promise.all([
      Supplier.count({ where: { isActive: true } }),
      Product.count({ where: { isActive: true } }),
      Order.count(),
    ]);

    res.json({
      version: '1.0.0',
      environment: process.env.NODE_ENV,
      jobs: getJobStatus(),
      counts: { suppliers: supplierCount, products: productCount, orders: orderCount },
      uptime: process.uptime(),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/jobs/run', requireRole('admin', 'manager'), async (req, res, next) => {
  try {
    const { job } = req.body;
    let result;

    if (job === 'priceMonitor') result = await runPriceMonitor();
    else if (job === 'inventorySync') result = await runInventorySync();
    else if (job === 'orderProcessor') result = await runOrderProcessor();
    else return res.status(400).json({ error: 'Unknown job name' });

    res.json({ job, result });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
