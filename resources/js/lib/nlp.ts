import { MONTHS, formatCivil, type BaliDay } from '@/lib/calendar';

export type ChatIntent =
    | 'definition'
    | 'dewasa_day'
    | 'dewasa_month'
    | 'rerainan'
    | 'important_days'
    | 'next_event'
    | 'day_info'
    | 'general';

export interface DateReference {
    year: number;
    month: number; // 0-indexed
    day?: number;
    label: string;
    isRelative?: boolean;
}

export interface ParsedQuery {
    original: string;
    normalized: string;
    tokens: string[];
    stemmedTokens: string[];
    intent: ChatIntent;
    dateRef: DateReference | null;
    targetEvent: string | null;
    hasCalendarTarget: boolean;
}

const SLANG_MAP: Record<string, string> = {
    yg: 'yang',
    dgn: 'dengan',
    dg: 'dengan',
    utk: 'untuk',
    buat: 'untuk',
    bwt: 'untuk',
    kpn: 'kapan',
    bln: 'bulan',
    tgl: 'tanggal',
    thn: 'tahun',
    hr: 'hari',
    bsk: 'besok',
    skrg: 'sekarang',
    skr: 'sekarang',
    bgs: 'bagus',
    bgus: 'bagus',
    baiknya: 'baik',
    bagusnya: 'bagus',
    cocoknya: 'cocok',
    gak: 'tidak',
    ga: 'tidak',
    gk: 'tidak',
    nggak: 'tidak',
    tdk: 'tidak',
    apaan: 'apa',
    gimana: 'bagaimana',
    gmn: 'bagaimana',
    knp: 'kenapa',
    kenpa: 'kenapa',
    brp: 'berapa',
    dpn: 'depan',
    lalu: 'kemarin',
    sm: 'sama',
    dpt: 'dapat',
    bisa: 'bisa',
    bs: 'bisa',
    jd: 'jadi',
    klo: 'kalau',
    kl: 'kalau',
    sy: 'saya',
    aku: 'saya',
    gw: 'saya',
    lg: 'lagi',
    sdh: 'sudah',
    udh: 'sudah',
    blm: 'belum',
    rahinan: 'rerainan',
    rainan: 'rerainan',
    rerahinan: 'rerainan',
    padewasan: 'dewasa',
    hari_baik: 'dewasa ayu',
    nikahan: 'pernikahan',
    kawinan: 'pernikahan',
    pindahan: 'pindah rumah',
    bangunan: 'bangun rumah',
    bukak: 'buka',
    nyukur: 'cukur',
    potong: 'potong',
    merah: 'libur',
};

const STOPWORDS = new Set([
    'yang',
    'dan',
    'atau',
    'di',
    'ke',
    'dari',
    'pada',
    'untuk',
    'dengan',
    'ini',
    'itu',
    'ada',
    'apa',
    'aja',
    'saja',
    'dong',
    'sih',
    'nih',
    'ya',
    'yah',
    'kak',
    'min',
    'tolong',
    'coba',
    'mau',
    'pengen',
    'ingin',
    'mohon',
    'bisa',
    'apakah',
    'kira',
    'sekitar',
]);

const MONTH_ALIASES: Record<string, number> = {
    januari: 0,
    jan: 0,
    februari: 1,
    feb: 1,
    pebruari: 1,
    maret: 2,
    mar: 2,
    april: 3,
    apr: 3,
    mei: 4,
    juni: 5,
    jun: 5,
    juli: 6,
    jul: 6,
    agustus: 7,
    agu: 7,
    agt: 7,
    agust: 7,
    september: 8,
    sep: 8,
    sept: 8,
    oktober: 9,
    okt: 9,
    november: 10,
    nov: 10,
    nopember: 10,
    desember: 11,
    des: 11,
};

const EVENT_TARGETS: Array<{ name: string; terms: string[] }> = [
    { name: 'Galungan', terms: ['galungan', 'galungn'] },
    { name: 'Kuningan', terms: ['kuningan', 'kuningn'] },
    { name: 'Nyepi', terms: ['nyepi'] },
    { name: 'Hari Raya Saraswati', terms: ['saraswati', 'sarswati'] },
    { name: 'Pagerwesi', terms: ['pagerwesi', 'pager wesi'] },
    { name: 'Siwa Ratri', terms: ['siwa ratri', 'siwaratri'] },
    { name: 'Tumpek Landep', terms: ['tumpek landep'] },
    { name: 'Tumpek Uduh', terms: ['tumpek uduh', 'tumpek wariga', 'tumpek bubuh'] },
    { name: 'Tumpek Krulut', terms: ['tumpek krulut'] },
    { name: 'Tumpek Kandang', terms: ['tumpek kandang'] },
    { name: 'Tumpek Wayang', terms: ['tumpek wayang'] },
];

