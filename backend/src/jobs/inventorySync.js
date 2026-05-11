const { Product, Supplier } = require('../models');
const SupplierFactory = require('../services/suppliers/SupplierFactory');
const logger = require('../config/logger');

function determineStockStatus(quantity) {
  if (quantity === 0) return 'out_of_stock';
  if (quantity <= 5) return 'low_stock';
  return 'in_stock';
}

async function runInventorySync() {
  logger.info({ message: 'Inventory sync job started' });
  const startTime = Date.now();
  const stats = { checked: 0, updated: 0, lowStock: 0, outOfStock: 0, errors: 0 };

  try {
    const suppliers = await Supplier.findAll({ where: { isActive: true } });

    for (const supplier of suppliers) {
      if (!supplier.settings?.inventorySync) continue;

      let service;
      try {
        service = SupplierFactory.create(supplier);
      } catch {
        continue;
      }

      const products = await Product.findAll({
        where: { supplierId: supplier.id, isActive: true },
      });

      for (const product of products) {
        if (!product.externalId) continue;

        try {
          const quantity = await service.getProductStock(product.externalId);
          stats.checked++;

          const newStatus = determineStockStatus(quantity);
          const updates = { stockQuantity: quantity, stockStatus: newStatus, lastStockCheck: new Date() };

          if (newStatus !== product.stockStatus || quantity !== product.stockQuantity) {
            await product.update(updates);
            stats.updated++;

            if (newStatus === 'out_of_stock') {
              stats.outOfStock++;
              logger.warn({ message: 'Product out of stock', sku: product.sku, supplierId: supplier.id });
            } else if (newStatus === 'low_stock') {
              stats.lowStock++;
              logger.info({ message: 'Product low stock', sku: product.sku, quantity });
            }

            if (newStatus === 'out_of_stock' && product.isListed) {
              await product.update({ isListed: false });
              logger.info({ message: 'Delisted out-of-stock product', sku: product.sku });
            } else if (newStatus === 'in_stock' && !product.isListed) {
              await product.update({ isListed: true });
              logger.info({ message: 'Relisted back-in-stock product', sku: product.sku });
            }
          }
        } catch (err) {
          stats.errors++;
          logger.error({ message: 'Inventory check failed', sku: product.sku, error: err.message });
        }
      }

      await supplier.update({ lastSyncedAt: new Date() });
    }
  } catch (err) {
    logger.error({ message: 'Inventory sync job failed', error: err.message });
  }

  const duration = Date.now() - startTime;
  logger.info({ message: 'Inventory sync job completed', stats, duration: `${duration}ms` });
  return stats;
}

module.exports = { runInventorySync };
