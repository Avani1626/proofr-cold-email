/**
 * Turns different spellings of the same college / company into one
 * canonical name, so "IITB", "IIT-Bombay" and
 * "Indian Institute of Technology, Bombay" all match each other.
 */

type AliasTable = Record<string, string[]>;

export const SCHOOL_ALIASES: AliasTable = {
  "IIT Bombay": ["iit bombay", "iitb", "iit-b", "iit mumbai", "indian institute of technology bombay", "indian institute of technology, bombay"],
  "IIT Delhi": ["iit delhi", "iitd", "iit-d", "indian institute of technology delhi", "indian institute of technology, delhi"],
  "IIT Madras": ["iit madras", "iitm", "iit-m", "iit chennai", "indian institute of technology madras", "indian institute of technology, madras"],
  "IIT Kharagpur": ["iit kharagpur", "iit kgp", "iitkgp", "iit-kgp", "indian institute of technology kharagpur", "indian institute of technology, kharagpur"],
  "IIT Kanpur": ["iit kanpur", "iitk", "iit-k", "indian institute of technology kanpur", "indian institute of technology, kanpur"],
  "IIT Roorkee": ["iit roorkee", "iitr", "iit-r", "indian institute of technology roorkee", "university of roorkee", "indian institute of technology, roorkee"],
  "IIT Guwahati": ["iit guwahati", "iitg", "indian institute of technology guwahati"],
  "IIT Hyderabad": ["iit hyderabad", "iith", "indian institute of technology hyderabad"],
  "IIT BHU": ["iit bhu", "iit (bhu)", "iit varanasi", "indian institute of technology (bhu)"],
  "IIIT Hyderabad": ["iiit hyderabad", "iiit-h", "iiith", "international institute of information technology, hyderabad", "international institute of information technology hyderabad"],
  "IIIT Delhi": ["iiit delhi", "iiit-d", "indraprastha institute of information technology"],
  "IIIT Bangalore": ["iiit bangalore", "iiit-b", "iiitb", "international institute of information technology bangalore"],
  "BITS Pilani": ["bits pilani", "bits-pilani", "birla institute of technology and science", "bits goa", "bits hyderabad", "bits, pilani"],
  "NIT Trichy": ["nit trichy", "nit tiruchirappalli", "national institute of technology tiruchirappalli", "rec trichy"],
  "NIT Surathkal": ["nit surathkal", "nitk", "national institute of technology karnataka"],
  "NIT Warangal": ["nit warangal", "national institute of technology warangal"],
  "DTU": ["dtu", "delhi technological university", "delhi college of engineering", "dce"],
  "NSUT": ["nsut", "nsit", "netaji subhas"],
  "VIT": ["vit", "vellore institute of technology", "vit vellore", "vit university"],
  "Manipal Institute of Technology": ["manipal", "manipal institute of technology", "mit manipal"],
  "SRM University": ["srm", "srm university", "srm institute of science and technology"],
  "ISB Hyderabad": ["isb", "indian school of business"],
  "IIM Ahmedabad": ["iim ahmedabad", "iima", "iim-a", "indian institute of management ahmedabad"],
  "IIM Bangalore": ["iim bangalore", "iimb", "iim-b", "indian institute of management bangalore"],
  "IIM Calcutta": ["iim calcutta", "iimc", "iim-c", "indian institute of management calcutta"],
  "NMIMS Mumbai": ["nmims", "narsee monjee"],
  "AIIMS Delhi": ["aiims", "all india institute of medical sciences"],
  "Stanford University": ["stanford"],
  "Carnegie Mellon University": ["carnegie mellon", "cmu"],
  "ETH Zurich": ["eth zurich", "eth zürich", "swiss federal institute of technology"],
  "Harvard Business School": ["harvard business school", "hbs"],
  "Wharton School, University of Pennsylvania": ["wharton", "university of pennsylvania", "upenn"],
  "Nanyang Technological University": ["nanyang technological university", "ntu singapore"],
  "Wilson College, Mumbai": ["wilson college"],
  "Kolhapur Institute of Technology": ["kolhapur institute of technology", "kit kolhapur", "kit's college of engineering", "kitcoek"],
  "COEP Technological University": ["coep", "college of engineering pune", "college of engineering, pune", "coep technological university"],
  "PICT Pune": ["pict", "pune institute of computer technology"],
  "VJTI Mumbai": ["vjti", "veermata jijabai technological institute"],
  "MIT World Peace University": ["mit-wpu", "mit pune", "maharashtra institute of technology", "mit world peace university"],
  "Symbiosis": ["symbiosis", "sit pune", "symbiosis institute of technology"],
  "Walchand College of Engineering": ["walchand", "walchand college of engineering"],
  "Delhi University": ["delhi university", "university of delhi", "srcc", "st. stephen's", "st stephens"],
};

