import { MAX_YEAR, MIN_YEAR, MONTHS, formatCivil, isSupportedYear, type BaliDay } from '@/lib/calendar';

export type ChatIntent =
    | 'definition'
    | 'dewasa_day'
    | 'dewasa_month'
    | 'rerainan'
    | 'important_days'
    | 'next_event'
    | 'day_info'
    | 'general';

export interface DateIssue {
    type: 'invalid_date' | 'out_of_range';
    message: string;
    year?: number;
}

export interface DateReference {
    year: number;
    month: number; // 0-indexed
    day?: number;
    label: string;
    isRelative?: boolean;
    rangeDays?: Date[];
}

export type WarigaAspect =
    | 'wuku'
    | 'bhatara'
    | 'wewaran'
    | 'urip'
    | 'sasih'
    | 'ingkel'
    | 'dewasa_reason'
    | 'wariga_detail';

export type DiscourseIntent =
    | 'Calendar Information'
    | 'Dewasa Ayu Evaluation'
    | 'Date Inquiry'
    | 'Cultural Explanation'
    | 'Casual Conversation'
    | 'Humor and Absurd'
    | 'Figurative Language'
    | 'Hypothetical Question'
    | 'Personal Information'
    | 'Ambiguous Intent'
    | 'Out of Scope';

export interface ParsedQuery {
    original: string;
    normalized: string;
    tokens: string[];
    stemmedTokens: string[];
    intent: ChatIntent;
    intentScores: Record<ChatIntent, number>;
    discourseIntent: DiscourseIntent;
    discourseScores: Record<DiscourseIntent, number>;
    dateRef: DateReference | null;
    dateIssue: DateIssue | null;
    targetEvent: string | null;
    hasCalendarTarget: boolean;
    warigaAspect: WarigaAspect | null;
    isMythOrTrap: boolean;
    isGreeting: boolean;
    isFollowUp: boolean;
    hasHumorMarker: boolean;
    hasSarcasmOrIrony: boolean;
    hasFigurativeCue: boolean;
    hasHypotheticalCue: boolean;
    hasPersonalCue: boolean;
    requiresCalendarEval: boolean;
}

const SLANG_MAP: Record<string, string> = {
    yg: 'yang',
    yng: 'yang',
    dgn: 'dengan',
    dg: 'dengan',
    utk: 'untuk',
    untk: 'untuk',
    buat: 'untuk',
    bwt: 'untuk',
    bt: 'untuk',
    kpn: 'kapan',
    kpn2: 'kapan',
    kapn: 'kapan',
    bln: 'bulan',
    buln: 'bulan',
    tgl: 'tanggal',
    tangal: 'tanggal',
    tnggl: 'tanggal',
    thn: 'tahun',
    th: 'tahun',
    hr: 'hari',
    hri: 'hari',
    bsk: 'besok',
    besk: 'besok',
    esok: 'besok',
    skrg: 'sekarang',
    skr: 'sekarang',
    skg: 'sekarang',
    kmrn: 'kemarin',
    kmrin: 'kemarin',
    kmarin: 'kemarin',
    bgs: 'bagus',
    bgus: 'bagus',
    bgsnya: 'bagus',
    baiknya: 'baik',
    bagusnya: 'bagus',
    cocoknya: 'cocok',
    cck: 'cocok',
    gak: 'tidak',
    ga: 'tidak',
    gk: 'tidak',
    g: 'tidak',
    ngga: 'tidak',
    nggak: 'tidak',
    nda: 'tidak',
    ndak: 'tidak',
    tdk: 'tidak',
    bkn: 'bukan',
    apaan: 'apa',
    ap: 'apa',
    gimana: 'bagaimana',
    gmn: 'bagaimana',
    gmna: 'bagaimana',
    gmana: 'bagaimana',
    knp: 'kenapa',
    kenpa: 'kenapa',
    knpa: 'kenapa',
    brp: 'berapa',
    brpa: 'berapa',
    dpn: 'depan',
    sm: 'sama',
    sma: 'sama',
    dpt: 'dapat',
    bs: 'bisa',
    bsa: 'bisa',
    jd: 'jadi',
    jdi: 'jadi',
    klo: 'kalau',
    kl: 'kalau',
    klu: 'kalau',
    kalo: 'kalau',
    sy: 'saya',
    aku: 'saya',
    gw: 'saya',
    gue: 'saya',
    ane: 'saya',
    lg: 'lagi',
    lgi: 'lagi',
    sdh: 'sudah',
    udh: 'sudah',
    udah: 'sudah',
    blm: 'belum',
    blum: 'belum',
    bgt: 'sangat',
    bngt: 'sangat',
    banget: 'sangat',
    kyk: 'seperti',
    kek: 'seperti',
    mksd: 'maksud',
    maksudnya: 'maksud',
    artiny: 'artinya',
    pke: 'pakai',
    pake: 'pakai',
    jg: 'juga',
    jga: 'juga',
    org: 'orang',
    orng: 'orang',
    tmn: 'teman',
    temen: 'teman',
    ortu: 'orang tua',
    plis: 'tolong',
    pls: 'tolong',
    btw: 'omong',
    rahinan: 'rerainan',
    rainan: 'rerainan',
    rerahinan: 'rerainan',
    rainannya: 'rerainan',
    padewasan: 'dewasa',
    pedewasaan: 'dewasa',
    dewase: 'dewasa',
    dws: 'dewasa',
    purnamo: 'purnama',
    purnma: 'purnama',
    tilm: 'tilem',
    nyepii: 'nyepi',
    galungn: 'galungan',
    kuningn: 'kuningan',
    sarswati: 'saraswati',
    pagerwsi: 'pagerwesi',
    keliwon: 'kliwon',
    nikahan: 'pernikahan',
    nikah: 'pernikahan',
    menikah: 'pernikahan',
    kawin: 'pernikahan',
    kawinan: 'pernikahan',
    rabi: 'pernikahan',
    nganten: 'pernikahan',
    pawiwahan: 'pernikahan',
    wiwaha: 'pernikahan',
    pindahan: 'pindah rumah',
    bangunan: 'bangun rumah',
    bukak: 'buka',
    nyukur: 'cukur',
    cukuran: 'cukur',
    pangkas: 'cukur',
    potong: 'potong',
    mebakti: 'sembahyang',
    maturan: 'sembahyang',
    muspa: 'sembahyang',
    melukat: 'penyucian',
    ngaben: 'pitra yadnya',
    oton: 'otonan',
    otn: 'otonan',
    weton: 'otonan',
    wetonal: 'otonan',
    odalan: 'piodalan',
    caka: 'saka',
    panglong: 'pangelong',
    neptu: 'urip',
    betara: 'bhatara',
    batara: 'bhatara',
    pwwhan: 'pernikahan',
    nkh: 'pernikahan',
    rekomen: 'rekomendasi',
    pndh: 'pindah',
    rmh: 'rumah',
    wku: 'wuku',
    ingkl: 'ingkel',
    jlsin: 'jelaskan',
    tntg: 'tentang',
};

