const { Product, PriceHistory } = require('../models');
const logger = require('../config/logger');

class PricingService {
  static calculateListingPrice(supplierPrice, margin) {
    const m = parseFloat(margin) || parseFloat(process.env.DEFAULT_PROFIT_MARGIN) || 0.2;
    const minM = parseFloat(process.env.MIN_PROFIT_MARGIN) || 0.1;
    const effectiveMargin = Math.max(m, minM);
    return parseFloat((parseFloat(supplierPrice) * (1 + effectiveMargin)).toFixed(2));
  }

  static calculateMargin(supplierPrice, listingPrice) {
    if (!supplierPrice || !listingPrice) return 0;
    return parseFloat(((listingPrice - supplierPrice) / supplierPrice).toFixed(4));
  }

  static calculateProfit(supplierPrice, listingPrice, quantity = 1) {
    return parseFloat(((listingPrice - supplierPrice) * quantity).toFixed(2));
  }

  static async repriceProduct(product, newSupplierPrice, reason = 'auto') {
    const oldSupplierPrice = parseFloat(product.supplierPrice);
    const maxIncreasePct = parseFloat(process.env.MAX_PRICE_INCREASE_PCT) || 0.15;

    const priceChange = (newSupplierPrice - oldSupplierPrice) / oldSupplierPrice;

    if (Math.abs(priceChange) < 0.001) return null;

    if (priceChange > maxIncreasePct) {
      logger.warn({ message: 'Price increase exceeds threshold', sku: product.sku, change: priceChange });
    }

    const newListing = this.calculateListingPrice(newSupplierPrice, product.profitMargin);

    await PriceHistory.create({
      productId: product.id,
      supplierPrice: newSupplierPrice,
      listingPrice: newListing,
      profitMargin: product.profitMargin,
      source: reason,
      reason: `Price changed from $${oldSupplierPrice} to $${newSupplierPrice}`,
    });

    await product.update({
      supplierPrice: newSupplierPrice,
      listingPrice: newListing,
      lastPriceCheck: new Date(),
    });

    return { oldSupplierPrice, newSupplierPrice, oldListing: product.listingPrice, newListing };
  }

  static async bulkReprice(productIds, margin) {
    const results = { updated: 0, errors: 0, products: [] };

    for (const id of productIds) {
      try {
        const product = await Product.findByPk(id);
        if (!product) continue;

        const newListing = this.calculateListingPrice(product.supplierPrice, margin);
        await product.update({ listingPrice: newListing, profitMargin: margin });

        await PriceHistory.create({
          productId: product.id,
          supplierPrice: product.supplierPrice,
          listingPrice: newListing,
          profitMargin: margin,
          source: 'bulk',
          reason: 'Bulk reprice',
        });

        results.updated++;
        results.products.push({ id, newListing });
      } catch (err) {
        results.errors++;
        logger.error({ message: 'Bulk reprice error', productId: id, error: err.message });
      }
    }

    return results;
  }

  static async applyCompetitivePricing(product, competitorPrices = []) {
    if (!competitorPrices.length) return null;
    const minCompetitor = Math.min(...competitorPrices);
    const undercut = parseFloat((minCompetitor * 0.99).toFixed(2));
    const minAllowed = this.calculateListingPrice(product.supplierPrice);

    if (undercut > minAllowed) {
      return this.repriceProduct({ ...product.toJSON(), listingPrice: undercut }, product.supplierPrice, 'competitive');
    }

    return null;
  }
}

module.exports = PricingService;
