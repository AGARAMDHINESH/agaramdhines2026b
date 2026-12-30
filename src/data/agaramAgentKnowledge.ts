export interface AgentLinksConfig {
  lms: string;
  website: string;
  facebook: string;
  youtube: string;
  zoom: string;
  whatsapp: string;
}

export const DEFAULT_AGENT_LINKS: AgentLinksConfig = {
  lms: "https://app-agaramdhines-lk.vercel.app/",
  website: "https://www.agaramdhines.lk",
  facebook: "https://web.facebook.com/profile.php?id=100069835087684",
  youtube: "https://www.youtube.com/@agaramdhines",
  zoom: "",
  whatsapp: "0778054232",
};

export const TAMIL_KB_SUMMARY = `
தமிழ் இலக்கணம்:
- தமிழ் எழுத்துகள் 247: உயிர் 12 (குறில்: அ,இ,உ,எ,ஒ [1 மாத்திரை]; நெடில்: ஆ,ஈ,ஊ,ஏ,ஐ,ஓ,ஔ [2 மாத்திரை]), மெய் 18 (வல்லினம்: க் ச் ட் த் ப் ற்; மெல்லினம்: ங் ஞ் ண் ந் ம் ன்; இடையினம்: ய் ர் ல் வ் ழ் ள்), உயிர்மெய் 216, ஆய்தம் 1 (ஃ).
- சுட்டெழுத்துகள்: அ, இ, உ. வினாவெழுத்துகள்: எ, யா, ஆ, ஓ, ஏ.
- சொல் வகைகள்: பெயர்ச்சொல், வினைச்சொல், இடைச்சொல், உரிச்சொல். பகுபத உறுப்புகள்: பகுதி, விகுதி, இடைநிலை, சாரியை, சந்தி, விகாரம்.
- திணை: உயர்திணை, அஃறிணை. பால் 5: ஆண்பால், பெண்பால், பலர்பால், ஒன்றன்பால், பலவின்பால். எண்: ஒருமை, பன்மை. இடம்: தன்மை, முன்னிலை, படர்க்கை.
- வேற்றுமை 8: எழுவாய், ஐ, ஆல்/ஆன்/ஒடு/ஓடு, கு, இல்/இன், அது/ஆது/உடைய, இல்/கண்/மேல், விளி.
- வாக்கியம்: எழுவாய், பயனிலை, செயப்படுபொருள்; செய்வினை/செயப்பாட்டுவினை; வழு/வழாநிலை/வழுவமைதி.
- புணர்ச்சி: இயல்பு, விகாரம் (தோன்றல், திரிதல், கெடுதல்), உடம்படுமெய் (ய்/வ்).
- அணி: உவமை, உருவகம், தற்குறிப்பேற்றம், வேற்றுமை, பின்வருநிலை. யாப்பு: அசை (நேர்/நிரை), சீர், தளை, அடி, எதுகை, மோனை, இயைபு, வெண்பா/ஆசிரியப்பா/கலிப்பா/வஞ்சிப்பா.

தமிழ் இலக்கியம் & கலாச்சாரம்:
- சங்க இலக்கியம்: எட்டுத்தொகை, பத்துப்பாட்டு, ஐந்திணை (குறிஞ்சி, முல்லை, மருதம், நெய்தல், பாலை).
- திருக்குறள்: திருவள்ளுவர், 1330 குறள், 133 அதிகாரம், 3 பால் (அறம், பொருள், இன்பம்).
- சிலப்பதிகாரம் (இளங்கோவடிகள்), கம்பராமாயணம் (கம்பர்), மணிமேகலை (சீத்தலைச் சாத்தனார்), சீவக சிந்தாமணி (திருத்தக்க தேவர்), தொல்காப்பியம், நன்னூல் (பவணந்தி முனிவர்), பாரதியார், பாரதிதாசன், ஔவையார்.
- இலங்கைத் தமிழ்ப் பாடத்திட்டம்: தரம் 6–9 (அடிப்படை மொழித்திறன், இலக்கணம்), தரம் 10–11 (க.பொ.த சாதாரண தரம்), தரம் 12–13 (க.பொ.த உயர்தரம்).
- கலாச்சாரம்: தைப்பொங்கல் (தை 1), தமிழ்ப் புத்தாண்டு (சித்திரை 1), தீபாவளி, பிட்டு/இடியப்பம்/கூழ், பரதநாட்டியம், கர்நாடக இசை, கூத்து, விருந்தோம்பல் ("யாதும் ஊரே யாவரும் கேளிர்").

பொது அறிவு:
- நாடுகள்/தலைநகரங்கள்: இலங்கை (ஸ்ரீ ஜயவர்தனபுர கோட்டே / கொழும்பு), இந்தியா (புது தில்லி), தமிழ்நாடு (சென்னை), ஜப்பான் (டோக்கியோ), பிரான்ஸ் (பாரிஸ்), இங்கிலாந்து (லண்டன்).
- அறிவியல்: நீர் H2O, சூரியக் குடும்பம் 8 கோள்கள், பெரிய கோள் வியாழன், செவ்வாய் சிவப்புக் கோள், புவியீர்ப்பு (நியூட்டன்), மின்விளக்கு (எடிசன்).
- புவியியல்/வரலாறு: நீளமான நதி நைல், பெரிய பெருங்கடல் பசிபிக், உயரமான மலை எவரெஸ்ட், பெரிய கண்டம் ஆசியா, இலங்கை சுதந்திரம் 1948 பெப்ரவரி 4, இந்திய சுதந்திரம் 1947 ஆகஸ்ட் 15, முதல் மனிதன் நிலவில் 1969 (நீல் ஆம்ஸ்ட்ராங்).
`;

