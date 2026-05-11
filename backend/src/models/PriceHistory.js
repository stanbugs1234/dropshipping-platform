const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const PriceHistory = sequelize.define('PriceHistory', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  productId: { type: DataTypes.UUID, allowNull: false },
  supplierPrice: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  listingPrice: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  profitMargin: { type: DataTypes.DECIMAL(5, 4) },
  source: { type: DataTypes.STRING, defaultValue: 'auto' },
  reason: { type: DataTypes.STRING },
});

module.exports = PriceHistory;
