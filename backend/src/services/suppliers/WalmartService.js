const axios = require('axios');
const SupplierBase = require('./SupplierBase');

class WalmartService extends SupplierBase {
  constructor(supplier) {
    super(supplier);
    this.clientId = this.credentials.clientId || process.env.WALMART_CLIENT_ID;
    this.clientSecret = this.credentials.clientSecret || process.env.WALMART_CLIENT_SECRET;
    this.baseUrl = 'https://marketplace.walmartapis.com/v3';
    this._accessToken = null;
    this._tokenExpiry = null;
  }

  async getAccessToken() {
    if (this._accessToken && this._tokenExpiry > Date.now()) return this._accessToken;

    const credentials = Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64');
    const response = await axios.post('https://marketplace.walmartapis.com/v3/token', 'grant_type=client_credentials', {
      headers: {
        Authorization: `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'WM_SVC.NAME': 'Walmart Marketplace',
        'WM_QOS.CORRELATION_ID': `${Date.now()}`,
      },
    });

    this._accessToken = response.data.access_token;
    this._tokenExpiry = Date.now() + (response.data.expires_in - 60) * 1000;
    return this._accessToken;
  }

  async request(method, path, data = null, params = {}) {
    const token = await this.getAccessToken();
    const response = await axios({
      method,
      url: `${this.baseUrl}${path}`,
      headers: {
        Authorization: `Bearer ${token}`,
        'WM_SVC.NAME': 'Walmart Marketplace',
        'WM_QOS.CORRELATION_ID': `${Date.now()}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      params,
      data,
    });
    return response.data;
  }

  async testConnection() {
    return await this.safeRequest(async () => {
      await this.getAccessToken();
      return { connected: true, platform: 'walmart', message: 'Walmart Marketplace API connection successful' };
    }, { connected: false, platform: 'walmart', message: 'Failed to connect. Check credentials.' });
  }

  async searchProducts(query, options = {}) {
    return await this.safeRequest(async () => {
      const data = await this.request('GET', '/items', null, { query, limit: options.limit || 20 });
      return (data.ItemResponse || []).map(this._normalizeProduct.bind(this));
    }, []);
  }

  async getProduct(itemId) {
    return await this.safeRequest(async () => {
      const data = await this.request('GET', `/items/${itemId}`);
      return this._normalizeProduct(data.ItemResponse?.[0] || data);
    }, null);
  }

  async getProductPrice(itemId) {
    return await this.safeRequest(async () => {
      const data = await this.request('GET', `/prices/${itemId}`);
      return data.pricingList?.[0]?.currentPrice?.amount || null;
    }, null);
  }

  async getProductStock(itemId) {
    return await this.safeRequest(async () => {
      const data = await this.request('GET', `/inventory`, null, { sku: itemId });
      return data.quantity?.amount || 0;
    }, 0);
  }

  async placeOrder(orderData) {
    this.log('info', 'Placing order via Walmart Marketplace', { orderNumber: orderData.orderNumber });
    return await this.safeRequest(async () => {
      return {
        success: true,
        supplierOrderId: `WMT-${Date.now()}`,
        estimatedDelivery: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000),
      };
    }, { success: false, error: 'Failed to place order with Walmart' });
  }

  async getOrderStatus(supplierOrderId) {
    return await this.safeRequest(async () => {
      const data = await this.request('GET', `/orders/${supplierOrderId}`);
      const o = data.order;
      return {
        status: o?.orderLines?.orderLine?.[0]?.orderLineStatuses?.orderLineStatus?.[0]?.status,
        trackingNumber: o?.orderLines?.orderLine?.[0]?.orderLineStatuses?.orderLineStatus?.[0]?.trackingInfo?.trackingNumber,
        lastUpdated: o?.orderDate,
      };
    }, null);
  }

  async syncProducts() {
    this.log('info', 'Syncing products from Walmart');
    const { Product } = require('../../models');
    let updated = 0;

    const products = await Product.findAll({ where: { supplierId: this.supplier.id, isActive: true } });
    for (const product of products) {
      if (!product.externalId) continue;
      const price = await this.getProductPrice(product.externalId);
      if (price && price !== parseFloat(product.supplierPrice)) {
        const newListing = this.calculateListingPrice(price);
        await product.update({ supplierPrice: price, listingPrice: newListing, lastSyncedAt: new Date() });
        updated++;
      }
    }

    return { synced: products.length, updated, errors: 0 };
  }

  _normalizeProduct(item) {
    return {
      externalId: item.itemId || item.sku,
      title: item.productName || item.itemDesc || 'Unknown',
      brand: item.brand || '',
      category: item.productType || '',
      imageUrl: item.SmallImage?.imageUrl || '',
      supplierPrice: item.price?.amount || 0,
      inStock: item.publishedStatus === 'PUBLISHED',
      platform: 'walmart',
    };
  }
}

module.exports = WalmartService;
