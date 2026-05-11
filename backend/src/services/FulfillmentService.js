const { Order, OrderItem, Product, Supplier } = require('../models');
const SupplierFactory = require('./suppliers/SupplierFactory');
const logger = require('../config/logger');

class FulfillmentService {
  static async fulfillOrder(order) {
    logger.info({ message: 'Fulfilling order', orderNumber: order.orderNumber });

    if (!['pending', 'confirmed', 'processing'].includes(order.status)) {
      throw Object.assign(new Error(`Order cannot be fulfilled in status: ${order.status}`), { status: 400 });
    }

    await order.update({
      status: 'processing',
      fulfillmentAttempts: (order.fulfillmentAttempts || 0) + 1,
      lastFulfillmentAttempt: new Date(),
    });

    const itemsBySupplier = await this._groupItemsBySupplier(order.items);
    const results = [];

    for (const [supplierId, items] of Object.entries(itemsBySupplier)) {
      const supplier = await Supplier.findByPk(supplierId);
      if (!supplier) {
        logger.error({ message: 'Supplier not found', supplierId });
        continue;
      }

      try {
        const service = SupplierFactory.create(supplier);
        const result = await service.placeOrder({
          orderNumber: order.orderNumber,
          items: items.map((i) => ({
            externalId: i.product?.externalId,
            sku: i.sku,
            quantity: i.quantity,
            unitPrice: i.supplierPrice,
          })),
          shippingAddress: order.shippingAddress,
          customerName: order.customerName,
          customerEmail: order.customerEmail,
        });

        if (result.success) {
          await order.update({
            status: 'ordered_from_supplier',
            supplierId,
            supplierOrderId: result.supplierOrderId,
            supplierOrderedAt: new Date(),
            autoProcessed: true,
          });

          for (const item of items) {
            await item.update({ status: 'ordered', supplierOrderItemId: result.supplierOrderId });
            if (item.product) {
              await item.product.increment('totalSold', { by: item.quantity });
              await item.product.increment('totalRevenue', { by: item.quantity * item.unitPrice });
            }
          }

          results.push({ supplierId, success: true, supplierOrderId: result.supplierOrderId });
        } else {
          await order.update({ status: 'failed', internalNotes: result.error });
          results.push({ supplierId, success: false, error: result.error });
        }
      } catch (err) {
        logger.error({ message: 'Fulfillment error', supplierId, error: err.message });
        await order.update({ status: 'failed', internalNotes: err.message });
        results.push({ supplierId, success: false, error: err.message });
      }
    }

    return { orderNumber: order.orderNumber, results };
  }

  static async _groupItemsBySupplier(items) {
    const groups = {};
    for (const item of items) {
      const product = item.product || (await Product.findByPk(item.productId, {
        include: [{ model: Supplier, as: 'supplier' }],
      }));
      if (!product) continue;

      const supplierId = product.supplierId;
      if (!groups[supplierId]) groups[supplierId] = [];
      groups[supplierId].push({ ...item.toJSON(), product });
    }
    return groups;
  }

  static async updateOrderTracking(orderId, trackingInfo) {
    const order = await Order.findByPk(orderId);
    if (!order) throw new Error('Order not found');

    await order.update({
      trackingNumber: trackingInfo.trackingNumber,
      trackingUrl: trackingInfo.trackingUrl,
      carrier: trackingInfo.carrier,
      status: 'shipped',
      shippedAt: new Date(),
    });

    return order;
  }

  static async processAutoFulfillment() {
    const pendingOrders = await Order.findAll({
      where: { status: 'confirmed', autoProcessed: false, fulfillmentAttempts: { $lt: 3 } },
      include: [{ model: OrderItem, as: 'items', include: [{ model: Product, as: 'product' }] }],
      limit: 50,
    });

    const results = [];
    for (const order of pendingOrders) {
      try {
        const result = await this.fulfillOrder(order);
        results.push(result);
      } catch (err) {
        logger.error({ message: 'Auto-fulfillment failed', orderNumber: order.orderNumber, error: err.message });
      }
    }

    return results;
  }
}

module.exports = FulfillmentService;
