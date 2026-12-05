// app.js — connects the page (index.html) to the password logic (generator.js).
// No password logic lives here: this file only reads the page, calls generator.js,
// and shows the result.

import { generatePassword, rateStrength } from './generator.js';

// ---------- Find the page elements once ----------
const passwordBox = document.getElementById('password');
const lengthSlider = document.getElementById('length');
const lengthValue = document.getElementById('length-value');
const generateButton = document.getElementById('generate');
const errorBox = document.getElementById('error');
const strengthMeter = document.getElementById('strength');
const strengthText = document.getElementById('strength-text');
const copyButton = document.getElementById('copy');
const copyStatus = document.getElementById('copy-status');

// How long the button says "Copied!" before going back to "Copy".
const COPIED_MESSAGE_MS = 2000;
// The id of the running "go back to Copy" timer, so we can cancel it.
let copiedTimer = null;

// Which CSS class goes with each strength label. The CSS decides what each looks like.
const STRENGTH_CLASSES = {
  Weak: 'strength-weak',
  Medium: 'strength-medium',
  Strong: 'strength-strong',
};

// Every checkbox on the page. (Each one gets a "change" listener below.)
const checkboxes = {
  uppercase: document.getElementById('uppercase'),
  lowercase: document.getElementById('lowercase'),
  numbers: document.getElementById('numbers'),
  symbols: document.getElementById('symbols'),
  excludeLookAlikes: document.getElementById('exclude-look-alikes'),
};

// ---------- The ONE place that updates the screen ----------
function updatePassword() {
  // A slider gives its value as text ("16"), so turn it into a real number.
  const length = Number(lengthSlider.value);

  // Read which boxes are ticked: { uppercase: true, lowercase: false, ... }
  const options = {
    uppercase: checkboxes.uppercase.checked,
    lowercase: checkboxes.lowercase.checked,
    numbers: checkboxes.numbers.checked,
    symbols: checkboxes.symbols.checked,
    excludeLookAlikes: checkboxes.excludeLookAlikes.checked,
  };

  lengthValue.textContent = length;

  try {
    passwordBox.value = generatePassword(length, options);
    errorBox.textContent = ''; // success: clear any old error
  } catch (error) {
    // e.g. no boxes ticked: show the friendly message instead of crashing
    passwordBox.value = '';
    errorBox.textContent = error.message;
  }

  // Strength meter: rate the same length and options we just used.
  // We show only the word (Weak / Medium / Strong). rateStrength also returns
  // bits, but that's jargon for everyday users, so it stays off the screen.
  const { label } = rateStrength(length, options);

  if (label === null || passwordBox.value === '') {
    // Nothing to rate (e.g. no boxes ticked): hide the whole meter.
    strengthMeter.hidden = true;
  } else {
    strengthMeter.hidden = false;
    strengthMeter.classList.remove(...Object.values(STRENGTH_CLASSES)); // clear the old level
    strengthMeter.classList.add(STRENGTH_CLASSES[label]); // set the new one
    strengthText.textContent = `Strength: ${label}`;
  }

  // Copy button: the old "Copied!" no longer applies to this new password,
  // and there's nothing to copy when the box is empty.
  resetCopyFeedback();
  copyButton.disabled = passwordBox.value === '';
}

// ---------- Copy to clipboard ----------

// Puts the Copy button and the screen-reader message back to normal.
function resetCopyFeedback() {
  clearTimeout(copiedTimer);
  copiedTimer = null;
  copyButton.textContent = 'Copy';
  copyStatus.textContent = '';
}

// Copies the password. "async" lets us "await" the clipboard, which can take a moment.
// The password is never logged or sent anywhere: it only goes to the clipboard.
async function copyPassword() {
  const password = passwordBox.value;
  if (password === '') {
    return; // nothing to copy (the button is disabled then anyway)
  }

  try {
    await navigator.clipboard.writeText(password);

    // Success
    errorBox.textContent = '';
    copyButton.textContent = 'Copied!';
    copyStatus.textContent = 'Password copied';

    // Clicked again within 2 seconds? Cancel the old timer and start a fresh one.
    clearTimeout(copiedTimer);
    copiedTimer = setTimeout(resetCopyFeedback, COPIED_MESSAGE_MS);
  } catch {
    // No clipboard support, or the browser blocked it. Help the user copy by hand.
    // (The error area has role="alert", so screen readers announce this already.)
    resetCopyFeedback();
    errorBox.textContent = "Couldn't copy. Select the password and press Ctrl + C.";
    passwordBox.focus();
    passwordBox.select(); // highlight the whole password, ready for Ctrl + C
  }
}

// ---------- When should we make a new password? ----------
lengthSlider.addEventListener('input', updatePassword); // while the slider moves
for (const box of Object.values(checkboxes)) {
  box.addEventListener('change', updatePassword); // a box is ticked or unticked
}
generateButton.addEventListener('click', updatePassword); // Generate is clicked

// Copying is a separate action: it must NOT make a new password.
copyButton.addEventListener('click', copyPassword);

// When the page first loads. (Module scripts run after the page is built,
// so all the elements above already exist.)
updatePassword();
