var test = require('node:test');
var assert = require('node:assert/strict');

var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

test('invoice figures match the checkout total and HSN GST breakdown', function () {
  var items = [
    { id: 5, sku: 'OIL-002', name: 'Groundnut Oil', hsn: '1508', price: 1120, qty: 3 }
  ];
  var billed = pricing.computeTotals(items, 'WHOLESALE15');
  var printed = invoice.computeInvoiceFigures({
    id: 1,
    items: items,
    coupon: 'WHOLESALE15',
    total: billed.total
  });

  assert.deepEqual(printed, {
    subtotal: 3360,
    discount: 400,
    tax: 148,
    cgst: 74,
    sgst: 74,
    total: 3108,
    rows: [
      { name: 'Groundnut Oil', sku: 'OIL-002', hsn: '1508', qty: 3, price: 1120, gstPercent: 5, line: 3360, lineTax: 148 }
    ]
  });
});

test('invoice figures retain an already-billed discount after its coupon expires', function () {
  var printed = invoice.computeInvoiceFigures({
    id: 4,
    items: [
      { id: 1, sku: 'GRN-001', name: 'Rice', hsn: '1006', price: 1000, qty: 1 }
    ],
    coupon: 'DIWALI20',
    subtotal: 1000,
    discount: 200,
    tax: 40,
    total: 840
  });

  assert.deepEqual(printed, {
    subtotal: 1000,
    discount: 200,
    tax: 40,
    cgst: 20,
    sgst: 20,
    total: 840,
    rows: [
      { name: 'Rice', sku: 'GRN-001', hsn: '1006', qty: 1, price: 1000, gstPercent: 5, line: 1000, lineTax: 40 }
    ]
  });
});

test('invoice figures apply the HSN GST rates used at checkout', function () {
  var items = [
    { id: 1, sku: 'GRN-001', name: 'Rice', hsn: '1006', price: 640, qty: 1 },
    { id: 4, sku: 'OIL-001', name: 'Sunflower Oil', hsn: '1512', price: 190, qty: 2 }
  ];
  var billed = pricing.computeTotals(items, 'SAVE10');
  var printed = invoice.computeInvoiceFigures({
    id: 1,
    items: items,
    coupon: 'SAVE10',
    total: billed.total
  });

  assert.deepEqual(billed, {
    subtotal: 1020,
    discount: 102,
    taxable: 918,
    tax: 45.9,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.9,
    lines: [
      { id: 1, name: 'Rice', hsn: '1006', gstPercent: 5, gross: 640, discount: 64, taxable: 576, tax: 28.8, net: 604.8 },
      { id: 4, name: 'Sunflower Oil', hsn: '1512', gstPercent: 5, gross: 380, discount: 38, taxable: 342, tax: 17.1, net: 359.1 }
    ]
  });

  assert.deepEqual(printed, {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.9,
    rows: [
      { name: 'Rice', sku: 'GRN-001', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 28.8 },
      { name: 'Sunflower Oil', sku: 'OIL-001', hsn: '1512', qty: 2, price: 190, gstPercent: 5, line: 380, lineTax: 17.1 }
    ]
  });
});

test('invoice figures apply the checkout coupon cap to the pre-tax subtotal', function () {
  var items = [
    { id: 5, sku: 'OIL-002', name: 'Groundnut Oil', hsn: '1508', price: 1120, qty: 3 }
  ];
  var billed = pricing.computeTotals(items, 'WHOLESALE15');
  var printed = invoice.computeInvoiceFigures({
    id: 2,
    items: items,
    coupon: 'WHOLESALE15',
    total: billed.total
  });

  assert.deepEqual(billed, {
    subtotal: 3360,
    discount: 400,
    taxable: 2960,
    tax: 148,
    cgst: 74,
    sgst: 74,
    total: 3108,
    lines: [
      { id: 5, name: 'Groundnut Oil', hsn: '1508', gstPercent: 5, gross: 3360, discount: 400, taxable: 2960, tax: 148, net: 3108 }
    ]
  });

  assert.deepEqual(printed, {
    subtotal: 3360,
    discount: 400,
    tax: 148,
    cgst: 74,
    sgst: 74,
    total: 3108,
    rows: [
      { name: 'Groundnut Oil', sku: 'OIL-002', hsn: '1508', qty: 3, price: 1120, gstPercent: 5, line: 3360, lineTax: 148 }
    ]
  });
});

test('rendered invoice omits the reconciliation warning when it matches the billed total', function () {
  var order = {
    id: 3,
    date: '01/01/2022',
    customer: 'Walk-in',
    paymentMode: 'cash',
    status: 'completed',
    items: [
      { id: 1, sku: 'GRN-001', name: 'Rice', hsn: '1006', price: 640, qty: 1 }
    ],
    coupon: '',
    total: 672
  };

  var html = invoice.render(order);

  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
  assert.match(html, /Invoice Total<\/td><td class="r">₹672\.00/);
});
