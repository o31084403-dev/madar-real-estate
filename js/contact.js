export function whatsappNumber(value) {
  let number = String(value ?? '').replace(/[٠-٩۰-۹]/g, digit => {
    const code = digit.charCodeAt(0);
    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
  }).replace(/\D/g, '');
  if (number.startsWith('00')) number = number.slice(2);
  if (/^01[0125]\d{8}$/.test(number)) number = '20' + number.slice(1);
  return /^[1-9]\d{7,14}$/.test(number) ? number : '';
}
export function whatsappLink(number, message) {
  const phone = whatsappNumber(number);
  return phone ? 'https://wa.me/' + phone + '?text=' + encodeURIComponent(message) : '';
}
export async function copyTextToClipboard(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* Try the browser's copy command below. */ }
  const area = document.createElement('textarea');
  area.value = text;
  area.style.position = 'fixed';
  area.style.opacity = '0';
  (document.querySelector('dialog[open]') || document.body).append(area);
  area.select();
  let copied = false;
  try { copied = document.execCommand('copy'); } catch { /* Copy is unavailable. */ }
  area.remove();
  return copied;
}
