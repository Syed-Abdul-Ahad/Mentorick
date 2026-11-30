/**
 * Normalize IBAN: strip spaces, uppercase.
 */
function normalizeIban(value) {
  return String(value || '')
    .replace(/\s+/g, '')
    .toUpperCase();
}

/**
 * ISO 13616 IBAN check (structure + MOD-97).
 * @returns {{ valid: boolean, normalized: string, reason?: string }}
 */
function validateIban(value) {
  const normalized = normalizeIban(value);

  if (!normalized) {
    return { valid: false, normalized, reason: 'IBAN is mandatory' };
  }

  if (normalized.length < 15 || normalized.length > 34) {
    return {
      valid: false,
      normalized,
      reason: 'IBAN must be between 15 and 34 characters',
    };
  }

  if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      reason: 'IBAN format is invalid (e.g. PK36SCBL0000001123456702)',
    };
  }

  // MOD-97 checksum: rearrange, map letters to digits, check remainder === 1
  const rearranged = normalized.slice(4) + normalized.slice(0, 4);
  let expanded = '';
  for (const ch of rearranged) {
    if (ch >= 'A' && ch <= 'Z') {
      expanded += String(ch.charCodeAt(0) - 55);
    } else {
      expanded += ch;
    }
  }

  let remainder = 0;
  for (const digit of expanded) {
    remainder = (remainder * 10 + Number(digit)) % 97;
  }

  if (remainder !== 1) {
    return {
      valid: false,
      normalized,
      reason: 'Invalid IBAN number',
    };
  }

  return { valid: true, normalized };
}

module.exports = {
  normalizeIban,
  validateIban,
};
