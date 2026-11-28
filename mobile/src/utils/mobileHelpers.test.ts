import assert from 'node:assert/strict';
import test from 'node:test';
import { translate, getLocalizedNeighborhood } from '../constants/translations';
import { SEED_PRODUCTS, SEED_SHOPS } from '../data/seedData';
import type { CartItem, Shop } from '../types';
import {
  calculateDistanceKm,
  resolveClosestNeighborhood,
} from './hawassaCoordinates';
import {
  buildShopChatThreadId,
  buildShopShareUrl,
  calculateMobileCartTotals,
  canStartShopChat,
  filterAndPaginateDiscoverShops,
  normalizePhoneToE164,
  resolveAssetUri,
  resolveShopCallablePhone,
  validateShopProfilePayload,
} from './shopDirectory';

test('normalizePhoneToE164 normalizes Ethiopian mobile formats and rejects invalid numbers', () => {
  assert.deepEqual(normalizePhoneToE164('0911234567'), {
    valid: true,
    e164: '+251911234567',
  });
  assert.deepEqual(normalizePhoneToE164('+251 916 550 101'), {
    valid: true,
    e164: '+251916550101',
  });
  assert.deepEqual(normalizePhoneToE164('0712345678'), {
    valid: true,
    e164: '+251712345678',
  });
  assert.equal(normalizePhoneToE164('123').valid, false);
  assert.equal(normalizePhoneToE164('').valid, false);
});

test('resolveShopCallablePhone prefers published business phone, falls back to owner phone, and blocks invalid numbers', () => {
  const fromBusiness = resolveShopCallablePhone(
    {
      phoneNumber: '+251911111111',
      businessPhoneNumber: '0922334455',
      publishBusinessPhone: true,
    },
    '+251911111111'
  );
  assert.equal(fromBusiness.callable, true);
  assert.equal(fromBusiness.telHref, 'tel:+251922334455');
  assert.equal(fromBusiness.source, 'business');

  const fromAccount = resolveShopCallablePhone(
    {
      phoneNumber: '',
      businessPhoneNumber: '0922334455',
      publishBusinessPhone: false,
    },
    '0916550101'
  );
  assert.equal(fromAccount.callable, true);
  assert.equal(fromAccount.telHref, 'tel:+251916550101');
  assert.equal(fromAccount.source, 'account');

  const invalid = resolveShopCallablePhone({
    phoneNumber: '0000000000',
  });
  assert.equal(invalid.callable, false);
  assert.equal(invalid.telHref, null);
});

test('filterAndPaginateDiscoverShops enforces verification, search, category, availability, and pagination', () => {
  const unverifiedShop: Shop = {
    ...SEED_SHOPS[0],
    shopId: 'shop-unverified',
    name: 'Unverified Coffee Test',
    status: 'pending',
    verificationStatus: 'pending_review',
  };
  const tempClosedShop: Shop = {
    ...SEED_SHOPS[0],
    shopId: 'shop-closed',
    name: 'Closed Electronics Hub',
    mainCategory: 'electronics',
    availabilityStatus: 'temporarily_closed',
    productTypes: ['Laptops', 'Routers'],
  };

  const allShops = [...SEED_SHOPS, unverifiedShop, tempClosedShop];

  const strictAll = filterAndPaginateDiscoverShops(allShops, SEED_PRODUCTS, {
    strictShopVerification: true,
  });
  assert.equal(
    strictAll.items.some((s) => s.shopId === 'shop-unverified'),
    false
  );
  assert.equal(
    strictAll.items.some((s) => s.shopId === 'shop-closed'),
    true
  );

  const activeOnly = filterAndPaginateDiscoverShops(allShops, SEED_PRODUCTS, {
    availability: 'active',
  });
  assert.equal(
    activeOnly.items.some((s) => s.shopId === 'shop-closed'),
    false
  );

  const byProductType = filterAndPaginateDiscoverShops(allShops, SEED_PRODUCTS, {
    searchQuery: 'Yirgacheffe',
    category: 'coffee',
  });
  assert.ok(byProductType.total >= 1);
  assert.equal(byProductType.items[0].mainCategory, 'coffee');

  const paged = filterAndPaginateDiscoverShops(allShops, SEED_PRODUCTS, {
    page: 1,
    pageSize: 2,
  });
  assert.equal(paged.items.length, 2);
  assert.equal(paged.hasMore, true);
});