const PHRASE_REWRITES: Array<[RegExp, string]> = [
    [/\bhari\s+baik\b/g, 'dewasa ayu'],
    [/\bhari\s+bagus\b/g, 'dewasa ayu'],
    [/\btanggal\s+baik\b/g, 'dewasa ayu'],
    [/\btanggal\s+bagus\b/g, 'dewasa ayu'],
    [/\bhari\s+sial\b/g, 'ala ayuning dewasa'],
    [/\btanggal\s+merah\b/g, 'libur'],
    [/\bkajeng\s+keliwon\b/g, 'kajeng kliwon'],
    [/\banggara\s+kasih\b/g, 'anggar kasih'],
    [/\bbuda\s+cemeng\b/g, 'buda wage'],
    [/\bkasi\s+tau\b/g, 'jelaskan'],
    [/\bkasih\s+tau\b/g, 'jelaskan'],
    [/\bspill\b/g, 'jelaskan'],
    [/\bakhir\s+pekan\b/g, 'akhir pekan'],
    [/\bweekend\b/g, 'akhir pekan'],
    [/\bbulan\s+kemarin\b/g, 'bulan lalu'],
];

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
    'dunk',
    'deh',
    'sih',
    'nih',
    'tuh',
    'ya',
    'yah',
    'kak',
    'min',
    'bro',
    'cuy',
    'sob',
    'gan',
    'bli',
    'mbok',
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
    'omong',
    'wkwk',
    'haha',
    'hehe',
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

const EVENT_TARGETS: Array<{ name: string; terms: string[]; prefixMatch?: boolean }> = [
    { name: 'Penampahan Galungan', terms: ['penampahan galungan'] },
    { name: 'Manis Galungan', terms: ['manis galungan', 'umanis galungan'] },
    { name: 'Penyekeban Galungan', terms: ['penyekeban galungan', 'penyekeban'] },
    { name: 'Penyajan Galungan', terms: ['penyajan galungan', 'penyajaan galungan', 'penyajan'] },
    { name: 'Sugihan Jawa', terms: ['sugihan jawa'] },
    { name: 'Sugihan Bali', terms: ['sugihan bali'] },
    { name: 'Pemaridan Guru', terms: ['pemaridan guru'] },
    { name: 'Galungan', terms: ['galungan', 'galungn'] },
    { name: 'Penampahan Kuningan', terms: ['penampahan kuningan'] },
    { name: 'Pemacekan Agung', terms: ['pemacekan agung'] },
    { name: 'Ulihan', terms: ['ulihan'] },
    { name: 'Kuningan', terms: ['kuningan', 'kuningn'] },
    { name: 'Pegat Uwakan', terms: ['pegat uwakan', 'pegatwakan'] },
    { name: 'Tawur Agung Kasanga', terms: ['tawur agung', 'tawur kesanga', 'pengrupukan', 'pengerupukan'] },
    { name: 'Ngembak Geni', terms: ['ngembak geni'] },
    { name: 'Nyepi', terms: ['nyepi'] },
    { name: 'Hari Raya Saraswati', terms: ['saraswati', 'sarswati'] },
    { name: 'Banyu Pinaruh', terms: ['banyu pinaruh', 'banyupinaruh'] },
    { name: 'Soma Ribek', terms: ['soma ribek', 'somaribek'] },
    { name: 'Sabuh Mas', terms: ['sabuh mas', 'sabuh emas'] },
    { name: 'Pagerwesi', terms: ['pagerwesi', 'pager wesi'] },
    { name: 'Siwa Ratri', terms: ['siwa ratri', 'siwaratri'] },
    { name: 'Tumpek Landep', terms: ['tumpek landep'] },
    { name: 'Tumpek Uduh', terms: ['tumpek uduh', 'tumpek wariga', 'tumpek bubuh', 'tumpek pengatag'] },
    { name: 'Tumpek Krulut', terms: ['tumpek krulut'] },
    { name: 'Tumpek Kandang', terms: ['tumpek kandang'] },
    { name: 'Tumpek Wayang', terms: ['tumpek wayang'] },
    { name: 'Redite Umanis Ukir', terms: ['redite umanis ukir'] },
    { name: 'Hari Bhatara Sri', terms: ['bhatara sri'] },
    { name: 'Kajeng Keliwon', terms: ['kajeng kliwon', 'kajeng keliwon'], prefixMatch: true },
    { name: 'Anggar Kasih', terms: ['anggar kasih', 'anggara kasih'], prefixMatch: true },
    { name: 'Buda Wage', terms: ['buda wage', 'buda cemeng'], prefixMatch: true },
    { name: 'Buda Kliwon', terms: ['buda kliwon'], prefixMatch: true },
    { name: 'Purnama', terms: ['purnama'], prefixMatch: true },
    { name: 'Tilem', terms: ['tilem'], prefixMatch: true },
];

export function normalizeIndonesian(text: string): string {
    const cleaned = text
        .toLowerCase()
        .replace(/[^a-z0-9\s/-]/g, ' ')
        .replace(/[-/]+/g, ' ')
        .replace(/([a-z])\1{2,}/g, '$1')
        .replace(/(wk){2,}[a-z]*/g, 'wkwk')
        .replace(/(ha){2,}[a-z]*/g, 'haha')
        .replace(/\s+/g, ' ')
        .trim();

    if (!cleaned) {
        return '';
    }

    const mappedWords = cleaned
        .split(' ')
        .map((word) => SLANG_MAP[word] ?? word)
        .join(' ');

    let rewritten = mappedWords;
    for (const [pattern, replacement] of PHRASE_REWRITES) {
        rewritten = rewritten.replace(pattern, replacement);
    }

    return rewritten.replace(/\s+/g, ' ').trim();
}

