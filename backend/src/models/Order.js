const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Order = sequelize.define('Order', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  orderNumber: { type: DataTypes.STRING, allowNull: false, unique: true },
  externalOrderId: { type: DataTypes.STRING },
  channel: { type: DataTypes.STRING, defaultValue: 'manual' },

  status: {
    type: DataTypes.ENUM(
      'pending', 'confirmed', 'processing', 'ordered_from_supplier',
      'shipped', 'delivered', 'cancelled', 'refunded', 'failed'
    ),
    defaultValue: 'pending',
  },

  customerName: { type: DataTypes.STRING, allowNull: false },
  customerEmail: { type: DataTypes.STRING },
  customerPhone: { type: DataTypes.STRING },

  shippingAddress: { type: DataTypes.JSON, allowNull: false },
  billingAddress: { type: DataTypes.JSON },

  subtotal: { type: DataTypes.DECIMAL(10, 2), defaultValue: 0 },
  shippingCost: { type: DataTypes.DECIMAL(10, 2), defaultValue: 0 },
  tax: { type: DataTypes.DECIMAL(10, 2), defaultValue: 0 },
  total: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  supplierTotal: { type: DataTypes.DECIMAL(10, 2), defaultValue: 0 },
  profit: { type: DataTypes.DECIMAL(10, 2), defaultValue: 0 },

  supplierOrderId: { type: DataTypes.STRING },
  supplierId: { type: DataTypes.UUID },
  trackingNumber: { type: DataTypes.STRING },
  trackingUrl: { type: DataTypes.STRING },
  carrier: { type: DataTypes.STRING },

  notes: { type: DataTypes.TEXT },
  internalNotes: { type: DataTypes.TEXT },

  placedAt: { type: DataTypes.DATE },
  confirmedAt: { type: DataTypes.DATE },
  supplierOrderedAt: { type: DataTypes.DATE },
  shippedAt: { type: DataTypes.DATE },
  deliveredAt: { type: DataTypes.DATE },

  autoProcessed: { type: DataTypes.BOOLEAN, defaultValue: false },
  fulfillmentAttempts: { type: DataTypes.INTEGER, defaultValue: 0 },
  lastFulfillmentAttempt: { type: DataTypes.DATE },
});

module.exports = Order;
