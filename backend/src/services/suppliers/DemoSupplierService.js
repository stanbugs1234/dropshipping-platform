const SupplierBase = require('./SupplierBase');

// Simulated supplier service used when DEMO_MODE=true or credentials are missing.
// All methods return realistic fake data so the UI works without real API keys.
class DemoSupplierService extends SupplierBase {
  constructor(supplier) {
    super(supplier);
  }

  async testConnection() {
    await this._delay(300);
    return {
      connected: true,
      platform: this.platform,
      message: `Demo mode: ${this.supplier.name} connection simulated successfully`,
    };
  }

  async searchProducts(query, options = {}) {
    await this._delay(200);
    const fakeProducts = [
      { externalId: 'DEMO-001', title: `${query} - Premium Model`, brand: 'DemoBrand', category: 'Electronics', supplierPrice: 129.99, inStock: true },
      { externalId: 'DEMO-002', title: `${query} - Standard Edition`, brand: 'DemoBrand', category: 'Electronics', supplierPrice: 89.99, inStock: true },
      { externalId: 'DEMO-003', title: `${query} - Budget Pick`, brand: 'DemoValue', category: 'Electronics', supplierPrice: 49.99, inStock: false },
    ];
    return fakeProducts.map((p) => ({ ...p, platform: this.platform, imageUrl: '' }));
  }

  async getProduct(externalId) {
    await this._delay(150);
    return {
      externalId,
      title: `Demo Product (${externalId})`,
      brand: 'DemoBrand',
      category: 'Electronics',
      supplierPrice: 99.99,
      inStock: true,
      platform: this.platform,
      imageUrl: '',
    };
  }

  async getProductPrice(externalId) {
    await this._delay(100);
    // Simulate minor price fluctuation ±5%
    const base = 100 + (externalId.charCodeAt(externalId.length - 1) % 50);
    const fluctuation = (Math.random() - 0.5) * 0.1 * base;
    return parseFloat((base + fluctuation).toFixed(2));
  }

  async getProductStock(externalId) {
    await this._delay(100);
    const stocks = [0, 5, 12, 25, 50, 100];
    return stocks[Math.floor(Math.random() * stocks.length)];
  }

  async placeOrder(orderData) {
    await this._delay(500);
    const prefixes = { amazon: 'AMZ', bestbuy: 'BBY', walmart: 'WMT', ebay: 'EBAY' };
    const prefix = prefixes[this.platform] || 'DEMO';
    return {
      success: true,
      supplierOrderId: `${prefix}-DEMO-${Date.now()}`,
      estimatedDelivery: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
    };
  }

  async getOrderStatus(supplierOrderId) {
    await this._delay(200);
    const statuses = ['Processing', 'Shipped', 'OutForDelivery', 'Delivered'];
    const status = statuses[Math.floor(Math.random() * statuses.length)];
    return {
      status,
      trackingNumber: `TRK${Date.now()}`,
      carrier: 'UPS',
      lastUpdated: new Date().toISOString(),
    };
  }

  async cancelOrder(supplierOrderId) {
    await this._delay(300);
    return { success: true, supplierOrderId, message: 'Order cancelled (demo)' };
  }

  async syncProducts() {
    await this._delay(800);
    const { Product } = require('../../models');
    let updated = 0;

    const products = await Product.findAll({ where: { supplierId: this.supplier.id, isActive: true } });
    for (const product of products) {
      // Simulate a small price change on ~40% of products
      if (Math.random() < 0.4) {
        const currentPrice = parseFloat(product.supplierPrice);
        const change = (Math.random() - 0.5) * 0.06 * currentPrice;
        const newSupplierPrice = parseFloat((currentPrice + change).toFixed(2));
        const newListingPrice = this.calculateListingPrice(newSupplierPrice);
        await product.update({
          supplierPrice: newSupplierPrice,
          listingPrice: newListingPrice,
          lastSyncedAt: new Date(),
        });
        updated++;
      }
    }

    return {
      synced: products.length,
      updated,
      errors: 0,
      message: `Demo sync complete — ${updated} of ${products.length} products updated with simulated prices`,
    };
  }

  _delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

module.exports = DemoSupplierService;
