// Turns raw store products into a clean catalogue: category, brand, model, colour, sizes, real price.
// Listings of the same model (same brand + category + audience) are grouped so prices can be compared.

export const CATEGORIES = {
  gi: { slug: 'gis', noun: 'BJJ Gi', plural: 'BJJ Gis' },
  rashguard: { slug: 'rash-guards', noun: 'Rash Guard', plural: 'Rash Guards' },
  shorts: { slug: 'shorts', noun: 'Shorts', plural: 'Grappling Shorts' },
  spats: { slug: 'spats', noun: 'Spats', plural: 'Spats & Leggings' },
  belt: { slug: 'belts', noun: 'BJJ Belt', plural: 'BJJ Belts' },
};

const deaccent = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l').replace(/Ł/g, 'L');
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ---------- brands ----------
const BRANDS = {
  Tatami: ['tatami fightwear ltd.', 'tatami fightwear', 'tatami'],
  Progress: ['progress jiu jitsu', 'progress jj', 'progress bjj', 'progress'],
  Fumetsu: ['fumetsu'],
  Kingz: ['kingz kimonos', 'kingz'],
  Fuji: ['fuji sports', 'fuji gis', 'fuji'],
  Hyperfly: ['hyperfly'],
  'Gold BJJ': ['gold bjj'],
  'Elite Sports': ['elite sports'],
  XMartial: ['xmartial'],
  Sanabul: ['sanabul'],
  Venum: ['brand_venum', 'venum europe', 'venum united kingdom', 'ufc venum', 'venum'],
  Hayabusa: ['hayabusa fight', 'hayabusa'],
  Origin: ['origin usa', 'origin'],
  Shoyoroll: ['shoyoroll'],
  'Albino & Preto': ['albino & preto', 'albino and preto', 'a&p'],
  '93brand': ['93brand', '93 brand'],
  CTRL: ['ctrl industries', 'ctrl'],
  Fluory: ['fluory sportswear', 'fluory bjj', 'fluory'],
  Phalanx: ['phalanx formations', 'phalanx'],
  'Future Kimonos': ['future kimonos', 'earn the glory', 'f u t u r e'],
  Engage: ['engage®', 'engage'],
  Scramble: ['scramble'],
  Manto: ['manto'],
  Maeda: ['maeda'],
  Loyal: ['loyal kimonos', 'loyal'],
  'Choke Republic': ['choke republic'],
  Adidas: ['adidas fitness', 'adidas'],
  Fairtex: ['fairtex'],
  'Moya Brand': ['moya brand', 'moya'],
  'Roll Supreme': ['roll supreme'],
  'Pride Or Die': ['pride or die', 'prideordie'],
  'Wicked One': ['wicked one', 'wicked1'],
  'Phantom Athletics': ['phantom athletics', 'phantom'],
  'Fuji Mae': ['fuji mae', 'fujimae'],
  Bytomic: ['bytomic'],
  Ronin: ['ronin brand', 'ronin'],
  Raven: ['raven fightwear', 'raven'],
  'Inverted Gear': ['inverted gear'],
  Aesthetic: ['fight aesthetic', 'aesthetic'],
  Braus: ['braus fight aus', 'braus fight', 'bf aus adcc', 'braus'],
  Atama: ['atama'],
  Hooks: ['hooks brand', 'hooks'],
  VHTS: ['vhts'],
  Koral: ['koral kimonos', 'koral'],
  Keiko: ['keiko raca', 'keiko'],
  'Bull Terrier': ['bull terrier'],
  Storm: ['storm kimonos', 'storm'],
  Meerkatsu: ['meerkatsu'],
  'Ground Game': ['ground game', 'groundgame'],
  Valor: ['valor fightwear', 'valor'],
  Mizuno: ['mizunoo', 'mizuno'],
  'Under Armour': ['under armour'],
  Yokkao: ['yokkao'],
  'Top Ten': ['top ten'],
  Leone: ['leone 1947', 'leone'],
  Elion: ['elion'],
  RVCA: ['rvca'],
  Nogi: ['nogi industries', 'nogi'],
  Gameness: ['gameness'],
  Vulkan: ['vulkan international inc', 'vulkan'],
  Adapt: ['adapt jiu-jitsu', 'adapt'],
  'Fight Art': ['fight art'],
  '8 Weapons': ['8 weapons'],
  Nakama: ['nakama'],
  Tapout: ['tapout'],
  'Bad Boy': ['bad boy'],
  Everlast: ['everlast'],
  Hayashi: ['hayashi'],
  'Metal Boxe': ['metal boxe'],
  'RDX Sports': ['rdx sports', 'rdx'],
  Budovideos: ['budovideos', 'budo videos'],
  Century: ['century martial arts', 'century us retail', 'century'],
  Okami: ['okami fightwear', 'okami'],
  Morgan: ['morgan sports brand', 'morgan sports', 'morgan'],
  Grips: ['grips athletics', 'grips athletic', 'grips'],
};
const ALIAS_TO_BRAND = new Map();
for (const [brand, aliases] of Object.entries(BRANDS)) for (const a of aliases) ALIAS_TO_BRAND.set(a, brand);
const SKIP_VENDORS = /^(\*unassigned\*|preowned|japanpreowned|vendor-unknown)$/i;

function brandOf(store, raw) {
  if (store.type === 'brand') return store.brand;
  const v = String(raw.vendor || '').replace(/^brand_/i, '').trim();
  if (!v || SKIP_VENDORS.test(v)) return null;
  return ALIAS_TO_BRAND.get(v.toLowerCase()) || v;
}
function stripBrand(title, brand) {
  const aliases = [...(BRANDS[brand] || [brand.toLowerCase()])].sort((a, b) => b.length - a.length);
  let t = title;
  for (const a of aliases) {
    t = t.replace(new RegExp(`(^|\\s)by\\s+${esc(a)}(?=$|[\\s),:-])`, 'ig'), ' ');
    t = t.replace(new RegExp(`(^|[\\s(|])${esc(a)}(?=$|[\\s),:'|-])('s)?`, 'ig'), '$1');
  }
  return t;
}