export function normalizeIndonesian(text: string): string {
    const cleaned = text
        .toLowerCase()
        .replace(/[^a-z0-9\s/-]/g, ' ')
        .replace(/[-/]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    if (!cleaned) {
        return '';
    }

    return cleaned
        .split(' ')
        .map((word) => SLANG_MAP[word] ?? word)
        .join(' ');
}

export function stemIndonesianWord(word: string): string {
    if (word.length <= 4) {
        return word;
    }

    let stem = word;

    // Strip common enclitics & suffixes
    for (const suffix of ['lah', 'kah', 'nya', 'kan', 'an', 'i']) {
        if (stem.length - suffix.length >= 4 && stem.endsWith(suffix)) {
            stem = stem.slice(0, -suffix.length);
            break;
        }
    }

    // Strip common Indonesian prefixes
    for (const prefix of [
        'meng',
        'meny',
        'mem',
        'men',
        'peng',
        'peny',
        'pem',
        'pen',
        'ber',
        'ter',
        'per',
        'me',
        'di',
        'ke',
        'se',
    ]) {
        if (stem.length - prefix.length >= 3 && stem.startsWith(prefix)) {
            stem = stem.slice(prefix.length);
            break;
        }
    }

    return stem;
}

export function tokenizeNlp(normalized: string, removeStopwords = false): string[] {
    const raw = normalized.split(' ').filter((token) => token.length > 1);

    if (!removeStopwords) {
        return raw;
    }

    const filtered = raw.filter((token) => !STOPWORDS.has(token));

    return filtered.length > 0 ? filtered : raw;
}

export function bigramSimilarity(a: string, b: string): number {
    if (a === b) return 1;
    if (a.length < 2 || b.length < 2) return 0;

    const aBigrams = new Map<string, number>();

    for (let i = 0; i < a.length - 1; i++) {
        const bg = a.slice(i, i + 2);
        aBigrams.set(bg, (aBigrams.get(bg) ?? 0) + 1);
    }

    let intersection = 0;

    for (let i = 0; i < b.length - 1; i++) {
        const bg = b.slice(i, i + 2);
        const count = aBigrams.get(bg) ?? 0;

        if (count > 0) {
            intersection += 1;
            aBigrams.set(bg, count - 1);
        }
    }

    return (2 * intersection) / (a.length - 1 + (b.length - 1));
}

export function extractDateReference(
    normalized: string,
    context: { year: number; month: number },
): DateReference | null {
    const now = new Date();

    if (/\bhari ini\b/.test(normalized) || /\bsekarang\b/.test(normalized)) {
        return {
            year: now.getFullYear(),
            month: now.getMonth(),
            day: now.getDate(),
            label: `hari ini (${formatCivil(now)})`,
            isRelative: true,
        };
    }

    if (/\bbesok\b/.test(normalized)) {
        const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);

        return {
            year: tomorrow.getFullYear(),
            month: tomorrow.getMonth(),
            day: tomorrow.getDate(),
            label: `besok (${formatCivil(tomorrow)})`,
            isRelative: true,
        };
    }

    if (/\blusa\b/.test(normalized)) {
        const afterTomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2);

        return {
            year: afterTomorrow.getFullYear(),
            month: afterTomorrow.getMonth(),
            day: afterTomorrow.getDate(),
            label: `lusa (${formatCivil(afterTomorrow)})`,
            isRelative: true,
        };
    }

    if (/\bbulan depan\b/.test(normalized)) {
        const nextMonthDate = new Date(context.year, context.month + 1, 1);

        return {
            year: nextMonthDate.getFullYear(),
            month: nextMonthDate.getMonth(),
            label: `${MONTHS[nextMonthDate.getMonth()]} ${nextMonthDate.getFullYear()}`,
            isRelative: true,
        };
    }

    if (/\bbulan lalu\b/.test(normalized) || /\bbulan kemarin\b/.test(normalized)) {
        const prevMonthDate = new Date(context.year, context.month - 1, 1);

        return {
            year: prevMonthDate.getFullYear(),
            month: prevMonthDate.getMonth(),
            label: `${MONTHS[prevMonthDate.getMonth()]} ${prevMonthDate.getFullYear()}`,
            isRelative: true,
        };
    }

    // Numeric DD MM YYYY (e.g. "18 04 2026" after slash/dash cleanup)
    const dmyMatch = normalized.match(/\b(\d{1,2})\s+(\d{1,2})\s+(20\d{2})\b/);

    if (dmyMatch) {
        const day = Number(dmyMatch[1]);
        const month = Number(dmyMatch[2]) - 1;
        const year = Number(dmyMatch[3]);

        if (month >= 0 && month <= 11 && day >= 1 && day <= 31) {
            return {
                year,
                month,
                day,
                label: `${day} ${MONTHS[month]} ${year}`,
            };
        }
    }

    // Explicit month name + optional day + optional year (e.g., "18 april 2026", "april 2027", "mei")
    const tokens = normalized.split(' ');

    for (let i = 0; i < tokens.length; i++) {
        const monthIdx = MONTH_ALIASES[tokens[i]];

        if (monthIdx === undefined) {
            continue;
        }

        const prevToken = i > 0 ? Number(tokens[i - 1]) : NaN;
        const nextToken = i + 1 < tokens.length ? Number(tokens[i + 1]) : NaN;

        const year = Number.isInteger(nextToken) && nextToken >= 2020 && nextToken <= 2035 ? nextToken : context.year;
        const day = Number.isInteger(prevToken) && prevToken >= 1 && prevToken <= 31 ? prevToken : undefined;

        return {
            year,
            month: monthIdx,
            day,
            label: day ? `${day} ${MONTHS[monthIdx]} ${year}` : `${MONTHS[monthIdx]} ${year}`,
        };
    }

    // "tanggal 18" without month name -> use currently open month & year
    const dayOnlyMatch = normalized.match(/\btanggal\s+(\d{1,2})\b/);

    if (dayOnlyMatch) {
        const day = Number(dayOnlyMatch[1]);

        if (day >= 1 && day <= 31) {
            return {
                year: context.year,
                month: context.month,
                day,
                label: `${day} ${MONTHS[context.month]} ${context.year}`,
            };
        }
    }

    return null;
}

