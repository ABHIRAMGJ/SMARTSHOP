import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDiscountPercent,
  calculateCartTotals,
  parseCatalogQuery,
  buildCatalogQuery,
  validatePasswordStrength,
  canCancelOrder,
  buildOrderTrackingSummary,
  checkPincodeDelivery,
  formatINR,
} from './commerce';

test('calculateDiscountPercent computes accurate integer percentages', () => {
  assert.equal(calculateDiscountPercent(750, 1000), 25);
  assert.equal(calculateDiscountPercent(1000, 1000), 0);
  assert.equal(calculateDiscountPercent(1200, 1000), 0);
  assert.equal(calculateDiscountPercent(499, 999), 50);
});

test('calculateCartTotals computes subtotal, savings, and free delivery threshold', () => {
  const belowThreshold = calculateCartTotals([
    { price: 299, mrp: 499, quantity: 1 },
  ]);
  assert.equal(belowThreshold.subtotal, 299);
  assert.equal(belowThreshold.mrpTotal, 499);
  assert.equal(belowThreshold.totalSavings, 200);
  assert.equal(belowThreshold.deliveryFee, 49);
  assert.equal(belowThreshold.grandTotal, 348);

  const aboveThreshold = calculateCartTotals([
    { price: 299, mrp: 499, quantity: 2 },
  ]);
  assert.equal(aboveThreshold.subtotal, 598);
  assert.equal(aboveThreshold.deliveryFee, 0);
  assert.equal(aboveThreshold.grandTotal, 598);

  const express = calculateCartTotals(
    [{ price: 999, mrp: 1299, quantity: 1 }],
    'express_demo'
  );
  assert.equal(express.deliveryFee, 99);
  assert.equal(express.grandTotal, 1098);
});

test('parseCatalogQuery and buildCatalogQuery preserve URL state cleanly', () => {
  const parsed = parseCatalogQuery('?q=laptop&category=electronics&minPrice=10000&inStock=true&sort=price_asc&page=2');
  assert.equal(parsed.q, 'laptop');
  assert.equal(parsed.category, 'electronics');
  assert.equal(parsed.minPrice, 10000);
  assert.equal(parsed.inStock, true);
  assert.equal(parsed.sort, 'price_asc');
  assert.equal(parsed.page, 2);

  const rebuilt = buildCatalogQuery(parsed);
  assert.equal(
    rebuilt,
    'q=laptop&category=electronics&minPrice=10000&inStock=true&sort=price_asc&page=2'
  );
});

test('validatePasswordStrength enforces minimum security rules', () => {
  assert.equal(validatePasswordStrength('short1').valid, false);
  assert.equal(validatePasswordStrength('onlyletters').valid, false);
  assert.equal(validatePasswordStrength('12345678').valid, false);
  assert.equal(validatePasswordStrength('SmartShop2026').valid, true);
});

test('canCancelOrder allows only placed or confirmed orders', () => {
  assert.equal(canCancelOrder('placed'), true);
  assert.equal(canCancelOrder('confirmed'), true);
  assert.equal(canCancelOrder('shipped'), false);
  assert.equal(canCancelOrder('delivered'), false);
  assert.equal(canCancelOrder('cancelled'), false);
});

test('buildOrderTrackingSummary maps active, delivered, and cancelled status timelines', () => {
  const confirmed = buildOrderTrackingSummary({
    orderNumber: 'SS-2026-1002',
    status: 'confirmed',
    deliveryOption: 'express_demo',
    createdAt: '2026-12-10T09:00:00.000Z',
    statusHistory: [
      { status: 'placed', note: 'Simulated order placed', timestamp: '2026-12-10T09:00:00.000Z' },
      { status: 'confirmed', note: 'Seller confirmed dispatch', timestamp: '2026-12-10T10:30:00.000Z' },
    ],
  });
  assert.equal(confirmed.currentStepNumber, 2);
  assert.equal(confirmed.totalSteps, 5);
  assert.equal(confirmed.progressPercent, 40);
  assert.equal(confirmed.shipmentRef, 'TRK-SS-2026-1002');
  assert.equal(confirmed.deliveryTierLabel, 'Express Demo Delivery');
  assert.equal(confirmed.milestones[0].state, 'completed');
  assert.equal(confirmed.milestones[1].state, 'current');
  assert.equal(confirmed.milestones[1].description, 'Seller confirmed dispatch');
  assert.equal(confirmed.milestones[2].state, 'upcoming');

  const delivered = buildOrderTrackingSummary({
    orderNumber: 'SS-2026-1001',
    status: 'delivered',
    deliveryOption: 'standard_demo',
    createdAt: '2026-02-01T09:00:00.000Z',
    statusHistory: [
      { status: 'placed', note: 'Placed', timestamp: '2026-02-01T09:00:00.000Z' },
      { status: 'delivered', note: 'Handed over', timestamp: '2026-02-04T15:00:00.000Z' },
    ],
  });
  assert.equal(delivered.isDelivered, true);
  assert.equal(delivered.progressPercent, 100);
  assert.ok(delivered.milestones.every((m) => m.state === 'completed'));

  const cancelled = buildOrderTrackingSummary({
    orderNumber: 'SS-2026-1009',
    status: 'cancelled',
    deliveryOption: 'standard_demo',
    createdAt: '2026-12-10T09:00:00.000Z',
    statusHistory: [
      { status: 'placed', note: 'Placed', timestamp: '2026-12-10T09:00:00.000Z' },
      { status: 'cancelled', note: 'Cancelled by customer', timestamp: '2026-12-10T09:15:00.000Z' },
    ],
  });
  assert.equal(cancelled.isCancelled, true);
  assert.equal(cancelled.milestones.length, 2);
  assert.equal(cancelled.milestones[1].state, 'cancelled');
  assert.equal(cancelled.milestones[1].description, 'Cancelled by customer');
});

test('formatINR formats Indian rupee grouping cleanly', () => {
  assert.equal(formatINR(129999), '₹1,29,999');
  assert.equal(formatINR(499), '₹499');
});

test('checkPincodeDelivery validates Indian pincodes and returns estimated delivery window', () => {
  const fixedDate = new Date('2026-12-15T10:00:00.000Z');
  const blr = checkPincodeDelivery('560038', fixedDate);
  assert.equal(blr.valid, true);
  assert.equal(blr.zoneLabel, 'Karnataka, Telangana & AP');
  assert.equal(blr.codAvailable, true);
  assert.ok(blr.estimatedText.includes('Delivery by'));

  const invalid = checkPincodeDelivery('000123', fixedDate);
  assert.equal(invalid.valid, false);
  assert.ok(invalid.error);

  const short = checkPincodeDelivery('5600', fixedDate);
  assert.equal(short.valid, false);
});