export function stemIndonesianWord(word: string): string {
    if (word.length <= 4) {
        return word;
    }

    let stem = word;

    // Strip common enclitics & suffixes (guard short words so words like "pasti" or "bali" aren't mangled)
    for (const suffix of ['lah', 'kah', 'tah', 'nya', 'kan', 'in', 'an', 'i']) {
        const minRemain = suffix.length <= 2 ? 4 : 3;
        if (stem.length - suffix.length >= minRemain && stem.endsWith(suffix)) {
            if (suffix === 'i' && stem.length < 6) {
                continue;
            }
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

export function damerauSimilarity(a: string, b: string): number {
    if (a === b) return 1;
    const lenA = a.length;
    const lenB = b.length;
    if (lenA === 0 || lenB === 0) return 0;

    const dp: number[][] = Array.from({ length: lenA + 1 }, () => Array<number>(lenB + 1).fill(0));
    for (let i = 0; i <= lenA; i++) dp[i][0] = i;
    for (let j = 0; j <= lenB; j++) dp[0][j] = j;

    for (let i = 1; i <= lenA; i++) {
        for (let j = 1; j <= lenB; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            let best = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);

            if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
                best = Math.min(best, dp[i - 2][j - 2] + cost);
            }

            dp[i][j] = best;
        }
    }

    return 1 - dp[lenA][lenB] / Math.max(lenA, lenB);
}

export function wordSimilarity(a: string, b: string): number {
    if (a === b) return 1;
    if (a.length < 2 || b.length < 2) return 0;

    return Math.max(bigramSimilarity(a, b), damerauSimilarity(a, b));
}

const WEEKDAY_OFFSET_MAP: Record<string, number> = {
    minggu: 0,
    redite: 0,
    senin: 1,
    soma: 1,
    selasa: 2,
    anggara: 2,
    rabu: 3,
    buda: 3,
    kamis: 4,
    wraspati: 4,
    jumat: 5,
    sukra: 5,
    sabtu: 6,
    saniscara: 6,
};

function isValidCivilDate(year: number, month: number, day: number): boolean {
    if (month < 0 || month > 11 || day < 1 || day > 31) {
        return false;
    }

    const candidate = new Date(year, month, day);

    return candidate.getFullYear() === year && candidate.getMonth() === month && candidate.getDate() === day;
}

export function extractDateReferenceDetailed(
    normalized: string,
    context: { year: number; month: number },
): { dateRef: DateReference | null; dateIssue: DateIssue | null } {
    const now = new Date();

    if (/\bhari ini\b/.test(normalized) || /\bsekarang\b/.test(normalized)) {
        return {
            dateRef: {
                year: now.getFullYear(),
                month: now.getMonth(),
                day: now.getDate(),
                label: `hari ini (${formatCivil(now)})`,
                isRelative: true,
            },
            dateIssue: null,
        };
    }

    if (/\bbesok\b/.test(normalized)) {
        const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);

        return {
            dateRef: {
                year: tomorrow.getFullYear(),
                month: tomorrow.getMonth(),
                day: tomorrow.getDate(),
                label: `besok (${formatCivil(tomorrow)})`,
                isRelative: true,
            },
            dateIssue: null,
        };
    }

    if (/\blusa\b/.test(normalized)) {
        const afterTomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2);

        return {
            dateRef: {
                year: afterTomorrow.getFullYear(),
                month: afterTomorrow.getMonth(),
                day: afterTomorrow.getDate(),
                label: `lusa (${formatCivil(afterTomorrow)})`,
                isRelative: true,
            },
            dateIssue: null,
        };
    }

    if (/\bkemarin\b/.test(normalized) && !/\bbulan kemarin\b/.test(normalized)) {
        const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);

        return {
            dateRef: {
                year: yesterday.getFullYear(),
                month: yesterday.getMonth(),
                day: yesterday.getDate(),
                label: `kemarin (${formatCivil(yesterday)})`,
                isRelative: true,
            },
            dateIssue: null,
        };
    }

    if (/\bakhir pekan\b/.test(normalized)) {
        const daysUntilSaturday = (6 - now.getDay() + 7) % 7;
        const saturday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysUntilSaturday);
        const sunday = new Date(saturday.getFullYear(), saturday.getMonth(), saturday.getDate() + 1);

        return {
            dateRef: {
                year: saturday.getFullYear(),
                month: saturday.getMonth(),
                day: saturday.getDate(),
                label: `akhir pekan (${formatCivil(saturday)})`,
                isRelative: true,
                rangeDays: [saturday, sunday],
            },
            dateIssue: null,
        };
    }

    if (/\b(minggu|pekan) depan\b/.test(normalized)) {
        const daysUntilNextMonday = (1 - now.getDay() + 7) % 7 || 7;
        const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysUntilNextMonday);
        const rangeDays = Array.from(
            { length: 7 },
            (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i),
        );

        return {
            dateRef: {
                year: start.getFullYear(),
                month: start.getMonth(),
                label: `minggu depan (${formatCivil(start)})`,
                isRelative: true,
                rangeDays,
            },
            dateIssue: null,
        };
    }

    const weekdayMatch = normalized.match(
        /\b(minggu|redite|senin|soma|selasa|anggara|rabu|buda|kamis|wraspati|jumat|sukra|sabtu|saniscara)\s+(ini|depan|nanti|besok)\b/,
    );
    if (weekdayMatch) {
        const targetDow = WEEKDAY_OFFSET_MAP[weekdayMatch[1]];
        const modifier = weekdayMatch[2];
        let diff = (targetDow - now.getDay() + 7) % 7;

        if (modifier === 'depan' && diff <= 2) {
            diff += 7;
        } else if ((modifier === 'nanti' || modifier === 'besok') && diff === 0) {
            diff = 7;
        }

        const resolved = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff);
        return {
            dateRef: {
                year: resolved.getFullYear(),
                month: resolved.getMonth(),
                day: resolved.getDate(),
                label: `${weekdayMatch[0]} (${formatCivil(resolved)})`,
                isRelative: true,
            },
            dateIssue: null,
        };
    }

    if (/\bbulan depan\b/.test(normalized)) {
        const nextMonthDate = new Date(context.year, context.month + 1, 1);

        return {
            dateRef: {
                year: nextMonthDate.getFullYear(),
                month: nextMonthDate.getMonth(),
                label: `${MONTHS[nextMonthDate.getMonth()]} ${nextMonthDate.getFullYear()}`,
                isRelative: true,
            },
            dateIssue: null,
        };
    }

    if (/\bbulan lalu\b/.test(normalized)) {
        const prevMonthDate = new Date(context.year, context.month - 1, 1);

        return {
            dateRef: {
                year: prevMonthDate.getFullYear(),
                month: prevMonthDate.getMonth(),
                label: `${MONTHS[prevMonthDate.getMonth()]} ${prevMonthDate.getFullYear()}`,
                isRelative: true,
            },
            dateIssue: null,
        };
    }

    // ISO YYYY MM DD
    const ymdMatch = normalized.match(/\b((?:19|2\d|30)\d{2})\s+(\d{1,2})\s+(\d{1,2})\b/);
    if (ymdMatch) {
        const year = Number(ymdMatch[1]);
        const month = Number(ymdMatch[2]) - 1;
        const day = Number(ymdMatch[3]);

        if (!isValidCivilDate(year, month, day)) {
            return {
                dateRef: null,
                dateIssue: {
                    type: 'invalid_date',
                    message: `Tanggal **${day}-${month + 1}-${year}** tidak valid di kalender Masehi.`,
                    year,
                },
            };
        }

        if (!isSupportedYear(year)) {
            return {
                dateRef: null,
                dateIssue: {
                    type: 'out_of_range',
                    message: `Data Kalender Bali di aplikasi ini tersedia untuk tahun **${MIN_YEAR}–${MAX_YEAR}** (tahun ${year} berada di luar jangkauan).`,
                    year,
                },
            };
        }

        return {
            dateRef: { year, month, day, label: `${day} ${MONTHS[month]} ${year}` },
            dateIssue: null,
        };
    }

    // Numeric DD MM YYYY (e.g. "18 04 2026" or "18 04 3000" after slash/dash cleanup)
    const dmyMatch = normalized.match(/\b(\d{1,2})\s+(\d{1,2})\s+((?:19|2\d|30)\d{2})\b/);

    if (dmyMatch) {
        const day = Number(dmyMatch[1]);
        const month = Number(dmyMatch[2]) - 1;
        const year = Number(dmyMatch[3]);

        if (!isValidCivilDate(year, month, day)) {
            return {
                dateRef: null,
                dateIssue: {
                    type: 'invalid_date',
                    message: `Tanggal **${day}-${month + 1}-${year}** tidak ditemukan di kalender Masehi.`,
                    year,
                },
            };
        }

        if (!isSupportedYear(year)) {
            return {
                dateRef: null,
                dateIssue: {
                    type: 'out_of_range',
                    message: `Data Kalender Bali di aplikasi ini tersedia untuk tahun **${MIN_YEAR}–${MAX_YEAR}** (tahun ${year} berada di luar jangkauan).`,
                    year,
                },
            };
        }

        return {
            dateRef: {
                year,
                month,
                day,
                label: `${day} ${MONTHS[month]} ${year}`,
            },
            dateIssue: null,
        };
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

        const hasExplicitYear = Number.isInteger(nextToken) && nextToken >= 1900 && nextToken <= 3100;
        const year = hasExplicitYear ? nextToken : context.year;
        const day = Number.isInteger(prevToken) && prevToken >= 1 && prevToken <= 31 ? prevToken : undefined;

        if (day !== undefined && !isValidCivilDate(year, monthIdx, day)) {
            return {
                dateRef: null,
                dateIssue: {
                    type: 'invalid_date',
                    message: `Tanggal **${day} ${MONTHS[monthIdx]} ${year}** tidak ada di kalender Masehi.`,
                    year,
                },
            };
        }

        if (hasExplicitYear && !isSupportedYear(year)) {
            return {
                dateRef: null,
                dateIssue: {
                    type: 'out_of_range',
                    message: `Data Kalender Bali di aplikasi ini tersedia untuk rentang tahun **${MIN_YEAR}–${MAX_YEAR}** (tahun ${year} belum tersedia).`,
                    year,
                },
            };
        }

        return {
            dateRef: {
                year,
                month: monthIdx,
                day,
                label: day ? `${day} ${MONTHS[monthIdx]} ${year}` : `${MONTHS[monthIdx]} ${year}`,
            },
            dateIssue: null,
        };
    }

    // "tanggal 18" without month name -> use currently open month & year
    const dayOnlyMatch = normalized.match(/\btanggal\s+(\d{1,2})\b/);

    if (dayOnlyMatch) {
        const day = Number(dayOnlyMatch[1]);

        if (!isValidCivilDate(context.year, context.month, day)) {
            return {
                dateRef: null,
                dateIssue: {
                    type: 'invalid_date',
                    message: `Bulan **${MONTHS[context.month]} ${context.year}** tidak memiliki tanggal **${day}**.`,
                    year: context.year,
                },
            };
        }

        return {
            dateRef: {
                year: context.year,
                month: context.month,
                day,
                label: `${day} ${MONTHS[context.month]} ${context.year}`,
            },
            dateIssue: null,
        };
    }

    // Standalone out-of-range year mention (e.g., "galungan tahun 2024")
    const yearOnlyMatch = normalized.match(/\b((?:19|2\d|30)\d{2})\b/);
    if (yearOnlyMatch) {
        const year = Number(yearOnlyMatch[1]);
        if (!isSupportedYear(year)) {
            return {
                dateRef: null,
                dateIssue: {
                    type: 'out_of_range',
                    message: `Kalender Bali pada aplikasi ini mencakup tahun **${MIN_YEAR}–${MAX_YEAR}**, sehingga data tahun **${year}** belum tersedia.`,
                    year,
                },
            };
        }
    }

    return { dateRef: null, dateIssue: null };
}

