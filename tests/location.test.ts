import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG } from '../src/data/catalog';
import { normalizeLocation, townsFor } from '../src/lib/location';

test('normalizes a persisted town and city', () => {
  const location = normalizeLocation({
    cityId: 'hga',
    townId: 'hga-26-june',
    mode: 'delivery',
    address: 'Road 1',
  }, CATALOG);

  assert.equal(location.city, 'Hargeisa');
  assert.equal(location.town, '26 June');
  assert.equal(location.cityId, 'hga');
});

test('returns towns only for the selected city', () => {
  const towns = townsFor(CATALOG, 'hga');
  assert.ok(towns.length > 0);
  assert.ok(towns.every((town) => town.cityId === 'hga'));
});

test('every town references an existing city', () => {
  const cityIds = new Set(CATALOG.CITIES.map((city) => city.id));
  assert.ok(CATALOG.TOWNS.every((town) => cityIds.has(town.cityId)));
});
