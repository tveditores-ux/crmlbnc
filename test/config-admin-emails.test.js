'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadConfig } = require('../src/config');

test('config: maryta68c@gmail.com siempre es administradora de Google, aun sin ADMIN_GOOGLE_EMAILS', () => {
  const c = loadConfig({});
  assert.ok(c.google.adminEmails.includes('maryta68c@gmail.com'));
});

test('config: los correos de ADMIN_GOOGLE_EMAILS se suman a los fijos, sin duplicados', () => {
  const c = loadConfig({ ADMIN_GOOGLE_EMAILS: 'Ana@Gmail.com, maryta68c@gmail.com' });
  assert.ok(c.google.adminEmails.includes('ana@gmail.com'));
  assert.ok(c.google.adminEmails.includes('maryta68c@gmail.com'));
  assert.equal(c.google.adminEmails.filter((e) => e === 'maryta68c@gmail.com').length, 1);
});