export function extractDateReference(
    normalized: string,
    context: { year: number; month: number },
): DateReference | null {
    return extractDateReferenceDetailed(normalized, context).dateRef;
}

export function isPrefixMatchEvent(eventName: string): boolean {
    return EVENT_TARGETS.some((target) => target.name === eventName && Boolean(target.prefixMatch));
}

export function detectTargetEvent(normalized: string): string | null {
    for (const target of EVENT_TARGETS) {
        if (target.terms.some((term) => normalized.includes(term))) {
            return target.name;
        }
    }

    // Fuzzy check per token for minor typos like "galungn" or "sarswati"
    const words = normalized.split(' ').filter((w) => w.length >= 4);

    for (const target of EVENT_TARGETS) {
        if (
            target.terms.some(
                (term) => !term.includes(' ') && term.length >= 5 && words.some((w) => wordSimilarity(w, term) >= 0.76),
            )
        ) {
            return target.name;
        }
    }

    return null;
}

export function detectWarigaAspect(normalized: string): WarigaAspect | null {
    if (/\b(bhatara|pelindung|dewa)(?:nya)?\b/.test(normalized)) {
        return 'bhatara';
    }
    if (/\b(urip|neptu)(?:nya)?\b/.test(normalized)) {
        return 'urip';
    }
    if (/\b(eka jala rsi|panca suda|rakam|pararasan|jejepan|lintang|watek|pratithi)(?:nya)?\b/.test(normalized)) {
        return 'wariga_detail';
    }
    if (
        /\b(wewaran|saptawara|pancawara|triwara|ekawara|dasawara|caturwara|sadwara|astawara|sangawara|dwiwara)(?:nya)?\b/.test(
            normalized,
        )
    ) {
        return 'wewaran';
    }
    if (/\bwuku(?:nya)?\b/.test(normalized)) {
        return 'wuku';
    }
    if (/\bingkel(?:nya)?\b/.test(normalized)) {
        return 'ingkel';
    }
    if (/\b(sasih|penanggal|pangelong|saka)(?:nya)?\b/.test(normalized)) {
        return 'sasih';
    }
    if (/\b(kenapa|mengapa|alasan|kok|sebab|faktor)\b/.test(normalized)) {
        return 'dewasa_reason';
    }

    return null;
}

