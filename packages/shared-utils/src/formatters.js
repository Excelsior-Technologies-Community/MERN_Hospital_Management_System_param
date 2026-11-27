/**
 * Common formatting helpers
 */

export function formatDate(dateString, locale = 'en-US') {
  if (!dateString) return '';
  const date = new Date(dateString);
  return date.toLocaleDateString(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatCurrency(amount, currency = 'USD', locale = 'en-US') {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
  }).format(num);
}

