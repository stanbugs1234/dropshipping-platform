const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Supplier = sequelize.define('Supplier', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  name: { type: DataTypes.STRING, allowNull: false },
  platform: {
    type: DataTypes.ENUM('amazon', 'bestbuy', 'walmart', 'ebay', 'aliexpress', 'custom'),
    allowNull: false,
  },
  isActive: { type: DataTypes.BOOLEAN, defaultValue: true },
  credentials: { type: DataTypes.JSON, defaultValue: {} },
  settings: {
    type: DataTypes.JSON,
    defaultValue: {
      profitMargin: 0.2,
      autoReorder: true,
      priceMonitoring: true,
      inventorySync: true,
    },
  },
  stats: {
    type: DataTypes.JSON,
    defaultValue: {
      totalOrders: 0,
      totalRevenue: 0,
      successRate: 100,
    },
  },
  lastSyncedAt: { type: DataTypes.DATE },
  webhookUrl: { type: DataTypes.STRING },
});

module.exports = Supplier;