export const COMPANY_ALIASES: AliasTable = {
  Flipkart: ["flipkart"],
  Google: ["google", "alphabet"],
  Microsoft: ["microsoft"],
  "Microsoft Research": ["microsoft research", "msr india"],
  Amazon: ["amazon", "aws"],
  Facebook: ["facebook", "meta platforms", "meta"],
  Yahoo: ["yahoo"],
  "McKinsey & Company": ["mckinsey"],
  BCG: ["bcg", "boston consulting group"],
  Bain: ["bain & company", "bain and company"],
  "Goldman Sachs": ["goldman sachs"],
  ITC: ["itc limited", "itc ltd", "itc"],
  InMobi: ["inmobi"],
  Schlumberger: ["schlumberger", "slb"],
  ISRO: ["isro", "indian space research organisation", "vikram sarabhai space centre"],
  "IBM Research": ["ibm research", "ibm"],
  "UIDAI (Aadhaar)": ["uidai", "aadhaar"],
  AI4Bharat: ["ai4bharat"],
  Sony: ["sony"],
  Trilogy: ["trilogy"],
  "Housing.com": ["housing.com"],
  Myntra: ["myntra"],
  FreeCharge: ["freecharge"],
  "Citrus Pay": ["citrus pay", "citruspay"],
  PayU: ["payu"],
  Freshworks: ["freshworks", "freshdesk"],
  Zoho: ["zoho"],
  Konotor: ["konotor"],
  "Fab.com": ["fab.com"],
  SocialCops: ["socialcops"],
  Runnr: ["runnr"],
  Coverfox: ["coverfox"],
  Ola: ["ola cabs", "ani technologies", "ola"],
  Elance: ["elance", "upwork"],
  WorldQuant: ["worldquant"],
  "Indian Administrative Service": ["ias", "indian administrative service"],
  Swiggy: ["swiggy"],
  Veritas: ["veritas", "veritas software"],
  Netmagic: ["netmagic"],
  Nutanix: ["nutanix"],
  AppDynamics: ["appdynamics"],
  RecruiterBox: ["recruiterbox"],
  Omnivoo: ["omnivoo"],
  "Neutrino Tech Systems": ["neutrino tech systems", "neutrino tech"],
  Cisco: ["cisco"],
  Zomato: ["zomato"],
  Paytm: ["paytm"],
  Razorpay: ["razorpay"],
  Infosys: ["infosys"],
  TCS: ["tcs", "tata consultancy services"],
  Wipro: ["wipro"],
  Accenture: ["accenture"],
  Deloitte: ["deloitte"],
  Uber: ["uber"],
  Adobe: ["adobe"],
  Atlassian: ["atlassian"],
  Salesforce: ["salesforce"],
  Oracle: ["oracle"],
  "J.P. Morgan": ["jp morgan", "j.p. morgan", "jpmorgan"],
  PhonePe: ["phonepe"],
  Meesho: ["meesho"],
  CRED: ["cred"],
  Zepto: ["zepto"],
};

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** True if `alias` appears in `text` as a whole word/phrase (case-insensitive). */
export function containsPhrase(text: string, alias: string): boolean {
  const re = new RegExp(`(^|[^a-z0-9])${escapeRe(alias.toLowerCase())}($|[^a-z0-9])`, "i");
  return re.test(text.toLowerCase());
}

function canonicalFrom(table: AliasTable, raw: string): string {
  const v = raw.trim().toLowerCase();
  if (!v) return raw.trim();
  for (const [canon, aliases] of Object.entries(table)) {
    if (canon.toLowerCase() === v) return canon;
    if (aliases.some((a) => a === v)) return canon;
  }
  // Fuzzy: the raw string contains a known alias (e.g. "B.Tech, IIT Delhi (2019)")
  for (const [canon, aliases] of Object.entries(table)) {
    if (containsPhrase(v, canon.toLowerCase())) return canon;
    // short aliases like "ias"/"isb"/"vit" only count as an exact match above
    if (aliases.some((a) => a.length > 4 && containsPhrase(v, a))) return canon;
  }
  return raw.trim();
}

export const canonicalSchool = (raw: string) => canonicalFrom(SCHOOL_ALIASES, raw);
export const canonicalCompany = (raw: string) => canonicalFrom(COMPANY_ALIASES, raw);

/** Find every known school / company mentioned anywhere in free text (e.g. a CV). */
function findAll(table: AliasTable, text: string, minAliasLen: number): string[] {
  const found = new Set<string>();
  for (const [canon, aliases] of Object.entries(table)) {
    const all = [canon.toLowerCase(), ...aliases];
    if (all.some((a) => (a.length >= minAliasLen || a === canon.toLowerCase()) && containsPhrase(text, a))) {
      found.add(canon);
    }
  }
  return [...found];
}

export const findSchools = (text: string) => findAll(SCHOOL_ALIASES, text, 4);
export const findCompanies = (text: string) => findAll(COMPANY_ALIASES, text, 4);

export const sameText = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
