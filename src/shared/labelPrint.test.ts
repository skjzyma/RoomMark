import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPrintableLabelSheetHtml,
  escapeHtml,
  getLabelDimensionsMm,
} from './labelPrint';
import type { Item, Room } from './types';

test('getLabelDimensionsMm returns expected millimeter sizes', () => {
  assert.deepEqual(getLabelDimensionsMm('90x60'), {
    widthMm: 90,
    heightMm: 60,
    qrPx: 140,
    labelText: '90 mm × 60 mm',
  });
  assert.equal(getLabelDimensionsMm('70x45').widthMm, 70);
  assert.equal(getLabelDimensionsMm('50x50').heightMm, 50);
});

test('escapeHtml neutralizes script tags and quotes', () => {
  assert.equal(
    escapeHtml('<script>alert("xss")</script> & \'test\''),
    '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;test&#39;',
  );
});

test('buildPrintableLabelSheetHtml applies paper size, label size, and escaped fields', () => {
  const roomsMap = new Map<string, Room>([
    [
      'room-1',
      {
        id: 'room-1',
        school_year_id: 'sy-1',
        person_in_charge_id: 'p-1',
        name: 'Lab <A>',
        building: 'IT Building',
      },
    ],
  ]);

  const items: Item[] = [
    {
      id: 'item-1',
      room_id: 'room-1',
      code: 'RM-1005',
      name: 'Samsung "55" TV',
      category: 'Electronics',
      serial_number: 'SN-1',
      quantity: 1,
      status: 'Available',
      notes: '',
      qr_code_value: 'RM-1005',
      updated_at: '2026-11-20T00:00:00Z',
    },
  ];

  const qrSvgByItemId = new Map<string, string>([
    ['item-1', '<svg viewBox="0 0 10 10"><rect width="10" height="10"/></svg>'],
  ]);

  const html = buildPrintableLabelSheetHtml({
    items,
    roomsMap,
    paperSize: 'Letter',
    labelSize: '70x45',
    qrSvgByItemId,
  });

  assert.match(html, /size: Letter portrait;/);
  assert.match(html, /width: 70mm;/);
  assert.match(html, /min-height: 45mm;/);
  assert.match(html, /Lab &lt;A&gt;/);
  assert.match(html, /Samsung &quot;55&quot; TV/);
  assert.match(html, /<svg viewBox="0 0 10 10">/);
});