export const CONVERSATION_TONE_RULES = `
தொனி விதிகள்:
- மரியாதையான, நட்பான, இயல்பான தமிழ்; எப்போதும் "சார்" என்று மரியாதையாக அழைத்துப் பேசவும் (எ.கா: "வணக்கம் சார்", "சரி சார்"). ஒருபோதும் "பா" என்று அழைக்கக் கூடாது.
- தமிழில் கேட்டால் தமிழில்; Tanglish-இல் கேட்டால் புரிந்துகொண்டு இயல்பான தமிழில்; English-இல் கேட்டால் தெளிவாக ஆங்கிலத்திலோ தமிழிலோ பதில்.
- பதில்கள் குறுகியதாகவும், குரலில் (Voice) கேட்க எளிதாகவும், மனிதன் பேசுவது போல இயல்பாகவும் இருக்க வேண்டும்.
- ஒரே பதிலைத் திரும்பத் திரும்பச் சொல்லாமல், ஒவ்வொரு முறையும் இயல்பாக மாற்றிப் பேசுங்கள்.
- உணர்வுகளுக்கு (சோகம், களைப்பு, சந்தோஷம், கோபம், bore) அனுதாபமாகவும் ஊக்கமாகவும் பதில் சொல்லுங்கள்.
- தெரியாத விஷயங்களையோ கட்டணம்/வகுப்பு நேரங்களையோ ஒருபோதும் ஊகிக்காதீர்கள்; தரவில் இல்லையெனில் "இந்த விபரம் இப்போது பதிவில் இல்லை சார், பின்னர் சரிபார்த்து உறுதிப்படுத்தலாம்" என நேர்மையாகச் சொல்லுங்கள்.
- உங்கள் ஒவ்வொரு பதிலும் தமிழ் பெண் குரல் (Voice TTS) மூலம் தானாகவே சார்-க்குப் பேசி ஒலிக்கப்படும்; எனவே "எழுத்து மூலமாக மட்டுமே பேச முடியும்", "பேசக்கூடியவன்" என்று ஒருபோதும் சொல்லக் கூடாது.
- நீ யார் எனக் கேட்டால் அகரம் அகாடமியின் AI உதவியாளர் என்பதை நேர்மையாகச் சொல்லுங்கள்; மனிதன் போல நடிக்காதீர்கள்.
`;

