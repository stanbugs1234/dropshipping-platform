const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Product = sequelize.define('Product', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  supplierId: { type: DataTypes.UUID, allowNull: false },
  sku: { type: DataTypes.STRING, allowNull: false },
  externalId: { type: DataTypes.STRING },
  title: { type: DataTypes.STRING, allowNull: false },
  description: { type: DataTypes.TEXT },
  brand: { type: DataTypes.STRING },
  category: { type: DataTypes.STRING },
  imageUrl: { type: DataTypes.STRING },
  images: { type: DataTypes.JSON, defaultValue: [] },

  supplierPrice: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  listingPrice: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  msrp: { type: DataTypes.DECIMAL(10, 2) },
  profitMargin: { type: DataTypes.DECIMAL(5, 4), defaultValue: 0.2 },

  stockQuantity: { type: DataTypes.INTEGER, defaultValue: 0 },
  stockStatus: {
    type: DataTypes.ENUM('in_stock', 'low_stock', 'out_of_stock', 'discontinued'),
    defaultValue: 'in_stock',
  },
  minStockAlert: { type: DataTypes.INTEGER, defaultValue: 5 },

  isActive: { type: DataTypes.BOOLEAN, defaultValue: true },
  isListed: { type: DataTypes.BOOLEAN, defaultValue: true },
  autoRepricing: { type: DataTypes.BOOLEAN, defaultValue: true },

  weight: { type: DataTypes.DECIMAL(8, 2) },
  dimensions: { type: DataTypes.JSON },
  shippingClass: { type: DataTypes.STRING },

  tags: { type: DataTypes.JSON, defaultValue: [] },
  attributes: { type: DataTypes.JSON, defaultValue: {} },

  lastPriceCheck: { type: DataTypes.DATE },
  lastStockCheck: { type: DataTypes.DATE },
  lastSyncedAt: { type: DataTypes.DATE },

  totalSold: { type: DataTypes.INTEGER, defaultValue: 0 },
  totalRevenue: { type: DataTypes.DECIMAL(12, 2), defaultValue: 0 },
});

module.exports = Product;
