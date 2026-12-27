const normalize = value => String(value).toLowerCase()
  .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
  .replace(/[\u064B-\u065F\u0670ـ]/g, '')
  .replace(/[٠-٩۰-۹]/g, digit => {
    const code = digit.charCodeAt(0);
    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
  });

const values = new Map();
function words(number, variants) {
  variants.split('|').forEach(word => values.set(normalize(word), number));
}
words(0, 'صفر');
words(1, 'واحد|واحده|واحدة|احد');
words(2, 'اتنين|اثنين|اثنان|تنين|اثنتين');
words(3, 'ثلاثه|ثلاث|تلاته|تلات');
words(4, 'اربعه|اربع');
words(5, 'خمسه|خمس');
words(6, 'سته|ست');
words(7, 'سبعه|سبع');
words(8, 'تمانيه|تماني|ثمانيه|ثماني|تمنيه');
words(9, 'تسعه|تسع');
words(10, 'عشره|عشر');
words(11, 'حداشر|احد عشر');
words(12, 'اتناشر|اثنا عشر');
words(13, 'تلاتاشر|ثلاث عشر');
words(14, 'اربعتاشر|اربع عشر');
words(15, 'خمستاشر|خمس عشر');
words(16, 'ستاشر|ست عشر');
words(17, 'سبعتاشر|سبع عشر');
words(18, 'تمنتاشر|ثمان عشر');
words(19, 'تسعتاشر|تسع عشر');
words(20, 'عشرين|عشرون');
words(30, 'تلاتين|ثلاثين|ثلاثون');
words(40, 'اربعين|اربعون');
words(50, 'خمسين|خمسون');
words(60, 'ستين|ستون');
words(70, 'سبعين|سبعون');
words(80, 'تمانين|ثمانين|ثمانون');
words(90, 'تسعين|تسعون');
words(100, 'ميه|مئه|مائه');
words(200, 'ميتين|مئتين|مائتين|مئتان');
words(300, 'تلتميه|تلاتميه|ثلاثمئه|ثلاثمائه');
words(400, 'ربعمية|اربعمية|اربعمئه|اربعمائه');
words(500, 'خمسمية|خمسمئه|خمسمائه');
words(600, 'ستميه|ستمئه|ستمائه');
words(700, 'سبعميه|سبعمئه|سبعمائه');
words(800, 'تمنميه|تمانميه|ثمانمئه|ثمانمائه');
words(900, 'تسعميه|تسعمئه|تسعمائه');
const scales = new Map([
  ['الف', 1000], ['الاف', 1000], ['مليون', 1000000], ['ملايين', 1000000],
  ['مليار', 1000000000], ['مليارات', 1000000000]
]);
const duals = new Map([['الفين',1000], ['الفان',1000], ['مليونين',1000000], ['مليونان',1000000], ['مليارين',1000000000]]);
const fractions = new Map([['نص',.5], ['نصف',.5], ['ربع',.25], ['تلت',1/3], ['ثلث',1/3]]);
const fillers = new Set(['حوالي','حدود','بحدود','لحد','حتى','ميزانيه','ميزانيتي','جنيه','جنيهات','مصري','مصريه','ج','م','egp']);
function numericToken(token) {
  if (!/^\d[\d.,٬٫]*$/.test(token)) return null;
  let s = token.replace(/٬/g, '').replace(/٫/g, '.');
  if (/^\d+,\d{1,2}$/.test(s)) s = s.replace(',', '.');
  else s = s.replace(/,/g, '');
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
function known(token) {
  return values.has(token) || scales.has(token) || duals.has(token) || fractions.has(token) || numericToken(token) !== null;
}
function canonical(token) {
  if (!known(token) && token.startsWith('ال') && known(token.slice(2))) return token.slice(2);
  return token;
}
export function parseBudget(input) {
  let source = normalize(input).trim();
  if (!source) return null;
  source = source.replace(/ج\s*\.\s*م\.?/g, ' ').replace(/[،؛]/g, ' ')
    .replace(/(\d)([^\d.,٬٫\s])/g, '$1 $2')
    .replace(/([^\d.,٬٫\s])(\d)/g, '$1 $2')
    .replace(/\s+/g, ' ');
  const raw = source.split(' ').filter(Boolean);
  const tokens = [];
  for (let token of raw) {
    if (fillers.has(token)) continue;
    token = canonical(token);
    if (!known(token) && token.startsWith('و')) {
      token = canonical(token.slice(1));
      if (!token) continue;
    }
    if (fillers.has(token)) continue;
    if (!known(token)) return null;
    tokens.push(token);
  }
  if (!tokens.length) return null;
  let total = 0, group = 0, lastScale = 0, seen = false;
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const numeric = numericToken(token);
    if (duals.has(token)) {
      if (group) return null;
      lastScale = duals.get(token); total += 2 * lastScale;
    } else if (scales.has(token)) {
      const scale = scales.get(token);
      if (lastScale && scale >= lastScale) return null;
      total += (group || 1) * scale; group = 0; lastScale = scale;
    } else if (fractions.has(token)) {
      const fraction = fractions.get(token);
      if (lastScale && !group && !scales.has(tokens[i+1])) total += fraction * lastScale;
      else group += fraction;
    } else {
      const n = numeric ?? values.get(token);
      if (n < 10 && ['ميه','مئه','مائه'].includes(tokens[i+1])) {
        group += n * 100; i++;
      } else group += n;
    }
    seen = true;
  }
  const result = total + group;
  return seen && Number.isFinite(result) && result >= 0 && result <= Number.MAX_SAFE_INTEGER ? Math.round(result) : null;
}
