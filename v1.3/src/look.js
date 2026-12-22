// Animal look: a tiny genome that fits in 36 characters on the wire.
export const SPECIES = [ // tones: body, second colour, limbs and details
  { id: 'bobr', name: 'Bóbr', tones: [[0xdd9a5c, 0xf3cda2, 0x7a4a30]] },
  { id: 'borsuk', name: 'Borsuk', tones: [[0x9aa3bb, 0xfffcf6, 0x55525f]] },
  { id: 'lis', name: 'Lis', tones: [[0xff9142, 0xfffaf2, 0x6b4038]] },
  { id: 'zajac', name: 'Zając', tones: [[0xfff8ee, 0xffffff, 0xff8d9c]] },
  { id: 'kret', name: 'Kret', tones: [[0x8e95bb, 0xa9aeca, 0xffa6b4]] },
  { id: 'dzik', name: 'Dzik', tones: [[0xd68f72, 0xe6b894, 0xffaaa2]] },
  { id: 'zaba', name: 'Żaba', tones: [[0xd6ea5c, 0xf4f7c0, 0x9cc23a]] },
  { id: 'jez', name: 'Jeż', tones: [[0xb07c5e, 0xfff1dc, 0x5e4238]] },
];

export const PALETTE = [0xfff6ea, 0xf2d3a8, 0xd98b45, 0x8a5a3c, 0x4a3530, 0x33323f, 0x9a9aa8, 0xffffff, 0xf05a4a, 0xff8f3f, 0xffcf3f, 0xa5d34f, 0x4fae62, 0x5fd0c0, 0x5cb0f0, 0x4a62d8, 0x9a74e8, 0xe07ae0, 0xff8fbd, 0xffb9a8];

// opts: list of choices, slider: 0..20 (10 is neutral), color: 0 is natural, then PALETTE
export const PARTS = {
  species: { label: 'Zwierzak', opts: SPECIES.map((s) => s.name) },
  fat: { label: 'Grubość', slider: ['patyk', 'pączek'] }, tall: { label: 'Wzrost', slider: ['naleśnik', 'wieża'] },
  butt: { label: 'Pupa', slider: ['deska', 'dwa arbuzy'] }, belly: { label: 'Brzuch', slider: ['głodówka', 'po świętach'] },
  top: { label: 'Czubek', slider: ['gruszka', 'żarówka'] }, legs: { label: 'Nogi', slider: ['kluska', 'bocian'] },
  paws: { label: 'Łapy', slider: ['fasolki', 'łopaty'] }, feet: { label: 'Stopy', slider: ['rozmiar 20', 'rozmiar 60'] }, fur: { label: 'Kłaki', slider: ['golas', 'mop'] },
  colA: { label: 'Futro', color: true }, colB: { label: 'Drugi kolor', color: true }, colC: { label: 'Dodatki', color: true },
  pat: { label: 'Wzór', opts: ['Naturalny', 'Gładki', 'Brzuszek', 'Zebra', 'Krowa', 'Biedronka', 'Ombre', 'Tęcza', 'Arbuz', 'Panterka'] },
  eyes: { label: 'Oczy', opts: ['Koraliki', 'Zez', 'Rozjechane', 'Jedno', 'Śpioch', 'Wściekłe', 'Rzęsy', 'Zakochane', 'Pająk'] },
  eyeS: { label: 'Wielkość oczu', slider: ['kropki', 'talerze'] }, eyeX: { label: 'Rozstaw oczu', slider: ['blisko', 'daleko'] }, eyeY: { label: 'Wysokość oczu', slider: ['nisko', 'wysoko'] },
  nose: { label: 'Nos', opts: ['Swój', 'Brak', 'Klaun', 'Kinol', 'Marchewka', 'Ryjek', 'Pinokio', 'Guziczek'] }, noseS: { label: 'Wielkość nosa', slider: ['okruszek', 'kartofel'] },
  mouth: { label: 'Buzia', opts: ['Swoja', 'Bobrza', 'Wampir', 'Banan', 'Jęzor', 'Złoty ząb', 'Sztuczna szczęka', 'Smoczek'] },
  brow: { label: 'Brwi', opts: ['Brak', 'Zdziwione', 'Złe', 'Jednobrew', 'Krzaczory'] },
  ears: { label: 'Uszy', opts: ['Swoje', 'Brak', 'Misiowe', 'Lisie', 'Zajęcze', 'Słoniowe', 'Rogi', 'Czułki', 'Poroże'] }, earS: { label: 'Wielkość uszu', slider: ['uszka', 'radary'] },
  tail: { label: 'Ogon', opts: ['Swój', 'Brak', 'Bobrowy', 'Kita', 'Pompon', 'Sprężyna', 'Świński'] }, tailS: { label: 'Wielkość ogona', slider: ['ogonek', 'ogonisko'] },
  hair: { label: 'Fryzura', opts: ['Brak', 'Irokez', 'Afro', 'Na garnek', 'Palma', 'Kucyki', 'Wianek łysego', 'Plereza', 'Loki', 'Kok'] }, hairC: { label: 'Kolor włosów', color: true },
  beard: { label: 'Zarost', opts: ['Brak', 'Sumiaste', 'Wąsik', 'Broda drwala', 'Kozia bródka', 'Bokobrody'] },
  hat: { label: 'Na głowie', opts: ['Nic', 'Pompon', 'Słomkowy', 'Imprezowa', 'Kwiatek', 'Słuchawki', 'Wiaderko', 'Śmigło', 'Korona', 'Muchomor', 'Pachołek', 'Gumowa kaczka', 'Rolka papieru', 'Sombrero', 'Cylinder', 'Kask', 'Jajko sadzone', 'Durszlak'] },
  face: { label: 'Na oczach', opts: ['Nic', 'Ciemne', 'Okrągłe', 'Monokl', 'Gogle', 'Gwiazdy', 'Serca'] },
  neck: { label: 'Na szyi', opts: ['Nic', 'Szalik', 'Muszka', 'Krawat', 'Złoty łańcuch', 'Medal'] },
  suit: { label: 'Ubranie', opts: ['Goły', 'Gacie w serca', 'Pampers', 'Dres', 'Pasiak', 'Smoking', 'Ogrodniczki'] },
  body: { label: 'Dodatek', opts: ['Nic', 'Nerka', 'Koło ratunkowe', 'Tutu', 'Peleryna', 'Skrzydełka', 'Plecak'] },
  shoes: { label: 'Buty', opts: ['Boso', 'Skarpety i klapki', 'Kalosze', 'Kapcie', 'Płetwy', 'Glany'] }, wearC: { label: 'Kolor ciuchów', color: true },
  voice: { label: 'Głos', slider: ['bas', 'myszka'] },
};
export const KEYS = Object.keys(PARTS);
export const TABS = [
  { id: 'animal', label: 'Zwierzak', keys: ['species', 'presets', 'voice'] },
  { id: 'body', label: 'Figura', keys: ['fat', 'tall', 'belly', 'butt', 'top', 'legs', 'paws', 'feet', 'fur'] },
  { id: 'color', label: 'Kolory', keys: ['pat', 'colA', 'colB', 'colC'] },
  { id: 'face', label: 'Pysk', keys: ['eyes', 'eyeS', 'eyeX', 'eyeY', 'brow', 'nose', 'noseS', 'mouth'] },
  { id: 'hair', label: 'Kudły', keys: ['hair', 'beard', 'hairC', 'ears', 'earS', 'tail', 'tailS'] },
  { id: 'wear', label: 'Ciuchy', keys: ['hat', 'face', 'neck', 'suit', 'body', 'shoes', 'wearC'] },
];

