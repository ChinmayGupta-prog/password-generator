// generator.js — pure password logic.
// There is NO page/DOM code in this file, so it runs (and can be tested) in Node
// as well as in the browser.
// Randomness comes ONLY from crypto.getRandomValues(). Never use Math.random() here.

// ---------- Character sets ----------
export const UPPERCASE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const LOWERCASE = 'abcdefghijklmnopqrstuvwxyz';
export const NUMBERS = '0123456789';
export const SYMBOLS = '!@#$%^&*()-_=+[]{};:,.?/';

// Characters that are easy to mix up when reading (0/O/o, 1/l/I/|).
export const LOOK_ALIKES = '0Oo1lI|';

export const MIN_LENGTH = 8;
export const MAX_LENGTH = 64;

// Strength thresholds, in bits of entropy.
// Below MEDIUM → "Weak", from MEDIUM up to (not including) STRONG → "Medium", STRONG or more → "Strong".
export const MEDIUM_THRESHOLD_BITS = 60;
export const STRONG_THRESHOLD_BITS = 80;

// Links each option name (as used in the options object) to its character set.
const CHARACTER_SETS = {
  uppercase: UPPERCASE,
  lowercase: LOWERCASE,
  numbers: NUMBERS,
  symbols: SYMBOLS,
};

// Returns a copy of `set` without any look-alike characters,
// e.g. '0123456789' → '23456789'.
function removeLookAlikes(set) {
  return [...set].filter((ch) => !LOOK_ALIKES.includes(ch)).join('');
}

// Returns a list of the character sets the user switched on,
// e.g. { numbers: true, symbols: true } → ['0123456789', '!@#...'].
// If excludeLookAlikes is on, look-alikes are removed from each set HERE,
// so everything that uses these sets (the pool AND the guaranteed
// characters) never sees a look-alike.
function getSelectedSets(options = {}) {
  const sets = Object.keys(CHARACTER_SETS)
    .filter((name) => Boolean(options[name]))
    .map((name) => CHARACTER_SETS[name]);

  return options.excludeLookAlikes ? sets.map(removeLookAlikes) : sets;
}

// ---------- Public functions ----------

/**
 * Joins all chosen character sets into one string (the "pool").
 * Example: { uppercase: false, lowercase: false, numbers: true, symbols: false } → '0123456789'
 * With excludeLookAlikes: true, look-alikes are left out → '23456789'
 */
export function buildCharacterPool(options = {}) {
  return getSelectedSets(options).join('');
}

/**
 * Returns a secure random whole number from 0 to max - 1.
 * Every number has exactly the same chance (no "modulo bias"),
 * thanks to rejection sampling: random values that would make
 * some numbers more likely are thrown away and we draw again.
 */
export function secureRandomInt(max) {
  if (!Number.isInteger(max) || max < 1 || max > 2 ** 32) {
    throw new RangeError('max must be a whole number from 1 to 2^32.');
  }

  const RANGE = 2 ** 32; // a Uint32 can hold 2^32 different values (0 to 2^32 - 1)
  // The biggest multiple of max that fits in RANGE. Values at or above this
  // limit fall in the "leftover" zone that would cause bias, so we reject them.
  const limit = RANGE - (RANGE % max);
  const buffer = new Uint32Array(1);

  while (true) {
    globalThis.crypto.getRandomValues(buffer);
    if (buffer[0] < limit) {
      return buffer[0] % max;
    }
    // Otherwise the value is in the leftover zone: loop and try again.
  }
}

/**
 * Creates a password.
 * - length: whole number from 8 to 64
 * - options: { uppercase, lowercase, numbers, symbols } (true/false each)
 *   plus excludeLookAlikes (true/false, default false)
 * At least one character from every chosen type is guaranteed.
 */
export function generatePassword(length, options = {}) {
  if (!Number.isInteger(length) || length < MIN_LENGTH || length > MAX_LENGTH) {
    throw new RangeError(
      `Password length must be a whole number from ${MIN_LENGTH} to ${MAX_LENGTH}.`
    );
  }

  const sets = getSelectedSets(options);
  if (sets.length === 0) {
    throw new Error('Please choose at least one character type.');
  }

  const pool = sets.join('');

  // 1. One guaranteed character from each chosen type.
  const chars = sets.map(pickRandomChar);

  // 2. Fill the rest from the full pool.
  while (chars.length < length) {
    chars.push(pickRandomChar(pool));
  }

  // 3. Shuffle so the guaranteed characters are not always at the start.
  shuffle(chars);

  return chars.join('');
}

// ---------- Strength (Feature 3) ----------

/**
 * Entropy in bits = length × log2(poolSize).
 * Each bit doubles the number of guesses an attacker would need.
 * A pool of 0 or 1 characters gives no randomness at all, so 0 bits.
 */
export function calculateEntropy(length, poolSize) {
  if (poolSize <= 1) {
    return 0;
  }
  return length * Math.log2(poolSize);
}

/**
 * Turns bits into a word: "Weak", "Medium" or "Strong".
 */
export function getStrengthLabel(bits) {
  if (bits >= STRONG_THRESHOLD_BITS) {
    return 'Strong';
  }
  if (bits >= MEDIUM_THRESHOLD_BITS) {
    return 'Medium';
  }
  return 'Weak';
}

/**
 * Rates a password made with these settings.
 * Returns { bits, label }, e.g. { bits: 102, label: 'Strong' }.
 * Uses the real pool, so excludeLookAlikes is taken into account.
 * If no character type is selected, returns { bits: 0, label: null }
 * (no error), so the page can simply hide the meter.
 */
export function rateStrength(length, options = {}) {
  const poolSize = buildCharacterPool(options).length;
  if (poolSize === 0) {
    return { bits: 0, label: null };
  }

  // Round DOWN to a whole number: we never claim more strength than there is,
  // and the label always matches the number shown (e.g. 79.6 → "79 bits, Medium").
  const bits = Math.floor(calculateEntropy(length, poolSize));
  return { bits, label: getStrengthLabel(bits) };
}

// ---------- Private helpers (not exported) ----------

// Picks one random character from a string.
function pickRandomChar(text) {
  return text[secureRandomInt(text.length)];
}

// Fisher–Yates shuffle: changes the array in place so every order is equally likely.
// Walk from the end to the start; swap each item with a random item at or before it.
function shuffle(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1); // random index from 0 to i
    [array[i], array[j]] = [array[j], array[i]];
  }
}
