export function validSouthAfricanId(value) {
  if (!/^\\d{13}$/.test(value)) return false;
  const digits = value.split("").map(Number);
  const oddSum = digits.slice(0, 12).filter((_, i) => i % 2 === 0).reduce((sum, digit) => sum + digit, 0);
  const evenDigits = digits.slice(0, 12).filter((_, i) => i % 2 === 1).join("");
  const doubled = String(Number(evenDigits) * 2);
  const evenSum = doubled.split("").reduce((sum, digit) => sum + Number(digit), 0);
  return (10 - ((oddSum + evenSum) % 10)) % 10 === digits[12];
}