// ---------- colours ----------
const COLOR_DEFS = [
  ['camo', /^(camo|camouflage)$/],
  // English and French, then Spanish, German, Italian, Norwegian and Polish (accents already removed)
  ['unbleached', /^(unbleached|ecru|cream|creme|natural|naturel|bone|offwhite|off-white|ivory|sand|sable|beige|oatmeal|apricot|raw|vanilla|crudo|natur|naturale)$/],
  ['white', /^(white|blanc|blanche|whiteout|blanco|blanca|weiss|weiß|bianco|bianca|hvit|hvitt|hvite|bialy|biala|biale|bialo|branco|branca)$/],
  ['black', /^(black|noir|noire|blackout|onyx|blk|negro|negra|schwarz|nero|nera|svart|sort|czarny|czarna|czarne|czarno|preto|preta)$/],
  ['navy', /^(navy|marine|midnight|marino|dunkelblau|granatowy|granatowa|granatowe)$/],
  ['blue', /^(blue|bleu|bleue|royal|cobalt|azul|teal|aqua|turquoise|cyan|sky|ice|babyblue|darkblue|blau|blu|azzurro|bla|niebieski|niebieska|niebieskie|niebiesko)$/],
  ['grey', /^(grey|gray|gris|grise|charcoal|graphite|slate|silver|argent|ash|steel|anthracite|concrete|cannon|smoke|stone|grau|grigio|gra|szary|szara|szare|szaro|cinza|srebrny|srebrna|srebrne)$/],
  ['green', /^(green|vert|verte|olive|khaki|kaki|military|army|forest|sage|mint|emerald|jade|lime|moss|verde|gruen|grün|grun|oliv|grønn|gronn|zielony|zielona|zielone|oliwkowy|oliwkowa|oliwkowe|militar|bosque)$/],
  ['red', /^(red|rouge|burgundy|maroon|bordeaux|crimson|wine|scarlet|cherry|rojo|roja|rot|rosso|rossa|rød|czerwony|czerwona|czerwone|czerwono|vermelho|vermelha)$/],
  ['pink', /^(pink|rose|fuchsia|magenta|coral|guava|peach|salmon|rosa|rozowy|rozowa|rozowe)$/],
  ['purple', /^(purple|violet|violette|lavender|lilac|plum|mauve|morado|morada|lila|viola|lilla|fioletowy|fioletowa|fioletowe|purpurowy|purpurowa|purpurowe|roxo|roxa)$/],
  ['yellow', /^(yellow|jaune|gold|or|dore|mustard|lemon|amarillo|gelb|giallo|gul|zolty|zolta|zolte|zolto|amarelo|amarela)$/],
  ['orange', /^(orange|rust|copper|mandarine|naranja|arancione|pomaranczowy|pomaranczowa|pomaranczowe)$/],
  ['brown', /^(brown|marron|tan|mocha|coffee|chocolate|camel|bronze|sandstone|braun|marrone|brun|brazowy|brazowa|brazowe|marrom)$/],
];
const COLOR_MODIFIER = /^(light|dark|deep|bright|neon|fluo|pastel|heather|matte|clair|fonce|all|triple|and|et|with|on)$/;
// Unambiguous colour words that may be dropped from anywhere in a model name.
const CORE_COLOR = /^(white|black|blue|navy|grey|gray|red|green|pink|purple|yellow|orange|brown|khaki|olive|burgundy|blanc|blanche|noir|noire|bleu|bleue|gris|grise|rouge|vert|verte|jaune|marron|blanco|blanca|negro|negra|azul|morado|weiss|schwarz|blau|grau|bianco|nero|hvit|svart|bialy|biala|biale|czarny|czarna|czarne|niebieski|niebieska|niebieskie|szary|szara|szare|granatowy|granatowa|granatowe)$/;
const NOT_A_COLOR_SEGMENT = /\b(label|weave|series|edition|collection|fit|pack|size|weapons)\b/i;
export const COLOR_ORDER = ['white', 'unbleached', 'blue', 'navy', 'black', 'grey', 'green', 'red', 'pink', 'purple', 'yellow', 'orange', 'brown', 'camo'];

const colorWords = (phrase) => deaccent(phrase).toLowerCase().split(/[\s/,&+|-]+/).filter(Boolean);
function baseColor(word) {
  for (const [name, re] of COLOR_DEFS) if (re.test(word)) return name;
  return null;
}
/** Strict: every word is a colour or a modifier, and at least one is a colour. */
function parseColorPhrase(phrase) {
  const words = colorWords(phrase);
  if (!words.length || words.length > 6) return null;
  const found = [];
  for (const w of words) {
    const c = baseColor(w);
    if (c) found.push(c);
    else if (!COLOR_MODIFIER.test(w)) return null;
  }
  return found.length ? [...new Set(found)] : null;
}
/** Loose: a short trailing " - xxx" segment that contains at least one colour word. */
function parseColorSegment(phrase) {
  if (/\d/.test(phrase) || NOT_A_COLOR_SEGMENT.test(phrase)) return null;
  const words = colorWords(phrase);
  if (!words.length || words.length > 4) return null;
  const found = words.map(baseColor).filter(Boolean);
  return found.length ? [...new Set(found)] : null;
}
/** Pick colour words out of an option value such as "Black- ETA JAN/FEB 2027". */
function looseColors(phrase) {
  const out = [];
  for (const w of colorWords(String(phrase).replace(/\(.*?\)/g, ' ').split(/ - |- /)[0])) {
    const c = baseColor(w);
    if (c) out.push(c);
  }
  return [...new Set(out)];
}