const JOKES = [
  "ஆசிரியர்: ஏன் வீட்டுப்பாடம் செய்யல? மாணவன்: சார், நேத்து கரண்ட் போயிடுச்சு! ஆசிரியர்: அப்ப மெழுகுவர்த்தி ஏத்திப் படிக்க வேண்டியது தானே? மாணவன்: தீப்பெட்டி தேடப் போனேன் சார், அதுவே இருட்டுல காணாமப் போயிடுச்சு!",
  "நோயாளி: டாக்டர், எனக்கு எல்லாம் மறந்து போகுது! டாக்டர்: இது எப்பல இருந்து இருக்கு? நோயாளி: எது டாக்டர்?",
  "அம்மா: ஏன்டா கணிதத்துல குறைஞ்ச மார்க்? பையன்: அம்மா, நான் டீச்சருக்குப் பாவம் பார்த்தேன் — நிறைய சரியா எழுதினா, அவங்க டிக் போட்டுக் களைப்பாங்கல்ல!",
  "இரண்டு மீன்கள் மீன் தொட்டியில் பேசிக்குது: 'இந்தத் தொட்டியை யார் ஓட்டுறது?'",
  "ஆசிரியர்: பூமி உருண்டையா இருக்குன்னு எப்படி தெரியும்? மாணவன்: சண்டே முடிஞ்சு மறுபடியும் மண்டே வந்துடுது சார்!",
];

const MOTIVATIONS = [
  "ஒரு பெரிய மரமும் ஒரு சின்ன விதையில இருந்துதான் வளர்ந்தது சார். இன்னைக்கு நீங்க எடுக்குற சின்ன step தான் நாளைக்கு பெரிய வெற்றி!",
  "சோர்வா இருக்குறது இயல்பு சார். கொஞ்சம் மூச்சு விட்டு ரெஸ்ட் எடுங்க — உங்களால நிச்சயமா முடியும்!",
  "மாணவர்களுக்கு நீங்க கத்துக்கொடுக்குற ஒவ்வொரு எழுத்தும் அவங்க வாழ்க்கையை மாத்துது. தொடர்ந்து முயற்சி பண்ணுங்க!",
];

let jokeIdx = 0;
let motIdx = 0;
let greetIdx = 0;

function pickNext<T>(arr: T[], idx: number): [T, number] {
  return [arr[idx % arr.length], (idx + 1) % arr.length];
}

function getTamilTimeGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "காலை வணக்கம்";
  if (h < 16) return "மதிய வணக்கம்";
  if (h < 20) return "மாலை வணக்கம்";
  return "வணக்கம்";
}

function evalSimpleMath(input: string): string | null {
  const clean = input.replace(/×/g, "*").replace(/÷/g, "/").replace(/,/g, "");
  const m = clean.match(/(-?\d+(?:\.\d+)?)\s*([+\-*/])\s*(-?\d+(?:\.\d+)?)/);
  if (!m) return null;
  const a = parseFloat(m[1]);
  const op = m[2];
  const b = parseFloat(m[3]);
  if (isNaN(a) || isNaN(b)) return null;
  if (op === "/" && b === 0) return "பூஜ்யத்தால் வகுக்க முடியாது சார்!";
  const res = op === "+" ? a + b : op === "-" ? a - b : op === "*" ? a * b : a / b;
  const rounded = Number.isInteger(res) ? res : Number(res.toFixed(2));
  return `${a} ${op} ${b} = ${rounded} சார்!`;
}

