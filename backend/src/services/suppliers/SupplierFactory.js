const AmazonService = require('./AmazonService');
const BestBuyService = require('./BestBuyService');
const WalmartService = require('./WalmartService');
const EbayService = require('./EbayService');

const SERVICES = {
  amazon: AmazonService,
  bestbuy: BestBuyService,
  walmart: WalmartService,
  ebay: EbayService,
};

class SupplierFactory {
  static create(supplier) {
    const ServiceClass = SERVICES[supplier.platform];
    if (!ServiceClass) {
      throw new Error(`No service implementation for platform: ${supplier.platform}`);
    }
    return new ServiceClass(supplier);
  }

  static getSupportedPlatforms() {
    return Object.keys(SERVICES);
  }
}

module.exports = SupplierFactory;
