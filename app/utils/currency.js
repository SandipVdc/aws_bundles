/**
 * Format price with store currency - use store's shop.currencyCode
 */
export function formatPrice(price, currency = 'USD', locale = 'en-US') {
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: currency,
    }).format(price || 0);
  } catch {
    return (currency || 'USD') + ' ' + (parseFloat(price) || 0).toFixed(2);
  }
}