// ---------- classification ----------
const FOREIGN_ACCESSORY = /\b(n[øo]kkelring\w*|breloczek|portachiavi|llavero|porte[- ]?cles?|schlusselanhanger|distintivo|patcher|naszywk\w*|papera|budo editions|copri|bolsa|borsa|veske|tasche|mini (kimono|judogi))\b/;
// "with a white belt" in the store languages: a belt that comes with a gi, not a belt for sale.
const BELT_BUNDLE = /(\bwith|\bw\/|\+|\bincl\.?|\binkl\.?|\bincluding|\bmed|\bcon|\bavec|\bmit|\bz|\bwithout|\bsans|\bsin|\buten)\s+(\S+\s+){0,3}(belts?|ceintures?|cintur[oó]n|belte|g[uü]rtel|pas)\b.*$|\b(belts?|ceintures?|cintur[oó]n|belte|g[uü]rtel)\s+(\S+\s+){0,2}(incluid[oa]|included|inclus[e]?|offerte?|gratuite?|inklusive|inkl\.?)(?=\s|$|\W).*$|(\bz\s+)?(\S+\s+)?\bpas(em)?\s+w\s+komplecie\b.*$/i;
const SKIP_TITLE = /\b(camp|immersion|seminar|wholesale|mystery|gift ?card|bundle|starter|kit|pack|patch(es)?|sticker|book|dvd|poster|key ?chain|magnet|startpakke|deposit|custom(izable|ised|ized)?|sample|test product|insurance|shipping protection|route package)\b/i;
const NOT_APPAREL = /\b(suction|mini gi|bag|backpack|duffel|hoodie|hoody|sweatshirt|crewneck|tee|t-shirt|tshirt|jacket|parka|coat|hat|cap|beanie|sock|socks|towel|wash|soap|tape|mug|bottle|dummy|mat|mats|flag|print|shoes?|slides?|sandal|wallet|robe|poncho|veste|sac|casquette|sweat|doudoune|tag|luggage|ornament|plush|toy|pin|lanyard|necklace|freshener|opener|hanger|detergent|spray)\b/i;

// Outerwear that names a gi ("Venum Attack Urban Gi Down Vest", "Gi Down Jacket"): not a gi, and no category fits it,
// so it leaves the catalogue. Checked on the product title only (descriptions often say "gi jacket" for the top), and
// only for products that would otherwise be gis (the gi branch of classify): rash guards like "Fall Down" or a
// "Compression vest" are classified before and never reach it. "down" counts only as "down vest/jacket/coat".
export const GI_OUTERWEAR = /\b(vest|gilet|puffer|parka|anorak|windbreaker|doudoune|down (vest|jacket|coat)|jacket|hoodie|hoody|coat)\b/;
export const isGiOuterwear = (title) => GI_OUTERWEAR.test(deaccent(title).toLowerCase());