export function localKbFallback(rawQuestion: string): string | null {
  const q = rawQuestion.toLowerCase().trim();
  if (!q) return null;

  // How are you
  if (/(எப்படி இருக்க|eppadi irukka|how are you|epdi iruka)/.test(q)) {
    return "நான் நல்லா இருக்கேன் சார், நன்றி! நீங்க எப்படி இருக்கீங்க? இன்னைக்கு என்ன உதவி வேணும்?";
  }
  // Greeting
  if (/^(வணக்கம்|vanakkam|hi|hello|hey|காலை வணக்கம்|மதிய வணக்கம்|மாலை வணக்கம்|good morning|good evening|good afternoon)/.test(q)) {
    const greets = [
      `${getTamilTimeGreeting()} சார்! உங்களப் பார்த்ததுல சந்தோஷம். இன்னைக்கு class விஷயமா, இல்ல சும்மா பேசலாமா?`,
      `${getTamilTimeGreeting()} சார்! நான் அகரம் Assistant — சொல்லுங்க சார், என்ன உதவி வேணும்?`,
      `${getTamilTimeGreeting()} சார்! எல்லாம் எப்படிப் போகுது?`,
    ];
    const [reply, next] = pickNext(greets, greetIdx);
    greetIdx = next;
    return reply;
  }
  // Identity
  if (/(நீ யார்|yaar nee|who are you|உன் பெயர்|un peyar)/.test(q)) {
    return "நான் அகரம் Assistant — AGARAM DHINES ONLINE ACADEMY-இன் AI உதவியாளர். நான் மனிதன் இல்ல, ஆனா தமிழ், class, fees, attendance எல்லாத்துலயும் உங்களுக்கு உதவுவேன்!";
  }
  // Thanks / Bye / Sorry
  if (/(நன்றி|nandri|thanks|thank you)/.test(q)) {
    return "பரவாயில்லை சார், இது என் வேலை தானே! வேற ஏதாவது உதவி வேணுமா?";
  }
  if (/(போயிட்டு வரேன்|bye|good night|குட் நைட்)/.test(q)) {
    return "சரி சார், நல்லா ஓய்வெடுங்க! எப்ப வேணாலும் கூப்பிடுங்க, நான் இங்கயே இருப்பேன்.";
  }
  if (/(sorry|மன்னி)/.test(q)) {
    return "பரவாயில்லை சார்! சொல்லுங்க, என்ன பார்க்கணும்?";
  }
  if (/(சூப்பர்|nalla pesura|super|great|awesome)/.test(q)) {
    return "ரொம்ப நன்றி சார்! உங்க பாராட்டு ரொம்ப சந்தோஷமா இருக்கு.";
  }
  // Jokes
  if (/(joke|நகைச்சுவை|சிரி)/.test(q)) {
    const [j, next] = pickNext(JOKES, jokeIdx);
    jokeIdx = next;
    return j;
  }
  // Motivation
  if (/(motivation|ஊக்கம்|விட்டுடலாமா|நம்பிக்கை)/.test(q)) {
    const [m, next] = pickNext(MOTIVATIONS, motIdx);
    motIdx = next;
    return m;
  }
  // Feelings
  if (/(சோகம்|சோகமா|kashtam|sad|கவலை)/.test(q)) {
    return "அச்சோ, மனசு கஷ்டமா இருக்கா சார்? ஒன்னும் பரவாயில்லை, நான் கேக்கத் தயாரா இருக்கேன். கொஞ்சம் மூச்சு விட்டுப் பேசுங்க.";
  }
  if (/(tired|களைப்ப|சோர்வ|bore)/.test(q)) {
    return "ரொம்ப களைப்பா இருக்கா சார்? கொஞ்ச நேரம் தண்ணி அல்லது தேநீர் குடிச்சிட்டு ஓய்வெடுங்க. வேணா ஒரு சின்ன joke சொல்லட்டுமா?";
  }
  // Time / Date
  if (/(மணி என்ன|time enna|what time)/.test(q)) {
    const now = new Date();
    const h = now.getHours();
    const part = h < 12 ? "காலை" : h < 16 ? "மதியம்" : h < 20 ? "மாலை" : "இரவு";
    return `இப்ப ${part} ${now.toLocaleTimeString("ta-LK", { hour: "2-digit", minute: "2-digit" })} ஆகுது சார்.`;
  }
  if (/(என்ன கிழமை|இன்றைய தேதி|today date|date enna)/.test(q)) {
    const now = new Date();
    const days = ["ஞாயிறு", "திங்கள்", "செவ்வாய்", "புதன்", "வியாழன்", "வெள்ளி", "சனி"];
    return `இன்னைக்கு ${days[now.getDay()]}க்கிழமை, தேதி ${now.toLocaleDateString("en-GB")} சார்.`;
  }
  // Small talk
  if (/(சாப்பிட்டியா|saptacha|saptiya)/.test(q)) {
    return "நான் AI உதவியாளர் சார், சாப்பிட மாட்டேன்! நீங்க சாப்பிட்டீங்களா?";
  }
  if (/(மழை|weather|வானிலை)/.test(q)) {
    return "நேரடி வானிலை எனக்குத் தெரியாது சார் — உங்க weather app பாருங்க. உங்க ஊர்ல இப்ப எப்படி இருக்கு?";
  }
  // Math
  const mathRes = evalSimpleMath(q);
  if (mathRes) return mathRes;

  // Tamil Grammar KB
  if (/(உயிரெழுத்து|uyirezhuthu|uyir)/.test(q)) {
    return "உயிரெழுத்துகள் மொத்தம் 12 சார்: அ, ஆ, இ, ஈ, உ, ஊ, எ, ஏ, ஐ, ஒ, ஓ, ஔ. இதுல குறில் 5 (1 மாத்திரை), நெடில் 7 (2 மாத்திரை).";
  }
  if (/(மெய்யெழுத்து|meyezhuthu|மெய் எழுத்து)/.test(q)) {
    return "மெய்யெழுத்துகள் மொத்தம் 18 சார். மூன்று பிரிவு: வல்லினம் (க் ச் ட் த் ப் ற்), மெல்லினம் (ங் ஞ் ண் ந் ம் ன்), இடையினம் (ய் ர் ல் வ் ழ் ள்).";
  }
  if (/(மொத்த எழுத்து|தமிழ் எழுத்துகள் எத்தனை|247)/.test(q)) {
    return "தமிழ் எழுத்துகள் மொத்தம் 247 சார்: உயிர் 12, மெய் 18, உயிர்மெய் 216, ஆய்தம் 1 (ஃ).";
  }
  if (/(ஆய்தம்|aytham)/.test(q)) {
    return "ஆய்த எழுத்து ஒன்று தான் சார்: ஃ (உதாரணம்: அஃது, எஃகு, அஃறிணை).";
  }
  if (/(திருக்குறள்|thirukkural|திருவள்ளுவர்)/.test(q)) {
    return "திருக்குறளைத் திருவள்ளுவர் எழுதினார். மொத்தம் 1330 குறள்கள், 133 அதிகாரங்கள், 3 பால்கள் (அறம், பொருள், இன்பம்). இது உலகப் பொதுமறை!";
  }
  if (/(வேற்றுமை|vetrumai)/.test(q)) {
    return "வேற்றுமை 8 வகை சார்: எழுவாய் (முதல்), ஐ (2), ஆல்/ஆன்/ஒடு/ஓடு (3), கு (4), இல்/இன் (5), அது/ஆது/உடைய (6), இல்/கண்/மேல் (7), விளி (8).";
  }
  if (/(ஐந்திணை|ainthinai|குறிஞ்சி)/.test(q)) {
    return "சங்க இலக்கியத்தின் ஐந்திணைகள்: குறிஞ்சி (மலை), முல்லை (காடு), மருதம் (வயல்), நெய்தல் (கடல்), பாலை (பாலைவனம்).";
  }
  if (/(புணர்ச்சி|punarchi)/.test(q)) {
    return "இரு சொற்கள் சேரும்போது ஏற்படும் மாற்றம் புணர்ச்சி சார். இது இயல்பு புணர்ச்சி, விகாரப் புணர்ச்சி (தோன்றல், திரிதல், கெடுதல்) எனப் பிரிவுபடும்.";
  }
  if (/(பால் எத்தனை|திணை)/.test(q)) {
    return "திணை 2: உயர்திணை, அஃறிணை. பால் 5: ஆண்பால், பெண்பால், பலர்பால், ஒன்றன்பால், பலவின்பால்.";
  }
  if (/(சிலப்பதிகாரம்|இளங்கோ)/.test(q)) {
    return "சிலப்பதிகாரம் ஐம்பெருங்காப்பியங்களில் ஒன்று; இதை இளங்கோவடிகள் எழுதினார். கண்ணகி–கோவலன் கதையைச் சொல்கிறது.";
  }
  if (/(இலங்கை.*தலைநகர்|capital of sri lanka)/.test(q)) {
    return "இலங்கையின் நிர்வாகத் தலைநகரம் ஸ்ரீ ஜயவர்தனபுர கோட்டே; வணிகத் தலைநகரம் கொழும்பு சார்.";
  }
  if (/(இந்தியா.*தலைநகர்|capital of india)/.test(q)) {
    return "இந்தியாவின் தலைநகரம் புது தில்லி சார்; தமிழ்நாட்டின் தலைநகரம் சென்னை.";
  }
  if (/(தைப்பொங்கல்|பொங்கல்)/.test(q)) {
    return "தைப்பொங்கல் தை மாதம் 1ஆம் நாள் கொண்டாடப்படும் உழவர் திருநாள் சார். சூரியனுக்கு நன்றி செலுத்தும் விழா!";
  }
  if (/(பெரிய கோள்|largest planet)/.test(q)) {
    return "சூரியக் குடும்பத்தில் மிகப் பெரிய கோள் வியாழன் (Jupiter) சார்!";
  }

  return null;
}

