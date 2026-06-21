// ── CONTADOR DE SÍLABAS EN ESPAÑOL / SYLABLLE COUNT IN SPANISH ─────────────────────────────────────────
// Implements: diphthongs, basic hiatuses, synalepha between words
// Adjustment for accent (acute +1, proparoxytone -1)

const VOWELS     = 'aeiouáéíóúüAEIOUÁÉÍÓÚÜ';
const DIPHTHONGS = ['ai','ei','oi','au','eu','ia','ie','io','ua','ue','ui',
                    'ay','ey','oy','uy','ái','éi','ói','aú','eú',
                    'ía','íe','ío','uá','ué','uí'];

function isVowel(ch) {
  return VOWELS.includes(ch);
}

// Count syllables in a single word
function syllablesInWord(word) {
  word = word.toLowerCase().replace(/[^a-záéíóúüñ]/g, '');
  if (!word) return 0;

  let count = 0;
  let i = 0;

  while (i < word.length) {
    if (isVowel(word[i])) {
      count++;
      // Check for diphthong
      if (i + 1 < word.length && isVowel(word[i + 1])) {
        const pair = word[i] + word[i + 1];
        if (DIPHTHONGS.includes(pair)) {
          i += 2; // diphthong counts as one syllable
          continue;
        }
      }
    }
    i++;
  }

  // Adjust for word stress
  // Acute (aguda en españo) (ends in vowel, n, s) = +1
  // Proparoxytone (esdrujula en español) (has accent on antepenultimate) = -1
  const hasWrittenAccent = /[áéíóú]/.test(word);
  const lastChar = word[word.length - 1];
  const endsInVowelNS = isVowel(lastChar) || lastChar === 'n' || lastChar === 's';

  if (!hasWrittenAccent && !endsInVowelNS && count > 1) {
    count += 1; // acute/aguda
  }

  return Math.max(1, count);
}

// Count syllables in a sentence by applying synalepha between words
function countSyllables(phrase) {
  const words = phrase.trim().toLowerCase()
    .replace(/[¿¡.,;:!?""«»]/g, '')
    .split(/\s+/)
    .filter(w => w.length > 0);

  if (words.length === 0) return 0;

  let total = 0;
  let prevEndsVowel = false;

  words.forEach((word, idx) => {
    const clean = word.replace(/[^a-záéíóúüñ]/g, '');
    if (!clean) return;

    let wSyl = syllablesInWord(clean);
    const startsWithVowel = isVowel(clean[0]);

    // Synalepha: previous word ended in vowel and this starts with vowel
    if (prevEndsVowel && startsWithVowel && idx > 0) {
      wSyl -= 1;
    }

    total += Math.max(0, wSyl);
    prevEndsVowel = isVowel(clean[clean.length - 1]);
  });

  return total;
}

// Extract octosyllable candidates from a text
// Separa por punto, filtra los que tienen 8 sílabas
function extractOctosyllables(text) {
  const fragments = text
    .split(/[.。．!\?؟]+/)
    .map(f => f.trim())
    .filter(f => f.length > 3);

  const candidates = [];

  fragments.forEach(fragment => {
    const count = countSyllables(fragment);
    candidates.push({
      text: fragment,
      syllables: count,
      isOcto: count === 8,
    });
  });

  return candidates;
}