// Colour names as shown to visitors. Only ALL-CAPS store labels are rewritten: Combat Arena's
// "BLACK-GREY-COPPER-109" -> "Black / Grey / Copper", "DEEP-BLACK-DESERT-SAND-617" -> "Deep Black / Desert Sand",
// Fluory's "GREY+WHITE" -> "Grey / White". Labels already written in mixed case are kept as the store wrote them.
const COLOR_MODIFIERS = new Set(['deep', 'neon', 'light', 'dark', 'fury', 'desert', 'royal', 'military', 'army', 'matte', 'pale', 'hot', 'baby', 'sky', 'bright', 'electric', 'burnt', 'olive', 'ice', 'midnight']);
export function cleanColorLabel(raw) {
  const s = String(raw).split(/ ?- ?ETA| ?\(/i)[0].trim();
  if (s !== s.toUpperCase() || !/[A-Z]/.test(s)) return s;
  const noCode = s.replace(/(?<=[A-Z])[-_ ]?\d{2,4}$/, '').trim(); // colour code at the end: "BLACK-001"
  const parts = noCode.split(/\s*[/+&,]\s*/).flatMap((part) => {
    if (!part.includes('-')) return [part];
    // hyphens separate colours, except after a modifier: "DEEP-BLACK" is one colour
    const groups = [];
    let cur = [];
    for (const t of part.split('-').filter(Boolean)) {
      cur.push(t);
      if (!COLOR_MODIFIERS.has(t.toLowerCase())) { groups.push(cur.join(' ')); cur = []; }
    }
    if (cur.length) groups.push(cur.join(' '));
    return groups;
  });
  // short words that are not colours stay in capitals ("USA")
  const word = (w) => (w.length <= 3 && !/^(red|tan)$/i.test(w) ? w : w[0] + w.slice(1).toLowerCase());
  const nice = parts.map((p) => p.trim().split(/\s+/).map(word).join(' ')).filter(Boolean);
  return [...new Set(nice)].join(' / ') || s;
}

function classify(store, raw) {
  const title = raw.title || '';
  const tl = deaccent(title).toLowerCase().replace(/’/g, "'");
  const ty = deaccent(String(raw.type || '').replace(/^product-type_/i, '')).toLowerCase();
  const both = `${tl} | ${ty}`;
  const noSleeve = `${tl.replace(/short[- ]?sleeves?|short fit|long fit|manches courtes/g, ' ')} | ${ty}`;
  if (SKIP_TITLE.test(title) || /bundle|gift|wholesale|team gear|parent|service|digital|dvd|book|on demand|magazine/.test(ty)) return null;
  if (/\b(gloves?|gants|mitts?|pads?|shin ?guards?|mouth ?guards?|groin ?guards?|head ?guards?|headgear|wraps?|bandages?|protege|casque)\b/.test(both)) return null;
  // accessories in the store languages (key rings, badges, patches, bags, books, toys) that mention a gi
  if (FOREIGN_ACCESSORY.test(tl)) return null;
  if (/\b(judo|karate|taekwondo|kung ?fu|aikido|ninja|kendo|hapkido|sambo|krav|ijf|wkf|yoseikan)\b/.test(both)) return null;

  const rashTitle = /rash ?guards?|rashguards?|rashie/.test(tl);
  const rashType = /rash ?guards?|rashguards?|compression (t-?shirts?|tops?|tshirts?)|t-shirts? de compression/.test(ty) || /compression (t-?shirts?|tops?)|haut de compression/.test(tl);
  if (rashTitle || rashType) {
    if (/\b(hoodie|jacket|bag|bra|bandages?|polo)\b/.test(tl)) return null;
    if (!rashTitle && /sleeveless|sans manches|tank|debardeur|t-shirt de sport|muay|boxe\b/.test(tl)) return null;
    return 'rashguard';
  }
  const spatsLike = /\bspats?\b|compression (pants?|tights?)|pantalons? de compression|grappling tights?|\btights?\b/.test(both) || (/\bleggings?\b/.test(both) && (store.bjjFocused || /spats|grappling|bjj|jiu|no[- ]?gi/.test(both)));
  if (spatsLike && !/\bshorts?\b/.test(tl)) {
    if (/jogger|woven|straight|sweatpants|track|cargo|jogging|chino|denim/.test(tl)) return null;
    return 'spats';
  }
  if (/\bshorts?\b|\bfightshorts?\b/.test(noSleeve) && !/\b(t-?shirts?|tee|tank|polo|hoodie|jacket)\b/.test(tl)) {
    if (/muay ?thai|muaythai|boxing|boxe\b|kick ?boxing|trunks?|jogging|sweat|swim|cargo|chino|denim|casual|training|lifestyle|basketball|running|gym short|lounge|fleece|hoochie|cotton|walk|golf|bermuda|wrestling|lutte|entrainement/.test(both)) return null;
    if (/\b(gi|kimono) (pants|trousers)\b/.test(tl)) return null;
    if (store.bjjFocused || /grappling|fight|mma|bjj|jiu|no[- ]?gi|hybrid|vale tudo|gladiator|compression|combat|spats/.test(both)) return 'shorts';
    return null;
  }
  const beltText = tl
    .replace(/\([^)]*(free|with|incl|offerte|incluse|gratuite)[^)]*\)/g, ' ')
    .replace(/ceinture \w+ (offerte|incluse|gratuite)/g, ' ')
    .replace(/(with|\+|w\/|free|includes?) (a )?(free )?(white )?belt/g, ' ')
    .replace(BELT_BUNDLE, ' ');
  const beltish = /\bbelts?\b|\bceintures?\b|\bcintur[oó]n(es)?\b|\bg[uü]rtel\b|\bbelte\b/.test(beltText);
  const giType = /(bjj|jiu.?jitsu|jjb).*(gis?|kimonos?)|^kimonos?$|^gis?$|^kimono \/ (adult|junior|collab)|competition approved|all around bjj|shokunin gi|baseline|suparaito/.test(ty);
  const giTitle = /\b(gi|gis|kimono|kimonos|drakt)\b/.test(tl.replace(/no[- ]?gi|nogi|gi or no/g, ' '));
  // beltText has the "free belt included" phrases removed, so "Kimono X + Ceinture blanche" stays a gi,
  // while a real belt that names the gi ("BJJ Gi 2.0 Belt", "Gi / Kimono Gürtel") stays a belt.
  if ((giType || giTitle) && !beltish) {
    // traditional (Japanese) ju-jitsu uniforms, e.g. adidas J350JJ / J690JJ, are not BJJ gis
    if (/\bj\d{3}jj\b|ju[- ]?jitsu tradi|traditional ju[- ]?jitsu/.test(tl)) return null;
    if (NOT_APPAREL.test(title) || GI_OUTERWEAR.test(tl)) return null;
    if (/\b(pants?|trousers?|pantalon|spodnie|jacket only|top only|only|material|fabric|drawstring|strings?|lapel|skirt)\b/.test(tl)) return null;
    if (!giTitle && !/(bjj|jiu.?jitsu|jjb|kimono|^gi)/.test(ty)) return null;
    return 'gi';
  }
  if (beltish) {
    if (/leather|lifting|weight|display|rack|holder|buckle|champion|duty|gun|dip|tool|money|webbing|bag|hoodie|tee|shirt|keychain|tape|protection|protege|replacement|pants belt|drawstring/.test(both)) return null;
    if (/bjj|jiu|jitsu|jjb|gi belt/.test(both) || (store.bjjFocused && /belt|cintur|gurtel|belte/.test(ty))) return 'belt';
  }
  return null;
}

