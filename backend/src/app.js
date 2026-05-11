require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const { syncDatabase } = require('./models');
const { startScheduler } = require('./jobs/scheduler');
const errorHandler = require('./middleware/errorHandler');
const logger = require('./config/logger');

const authRoutes = require('./routes/auth');
const supplierRoutes = require('./routes/suppliers');
const productRoutes = require('./routes/products');
const orderRoutes = require('./routes/orders');
const analyticsRoutes = require('./routes/analytics');
const settingsRoutes = require('./routes/settings');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(morgan('combined', { stream: { write: (msg) => logger.info(msg.trim()) } }));

app.use(
  '/api',
  rateLimit({ windowMs: 15 * 60 * 1000, max: 500, message: { error: 'Too many requests' } })
);

app.get('/health', (req, res) => res.json({ status: 'ok', timestamp: new Date(), uptime: process.uptime() }));

app.use('/api/auth', authRoutes);
app.use('/api/suppliers', supplierRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/settings', settingsRoutes);

app.use(errorHandler);

async function bootstrap() {
  try {
    await syncDatabase();
    logger.info({ message: 'Database synced' });

    await seedDefaultData();

    startScheduler();

    app.listen(PORT, () => {
      logger.info({ message: `Road-Pro Dropshipping API running on port ${PORT}` });
    });
  } catch (err) {
    logger.error({ message: 'Failed to start server', error: err.message, stack: err.stack });
    process.exit(1);
  }
}

async function seedDefaultData() {
  const { User, Supplier } = require('./models');
  const bcrypt = require('bcryptjs');

  const adminExists = await User.findOne({ where: { email: 'admin@roadpro.com' } });
  if (!adminExists) {
    const hash = await bcrypt.hash('Admin1234!', 12);
    await User.create({ email: 'admin@roadpro.com', password: hash, name: 'Admin', role: 'admin' });
    logger.info({ message: 'Default admin user created: admin@roadpro.com / Admin1234!' });
  }

  const supplierCount = await Supplier.count();
  if (supplierCount === 0) {
    const platforms = [
      { name: 'Amazon US', platform: 'amazon', settings: { profitMargin: 0.25, autoReorder: true, priceMonitoring: true, inventorySync: true } },
      { name: 'Best Buy', platform: 'bestbuy', settings: { profitMargin: 0.2, autoReorder: true, priceMonitoring: true, inventorySync: true } },
      { name: 'Walmart', platform: 'walmart', settings: { profitMargin: 0.18, autoReorder: true, priceMonitoring: true, inventorySync: true } },
      { name: 'eBay', platform: 'ebay', settings: { profitMargin: 0.22, autoReorder: false, priceMonitoring: true, inventorySync: true } },
    ];

    for (const p of platforms) {
      await Supplier.create({ ...p, isActive: true, credentials: {} });
    }

    logger.info({ message: 'Default suppliers seeded' });

    await seedSampleProducts();
  }
}

async function seedSampleProducts() {
  const { Product, Supplier, PriceHistory } = require('./models');
  const { v4: uuidv4 } = require('uuid');
  const suppliers = await Supplier.findAll();
  if (!suppliers.length) return;

  const sampleProducts = [
    { title: 'Apple AirPods Pro (2nd Gen)', brand: 'Apple', category: 'Electronics', supplierPrice: 189.99, sku: 'APPLE-APP2-001', stockQuantity: 45 },
    { title: 'Samsung 65" 4K QLED TV', brand: 'Samsung', category: 'Electronics', supplierPrice: 899.99, sku: 'SAMS-TV65-001', stockQuantity: 12 },
    { title: 'Sony WH-1000XM5 Headphones', brand: 'Sony', category: 'Electronics', supplierPrice: 279.99, sku: 'SONY-WH5-001', stockQuantity: 30 },
    { title: 'Dyson V15 Detect Vacuum', brand: 'Dyson', category: 'Home Appliances', supplierPrice: 549.99, sku: 'DYSON-V15-001', stockQuantity: 8 },
    { title: 'Instant Pot Duo 7-in-1', brand: 'Instant Pot', category: 'Kitchen', supplierPrice: 79.99, sku: 'IPOT-DUO7-001', stockQuantity: 60 },
    { title: 'LEGO Star Wars Millennium Falcon', brand: 'LEGO', category: 'Toys', supplierPrice: 699.99, sku: 'LEGO-MF-001', stockQuantity: 5 },
    { title: 'Fitbit Charge 6', brand: 'Fitbit', category: 'Fitness', supplierPrice: 99.99, sku: 'FIT-C6-001', stockQuantity: 25 },
    { title: 'KitchenAid Stand Mixer', brand: 'KitchenAid', category: 'Kitchen', supplierPrice: 379.99, sku: 'KAID-SM-001', stockQuantity: 15 },
    { title: 'Ninja Air Fryer XL', brand: 'Ninja', category: 'Kitchen', supplierPrice: 89.99, sku: 'NINJ-AFXL-001', stockQuantity: 40 },
    { title: 'Ring Video Doorbell 4', brand: 'Ring', category: 'Smart Home', supplierPrice: 149.99, sku: 'RING-VD4-001', stockQuantity: 20 },
    { title: 'Bose SoundLink Revolve+', brand: 'Bose', category: 'Electronics', supplierPrice: 229.99, sku: 'BOSE-SLR-001', stockQuantity: 18 },
    { title: 'Nintendo Switch OLED', brand: 'Nintendo', category: 'Gaming', supplierPrice: 279.99, sku: 'NINT-SWOLED-001', stockQuantity: 35 },
  ];

  const profitMargin = 0.2;
  for (let i = 0; i < sampleProducts.length; i++) {
    const p = sampleProducts[i];
    const supplier = suppliers[i % suppliers.length];
    const listingPrice = parseFloat((p.supplierPrice * (1 + profitMargin)).toFixed(2));
    const stockStatus = p.stockQuantity === 0 ? 'out_of_stock' : p.stockQuantity <= 5 ? 'low_stock' : 'in_stock';

    const product = await Product.create({
      supplierId: supplier.id,
      sku: p.sku,
      externalId: `EXT-${p.sku}`,
      title: p.title,
      brand: p.brand,
      category: p.category,
      supplierPrice: p.supplierPrice,
      listingPrice,
      profitMargin,
      stockQuantity: p.stockQuantity,
      stockStatus,
      totalSold: Math.floor(Math.random() * 50),
      totalRevenue: parseFloat((listingPrice * Math.floor(Math.random() * 50)).toFixed(2)),
      isActive: true,
      isListed: true,
      autoRepricing: true,
      lastSyncedAt: new Date(),
    });

    await PriceHistory.create({
      productId: product.id,
      supplierPrice: p.supplierPrice,
      listingPrice,
      profitMargin,
      source: 'seed',
      reason: 'Initial listing',
    });
  }

  await seedSampleOrders(suppliers);
  logger.info({ message: 'Sample products and orders seeded' });
}

async function seedSampleOrders(suppliers) {
  const { Order, OrderItem, Product } = require('./models');
  const products = await Product.findAll({ limit: 12 });
  if (!products.length) return;

  const statuses = ['pending', 'confirmed', 'processing', 'ordered_from_supplier', 'shipped', 'delivered', 'cancelled'];
  const customers = [
    { name: 'John Smith', email: 'john.smith@email.com', city: 'New York', state: 'NY', zip: '10001' },
    { name: 'Sarah Johnson', email: 'sarah.j@email.com', city: 'Los Angeles', state: 'CA', zip: '90001' },
    { name: 'Mike Williams', email: 'mike.w@email.com', city: 'Chicago', state: 'IL', zip: '60601' },
    { name: 'Emily Davis', email: 'emily.d@email.com', city: 'Houston', state: 'TX', zip: '77001' },
    { name: 'Chris Brown', email: 'chris.b@email.com', city: 'Phoenix', state: 'AZ', zip: '85001' },
  ];

  for (let i = 0; i < 20; i++) {
    const customer = customers[i % customers.length];
    const product = products[i % products.length];
    const quantity = Math.floor(Math.random() * 3) + 1;
    const unitPrice = parseFloat(product.listingPrice);
    const supplierPrice = parseFloat(product.supplierPrice);
    const subtotal = unitPrice * quantity;
    const supplierTotal = supplierPrice * quantity;
    const shippingCost = 4.99;
    const tax = parseFloat((subtotal * 0.08).toFixed(2));
    const total = subtotal + shippingCost + tax;
    const profit = total - supplierTotal - shippingCost - tax;
    const status = statuses[i % statuses.length];

    const daysAgo = Math.floor(Math.random() * 30);
    const orderDate = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);

    const order = await Order.create({
      orderNumber: `ORD-${Date.now()}-${i}`,
      status,
      customerName: customer.name,
      customerEmail: customer.email,
      shippingAddress: { name: customer.name, street: `${100 + i} Main St`, city: customer.city, state: customer.state, zip: customer.zip, country: 'US' },
      subtotal,
      supplierTotal,
      shippingCost,
      tax,
      total,
      profit,
      channel: ['manual', 'amazon', 'shopify', 'ebay'][i % 4],
      autoProcessed: status !== 'pending',
      placedAt: orderDate,
      ...(status !== 'pending' && { confirmedAt: orderDate }),
      ...((['shipped', 'delivered'].includes(status)) && { shippedAt: new Date(orderDate.getTime() + 2 * 24 * 60 * 60 * 1000), trackingNumber: `TRK${Date.now()}${i}`, carrier: 'UPS' }),
      createdAt: orderDate,
    });

    await OrderItem.create({
      orderId: order.id,
      productId: product.id,
      sku: product.sku,
      title: product.title,
      quantity,
      unitPrice,
      supplierPrice,
      profit: (unitPrice - supplierPrice) * quantity,
      status: status === 'delivered' ? 'delivered' : status === 'shipped' ? 'shipped' : 'ordered',
    });
  }
}

bootstrap();

module.exports = app;
