/**
 * Format angka ke format Rupiah (Rp)
 * Contoh: 1500000 → "Rp 1.500.000"
 */
export function formatRupiah(amount) {
  if (amount == null || isNaN(amount)) return 'Rp 0';
  const num = Math.round(amount);
  return 'Rp ' + num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/**
 * Format angka dengan pemisah ribuan (tanpa Rp)
 * Contoh: 1500000 → "1.500.000"
 */
export function formatNumber(num) {
  if (num == null || isNaN(num)) return '0';
  return Math.round(num).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