function audienceOf(title, sizes) {
  const t = deaccent(title).toLowerCase().replace(/[’´`]/g, "'");
  const kid = /\b(kids?|kid's|child(ren)?('s)?|youth|junior|juniors|toddler|newborn|boys?|girls?|enfants?|infant|baby|ninos?|ninas?|infantil|kinder|bambin[oi]|barn|dzieci\w*)\b/.test(t);
  if (kid && /\b(adults?|voksne)\b/.test(t)) return 'men';
  if (kid) return 'kids';
  if (/\b(women|women's|womens|woman|ladies|lady|female|femme|femmes|wmns|mujer|damen|frauen|donna|dame|damer|damsk\w*)\b/.test(t)) return 'women';
  if (sizes.length && sizes.every((x) => /^(M0|K\d|C0|C\d|Y\d|Y0)/.test(x))) return 'kids';
  if (sizes.length && sizes.every((x) => /^[FW]\d/.test(x))) return 'women';
  return 'men';
}

// ---------- sizes ----------
const WORD_SIZES = [
  [/^(XXXX-?LARGE|4X-?LARGE|4XL|XXXXL)$/, '4XL'], [/^(XXX-?LARGE|3X-?LARGE|3XL|XXXL)$/, '3XL'],
  [/^(XX-?LARGE|2X-?LARGE|2XL|XXL)$/, 'XXL'], [/^(X-?LARGE|EXTRA LARGE|XL)$/, 'XL'],
  [/^(XX-?SMALL|2XS|XXS)$/, 'XXS'], [/^(X-?SMALL|EXTRA SMALL|XS)$/, 'XS'],
  [/^(SMALL|S)$/, 'S'], [/^(MEDIUM|M)$/, 'M'], [/^(LARGE|L)$/, 'L'],
];
export function normSize(v) {
  const s = String(v).trim().toUpperCase().replace(/\s*\(.*?\)\s*/g, '').replace(/\s+/g, ' ');
  for (const [re, out] of WORD_SIZES) if (re.test(s)) return out;
  return s.replace(/\s+/g, '');
}
const LETTER_TO_GI = { XS: 'A0', S: 'A1', M: 'A2', L: 'A3', XL: 'A4', XXL: 'A5' };
/** The filter bucket for a size: A1L -> A1, W2 -> F2, kids sizes -> Kids. */
export function sizeBucket(cat, s) {
  if (cat === 'gi' || cat === 'belt') {
    let m = s.match(/^A(0{1,2}|[0-6])(?!\d)/);
    if (m) return 'A' + (m[1].startsWith('0') ? '0' : m[1]);
    m = s.match(/^[FW](\d)/);
    if (m) return 'F' + m[1];
    if (/^(M0|M\d$|K\d|C0|C\d|Y\d|Y0|J\d)/.test(s)) return 'Kids';
    m = s.match(/^(0{1,2}|[0-6])(F|W|L|S|H|XL)?$/); // numeric sizing (0–6), e.g. Shoyoroll
    if (m) return 'A' + (m[1].startsWith('0') ? '0' : m[1]);
    m = s.match(/^(XS|S|M|L|XL|XXL)[FLTSH]?$/); // letter sizing, e.g. Albino & Preto
    if (m) return LETTER_TO_GI[m[1]];
    return null;
  }
  if (/^(XXS|XS|S|M|L|XL|XXL|3XL|4XL)$/.test(s)) return s;
  if (/^(Y|K|J)/.test(s) || /YOUTH|KID/.test(s)) return 'Kids';
  return null;
}

// ---------- model name ----------
const CATEGORY_WORDS = {
  gi: /\b(brazilian\s+)?(jiu[- ]?jitsu|jiujitsu|jujutsu|bjj|jjb)(\s+br[ée]silien)?\b|\bkimonos?\b|\bgis?\b|\bdrakt\b|\buniforms?\b|\bsuit\b/gi,
  rashguard: /\b(rash ?guards?|rashguards?|rashie|compression (t-?shirts?|tops?|tshirts?)|t-shirts? de compression|hauts? de compression)\b|\b(bjj|jiu[- ]?jitsu|jjb|grappling)\b/gi,
  shorts: /\b(fight|grappling|mma|bjj|jiu[- ]?jitsu|jjb|training|combat)?\s*\b(fight)?shorts?(\s+de\s+(mma|jjb|grappling|combat))?\b|\b(bjj|jiu[- ]?jitsu)\b/gi,
  spats: /\b(spats?|leggings?|compression (pants?|tights?)|pantalons? de compression|grappling tights?|tights?)\b|\b(bjj|jiu[- ]?jitsu|jjb|grappling)\b/gi,
  belt: /\b(bjj|jiu[- ]?jitsu|jjb|brazilian|br[ée]silien)\b|\bbelts?\b|\bceintures?\b|\bgi\b|\brank(ed)?\b/gi,
};
const AUDIENCE_WORDS = /\b(men's|mens|men|homme|hommes|women's|womens|women|woman|ladies|lady|female|femme|femmes|kids'|kids|kid's|children's|children|child|youth|junior|juniors|enfants?|adults'?|adult's|adult|adulte|unisex|boys?|girls?|hombre|mujer|ni[nñ]os?|ni[nñ]as?|infantil|herren|damen|kinder|frauen|uomo|donna|bambin[oi]|herre|dame|damer|barn|voksne|m[eę]sk(i|a|ie)|damskie|dzieci[eę]c[ya]|dla dzieci)(?![\w])/gi;
const NOISE = /\b(ibjjf|approved|compliant|legal|new & improved|new|limited edition|edition limit[ée]e|exclusivit[ée]|exclusive|free|sale|presale|pre-order|preorder|\d{4} model|model)\b/gi;
// Little words of each store language, dropped from model names so "Kimono de BJJ X" matches "X BJJ Gi".
const STOP = {
  fr: /(^|\s)(à|a|de|du|des|pour|la|le|les|en|avec)(?=\s|$)/gi,
  es: /(^|\s)(de|del|para|con|la|el|los|las|y|en)(?=\s|$)/gi,
  de: /(^|\s)(für|fur|mit|und|der|die|das|von)(?=\s|$)/gi,
  it: /(^|\s)(da|di|per|con|il|la|lo|e|in)(?=\s|$)/gi,
  no: /(^|\s)(for|med|og|til|i)(?=\s|$)/gi,
  pl: /(^|\s)(dla|z|i|na|do)(?=\s|$)/gi,
};
// Category words in the other store languages
const FOREIGN_CAT = /\b(g[uü]rtel|cintur[oó]n(es)?|cintura|belte|spodenki|pantalones cortos|pantaloncini|mallas|leggins|kampfsporthose|licras?)\b/gi;

function titleCase(s) {
  return s.toLowerCase().replace(/(^|[\s/-])([a-zà-ü])/g, (m, a, b) => a + b.toUpperCase())
    .replace(/\b(Ii|Iii|Iv|Vi|Vii|Viii|Ix|Bjj|Mma|Ufc|Usa|Xt|Ctrl)\b/g, (m) => m.toUpperCase());
}

function parseModel(cat, brand, title, lang) {
  let t = String(title).replace(/[’´`]/g, "'").replace(/[®™]/g, '');
  const letters = t.replace(/[^a-zA-Z]/g, '');
  if (letters.length > 3 && letters === letters.toUpperCase()) t = titleCase(t);
  t = t.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ');
  let colors = null;
  // 1) trailing " - Colour" segments (possibly several: " - Blanc - Ceinture Blanche Incluse")
  for (let i = 0; i < 3; i++) {
    const seg = t.split(/\s[-–—|]\s|\s[-–—]$/);
    if (seg.length < 2) break;
    const c = parseColorSegment(seg[seg.length - 1]);
    if (!c) break;
    if (!colors) colors = c;
    t = seg.slice(0, -1).join(' - ');
  }
  t = stripBrand(t, brand);
  t = t.replace(/\b\d{3}\s?(gsm|g\/m2?|g)\b/gi, ' ').replace(NOISE, ' ');
  // "with free white belt" is a bundle detail, not a different gi
  if (cat === 'gi') t = t.replace(/(\bwith|\bw\/|\+|\bincl\.?|\bincluding)\s+(a\s+)?(free\s+)?(white\s+)?belt\b|\b(free\s+)?(white\s+)?belt\s+(included|incl\.?)/gi, ' ').replace(BELT_BUNDLE, ' ');
  let sleeve = null;
  if (cat === 'rashguard') {
    // English, French, Polish ("z długim rękawem") and Norwegian ("langermet")
    if (/long[- ]?sleeves?|manches longues|\bl\/s\b|\bls\b|d[łl]ugi(m)? r[ęe]kaw|langermet/i.test(t)) sleeve = 'long';
    else if (/short[- ]?sleeves?|manches courtes|\bs\/s\b|\bss\b|kr[óo]tki(m)? r[ęe]kaw|kortermet/i.test(t)) sleeve = 'short';
    t = t.replace(/\b(long|short)[- ]?sleeves?d?\b|\bmanches (longues|courtes)\b|\b[ls]\/s\b|\b(ls|ss)\b|(\bz\s+)?(d[łl]ugi|kr[óo]tki)m?\s+r[ęe]kaw(em)?|\b(langermet|kortermet)\b/gi, ' ');
  }
  t = t.replace(AUDIENCE_WORDS, ' ').replace(CATEGORY_WORDS[cat], ' ');
  if (lang && STOP[lang]) t = t.replace(FOREIGN_CAT, ' ').replace(STOP[lang], ' ').replace(STOP[lang], ' ');
  // a dash glued to the end of a word ("Classic 3.0- Verde Militar") is punctuation, not part of the model
  let words = t.replace(/[,:;]+/g, ' ').split(/\s+/).map((w) => w.replace(/(\S)[–—-]+$/, '$1')).filter((w) => w && !/^['"&+|–—-]+$/.test(w));
  // Spats are compression by nature. For shorts, "compression" / "vale tudo" marks a different item than the fight shorts
  // of the same name, so it stays in the name (and both spellings become one word in the key, below).
  if (cat === 'spats') words = words.filter((w) => !/^compression$/i.test(w));
  if (cat === 'belt') {
    // a belt's rank colour is never part of the model name ("Gold Label" stays)
    const RANK = /^(white|blue|purple|brown|black|grey|gray|yellow|orange|green|red|coral|blanc|blanche|bleu|bleue|violet|violette|marron|noir|noire|gris|grise|jaune|vert|verte|rouge)$/;
    const found = [];
    words = words.filter((w) => {
      const parts = deaccent(w).toLowerCase().split('/').filter(Boolean);
      const isColor = parts.length && parts.every((p) => RANK.test(p));
      if (isColor) found.push(...parts.map(baseColor));
      return !isColor;
    });
    if (found.length && !colors) colors = [...new Set(found)];
  } else {
    // 2) trailing colour words left at the end of the name
    const tail = [];
    while (words.length > 1) {
      const parts = deaccent(words[words.length - 1]).toLowerCase().split('/').filter(Boolean);
      const isColor = parts.length && parts.every((p) => baseColor(p) || COLOR_MODIFIER.test(p));
      if (!isColor) break;
      tail.unshift(words.pop());
    }
    if (tail.length) {
      const c = parseColorPhrase(tail.join(' '));
      if (c) { if (!colors) colors = c; } else words.push(...tail);
    }
    // 3) plain colour words elsewhere in the name ("Black All Around", "UFC Zenith Black Fight Night"):
    // stores put the colour in different places, and the colour belongs to the listing, not to the model.
    // Kept when the word names an edition ("Black Label", "Black Belt Edition").
    const found = [];
    words = words.filter((w, i) => {
      if (words.length - found.length <= 1) return true;
      const lw = deaccent(w).toLowerCase();
      const next = deaccent(words[i + 1] || '').toLowerCase();
      if (!CORE_COLOR.test(lw) || /^(label|edition|batch|series|belt|line|out|ops)$/.test(next)) return true;
      found.push(baseColor(lw));
      return false;
    });
    if (found.length && !colors) colors = [...new Set(found.filter(Boolean))];
  }
  let model = words.join(' ').replace(/\s+/g, ' ').trim();
  model = model.replace(/^(x|w\/)\s+/i, '').replace(/\s+(x|w\/|by)$/i, '').replace(/^-+|-+$/g, '').trim();
  // word order differs between stores ("Icon Dual Layer" / "Dual Layer Icon"): the key is the sorted set of words
  let keyText = deaccent(model).toLowerCase();
  if (cat === 'shorts') keyText = keyText.replace(/\bvale[- ]?tudo\b|\bcompression\b/g, ' compression ');
  const key = [...new Set(keyText.replace(/&/g, ' and ').replace(/[^a-z0-9.]+/g, ' ').replace(/\bv\s(\d)\b/g, 'v$1').replace(/\branked\b/g, 'rank').trim().split(' '))]
    .filter((w) => w && !/^(x|the|and|of)$/.test(w)).sort().join(' ');
  return { model, key, colors, sleeve };
}

// ---------- attributes ----------
function giAttrs(raw) {
  const title = raw.title.toLowerCase();
  const text = `${raw.title} ${raw.text} ${(raw.tags || []).join(' ')}`.toLowerCase();
  const a = {};
  const g = text.match(/\b([2-9]\d0)\s?(gsm|g\/m|gr\b|grams?)/);
  if (g) a.gsm = Number(g[1]);
  for (const w of ['pearl', 'gold', 'ripstop', 'crystal', 'honeycomb', 'hemp']) {
    if (new RegExp(`${w}[- ]?weave|${w} (cotton|fabric|jacket)`).test(text) || (w === 'ripstop' && /rip[- ]?stop/.test(text)) || (w === 'hemp' && /\bhemp\b/.test(title))) { a.weave = w; break; }
  }
  if (/ibjjf[- ]?(approved|legal|compliant|ready|regulation|standard|competition)|(approved|legal|compliant|conforms?|meets?)[^.]{0,40}ibjjf|competition approved|homologu[ée] ibjjf/.test(text)) a.ibjjf = true;
  if (/\b(ultra ?light|ultralight|light ?weight|lightweight|lite|lyte|featherweight|feather|léger|aero)\b/.test(title) || (a.gsm && a.gsm <= 375)) a.light = true;
  return a;
}

// ---------- main ----------
export const slugify = (s) => deaccent(String(s).toLowerCase()).replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

// Lowest believable price per category, in USD (kids gis on clearance start around $20, kids belts around $1).
const MIN_USD = { gi: 15, rashguard: 5, shorts: 5, spats: 5, belt: 1 };

export function buildCatalog(stores, rawByStore, rates) {
  const toUSD = (amount, currency) => amount / (rates[currency] || 1);
  const groups = new Map();
  const stats = {};

  for (const store of stores) {
    const raw = rawByStore[store.id];
    if (!raw) continue;
    let kept = 0;
    // skipHandles (stores.json): a regular expression on the product handle. Just Jits and Hooks list "-usa" copies of
    // their products that only open for US visitors (404 elsewhere), so their links would be dead for most readers.
    const skipHandle = store.skipHandles ? new RegExp(store.skipHandles) : null;
    for (const p of raw.products) {
      if (skipHandle && skipHandle.test(p.handle || '')) continue;
      if (store.excludeTypes && store.excludeTypes.some((t) => String(p.type || '').toLowerCase() === t.toLowerCase())) continue;
      const cat = classify(store, p);
      if (!cat) continue;
      const brand = brandOf(store, p);
      if (!brand) continue;

      // options: which one is size, which one is colour
      const optNames = p.options.map((o) => String(o.name || '').toLowerCase());
      const sizeIdx = optNames.findIndex((n) => /size|taille|talla/.test(n) && !/belt|rash|short/.test(n));
      const colorIdx = optNames.findIndex((n) => /colou?r|couleur/.test(n));
      const variants = p.variants.map((v) => {
        const o = [v.o1, v.o2, v.o3];
        return {
          id: v.id || null,
          size: sizeIdx >= 0 && o[sizeIdx] ? normSize(o[sizeIdx]) : null,
          colorRaw: colorIdx >= 0 ? o[colorIdx] : null,
          price: Number(v.price), compare: Number(v.compare) || 0, available: !!v.available,
        };
      }).filter((v) => v.price > 0);
      if (!variants.length) continue;

      const parsed = parseModel(cat, brand, p.title, store.lang);
      if (!parsed.key && cat !== 'belt') continue;
      const allSizes = [...new Set(variants.map((v) => v.size).filter(Boolean))];
      const audience = audienceOf(p.title, allSizes);

      // one listing per colour when the store keeps colours as variants
      const byColor = new Map();
      for (const v of variants) {
        const k = v.colorRaw || '';
        if (!byColor.has(k)) byColor.set(k, []);
        byColor.get(k).push(v);
      }
      for (const [colorRaw, vs] of byColor) {
        const live = vs.filter((v) => v.available);
        const pool = live.length ? live : vs;
        const cheapest = pool.reduce((a, b) => (b.price < a.price ? b : a));
        let colors = colorRaw ? looseColors(colorRaw) : [];
        if (!colors.length && parsed.colors) colors = parsed.colors;
        const baseUrl = `https://${store.domain}/products/${p.handle}`;
        const svMap = new Map();
        for (const v of live) {
          const sz = v.size || '';
          const bk = sz ? (sizeBucket(cat, sz) || sz) : '';
          const vUsd = Math.round(toUSD(v.price, store.currency) * 100) / 100;
          const vCmp = v.compare > v.price ? v.compare : 0;
          const vUrl = v.id ? `${baseUrl}?variant=${v.id}` : baseUrl;
          const key = `${bk}|${sz}`;
          const prev = svMap.get(key);
          if (!prev || v.price < prev[2]) svMap.set(key, [bk, sz, v.price, vUsd, vCmp, vUrl]);
        }
        const listing = {
          store: store.id,
          url: cheapest.id ? `${baseUrl}?variant=${cheapest.id}` : baseUrl,
          title: p.title.trim(),
          colorLabel: colorRaw ? cleanColorLabel(colorRaw) : (colors.length ? colors.map((c) => c[0].toUpperCase() + c.slice(1)).join(' / ') : ''),
          colors,
          price: cheapest.price,
          compare: cheapest.compare > cheapest.price ? cheapest.compare : 0,
          currency: store.currency,
          usd: Math.round(toUSD(cheapest.price, store.currency) * 100) / 100,
          inStock: live.length > 0,
          sizes: [...new Set(live.map((v) => v.size).filter(Boolean))],
          sv: [...svMap.values()],
          image: p.images[0] || '',
        };
        // Safety net: below these prices a "gi" or a "rash guard" is an accessory or a data error, not the real item.
        if (listing.usd < MIN_USD[cat]) continue;
        const gkey = [brand.toLowerCase(), cat, audience, parsed.sleeve || '', parsed.key].join('|');
        if (!groups.has(gkey)) groups.set(gkey, { cat, brand, audience, sleeve: parsed.sleeve, listings: [], raws: [] });
        const g = groups.get(gkey);
        g.listings.push(listing);
        g.raws.push({ store, p });
        kept++;
      }
    }
    stats[store.id] = kept;
  }

  // A rash guard listed without its sleeve length joins the same model when only one sleeve length exists for it.
  const sleeveSiblings = new Map();
  for (const k of groups.keys()) {
    const parts = k.split('|');
    parts[3] = '';
    const base = parts.join('|');
    if (!sleeveSiblings.has(base)) sleeveSiblings.set(base, []);
    sleeveSiblings.get(base).push(k);
  }
  for (const keys of sleeveSiblings.values()) {
    if (keys.length !== 2) continue;
    const [ka, kb] = keys;
    const [a, b] = [groups.get(ka), groups.get(kb)];
    if (!!a.sleeve === !!b.sleeve) continue;
    const [none, kNone, other] = a.sleeve ? [b, kb, a] : [a, ka, b];
    other.listings.push(...none.listings);
    other.raws.push(...none.raws);
    groups.delete(kNone);
  }

  const products = [];
  const usedSlugs = new Set();
  for (const g of groups.values()) {
    const live = g.listings.filter((l) => l.inStock);
    if (!live.length) continue; // nothing to buy anywhere right now
    const best = live.reduce((a, b) => (b.usd < a.usd ? b : a));
    const noun = CATEGORIES[g.cat].noun;
    const aud = g.audience === 'women' ? "Women's " : g.audience === 'kids' ? 'Kids ' : '';
    const sleeve = g.sleeve === 'long' ? 'Long Sleeve ' : g.sleeve === 'short' ? 'Short Sleeve ' : '';
    // prefer the model wording from the brand's own store, then any English-language store
    const english = (r) => !r.store.lang || r.store.lang === 'en';
    const pref = g.raws.find((r) => r.store.type === 'brand' && english(r)) || g.raws.find(english) || g.raws[0];
    const model = parseModel(g.cat, g.brand, pref.p.title, pref.store.lang).model;
    const title = `${g.brand} ${model} ${aud}${sleeve}${noun}`.replace(/\s+/g, ' ').trim();
    const baseSlug = slugify(title);
    let slug = baseSlug;
    for (let i = 2; usedSlugs.has(slug); i++) slug = `${baseSlug}-${i}`;
    usedSlugs.add(slug);

    const attrs = {};
    if (g.cat === 'gi') for (const r of [pref, ...g.raws]) { const a = giAttrs(r.p); for (const k of Object.keys(a)) if (attrs[k] === undefined) attrs[k] = a[k]; }
    if (g.sleeve) attrs.sleeve = g.sleeve;
    const allTitles = g.raws.map((r) => r.p.title).join(' ').toLowerCase();
    if (g.cat === 'rashguard' && /ranked|ibjjf/.test(allTitles)) attrs.ibjjf = true;
    if (g.cat === 'shorts') attrs.style = /compression|vale tudo|spats/.test(allTitles) ? 'compression' : /hybrid|2-in-1|2 in 1|lined/.test(allTitles) ? 'hybrid' : 'standard';

    const colors = [...new Set(live.flatMap((l) => l.colors))].sort((a, b) => COLOR_ORDER.indexOf(a) - COLOR_ORDER.indexOf(b));
    const sizes = [...new Set(live.flatMap((l) => l.sizes))];
    const buckets = [...new Set(sizes.map((s) => sizeBucket(g.cat, s)).filter(Boolean))];
    const discount = best.compare > 0 ? Math.round((1 - best.price / best.compare) * 100) : 0;
    const img = (g.listings.find((l) => l.store === best.store && l.inStock && l.image) || g.listings.find((l) => l.image) || {}).image || '';

    products.push({
      slug, cat: g.cat, brand: g.brand, model, title, audience: g.audience, attrs,
      colors, sizes, buckets, stores: [...new Set(live.map((l) => l.store))],
      minUsd: best.usd, maxUsd: live.reduce((m, l) => Math.max(m, l.usd), 0),
      bestStore: best.store, bestPrice: best.price, bestCurrency: best.currency, bestCompare: best.compare, discount,
      image: img,
      listings: g.listings.sort((a, b) => Number(b.inStock) - Number(a.inStock) || a.usd - b.usd),
    });
  }
  products.sort((a, b) => a.cat.localeCompare(b.cat) || a.brand.localeCompare(b.brand) || a.title.localeCompare(b.title));
  return { products, stats };
}
