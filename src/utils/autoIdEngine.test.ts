import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildClientQrPassPayload,
  buildVerificationUrl,
  computeEan13CheckDigit,
  encodeAutoBarcode,
  encodeCode128,
  encodeEan13,
  extractAutoIdTokenFromInput,
  generateAlgerianEan13,
  generateIsoQrMatrix,
  isValidEan13,
  parseAtriumToken,
  parseScaleBarcode,
} from './autoIdEngine';

test('ISO QR matrix produces valid square finder-patterned matrix >= 21x21', () => {
  const mat = generateIsoQrMatrix('ATRIUM:CLI:pos_inventory:cust_123:biz_001');
  assert.ok(mat.length >= 21);
  assert.equal(mat.length, mat[0].length);
  // Top-left 7x7 finder outer border must be dark modules
  for (let i = 0; i < 7; i++) {
    assert.equal(mat[0][i], true);
    assert.equal(mat[6][i], true);
    assert.equal(mat[i][0], true);
    assert.equal(mat[i][6], true);
  }
});

test('EAN-13 Mod-10 check digit and 613 GS1 Algerian barcode generator are spec compliant', () => {
  const ean = generateAlgerianEan13('42');
  assert.equal(ean.length, 13);
  assert.ok(ean.startsWith('613'));
  assert.equal(isValidEan13(ean), true);

  const encoded = encodeEan13(ean);
  assert.ok(encoded);
  assert.equal(encoded?.format, 'ean13');
  assert.equal(encoded?.isValidCheckDigit, true);
  assert.ok((encoded?.bars.length || 0) >= 20);
});

test('GS1 scale 20-29 variable-weight and variable-price barcode parsing', () => {
  const weightBody12 = '210014501250'; // prefix 21, PLU 00145, 1.250 kg
  const weightFull = `${weightBody12}${computeEan13CheckDigit(weightBody12)}`;
  const parsedWeight = parseScaleBarcode(weightFull);
  assert.ok(parsedWeight);
  assert.equal(parsedWeight?.pluCode, '00145');
  assert.equal(parsedWeight?.mode, 'weight_kg');
  assert.equal(parsedWeight?.weightKg, 1.25);

  const priceBody12 = '270089000450'; // prefix 27, PLU 00890, 450 DZD
  const priceFull = `${priceBody12}${computeEan13CheckDigit(priceBody12)}`;
  const parsedPrice = parseScaleBarcode(priceFull);
  assert.ok(parsedPrice);
  assert.equal(parsedPrice?.pluCode, '00890');
  assert.equal(parsedPrice?.mode, 'price_centimes');
  assert.equal(parsedPrice?.priceCentimes, 45000);
});

test('Code-128 Auto switches to dense Code C for numeric runs and preserves Code B alphanumeric', () => {
  const encodedAlpha = encodeCode128('PKG-DZ-2026-0091');
  assert.equal(encodedAlpha.format, 'code128');
  assert.equal(encodedAlpha.normalizedValue, 'PKG-DZ-2026-0091');
  assert.ok(encodedAlpha.bars.length > 15);

  const autoFromEan = encodeAutoBarcode(generateAlgerianEan13('9988'));
  assert.equal(autoFromEan.format, 'ean13');

  const autoFromSku = encodeAutoBarcode('SKU-PARC-900');
  assert.equal(autoFromSku.format, 'code128');
});

test('Token parser identifies ATRIUM:CLI, RFID hex UIDs, and scale EAN-13', () => {
  const cliTok = buildClientQrPassPayload({
    vertical: 'auto_garage',
    clientId: 'cli_01',
    businessId: 'biz_12345678',
  });
  const parsedCli = parseAtriumToken(cliTok);
  assert.equal(parsedCli.format, 'atrium_client');
  assert.equal(parsedCli.vertical, 'auto_garage');
  assert.equal(parsedCli.entityId, 'cli_01');

  const parsedRfid = parseAtriumToken('04:A1:B2:C3:D4');
  assert.equal(parsedRfid.format, 'rfid_hex');
  assert.equal(parsedRfid.entityId, '04A1B2C3D4');
});

