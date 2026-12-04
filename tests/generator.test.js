// Tests for js/generator.js, using Node's built-in test runner.
// Run them with: npm test

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  UPPERCASE,
  LOWERCASE,
  NUMBERS,
  SYMBOLS,
  buildCharacterPool,
  secureRandomInt,
  generatePassword,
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
