const logger = require('../../config/logger');

class SupplierBase {
  constructor(supplier) {
    this.supplier = supplier;
    this.credentials = supplier.credentials || {};
    this.settings = supplier.settings || {};
    this.platform = supplier.platform;
  }

  async testConnection() {
    throw new Error(`testConnection() not implemented for ${this.platform}`);
  }

  async searchProducts(query, options = {}) {
    throw new Error(`searchProducts() not implemented for ${this.platform}`);
  }

  async getProduct(externalId) {
    throw new Error(`getProduct() not implemented for ${this.platform}`);
  }

  async getProductPrice(externalId) {
    throw new Error(`getProductPrice() not implemented for ${this.platform}`);
  }

  async getProductStock(externalId) {
    throw new Error(`getProductStock() not implemented for ${this.platform}`);
  }

  async placeOrder(orderData) {
    throw new Error(`placeOrder() not implemented for ${this.platform}`);
  }

  async getOrderStatus(supplierOrderId) {
    throw new Error(`getOrderStatus() not implemented for ${this.platform}`);
  }

  async cancelOrder(supplierOrderId) {
    throw new Error(`cancelOrder() not implemented for ${this.platform}`);
  }

  async syncProducts() {
    throw new Error(`syncProducts() not implemented for ${this.platform}`);
  }

  calculateListingPrice(supplierPrice, margin) {
    const m = margin || this.settings.profitMargin || 0.2;
    return parseFloat((supplierPrice * (1 + m)).toFixed(2));
  }

  log(level, message, meta = {}) {
    logger[level]({ supplier: this.supplier.name, platform: this.platform, message, ...meta });
  }

  async safeRequest(fn, fallback = null) {
    try {
      return await fn();
    } catch (err) {
      this.log('error', 'API request failed', { error: err.message });
      return fallback;
    }
  }
}

module.exports = SupplierBase;
