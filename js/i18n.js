const UZN = {USD:'AQSh dollari',EUR:'Yevro',RUB:'Rossiya rubli',UZS:'O‘zbekiston so‘mi',KZT:'Qozog‘iston tengesi',GBP:'Funt sterling',CNY:'Xitoy yuani',TRY:'Turk lirasi',AED:'BAA dirhami',KRW:'Janubiy Koreya voni',JPY:'Yapon iyenasi',CHF:'Shveytsariya franki',KGS:'Qirg‘iz somi',TJS:'Tojik somonisi',UAH:'Ukraina grivnasi',PLN:'Polsha zlotiysi',INR:'Hind rupiyasi',AZN:'Ozarbayjon manati',AFN:'Afg‘on afg‘oniy',TMT:'Turkman manati',GEL:'Gruziya larisi',AMD:'Arman drami',BYN:'Belarus rubli',CAD:'Kanada dollari',AUD:'Avstraliya dollari',SAR:'Saudiya riyoli',EGP:'Misr funti',ILS:'Isroil shekeli',CZK:'Chexiya kronasi',SEK:'Shvetsiya kronasi',NOK:'Norvegiya kronasi',DKK:'Daniya kronasi',MYR:'Malayziya ringgiti',SGD:'Singapur dollari',THB:'Tailand bati',IDR:'Indoneziya rupiyasi',VND:'Vyetnam dongi',BRL:'Braziliya reali',MXN:'Meksika pesosi',HKD:'Gonkong dollari',PKR:'Pokiston rupiyasi',IRR:'Eron riyoli',IQD:'Iroq dinori',KWD:'Kuvayt dinori',NZD:'Yangi Zelandiya dollari',ZAR:'Janubiy Afrika randi',HUF:'Vengriya forinti',RON:'Ruminiya leyi',BGN:'Bolgariya levi',MDL:'Moldova leyi',QAR:'Qatar riyoli',OMR:'Ummon riyoli',BHD:'Bahrayn dinori',JOD:'Iordaniya dinori',LBP:'Livan funti',BDT:'Bangladesh takasi',LKR:'Shri-Lanka rupiyasi',NPR:'Nepal rupiyasi',MNT:'Mo‘g‘uliston tugriki',PHP:'Filippin pesosi',TWD:'Tayvan dollari'};
const EXTRA_NAMES = {
  ru: { XDR: 'СДР (МВФ)', XCG: 'Карибский гульден', XAU: 'Золото, унция', XAG: 'Серебро, унция', BTC: 'Биткоин', ETH: 'Эфириум' },
  uz: { XDR: 'SDR (XVJ)', XCG: 'Karib guldeni', XAU: 'Oltin, unsiya', XAG: 'Kumush, unsiya', BTC: 'Bitkoin', ETH: 'Efirium' },
  en: { XDR: 'SDR (IMF)', XCG: 'Caribbean guilder', XAU: 'Gold, ounce', XAG: 'Silver, ounce', BTC: 'Bitcoin', ETH: 'Ethereum' },
};

