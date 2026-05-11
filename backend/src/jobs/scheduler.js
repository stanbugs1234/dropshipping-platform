const cron = require('node-cron');
const logger = require('../config/logger');
const { runPriceMonitor } = require('./priceMonitor');
const { runInventorySync } = require('./inventorySync');
const { runOrderProcessor } = require('./orderProcessor');

const jobs = [];

function startScheduler() {
  const priceMonitorCron = process.env.PRICE_MONITOR_CRON || '*/30 * * * *';
  const inventorySyncCron = process.env.INVENTORY_SYNC_CRON || '*/15 * * * *';
  const orderProcessorCron = process.env.ORDER_PROCESSOR_CRON || '*/5 * * * *';

  jobs.push(
    cron.schedule(priceMonitorCron, async () => {
      try { await runPriceMonitor(); } catch (err) { logger.error({ job: 'priceMonitor', error: err.message }); }
    }, { scheduled: true, name: 'priceMonitor' })
  );

  jobs.push(
    cron.schedule(inventorySyncCron, async () => {
      try { await runInventorySync(); } catch (err) { logger.error({ job: 'inventorySync', error: err.message }); }
    }, { scheduled: true, name: 'inventorySync' })
  );

  jobs.push(
    cron.schedule(orderProcessorCron, async () => {
      try { await runOrderProcessor(); } catch (err) { logger.error({ job: 'orderProcessor', error: err.message }); }
    }, { scheduled: true, name: 'orderProcessor' })
  );

  logger.info({
    message: 'Scheduler started',
    jobs: { priceMonitor: priceMonitorCron, inventorySync: inventorySyncCron, orderProcessor: orderProcessorCron },
  });
}

function stopScheduler() {
  jobs.forEach((job) => job.stop());
  logger.info({ message: 'Scheduler stopped' });
}

function getJobStatus() {
  return jobs.map((job) => ({ name: job.options?.name, running: job.running }));
}

module.exports = { startScheduler, stopScheduler, getJobStatus };
