const AmazonService = require('./AmazonService');
const BestBuyService = require('./BestBuyService');
const WalmartService = require('./WalmartService');
const EbayService = require('./EbayService');
const DemoSupplierService = require('./DemoSupplierService');

const SERVICES = {
  amazon: AmazonService,
  bestbuy: BestBuyService,
  walmart: WalmartService,
  ebay: EbayService,
};

class SupplierFactory {
  static create(supplier) {
    const isDemoMode = process.env.DEMO_MODE === 'true';
    const hasRealCredentials =
      supplier.credentials &&
      Object.values(supplier.credentials).some((v) => v && v !== 'demo' && String(v).trim() !== '');

    if (isDemoMode || !hasRealCredentials) {
      return new DemoSupplierService(supplier);
    }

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