export const I18N = {
ru: {
  title:'Курс валют', load:'Загрузка курсов…', offline:'Нет сети, курсы от', none:'Нет сети и нет сохранённых курсов',
  cbu:'ЦБ Узбекистана', market:'Рыночный курс', cbuDown:'ЦБ недоступен, рыночный курс',
  add:'Добавить', done:'Готово', all:'Все валюты', search:'USD, евро, dollar…', empty:'Ничего не найдено. Попробуйте код валюты, например USD.',
  copy:'Скопировать', copied:'Скопировано', del:'Удалить', removed:'Удалено', undo:'Вернуть', min2:'Нужно оставить минимум две валюты',
  edit:'Изменить список', refresh:'Обновить курсы', close:'Закрыть', move:'Переместить', amount:'Сумма', details:'График и подробности',
  settings:'Настройки', lang:'Язык', theme:'Тема', t_auto:'Как в системе', t_light:'Светлая', t_dark:'Тёмная',
  source:'Источник курса', s_cbu:'ЦБ Узбекистана', s_market:'Рыночный', sourceHint:'Официальный курс ЦБ нужен для бухгалтерии и таможни. Рыночный ближе к мировым торгам. Курс в банке или обменнике будет отличаться.',
  dateBtn:'Курс на дату', dateTitle:'Курс на дату', dateHint:'Пересчитает все суммы по курсу выбранного дня.', apply:'Показать', d_yest:'Вчера', d_month:'Начало месяца', d_year:'Год назад',
  rateOn:'Курс на', back:'К сегодняшнему', dateFail:'Не удалось получить курс на эту дату',
  swap:'Поменять местами', share:'Поделиться', r7:'7 дней', r30:'Месяц', r90:'3 месяца', r365:'Год',
  min:'Минимум', max:'Максимум', avg:'Среднее', change:'За период', table:'Значения таблицей', day:'Дата', rate:'Курс',
  chartNote:'График построен по рыночному курсу', chartFail:'Не удалось загрузить историю', retry:'Повторить', chartLoad:'Загружаем историю…',
  noRate:'Нет курса', sinceDay:'к прошлому курсу', author:'Разработал Sunnat', clear:'Очистить', linkCopied:'Ссылка скопирована',
  banks:'Курсы в банках', bBuy:'Купить', bSell:'Продать', bAll:'Все банки', bLess:'Свернуть', bNone:'Банки не показывают этот курс', banksNote:'Курс в отделении или приложении банка может отличаться. Данные:',
  inst_t:'Установите на экран «Домой»', inst_d:'Открывается как приложение и работает без интернета', inst_b:'Установить',
  inst_ios:'Нажмите «Поделиться» в Safari, затем «На экран Домой»',
},
uz: {
  title:'Valyuta kurslari', load:'Kurslar yuklanmoqda…', offline:'Aloqa yo‘q, kurslar:', none:'Aloqa yo‘q va saqlangan kurslar yo‘q',
  cbu:'O‘zbekiston MB', market:'Bozor kursi', cbuDown:'MB javob bermadi, bozor kursi',
  add:'Qo‘shish', done:'Tayyor', all:'Barcha valyutalar', search:'USD, yevro, dollar…', empty:'Hech narsa topilmadi. Valyuta kodini kiriting, masalan USD.',
  copy:'Nusxalash', copied:'Nusxalandi', del:'O‘chirish', removed:'O‘chirildi', undo:'Qaytarish', min2:'Kamida ikkita valyuta qolishi kerak',
  edit:'Ro‘yxatni tahrirlash', refresh:'Kurslarni yangilash', close:'Yopish', move:'Ko‘chirish', amount:'Summa', details:'Grafik va tafsilotlar',
  settings:'Sozlamalar', lang:'Til', theme:'Mavzu', t_auto:'Tizimdagidek', t_light:'Yorug‘', t_dark:'Qorong‘i',
  source:'Kurs manbasi', s_cbu:'O‘zbekiston MB', s_market:'Bozor', sourceHint:'Markaziy bankning rasmiy kursi buxgalteriya va bojxona uchun kerak. Bozor kursi jahon savdolariga yaqinroq. Bank yoki ayirboshlash shoxobchasidagi kurs farq qiladi.',
  dateBtn:'Sanadagi kurs', dateTitle:'Sanadagi kurs', dateHint:'Barcha summalar tanlangan kun kursi bo‘yicha hisoblanadi.', apply:'Ko‘rsatish', d_yest:'Kecha', d_month:'Oy boshi', d_year:'Bir yil oldin',
  rateOn:'Kurs sanasi:', back:'Bugungi kursga', dateFail:'Bu sana uchun kurs olinmadi',
  swap:'O‘rnini almashtirish', share:'Ulashish', r7:'7 kun', r30:'1 oy', r90:'3 oy', r365:'1 yil',
  min:'Minimum', max:'Maksimum', avg:'O‘rtacha', change:'Davr ichida', table:'Jadval ko‘rinishida', day:'Sana', rate:'Kurs',
  chartNote:'Grafik bozor kursi asosida tuzilgan', chartFail:'Tarixni yuklab bo‘lmadi', retry:'Qayta urinish', chartLoad:'Tarix yuklanmoqda…',
  noRate:'Kurs yo‘q', sinceDay:'oldingi kursga nisbatan', author:'Sunnat tomonidan ishlab chiqilgan', clear:'Tozalash', linkCopied:'Havola nusxalandi',
  banks:'Banklardagi kurslar', bBuy:'Sotib olish', bSell:'Sotish', bAll:'Barcha banklar', bLess:'Yig‘ish', bNone:'Banklar bu kursni ko‘rsatmayapti', banksNote:'Bank bo‘limi yoki ilovasidagi kurs farq qilishi mumkin. Ma’lumot manbasi:',
  inst_t:'Bosh ekranga o‘rnating', inst_d:'Ilova kabi ochiladi va internetsiz ishlaydi', inst_b:'O‘rnatish',
  inst_ios:'Safari’da «Ulashish» tugmasini, so‘ng «Bosh ekranga qo‘shish»ni bosing',
},
en: {
  title:'Currency rates', load:'Loading rates…', offline:'Offline, rates from', none:'Offline and no saved rates',
  cbu:'Central Bank of Uzbekistan', market:'Market rate', cbuDown:'Central bank unavailable, market rate',
  add:'Add', done:'Done', all:'All currencies', search:'USD, euro, dollar…', empty:'Nothing found. Try a currency code, such as USD.',
  copy:'Copy', copied:'Copied', del:'Remove', removed:'Removed', undo:'Undo', min2:'Keep at least two currencies',
  edit:'Edit list', refresh:'Refresh rates', close:'Close', move:'Move', amount:'Amount', details:'Chart and details',
  settings:'Settings', lang:'Language', theme:'Theme', t_auto:'System', t_light:'Light', t_dark:'Dark',
  source:'Rate source', s_cbu:'Central bank', s_market:'Market', sourceHint:'Use the official central bank rate for accounting and customs. The market rate is closer to global trading. Your bank or exchange office will quote a different rate.',
  dateBtn:'Rate on a date', dateTitle:'Rate on a date', dateHint:'Recalculates every amount at the rate of the chosen day.', apply:'Show', d_yest:'Yesterday', d_month:'Start of month', d_year:'A year ago',
  rateOn:'Rate on', back:'Back to today', dateFail:'Could not get rates for this date',
  swap:'Swap', share:'Share', r7:'7 days', r30:'Month', r90:'3 months', r365:'Year',
  min:'Low', max:'High', avg:'Average', change:'Over period', table:'Show as table', day:'Date', rate:'Rate',
  chartNote:'The chart uses the market rate', chartFail:'Could not load history', retry:'Try again', chartLoad:'Loading history…',
  noRate:'No rate', sinceDay:'vs previous rate', author:'Developed by Sunnat', clear:'Clear', linkCopied:'Link copied',
  banks:'Bank rates', bBuy:'Buy', bSell:'Sell', bAll:'All banks', bLess:'Show less', bNone:'No bank quotes this rate', banksNote:'The rate at a branch or in a bank app may differ. Data:',
  inst_t:'Install on your home screen', inst_d:'Opens like an app and works offline', inst_b:'Install',
  inst_ios:'Tap Share in Safari, then “Add to Home Screen”',
}};

