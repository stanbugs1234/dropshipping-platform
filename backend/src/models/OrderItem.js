const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const OrderItem = sequelize.define('OrderItem', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  orderId: { type: DataTypes.UUID, allowNull: false },
  productId: { type: DataTypes.UUID, allowNull: false },
  sku: { type: DataTypes.STRING },
  title: { type: DataTypes.STRING, allowNull: false },
  quantity: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
  unitPrice: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  supplierPrice: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  profit: { type: DataTypes.DECIMAL(10, 2), defaultValue: 0 },
  status: {
    type: DataTypes.ENUM('pending', 'ordered', 'shipped', 'delivered', 'cancelled', 'returned'),
    defaultValue: 'pending',
  },
  supplierOrderItemId: { type: DataTypes.STRING },
  trackingNumber: { type: DataTypes.STRING },
});

module.exports = OrderItem;
