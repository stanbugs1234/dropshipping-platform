const { Product, Supplier } = require('../models');
const SupplierFactory = require('../services/suppliers/SupplierFactory');
const PricingService = require('../services/PricingService');
const logger = require('../config/logger');

async function runPriceMonitor() {
  logger.info({ message: 'Price monitor job started' });
  const startTime = Date.now();
  const stats = { checked: 0, updated: 0, errors: 0 };

  try {
    const suppliers = await Supplier.findAll({ where: { isActive: true } });

    for (const supplier of suppliers) {
      if (!supplier.settings?.priceMonitoring) continue;

      let service;
      try {
        service = SupplierFactory.create(supplier);
      } catch {
        continue;
      }

      const products = await Product.findAll({
        where: { supplierId: supplier.id, isActive: true, autoRepricing: true },
      });

      for (const product of products) {
        if (!product.externalId) continue;

        try {
          const currentPrice = await service.getProductPrice(product.externalId);
          stats.checked++;

          if (currentPrice && Math.abs(currentPrice - parseFloat(product.supplierPrice)) > 0.01) {
            const result = await PricingService.repriceProduct(product, currentPrice, 'price_monitor');
            if (result) {
              stats.updated++;
              logger.info({
                message: 'Product repriced',
                sku: product.sku,
                oldPrice: result.oldSupplierPrice,
                newPrice: result.newSupplierPrice,
              });
            }
          }

          await product.update({ lastPriceCheck: new Date() });
        } catch (err) {
          stats.errors++;
          logger.error({ message: 'Price check failed', sku: product.sku, error: err.message });
        }
      }
    }
  } catch (err) {
    logger.error({ message: 'Price monitor job failed', error: err.message });
  }

  const duration = Date.now() - startTime;
  logger.info({ message: 'Price monitor job completed', stats, duration: `${duration}ms` });
  return stats;
}

module.exports = { runPriceMonitor };