export const PRESETS = [
  ['Janusz', { species: 5, fat: 13, belly: 20, legs: 8, beard: 1, hat: 2, suit: 1, body: 1, shoes: 1, eyeS: 8, voice: 3 }],
  ['Kulturysta', { species: 1, fat: 12, tall: 13, top: 20, belly: 2, butt: 4, legs: 6, paws: 19, feet: 6, suit: 4, brow: 2, voice: 0, wearC: 9 }],
  ['Baletnica', { species: 4, fat: 7, legs: 19, feet: 7, paws: 4, eyes: 6, eyeS: 16, body: 3, hair: 9, hairC: 5, wearC: 19, voice: 16 }],
  ['Rockmen', { species: 2, hair: 1, hairC: 18, face: 5, neck: 4, shoes: 5, mouth: 3, fur: 13, legs: 12 }],
  ['Bobas', { species: 6, fat: 12, tall: 8, eyeS: 18, mouth: 7, suit: 2, hair: 4, hairC: 3, paws: 5, feet: 5, legs: 3, voice: 20 }],
  ['Dresik', { species: 3, fat: 5, tall: 14, suit: 3, mouth: 5, neck: 4, brow: 3, shoes: 1, eyeX: 7, voice: 7 }],
  ['Kosmita', { species: 4, eyes: 3, eyeS: 17, ears: 7, earS: 15, nose: 1, colA: 12, colB: 13, colC: 17, pat: 6, legs: 17, fat: 6, top: 17, paws: 14, voice: 17 }],
  ['Mop', { species: 7, fur: 20, hair: 3, hairC: 3, eyes: 2, eyeS: 14, colA: 7, pat: 1, mouth: 4, legs: 4, butt: 15 }],
  ['Nurek', { species: 0, face: 4, body: 2, shoes: 4, hat: 11, feet: 14, belly: 14, mouth: 1 }],
  ['Pan Prezes', { species: 1, fat: 14, belly: 17, suit: 5, hair: 6, hairC: 7, beard: 2, face: 3, hat: 0, neck: 2, shoes: 5, voice: 4 }],
  ['Wiedźmak', { species: 6, eyes: 1, eyeS: 16, nose: 4, noseS: 17, hat: 9, body: 4, hair: 7, hairC: 13, legs: 14, fat: 7, colA: 17, voice: 13 }],
  ['Śniadanie', { species: 5, colA: 19, colB: 1, hat: 16, eyes: 4, butt: 20, belly: 15, legs: 2, tail: 6, tailS: 18, mouth: 4, voice: 9 }],
];

