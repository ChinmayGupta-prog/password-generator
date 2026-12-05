// app.js — connects the page (index.html) to the password logic (generator.js).
// No password logic lives here: this file only reads the page, calls generator.js,
// and shows the result.

import { generatePassword } from './generator.js';

// ---------- Find the page elements once ----------
const passwordBox = document.getElementById('password');
const lengthSlider = document.getElementById('length');
const lengthValue = document.getElementById('length-value');
const generateButton = document.getElementById('generate');
const errorBox = document.getElementById('error');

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
}

// ---------- When should we make a new password? ----------
lengthSlider.addEventListener('input', updatePassword); // while the slider moves
for (const box of Object.values(checkboxes)) {
  box.addEventListener('change', updatePassword); // a box is ticked or unticked
}
generateButton.addEventListener('click', updatePassword); // Generate is clicked

// When the page first loads. (Module scripts run after the page is built,
// so all the elements above already exist.)
updatePassword();