export function detectTargetEvent(normalized: string): string | null {
    for (const target of EVENT_TARGETS) {
        if (target.terms.some((term) => normalized.includes(term))) {
            return target.name;
        }
    }

    // Fuzzy check per token for minor typos like "galungn" or "sarswati"
    const words = normalized.split(' ');

    for (const target of EVENT_TARGETS) {
        if (target.terms.some((term) => !term.includes(' ') && words.some((w) => bigramSimilarity(w, term) >= 0.72))) {
            return target.name;
        }
    }

    return null;
}

export function analyzeQuery(raw: string, context: { year: number; month: number }, hasActivity: boolean): ParsedQuery {
    const normalized = normalizeIndonesian(raw);
    const tokens = tokenizeNlp(normalized, true);
    const stemmedTokens = tokens.map(stemIndonesianWord);
    const dateRef = extractDateReference(normalized, context);
    const targetEvent = detectTargetEvent(normalized);
    const hasCalendarTarget =
        dateRef !== null ||
        /\b(bulan ini|terpilih|terdekat|berikutnya|selanjutnya|tanggal berapa|tanggal ini)\b/.test(normalized);

    const isDefinition =
        /^(apa itu|pengertian|jelaskan|arti |maksud|apa saja|kenapa|mengapa|sebutkan|urutan|daftar|makna|beda|boleh|urip|neptu|rangkaian)\b/.test(
            normalized,
        ) || /\b(apa itu|pengertian|artinya|apa saja|urutan|makna|beda)\b/.test(normalized);

    const asksDewasaTerms = /\b(dewasa|hari baik|bagus|cocok|baik|hindari|pantangan|padewasan)\b/.test(normalized);
    const asksRerainan = /\b(rerainan|upacara|purnama|tilem|kajeng|tumpek|buda|anggar)\b/.test(normalized);
    const asksImportant = /\b(libur|cuti|fakultatif|peringatan|tanggal merah|hari penting)\b/.test(normalized);
    const asksNextEvent =
        targetEvent !== null &&
        (/\b(kapan|berikutnya|terdekat|selanjutnya|jatuh|tanggal berapa)\b/.test(normalized) || !isDefinition);

    let intent: ChatIntent = 'general';

    if (isDefinition && !hasCalendarTarget) {
        intent = 'definition';
    } else if (asksDewasaTerms || hasActivity) {
        const wantsSpecificDay =
            Boolean(dateRef?.day) || /\b(terpilih|tanggal ini|hari ini|besok|lusa)\b/.test(normalized);
        intent =
            wantsSpecificDay && !/\b(bulan|rekomendasi|cari|daftar|kapan)\b/.test(normalized)
                ? 'dewasa_day'
                : 'dewasa_month';
    } else if (asksNextEvent) {
        intent = 'next_event';
    } else if (asksRerainan) {
        intent = 'rerainan';
    } else if (asksImportant) {
        intent = 'important_days';
    } else if (dateRef?.day || /\b(terpilih|wuku|wewaran|sasih|ingkel|info tanggal)\b/.test(normalized)) {
        intent = 'day_info';
    }

    return {
        original: raw,
        normalized,
        tokens,
        stemmedTokens,
        intent,
        dateRef,
        targetEvent,
        hasCalendarTarget,
    };
}

export function pickNaturalPhrase(key: string, variants: string[], cursor: Map<string, number>): string {
    if (variants.length === 0) {
        return '';
    }

    const prev = cursor.get(key) ?? -1;
    const next = (prev + 1) % variants.length;
    cursor.set(key, next);

    return variants[next];
}

export function joinNaturalList(items: string[]): string {
    if (items.length === 0) return '';
    if (items.length === 1) return items[0];
    if (items.length === 2) return `${items[0]} dan ${items[1]}`;

    return `${items.slice(0, -1).join(', ')}, serta ${items[items.length - 1]}`;
}

export function describeDayNatural(day: BaliDay): string {
    return `**${formatCivil(day.date)}** (${day.sapta} ${day.panca} Wuku ${day.wuku}, Sasih ${day.sasih}, Çaka ${day.saka})`;
}
