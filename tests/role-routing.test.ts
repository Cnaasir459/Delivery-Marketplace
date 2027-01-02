import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveTrustedRole, roleDestination } from '../src/lib/role-routing';

test('routes active users to existing role dashboard files', () => {
  assert.equal(roleDestination({ role: 'customer', accountStatus: 'active', applicationStatus: null }), '/(customer)');
  assert.equal(roleDestination({ role: 'admin', accountStatus: 'active', applicationStatus: null }), '/(admin)/overview');
  assert.equal(roleDestination({ role: 'merchant', accountStatus: 'active', applicationStatus: 'approved' }), '/(merchant)/dashboard');
  assert.equal(roleDestination({ role: 'dasher', accountStatus: 'active', applicationStatus: 'approved' }), '/(dasher)/dashboard');
});

test('routes pending applications to status and suspended accounts to restrictions', () => {
  assert.equal(roleDestination({ role: 'merchant', accountStatus: 'active', applicationStatus: 'pending' }), '/(auth)/application-status');
  assert.equal(roleDestination({ role: 'dasher', accountStatus: 'active', applicationStatus: 'under_review' }), '/(auth)/application-status');
  assert.equal(roleDestination({ role: 'customer', accountStatus: 'restricted', applicationStatus: null }), '/(auth)/account-suspended');
});

test('resolves roles from trusted database records instead of defaulting unresolved sessions to customer', () => {
  assert.equal(resolveTrustedRole('dasher'), 'dasher');
  assert.equal(resolveTrustedRole('customer'), 'customer');
  assert.equal(resolveTrustedRole(null), null);
});
