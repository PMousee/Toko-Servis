export const INSTALLMENT_TENORS = [
  { months: 3, rate: 6 },
  { months: 6, rate: 8 },
  { months: 12, rate: 10 },
];

export function getInterestRate(tenor) {
  const n = Number(tenor || 3);
  if (n === 6) return 8;
  if (n === 12) return 10;
  return 6;
}

export function calcInstallmentQuote(principal, tenor) {
  const base = Math.max(0, Math.round(Number(principal || 0)));
  const months = Number(tenor) === 6 ? 6 : Number(tenor) === 12 ? 12 : 3;
  const rate = getInterestRate(months);
  const interestAmount = Math.round((base * rate) / 100);
  const totalWithInterest = base + interestAmount;
  const monthlyAmount = Math.ceil(totalWithInterest / months);
  return {
    principal: base,
    months,
    rate,
    interestAmount,
    totalWithInterest,
    monthlyAmount,
  };
}