export function analyzeQuery(raw: string, context: { year: number; month: number }, hasActivity: boolean): ParsedQuery {
    const normalized = normalizeIndonesian(raw);
    const tokens = tokenizeNlp(normalized, true);
    const stemmedTokens = tokens.map(stemIndonesianWord);
    const { dateRef, dateIssue } = extractDateReferenceDetailed(normalized, context);
    const targetEvent = detectTargetEvent(normalized);
    const warigaAspect = detectWarigaAspect(normalized);

    const hasCalendarTerm =
        /\b(dewasa|rerainan|wuku|wewaran|sasih|ingkel|saka|urip|bhatara|galungan|nyepi|kuningan|saraswati|pagerwesi|tumpek|purnama|tilem|kajeng|kalender bali|wariga|otonan|penanggal|pangelong|yadnya|piodalan|melukat|banten|canang|penjor|sulinggih|tri hita karana|desa kala patra)\b/.test(
            normalized,
        );

    const isGreeting =
        /^(halo|hai|hi|hello|pagi|siang|sore|malam|selamat pagi|selamat siang|selamat sore|selamat malam|om swastyastu|swastyastu|permisi|tes|test|ping)\b/.test(
            normalized,
        ) && tokens.length <= 5;

    const isPhaticOrThanks =
        /^(terima kasih|makasih|thanks|thank you|suwun|suksma|matur suksma|apa kabar|gimana kabarnya|lagi apa|lagi ngapain|kamu siapa|siapa kamu|bosan|gabut|capek|ngantuk|lapar|oke|sip|mantap|siap|dadah|bye)\b/.test(
            normalized,
        ) || /\b(terima kasih|makasih|matur suksma|suwun)\b/.test(normalized);

    const isMythOrTrap =
        /\b(katanya|beneran|benarkah|memangnya|emang|mitos|fakta|selalu tanggal|setahun sekali|auto|langsung sial|pasti cerai|pasti kaya|hanya di bali|cuma di bali)\b/.test(
            normalized,
        );

    const isFollowUp =
        /^(kalau|terus|lalu|nah|oke|lantas|bagaimana dengan|gimana kalau|selain itu|trus|kalo)\b/.test(normalized) ||
        /\b(hari itu|tanggal itu|hari tersebut|tanggal tersebut|waktunya)\b/.test(normalized);

    const hasDefinitionFrame =
        /^(apa|pengertian|jelaskan|arti|maksud|kenapa|mengapa|sebutkan|urutan|daftar|makna|beda|boleh|urip|rangkaian|ceritakan|cerita|fungsi|tujuan|cara)\b/.test(
            normalized,
        ) ||
        /\b(apa itu|apa sih|pengertian|artinya|maksud|apa saja|urutan|makna|beda|bedanya|perbedaan|kenapa disebut|sejarah|filosofi)\b/.test(
            normalized,
        );

    const hasExplicitQuestionOrEvalFrame =
        /\?/.test(raw) ||
        /^(kapan|tanggal berapa|hari apa|cek|cari|carikan|evaluasi|hitung|pilih|rekomendasi|rekomen|bolehkah|baguskah|cocokkah|apakah)\b/.test(
            normalized,
        ) ||
        /\b(bulan ini|bulan depan|minggu depan|akhir pekan|terpilih|tanggal ini|hari ini|besok|lusa)\b/.test(
            normalized,
        );

    const hasQualityEvalWord =
        /\b(dewasa|padewasan|ala ayuning|pantangan|larangan|rekomendasi|bolehkah|baguskah|cocokkah)\b/.test(
            normalized,
        ) ||
        (/\b(baik|bagus|cocok|tepat|ideal|selaras|aman)\b/.test(normalized) &&
            !/\b(baik baik|kabar baik|sangat baik baik|lebih baik|orang baik|baik hati|ide bagus|saran hidup)\b/.test(
                normalized,
            ) &&
            (hasCalendarTerm ||
                dateRef !== null ||
                isFollowUp ||
                /\b(hari|tanggal|bulan|minggu|besok|lusa|kapan|cek|waktu)\b/.test(normalized) ||
                /\b(baik|bagus|cocok|aman)\s+(?:untuk|buat)\b/.test(normalized) ||
                (hasActivity && /\buntuk\b/.test(normalized) && /\?/.test(raw))));

    const asksDewasaTerms =
        /\b(dewasa|padewasan|ala ayuning|pantangan|larangan|rekomendasi)\b/.test(normalized) ||
        (hasQualityEvalWord &&
            (hasExplicitQuestionOrEvalFrame ||
                hasCalendarTerm ||
                dateRef !== null ||
                isFollowUp ||
                /\b(baik|bagus|cocok|aman)\s+(?:untuk|buat)\b/.test(normalized)));
    const asksRerainan =
        /\b(rerainan|purnama|tilem|kajeng kliwon|tumpek|anggar kasih|buda wage|buda kliwon|hari suci)\b/.test(
            normalized,
        );
    const asksImportant = /\b(libur|cuti|fakultatif|peringatan|hari penting)\b/.test(normalized);
    const asksNextEvent =
        targetEvent !== null &&
        /\b(kapan|berikutnya|terdekat|selanjutnya|jatuh|tanggal berapa|berapa hari lagi)\b/.test(normalized);

    const hasCalendarTarget =
        (dateRef !== null &&
            (!dateRef.isRelative ||
                asksDewasaTerms ||
                asksRerainan ||
                asksImportant ||
                warigaAspect !== null ||
                targetEvent !== null ||
                /\b(tanggal|hari apa|ada apa|info|cek|detail|kalender|libur|peringatan|acara)\b/.test(normalized) ||
                (/\?/.test(raw) && hasActivity))) ||
        /\b(bulan ini|terpilih|terdekat|berikutnya|selanjutnya|tanggal berapa|tanggal ini)\b/.test(normalized);

    const hasExplicitEvaluationCue =
        asksDewasaTerms ||
        Boolean(
            hasActivity &&
            (/\b(kapan|tanggal berapa|hari apa|bulan|minggu depan|akhir pekan|cek|cari|carikan|evaluasi|hitung|pilih)\b/.test(
                normalized,
            ) ||
                (dateRef && !dateRef.isRelative)),
        );

    const hasMathExpression = /\b\d+\s*[+\-*/x:]\s*\d+\b/i.test(raw);
    const hasOutOfScopeTopic =
        (hasMathExpression ||
            /\b(cuaca|hujan|gempa|togel|lotre|judi|nomor|saham|bitcoin|kripto|crypto|resep|masak|kode|coding|program|python|javascript|politik|presiden|skor bola|film|lagu|lirik|matematika|kalkulus|ibukota|ibu kota|jam berapa|pukul berapa)\b/.test(
                normalized,
            )) &&
        !hasCalendarTerm;

    // Discourse-level pragmatic signals (generalizable across unseen sentences)
    const hasHypotheticalCue =
        /\b(seandainya|andai|andaikan|misalkan|misalnya saja|umpama|bayangkan|apa jadinya|bagaimana jadinya|apa yang terjadi jika|apa yang terjadi kalau|kira kira kalau|kalau misalnya)\b/.test(
            normalized,
        ) ||
        (/\bkalau\b/.test(normalized) &&
            /\b(tidak ada|hilang|dihapus|sebulan penuh|setahun penuh|setiap hari|selamanya|dunia terbalik|jadi dua)\b/.test(
                normalized,
            ));

    const hasFigurativeCue =
        (/\b(bagaikan|ibarat|seumpama|laksana)\b/.test(normalized) &&
            /\b(hidup|hati|jiwa|perasaan|cinta|pikiran|nasib|dompet|gelap|terang|badai|sunyi|sepi|purnama|tilem|nyepi|pangelong|penanggal|wuku)\b/.test(
                normalized,
            )) ||
        (/\b(seperti|kayak)\b/.test(normalized) &&
            /\b(hidupku|hatiku|perasaanku|jiwaku|nasibku|dompetku|kenangan|move on|gelap|mendung|badai|sunyi|patah hati|pangelong|tilem|purnama|nyepi)\b/.test(
                normalized,
            )) ||
        /\bdompet(?:ku|nya)?\b.*\b(kering|kempes|tipis|sekarat|menangis|kosong)\b/.test(normalized) ||
        /\b(hati|hidup|jiwa|perasaan)(?:ku|nya)?\b.*\b(pangelong|tilem|nyepi|sunyi|gelap terus)\b/.test(normalized) ||
        /\b(hati yang sunyi|nyepi di hati|hidupku gelap|kapan terang|move on dari|patah hati|beban hidup)\b/.test(
            normalized,
        );

    const hasSarcasmOrIrony =
        (/\b(bagus sangat|cocok sangat|hari terbaik|mantap sangat|luar biasa)\b/.test(normalized) &&
            /\b(nangis|galau|bengong|bolos|kabur|nyerah|stres|overthinking|tidur seharian|malas|buang duit|patah hati|di pojokan)\b/.test(
                normalized,
            )) ||
        /\b(pasti gara gara wuku|salah wuku|kenapa hidup saya gini|emang alam semesta benci)\b/.test(normalized);

    const hasHumorMarker =
        /\b(wkwk|haha|hehe|push rank|lose streak|gacha|sultan|kaya mendadak|dalam semalam|miliarder|pesugihan|tuyul|dukun|waifu|husbu|anime|mager|rebahan|jomblo|gebetan|crush|ajaib|kelar sendiri|alien|mars|zombie)\b/.test(
            normalized,
        ) ||
        /\b(kapan\s+(?:saya\s+)?(?:bisa\s+)?(?:jadi\s+)?(?:kaya|tajir|sultan|miliarder))\b/.test(normalized) ||
        /\b(nikah sama|menikah dengan|pindah ke planet|otonan untuk hp|otonan kucing|balikan mantan|ngajak balikan mantan)\b/.test(
            normalized,
        ) ||
        hasSarcasmOrIrony;

    const hasCurhatOrEmotion =
        (/\b(aduh|duh|hadeh|astaga|capek|lelah|pusing|mumet|penat|stres|overthinking|galau|sedih|kesel|sebel|mletup|meledak|berantakan|hancur|kacau|aneh|kosong|hampa|jenuh|bosan|gabut|ngantuk|lapar|healing|kabur|nyerah|nangis|bete|badmood|bingung|kangen|kecewa|sakit hati|patah hati|membaik|ruwet|gak baik baik|tidak baik baik|banyak pikiran)\b/.test(
            normalized,
        ) ||
            /\b(nak|tiang|cang|kenken|jeg|keto)\b/.test(normalized) ||
            (/\b(tugas|skripsi|bos|dosen|kuliah|mantan|hidupku|hariku|rasanya|kayaknya|tiba tiba)\b/.test(normalized) &&
                !asksDewasaTerms &&
                !hasCalendarTerm)) &&
        !hasCalendarTerm &&
        !asksDewasaTerms &&
        !hasSarcasmOrIrony;

    const hasVagueUnderspecified =
        /\b(sesuatu|hal tertentu|apa ya)\b/.test(normalized) && !hasCalendarTerm && !asksDewasaTerms && !targetEvent;

    const hasPersonalCue =
        /\b(siapa nama saya|namaku siapa|rumahku di mana|alamat saya|tinggal di mana|umur saya|umurku berapa|saya lahir kapan|tanggal lahir saya|pacarku siapa|jodohku siapa|kapan saya pernikahan|rekening saya|password|nomor hp|asal kamu|kamu tinggal di mana|umur kamu|siapa pacarmu|kamu laki|nasibku|ramal nasib|ramal jodoh)\b/.test(
            normalized,
        ) ||
        (/\b(saya|aku|namaku|umurku|pacarku|jodohku|nasibku|rumahku)\b/.test(normalized) &&
            /\b(siapa|di mana|berapa|bagaimana nasib|cocok sama dia)\b/.test(normalized) &&
            !dateRef &&
            !hasCalendarTerm);

    const hasCulturalTopic =
        /\b(penjor|otonan|catur brata|melukat|panca yadnya|tri hita karana|sapuh leger|ogoh ogoh|banten|canang|sulinggih|desa kala patra|piodalan|ngaben|pitra yadnya|manusa yadnya|dewa yadnya|bhuta yadnya|rsi yadnya|filosofi|makna|sejarah|tradisi|budaya|upacara|adat|mitos|katanya|benarkah)\b/.test(
            normalized,
        ) ||
        (hasDefinitionFrame && targetEvent !== null);

    const hasCalendarConcept =
        /\b(wuku|wewaran|saptawara|pancawara|triwara|ekawara|dasawara|caturwara|sadwara|astawara|sangawara|dwiwara|urip|neptu|sasih|saka|penanggal|pangelong|ngunaratri|ingkel|bhatara|rerainan)(?:nya)?\b|\b(nampih sasih|eka jala rsi|panca suda|rakam|pararasan|jejepan|lintang|watek|pratithi|dewasa ayu|padewasan|ala ayuning dewasa|uncal balung|rangda tiga|tanpa guru|semut sedulur|kala gotongan|rentang tahun)\b/.test(
            normalized,
        );

    const discourseScores: Record<DiscourseIntent, number> = {
        'Calendar Information': 0,
        'Dewasa Ayu Evaluation': 0,
        'Date Inquiry': 0,
        'Cultural Explanation': 0,
        'Casual Conversation': 0,
        'Humor and Absurd': 0,
        'Figurative Language': 0,
        'Hypothetical Question': 0,
        'Personal Information': 0,
        'Ambiguous Intent': 0,
        'Out of Scope': 0,
    };

    if (hasHypotheticalCue) discourseScores['Hypothetical Question'] += 3.8;
    if (hasFigurativeCue) discourseScores['Figurative Language'] += 3.9;
    if (hasHumorMarker) discourseScores['Humor and Absurd'] += 3.7;
    if (hasPersonalCue) discourseScores['Personal Information'] += 3.8;

    const isEverydayStatement =
        tokens.length >= 3 &&
        !/\?/.test(raw) &&
        !/^(apa|siapa|kapan|di mana|kenapa|mengapa|bagaimana|berapa|cek|cari|carikan|jelaskan|sebutkan|tolong)\b/.test(
            normalized,
        ) &&
        !hasCalendarTerm &&
        !hasCalendarTarget &&
        !hasExplicitEvaluationCue &&
        !asksImportant &&
        !asksRerainan &&
        !asksNextEvent &&
        warigaAspect === null &&
        !hasOutOfScopeTopic &&
        !hasVagueUnderspecified &&
        !hasDefinitionFrame;

    if (
        isGreeting ||
        ((isPhaticOrThanks || hasCurhatOrEmotion || isEverydayStatement) && !hasCalendarTerm && !hasVagueUnderspecified)
    ) {
        discourseScores['Casual Conversation'] += isGreeting || isPhaticOrThanks || hasCurhatOrEmotion ? 3.9 : 3.2;
    }

    if (hasOutOfScopeTopic) {
        discourseScores['Out of Scope'] += 4.0;
    }

    if ((hasCulturalTopic && (hasDefinitionFrame || isMythOrTrap || !hasCalendarTarget)) || isMythOrTrap) {
        discourseScores['Cultural Explanation'] += isMythOrTrap ? 3.2 : 2.9;
    }

    if (hasCalendarConcept && (hasDefinitionFrame || !hasCalendarTarget)) {
        discourseScores['Calendar Information'] += 3.0;
    }

    if (hasCalendarTarget || targetEvent || asksRerainan || asksImportant || warigaAspect !== null) {
        discourseScores['Date Inquiry'] += 2.6;
        if (asksNextEvent || (hasCalendarTarget && dateRef?.day)) discourseScores['Date Inquiry'] += 1.0;
    }

    if (
        hasExplicitEvaluationCue &&
        !hasHypotheticalCue &&
        !hasFigurativeCue &&
        !hasHumorMarker &&
        !hasPersonalCue &&
        !isMythOrTrap &&
        !hasOutOfScopeTopic
    ) {
        discourseScores['Dewasa Ayu Evaluation'] += (asksDewasaTerms ? 1.8 : 0) + (hasActivity ? 1.8 : 0);
        if (/\b(dewasa|padewasan|ala ayuning)\b/.test(normalized)) {
            discourseScores['Dewasa Ayu Evaluation'] += 1.6;
        }
        if (
            hasCalendarTarget ||
            dateRef ||
            /\b(bulan|rekomendasi|cari|cek|cocok|baik|bagus|tanggal berapa)\b/.test(normalized)
        ) {
            discourseScores['Dewasa Ayu Evaluation'] += 0.8;
        }
    }

    // Ambiguity: very short / bare tokens / vague underspecified requests / empty-context follow-ups / bare activity without evaluation request
    if (
        !normalized ||
        tokens.length === 0 ||
        /^\d{1,2}$/.test(normalized) ||
        hasVagueUnderspecified ||
        (tokens.length === 1 &&
            !isGreeting &&
            !isPhaticOrThanks &&
            !targetEvent &&
            !hasCalendarConcept &&
            !hasCurhatOrEmotion) ||
        (tokens.length <= 2 &&
            !isGreeting &&
            !isPhaticOrThanks &&
            !targetEvent &&
            !hasCalendarConcept &&
            !hasCurhatOrEmotion &&
            !hasOutOfScopeTopic &&
            !hasHumorMarker &&
            !hasExplicitEvaluationCue &&
            !dateRef) ||
        (isFollowUp && !hasCalendarTarget && !hasActivity && !targetEvent && !hasHypotheticalCue && tokens.length <= 3)
    ) {
        discourseScores['Ambiguous Intent'] += 3.6;
    }

    // Pick winning DiscourseIntent
    let discourseIntent: DiscourseIntent = 'Ambiguous Intent';
    let bestDiscourseScore = 0.4;

    const discoursePriority: DiscourseIntent[] = [
        'Hypothetical Question',
        'Figurative Language',
        'Personal Information',
        'Humor and Absurd',
        'Out of Scope',
        'Casual Conversation',
        'Cultural Explanation',
        'Dewasa Ayu Evaluation',
        'Date Inquiry',
        'Calendar Information',
        'Ambiguous Intent',
    ];

    for (const candidate of discoursePriority) {
        if (discourseScores[candidate] > bestDiscourseScore) {
            bestDiscourseScore = discourseScores[candidate];
            discourseIntent = candidate;
        }
    }

    const requiresCalendarEval =
        discourseIntent === 'Dewasa Ayu Evaluation' ||
        discourseIntent === 'Date Inquiry' ||
        (discourseIntent === 'Calendar Information' && hasCalendarTarget);

    const scores: Record<ChatIntent, number> = {
        definition: 0,
        dewasa_day: 0,
        dewasa_month: 0,
        rerainan: 0,
        important_days: 0,
        next_event: 0,
        day_info: 0,
        general: 0.1,
    };

    if (hasDefinitionFrame) scores.definition += 2.2;
    if (isMythOrTrap) scores.definition += 2.8;
    if (warigaAspect !== null && !hasCalendarTarget) scores.definition += 1.5;
    if (hasCalendarTarget && !isMythOrTrap) scores.definition -= 1.6;
    if (dateRef?.day && !isMythOrTrap) scores.definition -= 2.2;

    const wantsSpecificDay =
        Boolean(dateRef?.day) ||
        /\b(terpilih|tanggal ini|hari ini|besok|lusa|kemarin|hari itu|tanggal itu)\b/.test(normalized);
    const wantsMonthOrList = /\b(bulan|rekomendasi|cari|daftar|kapan|minggu depan|akhir pekan|pilihan)\b/.test(
        normalized,
    );

    if (asksDewasaTerms || hasActivity) {
        const base = (asksDewasaTerms ? 1.8 : 0) + (hasActivity ? 2.0 : 0);
        if (wantsSpecificDay && !wantsMonthOrList && !dateRef?.rangeDays) {
            scores.dewasa_day += base + 1.2;
        } else {
            scores.dewasa_month += base + (wantsMonthOrList || dateRef?.rangeDays ? 1.2 : 0.6);
        }
        if (isMythOrTrap && !hasCalendarTarget) {
            scores.dewasa_day -= 1.8;
            scores.dewasa_month -= 1.8;
        }
    }

    if (targetEvent !== null) {
        if (asksNextEvent) {
            scores.next_event += 3.5;
        } else if (!hasDefinitionFrame && !isMythOrTrap && !dateRef?.day) {
            scores.next_event += 2.0;
        }
    }

    if (asksRerainan) {
        scores.rerainan += 2.5;
        if (hasDefinitionFrame && !hasCalendarTarget) {
            scores.rerainan -= 1.5;
        }
    }

    if (asksImportant) {
        scores.important_days += 2.8;
    }

    if (dateRef?.day && !isMythOrTrap && !hasOutOfScopeTopic) scores.day_info += 2.1;
    if (/\b(terpilih|info tanggal|cek tanggal|detail tanggal|hari ini ada apa|besok ada apa)\b/.test(normalized)) {
        scores.day_info += 2.0;
    }
    if (warigaAspect !== null && hasCalendarTarget) {
        scores.day_info += 1.9;
    }
    if (hasOutOfScopeTopic) {
        scores.general += 4.0;
    }

    let intent: ChatIntent = 'general';
    let bestScore = scores.general;

    for (const candidate of [
        'definition',
        'dewasa_day',
        'dewasa_month',
        'next_event',
        'rerainan',
        'important_days',
        'day_info',
    ] as const) {
        if (scores[candidate] > bestScore) {
            bestScore = scores[candidate];
            intent = candidate;
        }
    }

    return {
        original: raw,
        normalized,
        tokens,
        stemmedTokens,
        intent,
        intentScores: scores,
        discourseIntent,
        discourseScores,
        dateRef,
        dateIssue,
        targetEvent,
        hasCalendarTarget,
        warigaAspect,
        isMythOrTrap,
        isGreeting,
        isFollowUp,
        hasHumorMarker,
        hasSarcasmOrIrony,
        hasFigurativeCue,
        hasHypotheticalCue,
        hasPersonalCue,
        requiresCalendarEval,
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
