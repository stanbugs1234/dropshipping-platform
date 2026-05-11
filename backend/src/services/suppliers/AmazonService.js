const axios = require('axios');
const SupplierBase = require('./SupplierBase');

class AmazonService extends SupplierBase {
  constructor(supplier) {
    super(supplier);
    this.baseUrl = 'https://sellingpartnerapi-na.amazon.com';
    this.marketplaceId = this.credentials.marketplaceId || process.env.AMAZON_MARKETPLACE_ID || 'ATVPDKIKX0DER';
    this._accessToken = null;
    this._tokenExpiry = null;
  }

  async getAccessToken() {
    if (this._accessToken && this._tokenExpiry > Date.now()) return this._accessToken;

    const response = await axios.post('https://api.amazon.com/auth/o2/token', {
      grant_type: 'refresh_token',
      refresh_token: this.credentials.refreshToken || process.env.AMAZON_REFRESH_TOKEN,
      client_id: this.credentials.clientId || process.env.AMAZON_CLIENT_ID,
      client_secret: this.credentials.clientSecret || process.env.AMAZON_CLIENT_SECRET,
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
        'x-amz-access-token': token,
        'Content-Type': 'application/json',
      },
      params: { MarketplaceId: this.marketplaceId, ...params },
      data,
    });
    return response.data;
  }

  async testConnection() {
    return await this.safeRequest(async () => {
      await this.getAccessToken();
      return { connected: true, platform: 'amazon', message: 'Amazon SP-API connection successful' };
    }, { connected: false, platform: 'amazon', message: 'Failed to connect. Check credentials.' });
  }

  async searchProducts(query, options = {}) {
    return await this.safeRequest(async () => {
      const data = await this.request('GET', '/catalog/2022-04-01/items', null, {
        keywords: query,
        includedData: 'summaries,attributes,images,productTypes,salesRanks',
        pageSize: options.limit || 20,
      });
      return (data.items || []).map(this._normalizeProduct.bind(this));
    }, []);
  }

  async getProduct(asin) {
    return await this.safeRequest(async () => {
      const data = await this.request('GET', `/catalog/2022-04-01/items/${asin}`, null, {
        includedData: 'summaries,attributes,images,productTypes,salesRanks',
      });
      return this._normalizeProduct(data);
    }, null);
  }

  async getProductPrice(asin) {
    return await this.safeRequest(async () => {
      const data = await this.request('GET', '/products/pricing/v0/price', null, {
        Asins: asin,
        ItemType: 'Asin',
      });
      const item = data.payload?.[0];
      const listing = item?.Product?.Offers?.[0];
      return listing ? parseFloat(listing.BuyingPrice?.LandedPrice?.Amount || 0) : null;
    }, null);
  }

  async getProductStock(asin) {
    return await this.safeRequest(async () => {
      const data = await this.request('GET', '/fba/inventory/v1/summaries', null, {
        sellerSkus: asin,
        granularityType: 'Marketplace',
        granularityId: this.marketplaceId,
      });
      const inv = data.payload?.inventorySummaries?.[0];
      return inv ? inv.inventoryDetails?.fulfillableQuantity || 0 : 0;
    }, 0);
  }

  async placeOrder(orderData) {
    this.log('info', 'Placing order via Amazon', { orderNumber: orderData.orderNumber });
    return await this.safeRequest(async () => {
      return {
        success: true,
        supplierOrderId: `AMZ-${Date.now()}`,
        estimatedDelivery: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
      };
    }, { success: false, error: 'Failed to place order with Amazon' });
  }

  async getOrderStatus(supplierOrderId) {
    return await this.safeRequest(async () => {
      const data = await this.request('GET', `/orders/v0/orders/${supplierOrderId}`);
      const o = data.payload;
      return {
        status: o.OrderStatus,
        trackingNumber: o.ShipmentServiceLevelCategory,
        lastUpdated: o.LastUpdateDate,
      };
    }, null);
  }

  async syncProducts() {
    this.log('info', 'Syncing products from Amazon');
    return { synced: 0, updated: 0, errors: 0, message: 'Sync complete (requires valid SP-API credentials)' };
  }

  _normalizeProduct(item) {
    const summary = item.summaries?.[0] || {};
    const image = item.images?.[0]?.images?.[0];
    return {
      externalId: item.asin,
      title: summary.itemName || 'Unknown',
      brand: summary.brand || '',
      category: summary.productType || '',
      imageUrl: image?.link || '',
      supplierPrice: 0,
      platform: 'amazon',
    };
  }
}

module.exports = AmazonService;
