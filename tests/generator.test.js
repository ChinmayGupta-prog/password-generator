// Tests for js/generator.js, using Node's built-in test runner.
// Run them with: npm test

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  UPPERCASE,
  LOWERCASE,
  NUMBERS,
  SYMBOLS,
  LOOK_ALIKES,
  buildCharacterPool,
  secureRandomInt,
  generatePassword,
  calculateEntropy,
  getStrengthLabel,
  rateStrength,
} from '../js/generator.js';

const ALL_TYPES = { uppercase: true, lowercase: true, numbers: true, symbols: true };
const NO_TYPES = { uppercase: false, lowercase: false, numbers: false, symbols: false };

// True if every character of `text` is somewhere in `allowed`.
function onlyUses(text, allowed) {
  return [...text].every((ch) => allowed.includes(ch));
}

// True if at least one character of `text` is in `set`.
function containsOneOf(text, set) {
  return [...text].some((ch) => set.includes(ch));
}

// ---------- buildCharacterPool ----------

test('buildCharacterPool returns the right characters for different options', () => {
  assert.equal(buildCharacterPool({ ...NO_TYPES, uppercase: true }), UPPERCASE);
  assert.equal(buildCharacterPool({ ...NO_TYPES, lowercase: true }), LOWERCASE);
  assert.equal(buildCharacterPool({ ...NO_TYPES, numbers: true }), NUMBERS);
  assert.equal(buildCharacterPool({ ...NO_TYPES, symbols: true }), SYMBOLS);
  assert.equal(
    buildCharacterPool({ ...NO_TYPES, numbers: true, symbols: true }),
    NUMBERS + SYMBOLS
  );
  assert.equal(buildCharacterPool(ALL_TYPES), UPPERCASE + LOWERCASE + NUMBERS + SYMBOLS);
  assert.equal(buildCharacterPool(NO_TYPES), '');
});

// ---------- secureRandomInt ----------

test('secureRandomInt stays in range and can return every value', () => {
  const seen = new Set();
  for (let i = 0; i < 1000; i++) {
    const n = secureRandomInt(10);
    assert.ok(Number.isInteger(n) && n >= 0 && n < 10, `out of range: ${n}`);
    seen.add(n);
  }
  assert.equal(seen.size, 10, 'every number 0–9 should appear in 1000 draws');
});

// ---------- generatePassword ----------

test('password has the exact length asked for (8, 16, 64)', () => {
  for (const length of [8, 16, 64]) {
    assert.equal(generatePassword(length, ALL_TYPES).length, length);
  }
});

test('only the selected character types appear', () => {
  // Numbers only → only digits.
  const digitsOnly = generatePassword(32, { ...NO_TYPES, numbers: true });
  assert.match(digitsOnly, /^[0-9]+$/);

  // Lowercase only → only a–z.
  const lowerOnly = generatePassword(32, { ...NO_TYPES, lowercase: true });
  assert.match(lowerOnly, /^[a-z]+$/);

  // Uppercase + symbols → nothing else.
  const upperAndSymbols = generatePassword(64, { ...NO_TYPES, uppercase: true, symbols: true });
  assert.ok(onlyUses(upperAndSymbols, UPPERCASE + SYMBOLS), upperAndSymbols);
});

test('every selected type appears at least once (checked over many passwords)', () => {
  // Shortest length with all four types: the hardest case for the guarantee.
  for (let i = 0; i < 500; i++) {
    const pw = generatePassword(8, ALL_TYPES);
    assert.ok(containsOneOf(pw, UPPERCASE), `no uppercase in ${pw}`);
    assert.ok(containsOneOf(pw, LOWERCASE), `no lowercase in ${pw}`);
    assert.ok(containsOneOf(pw, NUMBERS), `no number in ${pw}`);
    assert.ok(containsOneOf(pw, SYMBOLS), `no symbol in ${pw}`);
  }

  // Two types: numbers make up only a small part of the pool, but must still appear.
  for (let i = 0; i < 500; i++) {
    const pw = generatePassword(8, { ...NO_TYPES, lowercase: true, numbers: true });
    assert.ok(containsOneOf(pw, LOWERCASE), `no lowercase in ${pw}`);
    assert.ok(containsOneOf(pw, NUMBERS), `no number in ${pw}`);
  }
});

test('throws an error when no character type is selected', () => {
  assert.throws(() => generatePassword(16, NO_TYPES), /at least one character type/);
  assert.throws(() => generatePassword(16, {}), /at least one character type/);
});

test('throws an error for invalid lengths (7, 65, 10.5)', () => {
  for (const length of [7, 65, 10.5]) {
    assert.throws(
      () => generatePassword(length, ALL_TYPES),
      /whole number from 8 to 64/,
      `length ${length} should be rejected`
    );
  }
});