test('validateShopProfilePayload allows shops without individual products and validates fields', () => {
  const validResult = validateShopProfilePayload({
    name: 'Sidama Heritage Roasters',
    mainCategory: 'coffee',
    productTypes: 'Washed Beans, Roasted Coffee, Green Coffee',
    description: 'Direct coffee trader in Piassa serving wholesale and retail buyers.',
    region: 'Sidama Region',
    city: 'Hawassa',
    neighborhood: 'Piassa',
    address: 'Piassa Coffee Arcade, Stall 12',
    phoneNumber: '0916550101',
    preferredContactMethod: 'both',
    availabilityStatus: 'active',
  });

  assert.equal(validResult.valid, true);
  assert.equal(validResult.normalized?.phoneNumber, '+251916550101');
  assert.deepEqual(validResult.normalized?.productTypes, [
    'Washed Beans',
    'Roasted Coffee',
    'Green Coffee',
  ]);

  const invalidResult = validateShopProfilePayload({
    name: 'Hi',
    mainCategory: '',
    productTypes: [],
    description: 'Short',
    neighborhood: '',
    address: 'Ab',
    phoneNumber: 'invalid',
  });
  assert.equal(invalidResult.valid, false);
  assert.ok(invalidResult.errors.name);
  assert.ok(invalidResult.errors.productTypes);
  assert.ok(invalidResult.errors.phoneNumber);
});

test('canStartShopChat blocks self-chat, suspended users, and unauthenticated users', () => {
  assert.equal(
    canStartShopChat({ currentUid: null, shop: SEED_SHOPS[0] }).code,
    'AUTH_REQUIRED'
  );
  assert.equal(
    canStartShopChat({
      currentUid: 'user-1',
      isSuspended: true,
      shop: SEED_SHOPS[0],
    }).code,
    'ACCOUNT_SUSPENDED'
  );
  assert.equal(
    canStartShopChat({
      currentUid: SEED_SHOPS[0].ownerUid,
      shop: SEED_SHOPS[0],
    }).code,
    'SELF_CHAT_BLOCKED'
  );
  assert.equal(
    canStartShopChat({
      currentUid: 'buyer-uid-123',
      shop: SEED_SHOPS[0],
    }).allowed,
    true
  );

  const threadId = buildShopChatThreadId('shop_lake_coffee', 'buyer_abc_123');
  assert.equal(threadId, 'shop-shop_lake_coffee--buyer_abc_123');
  assert.equal(
    buildShopShareUrl('https://affin-connect.vercel.app/', 'shop-lake-coffee'),
    'https://affin-connect.vercel.app/?shop=shop-lake-coffee'
  );
});

test('Hawassa GPS helpers resolve closest neighborhood and calculate distances', () => {
  const piazza = resolveClosestNeighborhood(7.0504, 38.4955);
  assert.equal(piazza.neighborhood, 'Piazza');
  assert.ok(piazza.distanceKm < 0.1);

  const dist = calculateDistanceKm(
    { lat: 7.0504, lng: 38.4955 },
    { lat: 7.0568, lng: 38.4852 }
  );
  assert.ok(dist > 0.5 && dist < 3);
});

test('resolveAssetUri, cart totals, and multilingual translations work across en/am/om/sid', () => {
  assert.equal(
    resolveAssetUri('/assets/logo.png', 'https://affin-connect.vercel.app/'),
    'https://affin-connect.vercel.app/assets/logo.png'
  );
  assert.equal(resolveAssetUri('https://example.com/a.jpg'), 'https://example.com/a.jpg');
  assert.equal(resolveAssetUri(''), null);

  const items: CartItem[] = [
    {
      product: SEED_PRODUCTS[0],
      shopId: SEED_PRODUCTS[0].shopId,
      quantity: 1,
      unitPrice: 1200,
    },
  ];
  const withPromo = calculateMobileCartTotals(items, 'delivery', 'HAWASSA10');
  assert.equal(withPromo.subtotal, 1200);
  assert.equal(withPromo.discountAmount, 120);
  assert.equal(withPromo.deliveryFee, 80);
  assert.equal(withPromo.totalAmount, 1160);

  const pickup = calculateMobileCartTotals(items, 'pickup');
  assert.equal(pickup.deliveryFee, 0);

  assert.equal(translate('en', 'discoverShopsTitle'), 'Discover Shops');
  assert.ok(translate('am', 'discoverShopsTitle').length > 0);
  assert.ok(translate('om', 'discoverShopsTitle').length > 0);
  assert.ok(translate('sid', 'discoverShopsTitle').length > 0);
  assert.equal(getLocalizedNeighborhood('Piazza', 'en'), 'Piazza');
  assert.notEqual(getLocalizedNeighborhood('Piazza', 'am'), 'Piazza');
});