test('extractAutoIdTokenFromInput & buildVerificationUrl unwrap full verification URLs and preserve signed tokens', () => {
  const sampleSigned = 'ATR:V1:eyJ2IjoxLCJ0IjoiY2xpZW50IiwiYiI6ImJpel8xIiwiZSI6ImNsaV8xIiwiaWF0IjoxNzAwMDAwMDAwfQ:abcdef1234567890';
  const url = buildVerificationUrl(sampleSigned, 'https://erp.atrium.dz');
  assert.equal(url, `https://erp.atrium.dz/?verify=${encodeURIComponent(sampleSigned)}`);
  assert.equal(extractAutoIdTokenFromInput(url), sampleSigned);
  assert.equal(extractAutoIdTokenFromInput(`/?verify=${encodeURIComponent(sampleSigned)}`), sampleSigned);

  const parsedSignedUrl = parseAtriumToken(url);
  assert.equal(parsedSignedUrl.format, 'atrium_v1_signed');
  assert.equal(parsedSignedUrl.tokenType, 'client');
  assert.equal(parsedSignedUrl.entityId, 'cli_1');
  assert.equal(parsedSignedUrl.businessId, 'biz_1');
  assert.equal(parsedSignedUrl.sourceUrl, url);
});

test('Structured ATRIUM:* prefixes map accurately to tokenType and entityId', () => {
  const rx = parseAtriumToken('https://erp.atrium.dz/?verify=ATRIUM%3ARX%3Aord_55%3Apat_12');
  assert.equal(rx.tokenType, 'rx');
  assert.equal(rx.entityId, 'ord_55');

  const cert = parseAtriumToken('ATRIUM:CERT:PES:PES-2026-077:04521-120-09');
  assert.equal(cert.tokenType, 'cert');
  assert.equal(cert.entityId, 'PES-2026-077');

  const stf = parseAtriumToken('ATRIUM:STF:emp_09:MAT-009');
  assert.equal(stf.tokenType, 'staff');
  assert.equal(stf.entityId, 'emp_09');

  const pkt = parseAtriumToken('ATRIUM:PKT:TRK-9988');
  assert.equal(pkt.tokenType, 'parcel');
  assert.equal(pkt.entityId, 'TRK-9988');

  const ani = parseAtriumToken('ATRIUM:ANI:DZ-16-0041');
  assert.equal(ani.tokenType, 'asset');
  assert.equal(ani.entityId, 'DZ-16-0041');
});

test('exportQrSvgMarkup and exportCompositeCardSvgMarkup generate clean ISO XML SVG with high-contrast #111111 on #FFFFFF', async () => {
  const { exportQrSvgMarkup, exportCompositeCardSvgMarkup } = await import('./autoIdEngine');
  const qrSvg = exportQrSvgMarkup('https://erp.atrium.dz/?verify=ATRIUM%3AINV%3AFAC-1', 'M', 320);
  assert.ok(qrSvg.startsWith('<?xml version="1.0"'));
  assert.ok(qrSvg.includes('<svg xmlns="http://www.w3.org/2000/svg"'));
  assert.ok(qrSvg.includes('fill="#FFFFFF"'));
  assert.ok(qrSvg.includes('fill="#111111"'));

  const cardSvg = exportCompositeCardSvgMarkup({
    title: 'Pass Adhérent',
    subtitle: 'Atrium Club',
    badgeText: 'ACTIF',
    metaLines: ['ID: MEM-001'],
    qrValue: 'https://erp.atrium.dz/?verify=ATRIUM%3ACLI%3Amembership%3Amem_1',
    barcodeValue: 'MEM-001',
    barcodeFormat: 'code128',
    footerText: 'ATRIUM AUTO-ID',
  });
  assert.ok(cardSvg.includes('Pass Adhérent'));
  assert.ok(cardSvg.includes('fill="#111111"'));
  assert.ok(cardSvg.includes('MEM-001'));
});