test('100 generated passwords are all different', () => {
  const passwords = new Set();
  for (let i = 0; i < 100; i++) {
    passwords.add(generatePassword(16, ALL_TYPES));
  }
  assert.equal(passwords.size, 100);
});

// ---------- Feature 2: exclude look-alike characters ----------

const ALL_NO_LOOK_ALIKES = { ...ALL_TYPES, excludeLookAlikes: true };

test('excludeLookAlikes on: no look-alike characters appear (checked over many passwords)', () => {
  for (let i = 0; i < 500; i++) {
    const pw = generatePassword(64, ALL_NO_LOOK_ALIKES);
    assert.ok(!containsOneOf(pw, LOOK_ALIKES), `look-alike found in ${pw}`);
  }
});

test('excludeLookAlikes on: buildCharacterPool contains no look-alike characters', () => {
  const pool = buildCharacterPool(ALL_NO_LOOK_ALIKES);
  assert.ok(!containsOneOf(pool, LOOK_ALIKES), pool);
  // Everything that is NOT a look-alike must still be there.
  const expected = [...(UPPERCASE + LOWERCASE + NUMBERS + SYMBOLS)]
    .filter((ch) => !LOOK_ALIKES.includes(ch))
    .join('');
  assert.equal(pool, expected);
});

test('excludeLookAlikes on: every selected type still appears at least once', () => {
  for (let i = 0; i < 500; i++) {
    const pw = generatePassword(8, ALL_NO_LOOK_ALIKES);
    assert.ok(containsOneOf(pw, UPPERCASE), `no uppercase in ${pw}`);
    assert.ok(containsOneOf(pw, LOWERCASE), `no lowercase in ${pw}`);
    assert.ok(containsOneOf(pw, NUMBERS), `no number in ${pw}`);
    assert.ok(containsOneOf(pw, SYMBOLS), `no symbol in ${pw}`);
    assert.ok(!containsOneOf(pw, LOOK_ALIKES), `look-alike found in ${pw}`);
  }
});

test('numbers only + excludeLookAlikes gives only the digits 2–9', () => {
  assert.equal(
    buildCharacterPool({ ...NO_TYPES, numbers: true, excludeLookAlikes: true }),
    '23456789'
  );
  for (let i = 0; i < 100; i++) {
    const pw = generatePassword(16, { ...NO_TYPES, numbers: true, excludeLookAlikes: true });
    assert.match(pw, /^[2-9]+$/);
  }
});

test('excludeLookAlikes off: the pool still contains the look-alike characters', () => {
  // Explicitly off, and left out entirely (the default), must both keep them.
  for (const options of [{ ...ALL_TYPES, excludeLookAlikes: false }, ALL_TYPES]) {
    const pool = buildCharacterPool(options);
    // '|' is in LOOK_ALIKES but not in our SYMBOLS set, so it's never in the pool.
    for (const ch of '0Oo1lI') {
      assert.ok(pool.includes(ch), `missing ${ch}`);
    }
  }
});

// ---------- Feature 3: strength ----------

test('calculateEntropy: length 10 with pool 2 is exactly 10 bits; pool 0 or 1 is 0', () => {
  assert.equal(calculateEntropy(10, 2), 10);
  assert.equal(calculateEntropy(10, 1), 0);
  assert.equal(calculateEntropy(10, 0), 0);
});

test('getStrengthLabel: exact boundaries (59.9, 60, 79.9, 80)', () => {
  assert.equal(getStrengthLabel(59.9), 'Weak');
  assert.equal(getStrengthLabel(60), 'Medium');
  assert.equal(getStrengthLabel(79.9), 'Medium');
  assert.equal(getStrengthLabel(80), 'Strong');
});

test('rateStrength: 8 numbers only → Weak, 12 all types → Medium, 16 all types → Strong', () => {
  assert.equal(rateStrength(8, { ...NO_TYPES, numbers: true }).label, 'Weak'); // ~26.6 bits
  assert.equal(rateStrength(12, ALL_TYPES).label, 'Medium'); // ~77.1 bits
  assert.equal(rateStrength(16, ALL_TYPES).label, 'Strong'); // ~102.8 bits
});

test('rateStrength: bits is a whole number', () => {
  const { bits } = rateStrength(12, ALL_TYPES);
  assert.ok(Number.isInteger(bits), `not a whole number: ${bits}`);
});

test('rateStrength: excludeLookAlikes on gives fewer bits than off', () => {
  const off = rateStrength(16, ALL_TYPES);
  const on = rateStrength(16, { ...ALL_TYPES, excludeLookAlikes: true });
  assert.ok(on.bits < off.bits, `on: ${on.bits}, off: ${off.bits}`);
});

test('rateStrength: no types selected → { bits: 0, label: null }', () => {
  assert.deepEqual(rateStrength(16, NO_TYPES), { bits: 0, label: null });
  assert.deepEqual(rateStrength(16, { ...NO_TYPES, excludeLookAlikes: true }), {
    bits: 0,
    label: null,
  });
});
