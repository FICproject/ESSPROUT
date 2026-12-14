import { INDIAN_PHONE_REGEX, PINCODE_REGEX } from '@essprout/constants';

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(date: string | Date): string {
  return new Date(date).toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTimeIST(date: string | Date): string {
  return (
    new Date(date).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }) + ' IST'
  );
}

export function isValidIndianPhone(phone: string): boolean {
  const cleaned = phone.replace(/[\s-]/g, '');
  return INDIAN_PHONE_REGEX.test(cleaned);
}

export function normalizeIndianPhone(phone: string): string {
  const cleaned = phone.replace(/[\s-]/g, '');
  if (!INDIAN_PHONE_REGEX.test(cleaned)) {
    throw new Error('Invalid Indian mobile number');
  }
  const tenDigits = cleaned.slice(-10);
  return `+91${tenDigits}`;
}

export function isValidPincode(pincode: string): boolean {
  return PINCODE_REGEX.test(pincode.trim());
}