const names = l => { try { return new Intl.DisplayNames([l], { type: 'currency' }); } catch { return null; } };
const uzSupported = (() => { try { return Intl.DisplayNames.supportedLocalesOf('uz').length > 0; } catch { return false; } })();
const dn = { ru: names('ru'), en: names('en'), uz: names(uzSupported ? 'uz' : 'en') };
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

export function currencyName(c, lang) {
  const own = EXTRA_NAMES[lang][c] || (lang === 'uz' && UZN[c]);
  if (own) return own;
  try { return cap(dn[lang]?.of(c) || c); } catch { return c; }
}
/* Поиск идёт по всем языкам сразу: «dollar» находится и в русской версии */
const index = new Map();
const fold = s => s.toLowerCase().replace(/ё/g, 'е').replace(/[‘’'`ʻ]/g, '');
export function matches(c, q) {
  if (!index.has(c)) index.set(c, fold([c, ...['ru', 'uz', 'en'].map(l => currencyName(c, l))].join(' ')));
  return fold(q).split(/\s+/).every(w => index.get(c).includes(w));
}

const LOCALE = { ru: 'ru-RU', en: 'en-GB' };
const UZ_MONTHS = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'];
export function fmtDate(iso, lang, year = true) {
  const d = new Date(iso + 'T12:00:00');
  if (lang === 'uz') return `${d.getDate()}-${UZ_MONTHS[d.getMonth()]}` + (year ? ` ${d.getFullYear()}` : '');
  return d.toLocaleDateString(LOCALE[lang], { day: 'numeric', month: 'short', ...(year && { year: 'numeric' }) });
}
