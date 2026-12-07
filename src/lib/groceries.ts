import type { GroceryCategory, GroceryItem } from "./types";

export interface ParsedGrocery {
  name: string;
  qty?: string;
  needed: boolean;
}

const UNITS = "g|gr|gram|kg|kilo|ml|cl|l|liter|st|stuks?|pak|pakken|pakjes?|blik|blikken|zak|zakken|fles|flessen|pcs|x";

/**
 * Reads a pasted list: one item per line (or comma separated on a single line).
 * Understands bullets, numbering, "[x]" style checkboxes and simple quantities
 * like "2x melk", "melk x2", "500 g gehakt".
 */
export function parseGroceryText(text: string, defaultNeeded: boolean): ParsedGrocery[] {
  let lines = text.split(/\r?\n/);
  if (lines.filter((l) => l.trim()).length === 1 && /[,;]/.test(text)) lines = text.split(/[,;]/);

  const out: ParsedGrocery[] = [];
  const seen = new Set<string>();

  for (const raw of lines) {
    let line = raw.trim();
    if (!line) continue;
    let needed = defaultNeeded;

    // Checkboxes decide for themselves: ticked means you already have it.
    const box = line.match(/^(?:[-*+]\s*)?(\[[ xX✓✔]?\]|[☐☑✅✓✔])\s*/);
    if (box) {
      needed = !/[xX✓✔☑✅]/.test(box[1]);
      line = line.slice(box[0].length);
    }
    line = line.replace(/^(?:[-*+•◦▪‣–—]|\d+[.)])\s+/, "").trim();
    if (!line) continue;

    let qty: string | undefined;
    let m: RegExpMatchArray | null;
    if ((m = line.match(new RegExp(`^(\\d+(?:[.,]\\d+)?)\\s*(${UNITS})\\b\\.?\\s+(.+)$`, "i")))) {
      qty = m[2].toLowerCase() === "x" ? m[1] : `${m[1]} ${m[2]}`;
      line = m[3];
    } else if ((m = line.match(new RegExp(`^(.+?)\\s+(\\d+(?:[.,]\\d+)?)\\s*(${UNITS.replace("|x", "")})\\.?$`, "i")))) {
      qty = `${m[2]} ${m[3]}`;
      line = m[1];
    } else if ((m = line.match(/^(\d+)\s*[x×]\s*(.+)$/i))) {
      qty = m[1];
      line = m[2];
    } else if ((m = line.match(/^(.+?)\s*[x×]\s*(\d+)$/i)) || (m = line.match(/^(.+?)\s*\((\d+)\)$/))) {
      qty = m[2];
      line = m[1];
    } else if ((m = line.match(/^(\d+)\s+(\D.+)$/))) {
      qty = m[1];
      line = m[2];
    }

    const name = line.trim().replace(/\s+/g, " ");
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ name: name[0].toUpperCase() + name.slice(1), qty, needed });
  }
  return out;
}

/* ---------- categories ---------- */


/** In the order a typical Dutch supermarket walks you through. */
export const GROCERY_CATEGORIES: GroceryCategory[] = [
  "fruit", "veg", "bakery", "meat", "dairy", "pantry", "frozen", "drinks", "snacks", "household", "care", "other",
];