// The best bits have to be earned.
export const UNLOCKS = {
  'hat:8': { need: 'king', n: 20 }, 'hat:12': { need: 'buttons', n: 5 }, 'hat:13': { need: 'goals', n: 1 }, 'hat:15': { need: 'height', n: 8 }, 'hat:17': { need: 'swim', n: 1 },
  'neck:5': { need: 'king', n: 5 }, 'face:6': { need: 'dance', n: 1 }, 'body:5': { need: 'height', n: 12 }, 'body:6': { need: 'buttons', n: 10 }, 'pat:7': { need: 'buttons', n: 15 },
};
export const NEED_TEXT = {
  buttons: (n) => `Znajdź ${n} guzików`, dance: () => 'Zatańcz na parkiecie', swim: () => 'Popływaj w Narwi',
  height: (n) => `Skocz ${n} m na linie`, king: (n) => `Bądź królem wyspy ${n} s`, goals: () => 'Strzel gola',
};

export const optCount = (k) => PARTS[k].slider ? 21 : PARTS[k].color ? PALETTE.length + 1 : PARTS[k].opts.length;
export const neutral = (k) => PARTS[k].slider ? 10 : 0;
export const blank = (over = {}) => { const l = {}; for (const k of KEYS) l[k] = over[k] ?? neutral(k); return l; };
export const encode = (l) => KEYS.map((k) => (l[k] ?? neutral(k)).toString(36)).join('');
export function decode(s) {
  const l = {};
  KEYS.forEach((k, i) => { const v = parseInt(String(s || '')[i], 36); l[k] = v >= 0 && v < optCount(k) ? v : neutral(k); });
  return l;
}

const pick = (n) => Math.floor(Math.random() * n), some = (p, k) => Math.random() < p ? pick(optCount(k)) : neutral(k);
export function cuteLook() { return blank({ species: pick(8) }); }
// "Losuj": silly on purpose, but every joke gets room so the result still reads.
export function randomLook() {
  const l = blank({ species: pick(8), voice: pick(21) }), wild = () => Math.round(10 + (Math.random() < .5 ? -1 : 1) * (3 + Math.random() * 7));
  const morph = ['fat', 'tall', 'butt', 'belly', 'top', 'legs', 'paws', 'feet', 'fur', 'eyeS', 'eyeX', 'noseS', 'earS', 'tailS'].sort(() => Math.random() - .5); for (const k of morph.slice(0, 5)) l[k] = wild();
  if (Math.random() < .45) { l.colA = pick(21); l.colB = pick(21); l.colC = pick(21); l.hairC = pick(21); } l.pat = some(.35, 'pat'); l.wearC = some(.6, 'wearC');
  for (const [k, p] of [['eyes', .5], ['nose', .35], ['mouth', .5], ['brow', .35], ['ears', .3], ['tail', .3], ['beard', .3], ['suit', .5], ['body', .3], ['shoes', .5], ['neck', .3], ['face', .25]]) l[k] = some(p, k);
  if (Math.random() < .5) l.hat = some(1, 'hat'); else l.hair = some(.8, 'hair'); return l;
}

const N1 = ['Puchaty', 'Gruby', 'Senny', 'Dziki', 'Lepki', 'Szalony', 'Miękki', 'Głodny', 'Skoczny', 'Kudłaty', 'Mały', 'Wielki'];
const N2 = ['Klops', 'Pączek', 'Klusek', 'Bobek', 'Pomponik', 'Kłębek', 'Gluś', 'Mops', 'Kapeć', 'Pierog', 'Burak', 'Knedel'];
export const randomName = () => N1[pick(N1.length)] + ' ' + N2[pick(N2.length)];

const BAD = /kurw|chuj|huj|pierdol|jeb|cip[ay]|pizd|sk?urwy|dziwk|szmat|pedal|pedał|cwel|debil|nazi|hitler|fuck|shit|bitch|nigg|fag|cunt|dick|porn|sex/i;
const norm = (s) => s.toLowerCase().replace(/[^a-ząćęłńóśźż0-9]/g, '').replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/(.)\1{2,}/g, '$1');
export const isBad = (s) => BAD.test(norm(s));
export function cleanName(s) {
  s = String(s || '').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16);
  return !s || isBad(s) ? '' : s;
}
export const cleanText = (s) => { s = String(s || '').replace(/\s+/g, ' ').trim().slice(0, 80); return isBad(s) ? '🙊' : s; };
