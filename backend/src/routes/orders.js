const router = require('express').Router();
const { Op } = require('sequelize');
const { Order, OrderItem, Product, Supplier } = require('../models');
const { authenticate } = require('../middleware/auth');
const FulfillmentService = require('../services/FulfillmentService');
const { v4: uuidv4 } = require('uuid');

router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const {
      page = 1, limit = 20, status, channel, search,
      dateFrom, dateTo, sortBy = 'createdAt', sortDir = 'DESC',
    } = req.query;

    const where = {};
    if (status) where.status = status;
    if (channel) where.channel = channel;
    if (search) {
      where[Op.or] = [
        { orderNumber: { [Op.like]: `%${search}%` } },
        { customerName: { [Op.like]: `%${search}%` } },
        { customerEmail: { [Op.like]: `%${search}%` } },
      ];
    }
    if (dateFrom || dateTo) {
      where.createdAt = {};
      if (dateFrom) where.createdAt[Op.gte] = new Date(dateFrom);
      if (dateTo) where.createdAt[Op.lte] = new Date(dateTo);
    }

    const { count, rows } = await Order.findAndCountAll({
      where,
      include: [{ model: OrderItem, as: 'items', include: [{ model: Product, as: 'product', attributes: ['id', 'title', 'imageUrl'] }] }],
      limit: parseInt(limit),
      offset: (parseInt(page) - 1) * parseInt(limit),
      order: [[sortBy, sortDir]],
    });

    res.json({ orders: rows, total: count, page: parseInt(page), totalPages: Math.ceil(count / limit) });
  } catch (err) {
    next(err);
  }
});

router.get('/stats', async (req, res, next) => {
  try {
    const { sequelize } = require('../models');
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [totalOrders, pendingOrders, todayOrders, revenueResult] = await Promise.all([
      Order.count(),
      Order.count({ where: { status: ['pending', 'confirmed', 'processing'] } }),
      Order.count({ where: { createdAt: { [Op.gte]: today } } }),
      Order.findAll({
        attributes: [
          [sequelize.fn('SUM', sequelize.col('total')), 'revenue'],
          [sequelize.fn('SUM', sequelize.col('profit')), 'profit'],
        ],
        where: { status: { [Op.notIn]: ['cancelled', 'failed', 'refunded'] } },
        raw: true,
      }),
    ]);

    res.json({
      totalOrders,
      pendingOrders,
      todayOrders,
      totalRevenue: parseFloat(revenueResult[0]?.revenue || 0),
      totalProfit: parseFloat(revenueResult[0]?.profit || 0),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const order = await Order.findByPk(req.params.id, {
      include: [{ model: OrderItem, as: 'items', include: [{ model: Product, as: 'product' }] }],
    });
    if (!order) return res.status(404).json({ error: 'Order not found' });
    res.json(order);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { items, ...orderData } = req.body;
    const orderNumber = `ORD-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

    let subtotal = 0;
    let supplierTotal = 0;
    const orderItems = [];

    for (const item of items) {
      const product = await Product.findByPk(item.productId);
      if (!product) throw Object.assign(new Error(`Product ${item.productId} not found`), { status: 400 });

      const lineTotal = parseFloat(product.listingPrice) * item.quantity;
      const supplierLine = parseFloat(product.supplierPrice) * item.quantity;
      subtotal += lineTotal;
      supplierTotal += supplierLine;

      orderItems.push({
        productId: product.id,
        sku: product.sku,
        title: product.title,
        quantity: item.quantity,
        unitPrice: product.listingPrice,
        supplierPrice: product.supplierPrice,
        profit: lineTotal - supplierLine,
      });
    }

    const tax = orderData.tax || 0;
    const shippingCost = orderData.shippingCost || 0;
    const total = subtotal + tax + shippingCost;
    const profit = total - supplierTotal - tax - shippingCost;

    const order = await Order.create({
      ...orderData,
      orderNumber,
      subtotal,
      supplierTotal,
      tax,
      shippingCost,
      total,
      profit,
      placedAt: new Date(),
    });

    await OrderItem.bulkCreate(orderItems.map((i) => ({ ...i, orderId: order.id })));

    res.status(201).json(await Order.findByPk(order.id, {
      include: [{ model: OrderItem, as: 'items' }],
    }));
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const order = await Order.findByPk(req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    await order.update(req.body);
    res.json(order);
  } catch (err) {
    next(err);
  }
});

router.post('/:id/fulfill', async (req, res, next) => {
  try {
    const order = await Order.findByPk(req.params.id, {
      include: [{ model: OrderItem, as: 'items', include: [{ model: Product, as: 'product' }] }],
    });
    if (!order) return res.status(404).json({ error: 'Order not found' });

    const result = await FulfillmentService.fulfillOrder(order);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/:id/cancel', async (req, res, next) => {
  try {
    const order = await Order.findByPk(req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (['shipped', 'delivered'].includes(order.status)) {
      return res.status(400).json({ error: 'Cannot cancel order that has already shipped' });
    }
    await order.update({ status: 'cancelled', internalNotes: req.body.reason });
    res.json(order);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