/** Words that point to a category, Dutch and English. Short words (3 letters or less) must stand alone. */
const WORDS: Record<Exclude<GroceryCategory, "other">, string[]> = {
  fruit: [
    "fruit", "appel", "appels", "peer", "peren", "banaan", "bananen", "sinaasappel", "mandarijn", "clementine", "citroen", "limoen",
    "aardbei", "framboos", "frambozen", "bosbes", "bessen", "blauwe bes", "druif", "druiven", "kiwi", "mango", "ananas", "meloen",
    "watermeloen", "perzik", "nectarine", "pruim", "kers", "kersen", "avocado", "granaatappel", "dadels", "vijg", "lychee",
    "apple", "pear", "banana", "orange", "lemon", "lime", "strawberr", "raspberr", "blueberr", "berries", "grape", "pineapple",
    "melon", "peach", "plum", "cherr", "pomegranate",
  ],
  veg: [
    "groente", "tomaat", "tomaten", "cherrytomaat", "komkommer", "paprika", "ui", "uien", "rode ui", "sjalot", "knoflook", "wortel",
    "wortels", "winterpeen", "sla", "ijsbergsla", "rucola", "spinazie", "broccoli", "bloemkool", "courgette", "aubergine",
    "champignon", "champignons", "paddenstoel", "prei", "boerenkool", "andijvie", "sperziebonen", "snijbonen", "boontjes", "doperwten",
    "aardappel", "aardappelen", "krieltjes", "zoete aardappel", "gember", "spruitjes", "kool", "rode kool", "witlof", "selderij",
    "bleekselderij", "radijs", "biet", "bieten", "pompoen", "maïs", "mais", "lente-ui", "bosui", "basilicum", "peterselie",
    "koriander", "munt", "bieslook", "dille", "veggie", "vegetable", "tomato", "cucumber", "onion", "garlic", "carrot", "lettuce",
    "spinach", "cauliflower", "zucchini", "eggplant", "mushroom", "leek", "potato", "ginger", "cabbage", "celery", "pumpkin",
  ],
  bakery: [
    "brood", "volkoren", "stokbrood", "bolletjes", "pistolet", "croissant", "wraps", "wrap", "tortilla", "pita", "beschuit",
    "crackers", "knäckebröd", "rijstwafel", "cruesli", "muesli", "granola", "havermout", "cornflakes", "ontbijt", "pindakaas",
    "jam", "hagelslag", "chocopasta", "honing", "speculaas", "ontbijtkoek", "bread", "bagel", "baguette", "oats", "oatmeal",
    "cereal", "peanut butter", "toast",
  ],
  meat: [
    "vlees", "kip", "kipfilet", "kippendij", "kippenpoot", "gehakt", "rundergehakt", "rund", "rundvlees", "biefstuk", "steak",
    "varken", "varkenshaas", "karbonade", "speklap", "spek", "spekjes", "bacon", "worst", "rookworst", "braadworst", "ham",
    "salami", "kalkoen", "lam", "shoarma", "schnitzel", "hamburger", "burger", "kipdij", "filet americain", "vis", "zalm", "tonijn",
    "kabeljauw", "pangasius", "garnalen", "makreel", "haring", "sardine", "mosselen", "chicken", "beef", "pork", "mince",
    "sausage", "turkey", "lamb", "fish", "salmon", "tuna", "cod", "shrimp", "prawn",
  ],
  dairy: [
    "zuivel", "melk", "halfvolle", "volle melk", "karnemelk", "kwark", "yoghurt", "skyr", "vla", "kaas", "geitenkaas", "boter",
    "roomboter", "room", "slagroom", "kookroom", "crème fraîche", "creme fraiche", "zure room", "eieren", "ei", "eitjes",
    "mozzarella", "feta", "parmezaan", "brie", "cottage cheese", "hüttenkäse", "milk", "yogurt", "cheese", "butter", "cream",
    "eggs", "egg", "oat milk", "havermelk", "sojamelk", "amandelmelk",
  ],
  pantry: [
    "rijst", "pasta", "spaghetti", "macaroni", "penne", "fusilli", "lasagne", "noedels", "mie", "couscous", "quinoa", "bulgur",
    "meel", "bloem", "suiker", "zout", "peper", "olie", "olijfolie", "zonnebloemolie", "azijn", "saus", "pastasaus", "ketchup",
    "mayonaise", "mayo", "mosterd", "sojasaus", "sambal", "pesto", "soep", "bouillon", "blik", "bonen", "zwarte bonen",
    "kidneybonen", "witte bonen", "kikkererwten", "linzen", "tomatenblokjes", "tomatenpuree", "passata", "kruiden", "specerijen",
    "kerrie", "paprikapoeder", "kaneel", "bakpoeder", "gist", "rice", "noodles", "flour", "sugar", "salt", "oil", "vinegar",
    "sauce", "soup", "beans", "chickpeas", "lentils", "spices", "canned",
  ],
  frozen: ["diepvries", "bevroren", "ijs", "ijsjes", "pizza", "friet", "patat", "frozen", "ice cream", "fries", "spinazie diepvries"],
  drinks: [
    "drinken", "water", "spa", "bruiswater", "frisdrank", "cola", "fanta", "sprite", "sap", "jus", "sinaasappelsap", "appelsap",
    "limonade", "ranja", "ice tea", "icetea", "bier", "wijn", "koffie", "koffiebonen", "koffiepads", "cups", "thee", "energy",
    "red bull", "monster", "juice", "soda", "beer", "wine", "coffee", "tea",
  ],
  snacks: [
    "snack", "snacks", "chips", "chocola", "chocolade", "reep", "eiwitreep", "proteïnereep", "koek", "koekjes", "stroopwafel",
    "snoep", "drop", "noten", "pinda", "pinda's", "cashew", "amandelen", "popcorn", "nootjes", "candy", "cookies", "chocolate",
    "nuts", "crisps", "protein bar",
  ],
  household: [
    "huishoud", "wasmiddel", "wasverzachter", "afwasmiddel", "vaatwas", "vaatwastabletten", "wc-papier", "toiletpapier", "wc papier",
    "keukenrol", "keukenpapier", "schoonmaak", "allesreiniger", "glasreiniger", "bleek", "vuilniszak", "vuilniszakken",
    "afvalzak", "afvalzakken", "spons", "sponzen", "aluminiumfolie", "vershoudfolie", "bakpapier", "batterij", "batterijen",
    "lampje", "detergent", "dish soap", "toilet paper", "paper towel", "trash bag", "bin bag", "cleaner",
  ],
  care: [
    "tandpasta", "tandenborstel", "flosdraad", "mondwater", "shampoo", "conditioner", "douchegel", "zeep", "handzeep", "deo",
    "deodorant", "scheermesjes", "scheerschuim", "scheer", "crème", "bodylotion", "zonnebrand", "zonnebrandcrème", "maandverband",
    "tampons", "wattenschijfjes", "pleisters", "paracetamol", "ibuprofen", "vitamine", "vitamines", "toothpaste", "toothbrush",
    "soap", "shower gel", "razor", "sunscreen", "plasters",
  ],
};

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");

const MATCHERS: { cat: GroceryCategory; word: string; test: (name: string) => boolean }[] = Object.entries(WORDS).flatMap(
  ([cat, words]) =>
    words.map((w) => {
      const word = norm(w);
      const short = word.length <= 3;
      const re = short ? new RegExp(`(^|[^a-z])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^a-z])`) : null;
      return { cat: cat as GroceryCategory, word, test: (name: string) => (re ? re.test(name) : name.includes(word)) };
    }),
);

/** Picks the category whose longest matching word is longest, so "tomatenblokjes" beats "tomaten" and "kipfilet" beats "kip". */
export function guessCategory(name: string): GroceryCategory {
  const n = norm(name);
  let best: GroceryCategory = "other";
  let bestLen = 0;
  for (const m of MATCHERS) {
    if (m.word.length > bestLen && m.test(n)) {
      best = m.cat;
      bestLen = m.word.length;
    }
  }
  return best;
}

export const categoryOf = (item: Pick<GroceryItem, "name" | "category">): GroceryCategory => item.category ?? guessCategory(item.name);
