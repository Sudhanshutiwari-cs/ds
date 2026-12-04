export function normalizePhoneDigits(phone?: string | null): string {
  if (!phone) return ''
  const digits = phone.replace(/\D/g, '')
  if (digits.length === 10) return `91${digits}`
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`
  return digits
}

export function buildWhatsAppUrl(phone?: string | null, message?: string): string | null {
  const digits = normalizePhoneDigits(phone)
  if (!digits || digits.length < 10) return null
  return `https://wa.me/${digits}${message ? `?text=${encodeURIComponent(message)}` : ''}`
}
