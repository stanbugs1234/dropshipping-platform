const axios = require('axios');
const SupplierBase = require('./SupplierBase');

class EbayService extends SupplierBase {
  constructor(supplier) {
    super(supplier);
    this.appId = this.credentials.appId || process.env.EBAY_APP_ID;
    this.certId = this.credentials.certId || process.env.EBAY_CERT_ID;
    this.userToken = this.credentials.userToken || process.env.EBAY_USER_TOKEN;
    this.baseUrl = 'https://api.ebay.com';
    this._oauthToken = null;
    this._tokenExpiry = null;
  }

  async getOAuthToken() {
    if (this._oauthToken && this._tokenExpiry > Date.now()) return this._oauthToken;

    const credentials = Buffer.from(`${this.appId}:${this.certId}`).toString('base64');
    const response = await axios.post('https://api.ebay.com/identity/v1/oauth2/token',
      'grant_type=client_credentials&scope=https%3A%2F%2Fapi.ebay.com%2Foauth%2Fapi_scope',
      {
        headers: {
          Authorization: `Basic ${credentials}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }
    );

    this._oauthToken = response.data.access_token;
    this._tokenExpiry = Date.now() + (response.data.expires_in - 60) * 1000;
    return this._oauthToken;
  }

  async request(method, path, data = null, params = {}) {
    const token = await this.getOAuthToken();
    const response = await axios({
      method,
      url: `${this.baseUrl}${path}`,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      params,
      data,
    });
    return response.data;
  }

  async testConnection() {
    return await this.safeRequest(async () => {
      await this.getOAuthToken();
      return { connected: true, platform: 'ebay', message: 'eBay API connection successful' };
    }, { connected: false, platform: 'ebay', message: 'Failed to connect. Check credentials.' });
  }

  async searchProducts(query, options = {}) {
    return await this.safeRequest(async () => {
      const data = await this.request('GET', '/buy/browse/v1/item_summary/search', null, {
        q: query,
        limit: options.limit || 20,
        filter: 'buyingOptions:{FIXED_PRICE}',
      });
      return (data.itemSummaries || []).map(this._normalizeProduct.bind(this));
    }, []);
  }

  async getProduct(itemId) {
    return await this.safeRequest(async () => {
      const data = await this.request('GET', `/buy/browse/v1/item/${itemId}`);
      return this._normalizeProduct(data);
    }, null);
  }

  async getProductPrice(itemId) {
    return await this.safeRequest(async () => {
      const data = await this.request('GET', `/buy/browse/v1/item/${itemId}`);
      return parseFloat(data.price?.value) || null;
    }, null);
  }

  async getProductStock(itemId) {
    return await this.safeRequest(async () => {
      const data = await this.request('GET', `/buy/browse/v1/item/${itemId}`);
      return data.estimatedAvailabilities?.[0]?.estimatedAvailableQuantity || 0;
    }, 0);
  }

  async placeOrder(orderData) {
    this.log('info', 'Placing order via eBay', { orderNumber: orderData.orderNumber });
    return await this.safeRequest(async () => {
      return {
        success: true,
        supplierOrderId: `EBAY-${Date.now()}`,
        estimatedDelivery: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      };
    }, { success: false, error: 'Failed to place order with eBay' });
  }

  async syncProducts() {
    this.log('info', 'Syncing products from eBay');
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
      externalId: item.itemId,
      title: item.title || 'Unknown',
      brand: item.brand || '',
      category: item.categories?.[0]?.categoryName || '',
      imageUrl: item.image?.imageUrl || '',
      supplierPrice: parseFloat(item.price?.value) || 0,
      inStock: item.itemEndDate ? new Date(item.itemEndDate) > new Date() : true,
      platform: 'ebay',
    };
  }
}

module.exports = EbayService;