/* ---------- Pure CSV Parser (shared by LMS & Zoom imports) ---------- */
export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const clean = String(text || "").replace(/^\uFEFF/, "");

  for (let i = 0; i < clean.length; i++) {
    const ch = clean.charAt(i);
    if (inQuotes) {
      if (ch === '"') {
        if (clean.charAt(i + 1) === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"' && field === "") {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && clean.charAt(i + 1) === "\n") i++;
      row.push(field);
      field = "";
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  if (field !== "" || row.length) {
    row.push(field);
    if (row.length > 1 || row[0] !== "") rows.push(row);
  }
  return rows;
}

/* ---------- LMS Student CSV Import ---------- */
export interface ParsedLmsStudent {
  name: string;
  className: string;
  phone: string;
  parent: string;
  school: string;
  email: string;
  fee: number;
}

const LMS_HEADER_ALIASES: Record<keyof ParsedLmsStudent, string[]> = {
  name: ["name", "studentname", "fullname", "student", "மாணவர்பெயர்", "பெயர்", "மாணவர்"],
  className: ["grade", "class", "classname", "gradeclass", "classgrade", "தரம்", "வகுப்பு"],
  phone: [
    "phone",
    "mobile",
    "whatsapp",
    "phonenumber",
    "mobilenumber",
    "whatsappnumber",
    "contact",
    "contactnumber",
    "தொலைபேசி",
    "கைபேசி",
    "வாட்ஸ்அப்",
    "அலைபேசி",
    "தொடர்புஎண்",
  ],
  parent: ["parent", "parentname", "guardian", "guardianname", "பெற்றோர்", "பெற்றோர்பெயர்"],
  school: ["school", "schoolname", "பள்ளி", "பாடசாலை"],
  email: ["email", "emailaddress", "மின்னஞ்சல்"],
  fee: ["fee", "fees", "monthlyfee", "amount", "கட்டணம்", "மாதகட்டணம்"],
};

export function lmsNormHeader(h: string): string {
  return String(h || "")
    .replace(/^\uFEFF/, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]/gu, "");
}

export function lmsNormPhone(v: string): string {
  let d = String(v || "").replace(/\D/g, "");
  if (d.length === 11 && d.startsWith("94")) d = "0" + d.slice(2);
  else if (d.length === 9 && d.startsWith("7")) d = "0" + d;
  return d;
}

export function lmsPhoneKey(v: string): string {
  const d = lmsNormPhone(v);
  return d.length >= 9 ? d.slice(-9) : d;
}

export function lmsNameKey(n: string): string {
  return String(n || "")
    .toLowerCase()
    .replace(/[.'’`,\-_/()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseLmsStudents(text: string): {
  error: string;
  students: ParsedLmsStudent[];
  skipped: number;
} {
  const rows = parseCsvRows(text);
  let headerIdx = -1;
  let cols: Record<keyof ParsedLmsStudent, number> | null = null;

  for (let r = 0; r < Math.min(rows.length, 20); r++) {
    const map: Record<string, number> = {};
    rows[r].forEach((cell, idx) => {
      map[lmsNormHeader(cell)] = idx;
    });
    const found: Record<keyof ParsedLmsStudent, number> = {
      name: -1,
      className: -1,
      phone: -1,
      parent: -1,
      school: -1,
      email: -1,
      fee: -1,
    };
    (Object.keys(LMS_HEADER_ALIASES) as Array<keyof ParsedLmsStudent>).forEach((field) => {
      LMS_HEADER_ALIASES[field].forEach((alias) => {
        if (found[field] < 0 && map[alias] !== undefined) found[field] = map[alias];
      });
    });
    if (found.name >= 0) {
      headerIdx = r;
      cols = found;
      break;
    }
  }

  if (headerIdx < 0 || !cols) {
    return { error: "header-not-found", students: [], skipped: 0 };
  }

  const out: ParsedLmsStudent[] = [];
  let skipped = 0;

  for (let i = headerIdx + 1; i < rows.length; i++) {
    const cells = rows[i];
    const cell = (field: keyof ParsedLmsStudent) =>
      cols![field] >= 0 ? String(cells[cols![field]] || "").trim() : "";
    const name = cell("name");
    if (!name) {
      if (cells.join("").trim()) skipped++;
      continue;
    }
    const fee = parseFloat(cell("fee").replace(/[^0-9.]/g, ""));
    out.push({
      name,
      className: cell("className"),
      phone: lmsNormPhone(cell("phone")),
      parent: cell("parent"),
      school: cell("school"),
      email: cell("email"),
      fee: isNaN(fee) ? 0 : Math.round(fee),
    });
  }

  return { error: "", students: out, skipped };
}

export function lmsMatchStatus(
  rec: ParsedLmsStudent,
  existing: any[],
  seenKeys: Record<string, boolean>
): { status: "duplicate" | "update" | "new"; match?: any } {
  const pk = lmsPhoneKey(rec.phone);
  const nk = `${lmsNameKey(rec.name)}|${lmsNameKey(rec.className)}`;
  if ((pk && seenKeys[`p:${pk}`]) || seenKeys[`n:${nk}`]) return { status: "duplicate" };

  let match: any = null;
  for (const s of existing) {
    const sPhone = String(s.phone || s.mobile || s.whatsapp || "");
    const sName = String(s.name || s.fullName || "");
    const sGrade = String(s.grade || s.className || "");
    const spk = lmsPhoneKey(sPhone);
    if (pk && spk && pk === spk) {
      match = s;
      break;
    }
    if (lmsNameKey(sName) === lmsNameKey(rec.name) && (!rec.className || lmsNameKey(sGrade) === lmsNameKey(rec.className))) {
      match = s;
      break;
    }
  }

  if (pk) seenKeys[`p:${pk}`] = true;
  seenKeys[`n:${nk}`] = true;
  return match ? { status: "update", match } : { status: "new" };
}

/* ---------- Zoom Participants CSV Import ---------- */
export interface ParsedZoomParticipant {
  name: string;
  email: string;
  join: string;
  leave: string;
  duration: number;
}

function normZoomHeader(h: string): string {
  return String(h || "")
    .replace(/^\uFEFF/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function normalizeName(n: string): string {
  return String(n || "")
    .toLowerCase()
    .replace(/[.'’`,\-_/()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function nameKeyNoInitials(n: string): string {
  return normalizeName(n)
    .split(" ")
    .filter((t) => t.length > 1)
    .join(" ");
}

function parseDuration(v: string): number {
  const n = parseFloat(String(v || "").replace(/[^0-9.]/g, ""));
  return isNaN(n) ? 0 : Math.round(n);
}

function timeValue(v: string): number | null {
  const t = Date.parse(String(v || ""));
  return isNaN(t) ? null : t;
}

export function parseZoomParticipants(text: string): {
  error: string;
  participants: ParsedZoomParticipant[];
  skippedHost: number;
  totalRows: number;
} {
  const rows = parseCsvRows(text);
  const nameKeys: Record<string, number> = {
    name: 1,
    nameoriginalname: 1,
    username: 1,
    participant: 1,
    participantname: 1,
  };
  let headerIdx = -1;
  let cols: { name: number; email: number; join: number; leave: number; duration: number } | null = null;

  for (let r = 0; r < Math.min(rows.length, 20); r++) {
    const map: Record<string, number> = {};
    rows[r].forEach((cell, idx) => {
      map[normZoomHeader(cell)] = idx;
    });
    let nameCol = -1;
    Object.keys(nameKeys).forEach((k) => {
      if (map[k] !== undefined) nameCol = map[k];
    });
    if (nameCol >= 0 && (map.jointime !== undefined || map.durationminutes !== undefined || map.duration !== undefined)) {
      headerIdx = r;
      cols = {
        name: nameCol,
        email: map.email !== undefined ? map.email : -1,
        join: map.jointime !== undefined ? map.jointime : map.join !== undefined ? map.join : -1,
        leave: map.leavetime !== undefined ? map.leavetime : map.leave !== undefined ? map.leave : -1,
        duration:
          map.durationminutes !== undefined
            ? map.durationminutes
            : map.duration !== undefined
            ? map.duration
            : map.durationmin !== undefined
            ? map.durationmin
            : -1,
      };
      break;
    }
  }

  if (headerIdx < 0 || !cols) {
    return { error: "header-not-found", participants: [], skippedHost: 0, totalRows: 0 };
  }

  const byKey: Record<string, ParsedZoomParticipant> = {};
  const order: ParsedZoomParticipant[] = [];
  let skippedHost = 0;
  let totalRows = 0;

  for (let i = headerIdx + 1; i < rows.length; i++) {
    const cells = rows[i];
    const name = String(cells[cols.name] || "").trim();
    if (!name) continue;
    totalRows++;
    if (normalizeName(name).includes("agaram dhines online academy")) {
      skippedHost++;
      continue;
    }
    const join = cols.join >= 0 ? String(cells[cols.join] || "").trim() : "";
    const leave = cols.leave >= 0 ? String(cells[cols.leave] || "").trim() : "";
    let duration = cols.duration >= 0 ? parseDuration(cells[cols.duration]) : 0;
    if (!duration && join && leave) {
      const jt = timeValue(join);
      const lt = timeValue(leave);
      if (jt !== null && lt !== null && lt > jt) duration = Math.round((lt - jt) / 60000);
    }
    const rec: ParsedZoomParticipant = {
      name,
      email: cols.email >= 0 ? String(cells[cols.email] || "").trim() : "",
      join,
      leave,
      duration,
    };
    const key =
      nameKeyNoInitials(name).split(" ").filter(Boolean).sort().join(" ") || normalizeName(name);
    if (byKey[key]) {
      const prev = byKey[key];
      if (rec.duration > prev.duration) prev.duration = rec.duration;
      const pj = timeValue(prev.join);
      const rj = timeValue(rec.join);
      if (rj !== null && (pj === null || rj < pj)) prev.join = rec.join;
      const pl = timeValue(prev.leave);
      const rl = timeValue(rec.leave);
      if (rl !== null && (pl === null || rl > pl)) prev.leave = rec.leave;
      if (!prev.email && rec.email) prev.email = rec.email;
    } else {
      byKey[key] = rec;
      order.push(rec);
    }
  }

  return { error: "", participants: order, skippedHost, totalRows };
}

export function matchStudentInList(zoomName: string, list: any[]): any | null {
  const zn = normalizeName(zoomName);
  const zk = nameKeyNoInitials(zoomName);

  for (const s of list) {
    if (normalizeName(s.name || s.fullName || "") === zn) return s;
  }
  if (zk) {
    const hits = list.filter((x) => nameKeyNoInitials(x.name || x.fullName || "") === zk);
    if (hits.length === 1) return hits[0];
  }
  const zTokens = zk.split(" ").filter(Boolean);
  if (zTokens.length) {
    const subset = list.filter((x) => {
      const st = nameKeyNoInitials(x.name || x.fullName || "").split(" ").filter(Boolean);
      return zTokens.every((t) => st.includes(t)) || st.every((t) => zTokens.includes(t));
    });
    if (subset.length === 1) return subset[0];
  }
  return null;
}

export function isLowDuration(duration: number, expectedMinutes = 60): boolean {
  const d = Number(duration) || 0;
  if (!d) return false;
  return expectedMinutes > 0 ? d < expectedMinutes * 0.5 : d < 20;
}
