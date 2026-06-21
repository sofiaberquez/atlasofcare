// ── ui.js ──────────────────────────────────────────────────────────────────
// Handles all user-facing interactions: form validation, submission to
// Supabase, modal open/close, and loading data on page init.

// Initialise Supabase client using credentials from config.js
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);


// ── LOAD APPROVED SUBMISSIONS ──────────────────────────────────────────────
// Fetches only approved testimonies to display as pins on the globe.
async function loadSubmissions() {
  const { data, error } = await supabaseClient
    .from('submissions')
    .select('*')
    .eq('status', 'approved');

  if (error) {
    console.error('Error loading submissions:', error);
    return;
  }

  // Replace the empty array from data.js with live data
  submissions.length = 0;
  data.forEach(s => submissions.push(s));

  // Update the testimony counter in the header
  document.querySelector('.counter .num').textContent = submissions.length;
}


// ── LOAD POEM LINES ────────────────────────────────────────────────────────
// Fetches approved poem lines from Supabase and passes them to sketch.js.
async function loadPoemLines() {
  const { data, error } = await supabaseClient
    .from('poem_lines')
    .select('line');

  if (error) {
    console.error('Error loading poem:', error);
    return;
  }

  if (data.length > 0) {
    // Replace placeholder lines from data.js with live data
    poemLines.length = 0;
    data.forEach(row => poemLines.push(row.line));
  }

  // Tell sketch.js to rebuild character positions with the new lines
  rebuildPoem();
}


// ── WORD COUNT ─────────────────────────────────────────────────────────────
// Counts words in the textarea and updates the live counter label.
// Enforces a minimum of 20 words and a maximum of 250 words.
function countWords(text) {
  return text.trim() === '' ? 0 : text.trim().split(/\s+/).length;
}

document.getElementById('t-text').addEventListener('input', function() {
  const words = countWords(this.value);
  const msg   = document.getElementById('word-count-msg');

  if (words === 0) {
    msg.textContent = '0 words · minimum 20, maximum 250';
    msg.className   = 'word-count-msg';
  } else if (words < 20) {
    msg.textContent = `${words} words · ${20 - words} more to reach the minimum`;
    msg.className   = 'word-count-msg warn';
  } else if (words > 250) {
    msg.textContent = `${words} words · ${words - 250} over the maximum`;
    msg.className   = 'word-count-msg error';
  } else {
    msg.textContent = `${words} words ✓`;
    msg.className   = 'word-count-msg ok';
  }
});


// ── SUBMIT TESTIMONY ───────────────────────────────────────────────────────
async function submitTestimony() {

  // HONEYPOT CHECK: if the hidden field has any value, this is a bot.
  // We silently return without showing an error — bots should think they succeeded.
  const honeypot = document.getElementById('hp-field').value;
  if (honeypot) return;

  const text    = document.getElementById('t-text').value.trim();
  const lang    = document.getElementById('t-lang').value.trim();
  const consent = document.getElementById('t-consent').checked;
  const latVal  = document.getElementById('coord-lat').value.trim();
  const lonVal  = document.getElementById('coord-lon').value.trim();

  // Validate: language field must not be empty
  if (!lang) {
    alert('Please share the language of your testimony so the moderation team can verify the octosyllable detection.');
    return;
  }

  // Validate: testimony must not be empty
  if (!text) {
    alert('Please write your testimony before submitting.');
    return;
  }

  // Validate: word count minimum
  const words = countWords(text);
  if (words < 20) {
    alert(`Your testimony has ${words} words. Please write at least 20 words.`);
    return;
  }

  // Validate: word count maximum
  if (words > 250) {
    alert(`Your testimony has ${words} words. Please keep it under 250 words.`);
    return;
  }

  // Validate: coordinates must be valid numbers within Earth's range if provided
  if (latVal || lonVal) {
    const lat = parseFloat(latVal);
    const lon = parseFloat(lonVal);
    if (isNaN(lat) || isNaN(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      alert('Please enter valid coordinates. Latitude must be between -90 and 90, longitude between -180 and 180.');
      return;
    }
  }

  // Validate: community guidelines consent must be checked
  if (!consent) {
    alert('Please confirm that you have read and agree to the community guidelines before submitting.');
    return;
  }

  // Build the payload — only the minimum necessary data (GDPR data minimisation)
  const payload = {
    text,
    language: lang,
    lat:    latVal ? parseFloat(latVal) : null,
    lon:    lonVal ? parseFloat(lonVal) : null,
    status: 'pending', // all submissions start as pending until human moderation
  };

  const { error } = await supabaseClient
    .from('submissions')
    .insert(payload);

  if (error) {
    console.error('Error submitting testimony:', error);
    alert('There was an error submitting your testimony. Please try again.');
    return;
  }

  alert('Thank you. Your testimony will be reviewed and added to the archive.');
  closeSubmission();
}


// ── MODALS ─────────────────────────────────────────────────────────────────

// Open submission modal
document.getElementById('add-btn').addEventListener('click', () =>
  document.getElementById('sub-modal').classList.add('open'));

// Close submission modal and reset all fields
function closeSubmission() {
  document.getElementById('sub-modal').classList.remove('open');
  document.getElementById('t-text').value    = '';
  document.getElementById('t-lang').value    = '';
  document.getElementById('coord-lat').value = '';
  document.getElementById('coord-lon').value = '';
  document.getElementById('t-consent').checked = false;
  document.getElementById('hp-field').value  = '';
  document.getElementById('word-count-msg').textContent = '0 words · minimum 20, maximum 250';
  document.getElementById('word-count-msg').className   = 'word-count-msg';
}

document.getElementById('sub-close').addEventListener('click', closeSubmission);
document.getElementById('sub-cancel').addEventListener('click', closeSubmission);
document.getElementById('sub-submit').addEventListener('click', submitTestimony);

// Close submission modal when clicking the backdrop
document.getElementById('sub-modal').addEventListener('click', function(e) {
  if (e.target === this) closeSubmission();
});

// Open community guidelines panel
document.getElementById('manifesto-btn').addEventListener('click', () =>
  document.getElementById('manifesto-panel').classList.add('open'));

// Link inside the consent checkbox also opens the guidelines
document.getElementById('open-guidelines-from-form').addEventListener('click', () => {
  document.getElementById('manifesto-panel').classList.add('open');
});

// Close guidelines panel
document.getElementById('manifesto-close').addEventListener('click', () =>
  document.getElementById('manifesto-panel').classList.remove('open'));

// Close guidelines panel when clicking the backdrop
document.getElementById('manifesto-panel').addEventListener('click', function(e) {
  if (e.target === this)
    document.getElementById('manifesto-panel').classList.remove('open');
});


// ── INIT ───────────────────────────────────────────────────────────────────
loadSubmissions();
loadPoemLines();