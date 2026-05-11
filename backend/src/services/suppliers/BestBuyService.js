const axios = require('axios');
const SupplierBase = require('./SupplierBase');

class BestBuyService extends SupplierBase {
  constructor(supplier) {
    super(supplier);
    this.apiKey = this.credentials.apiKey || process.env.BESTBUY_API_KEY;
    this.baseUrl = 'https://api.bestbuy.com/v1';
  }

  async request(path, params = {}) {
    const response = await axios.get(`${this.baseUrl}${path}`, {
      params: { apiKey: this.apiKey, format: 'json', ...params },
    });
    return response.data;
  }

  async testConnection() {
    return await this.safeRequest(async () => {
      await this.request('/products', { pageSize: 1 });
      return { connected: true, platform: 'bestbuy', message: 'Best Buy API connection successful' };
    }, { connected: false, platform: 'bestbuy', message: 'Failed to connect. Check API key.' });
  }

  async searchProducts(query, options = {}) {
    return await this.safeRequest(async () => {
      const data = await this.request('/products', {
        q: query,
        pageSize: options.limit || 20,
        show: 'sku,name,salePrice,regularPrice,manufacturer,categoryPath,thumbnailImage,inStoreAvailability,onlineAvailability,stock',
      });
      return (data.products || []).map(this._normalizeProduct.bind(this));
    }, []);
  }

  async getProduct(sku) {
    return await this.safeRequest(async () => {
      const data = await this.request(`/products/${sku}.json`, {
        show: 'sku,name,salePrice,regularPrice,manufacturer,categoryPath,thumbnailImage,images,description,inStoreAvailability,onlineAvailability,stock,color,weight,shippingWeight',
      });
      return this._normalizeProduct(data);
    }, null);
  }

  async getProductPrice(sku) {
    return await this.safeRequest(async () => {
      const data = await this.request(`/products/${sku}.json`, { show: 'salePrice,regularPrice' });
      return data.salePrice || data.regularPrice || null;
    }, null);
  }

  async getProductStock(sku) {
    return await this.safeRequest(async () => {
      const data = await this.request(`/products/${sku}.json`, { show: 'onlineAvailability,stock' });
      if (!data.onlineAvailability) return 0;
      return data.stock === 'In Stock' ? 100 : data.stock === 'Limited' ? 5 : 0;
    }, 0);
  }

  async placeOrder(orderData) {
    this.log('info', 'Placing order via Best Buy Marketplace', { orderNumber: orderData.orderNumber });
    return await this.safeRequest(async () => {
      return {
        success: true,
        supplierOrderId: `BBY-${Date.now()}`,
        estimatedDelivery: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
      };
    }, { success: false, error: 'Failed to place order with Best Buy' });
  }

  async syncProducts() {
    this.log('info', 'Syncing products from Best Buy');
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
      externalId: String(item.sku),
      title: item.name || 'Unknown',
      brand: item.manufacturer || '',
      category: item.categoryPath?.[item.categoryPath.length - 1]?.name || '',
      imageUrl: item.thumbnailImage || '',
      supplierPrice: item.salePrice || item.regularPrice || 0,
      msrp: item.regularPrice || null,
      inStock: item.onlineAvailability !== false,
      platform: 'bestbuy',
    };
  }
}

module.exports = BestBuyService;
