const { Op } = require('sequelize');
const { Order, OrderItem, Product } = require('../models');
const FulfillmentService = require('../services/FulfillmentService');
const SupplierFactory = require('../services/suppliers/SupplierFactory');
const logger = require('../config/logger');

async function runOrderProcessor() {
  logger.info({ message: 'Order processor job started' });
  const startTime = Date.now();
  const stats = { processed: 0, fulfilled: 0, tracked: 0, errors: 0 };

  try {
    await processNewOrders(stats);
    await updateOrderTracking(stats);
  } catch (err) {
    logger.error({ message: 'Order processor job failed', error: err.message });
  }

  const duration = Date.now() - startTime;
  logger.info({ message: 'Order processor job completed', stats, duration: `${duration}ms` });
  return stats;
}

async function processNewOrders(stats) {
  const orders = await Order.findAll({
    where: {
      status: 'confirmed',
      fulfillmentAttempts: { [Op.lt]: 3 },
      [Op.or]: [
        { lastFulfillmentAttempt: null },
        { lastFulfillmentAttempt: { [Op.lt]: new Date(Date.now() - 5 * 60 * 1000) } },
      ],
    },
    include: [{ model: OrderItem, as: 'items', include: [{ model: Product, as: 'product' }] }],
    limit: 20,
  });

  for (const order of orders) {
    try {
      stats.processed++;
      const result = await FulfillmentService.fulfillOrder(order);
      const allSuccess = result.results.every((r) => r.success);
      if (allSuccess) stats.fulfilled++;
      else stats.errors++;
    } catch (err) {
      stats.errors++;
      logger.error({ message: 'Order fulfillment failed', orderNumber: order.orderNumber, error: err.message });
    }
  }
}

async function updateOrderTracking(stats) {
  const ordersToTrack = await Order.findAll({
    where: {
      status: 'ordered_from_supplier',
      supplierOrderId: { [Op.not]: null },
    },
    limit: 50,
  });

  for (const order of ordersToTrack) {
    if (!order.supplierId || !order.supplierOrderId) continue;

    try {
      const { Supplier } = require('../models');
      const supplier = await Supplier.findByPk(order.supplierId);
      if (!supplier) continue;

      const service = SupplierFactory.create(supplier);
      const trackingInfo = await service.getOrderStatus(order.supplierOrderId);

      if (!trackingInfo) continue;

      const statusMap = {
        Shipped: 'shipped',
        Delivered: 'delivered',
        Cancelled: 'cancelled',
        SHIPPED: 'shipped',
        DELIVERED: 'delivered',
        CANCELLED: 'cancelled',
      };

      const newStatus = statusMap[trackingInfo.status];
      if (newStatus && newStatus !== order.status) {
        const updates = { status: newStatus };
        if (trackingInfo.trackingNumber) updates.trackingNumber = trackingInfo.trackingNumber;
        if (newStatus === 'shipped') updates.shippedAt = new Date();
        if (newStatus === 'delivered') updates.deliveredAt = new Date();
        await order.update(updates);
        stats.tracked++;
      }
    } catch (err) {
      logger.error({ message: 'Tracking update failed', orderNumber: order.orderNumber, error: err.message });
    }
  }
}

module.exports = { runOrderProcessor };
