export function toman(value) {
  return value.toLocaleString('fa-IR');
}

export function formatPrice(value) {
  return `${toman(value)} تومان`;
}
