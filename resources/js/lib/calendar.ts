import { BalineseDate, BalineseDateUtil } from 'balinese-date-js-lib';

export const MIN_YEAR = 2026;
export const MAX_YEAR = 3000;

export function isSupportedYear(value: number): boolean {
    return Number.isInteger(value) && value >= MIN_YEAR && value <= MAX_YEAR;
}

export const MONTHS = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
] as const;

export const WEEKDAYS = [
    { bali: 'Redite', civil: 'Min', label: 'Minggu' },
    { bali: 'Soma', civil: 'Sen', label: 'Senin' },
    { bali: 'Anggara', civil: 'Sel', label: 'Selasa' },
    { bali: 'Buda', civil: 'Rab', label: 'Rabu' },
    { bali: 'Wraspati', civil: 'Kam', label: 'Kamis' },
    { bali: 'Sukra', civil: 'Jum', label: 'Jumat' },
    { bali: 'Saniscara', civil: 'Sab', label: 'Sabtu' },
] as const;

export const BHATARA: Record<string, string> = {
    Sinta: 'Yama',
    Landep: 'Mahadewa',
    Ukir: 'Mahayakti',
    Kulantir: 'Langsur',
    Tolu: 'Bayu',
    Gumbreg: 'Candra',
    Wariga: 'Asmara',
    Warigadean: 'Maharesi',
    Julungwangi: 'Sambu',
    Sungsang: 'Gana',
    Dungulan: 'Kamajaya',
    Kuningan: 'Indra',
    Langkir: 'Kala',
    Medangsia: 'Brahma',
    Pujut: 'Guritna',
    Pahang: 'Tantra',
    Krulut: 'Wisnu',
    Merakih: 'Suranggana',
    Tambir: 'Siwa',
    Medangkungan: 'Basuki',
    Matal: 'Sakri',
    Uye: 'Kowera',
    Menail: 'Citragotra',
    Prangbakat: 'Bisma',
    Bala: 'Durga',
    Ugu: 'Singajanma',
    Wayang: 'Sri',
    Klawu: 'Sadana',
    Dukut: 'Baruna',
    Watugunung: 'Anantaboga',
};

const HARI_RAYA = new Set([
    'Penampahan Galungan',
    'Galungan',
    'Manis Galungan',
    'Kuningan',
    'Nyepi',
    'Ngembak Geni',
    'Tawur Agung Kasanga',
    'Hari Raya Saraswati',
    'Pagerwesi',
    'Siwa Ratri',
    'Tumpek Landep',
    'Tumpek Uduh',
    'Tumpek Krulut',
    'Tumpek Kandang',
    'Tumpek Wayang',
]);

const SASIH_DISPLAY: Record<string, string> = {
    Kadasa: 'Kedasa',
    'Nampih Kadasa': 'Nampih Kedasa',
    Destha: 'Jyestha',
    'Mala Destha': 'Mala Jyestha',
    'Nampih Destha': 'Nampih Jyestha',
};

export interface BaliDay {
    key: string;
    date: Date;
    day: number;
    inMonth: boolean;
    saka: number;
    sasih: string;
    phase: string;
    phaseDays: number[];
    wuku: string;
    sapta: string;
    panca: string;
    tri: string;
    eka: string;
    dwi: string;
    catur: string;
    sad: string;
    asta: string;
    sanga: string;
    dasa: string;
    ingkel: string;
    uripTotal: number;
    ekaJalaRsi: string;
    pancaSuda: string;
    pararasan: string;
    rakam: string;
    jejepan: string;
    lintang: string;
    watekAlit: string;
    watekMadya: string;
    pratithiSamutPada: string;
    rahinan: string[];
    rawRahinan: string[];
}

export function dateKey(date: Date): string {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${date.getFullYear()}-${month}-${day}`;
}

export function formatDateId(date: Date): string {
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');

    return `${day}-${month}-${date.getFullYear()}`;
}

export function readDay(date: Date, inMonth = true): BaliDay {
    const bali = new BalineseDate(date);
    const rawRahinan = BalineseDateUtil.getRahinan(bali).map((item) => item.name);
    const sapta = bali.saptaWara.name;
    const panca = bali.pancaWara.name;
    const wuku = bali.wuku.name;
    const sasih = bali.sasih.name;
    const phase = bali.sasihDayInfo.name;

    return {
        key: dateKey(date),
        date,
        day: date.getDate(),
        inMonth,
        saka: bali.saka,
        sasih,
        phase,
        phaseDays: [...bali.sasihDay],
        wuku,
        sapta,
        panca,
        tri: bali.triWara.name,
        eka: bali.ekaWara.name,
        dwi: bali.dwiWara.name,
        catur: bali.caturWara.name,
        sad: bali.sadWara.name,
        asta: bali.astaWara.name,
        sanga: bali.sangaWara.name,
        dasa: bali.dasaWara.name,
        ingkel: bali.ingkel.name,
        uripTotal: bali.saptaWara.urip + bali.pancaWara.urip,
        ekaJalaRsi: bali.ekaJalaRsi.name,
        pancaSuda: bali.pancaSuda.name,
        pararasan: bali.pararasan.name,
        rakam: bali.rakam.name,
        jejepan: bali.jejepan.name,
        lintang: bali.lintang.name,
        watekAlit: bali.watekAlit.name,
        watekMadya: bali.watekMadya.name,
        pratithiSamutPada: bali.pratithiSamutPada.name,
        rahinan: buildRerainan(rawRahinan, { sapta, panca, wuku, sasih, phase }),
        rawRahinan,
    };
}

export function buildMonth(year: number, month: number): BaliDay[] {
    const first = new Date(year, month, 1);
    const start = new Date(year, month, 1 - first.getDay());
    const cells = Array.from({ length: 42 }, (_, index) => {
        const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);

        return readDay(date, date.getMonth() === month);
    });

    if (cells.slice(35).every((cell) => !cell.inMonth)) {
        return cells.slice(0, 35);
    }

    return cells;
}

export function phaseLabel(day: BaliDay): string {
    if (day.phaseDays.length > 1) {
        return `Ngunaratri ${day.phase} ${day.phaseDays[0]}–${day.phaseDays[1]}`;
    }

    if (day.phase === 'Purnama' || day.phase === 'Tilem') {
        return day.phase;
    }

    return `${day.phase} ${day.phaseDays[0]}`;
}

export function isHariRaya(day: BaliDay): boolean {
    return day.inMonth && day.rahinan.some((name) => HARI_RAYA.has(name));
}

export function wewaran(day: BaliDay): string[] {
    return [day.eka || '–', day.dwi, day.tri, day.catur, day.panca, day.sad, day.sapta, day.asta, day.sanga, day.dasa];
}

export function formatCivil(date: Date): string {
    return new Intl.DateTimeFormat('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    }).format(date);
}

function buildRerainan(
    raw: string[],
    context: { sapta: string; panca: string; wuku: string; sasih: string; phase: string },
): string[] {
    const { sapta, panca, wuku, sasih, phase } = context;
    const sasihLabel = SASIH_DISPLAY[sasih] ?? sasih;
    const list: string[] = [];

    if (wuku === 'Watugunung') {
        if (sapta === 'Buda') list.push('Hari Urip');
        if (sapta === 'Wraspati') list.push('Hari Patetegan');
        if (sapta === 'Sukra') list.push('Hari Pangredanaan');
    }

    if (wuku === 'Ukir' && sapta === 'Redite' && panca === 'Umanis') {
        list.push('Redite Umanis Ukir');
    }

    if ((wuku === 'Ukir' || wuku === 'Klawu') && sapta === 'Sukra' && panca === 'Umanis') {
        list.push('Hari Bhatara Sri');
    }

    if (wuku === 'Krulut' && sapta === 'Saniscara' && panca === 'Kliwon') {
        list.push('Tumpek Krulut');
    }

    if ((wuku === 'Gumbreg' || wuku === 'Matal' || wuku === 'Ugu') && sapta === 'Buda' && panca === 'Kliwon') {
        list.push(`Buda Kliwon ${wuku}`);
    }

    for (const name of raw) {
        if (name === 'Kajeng Kliwon' || name === 'Anggara Kasih' || name === 'Buda Cemeng') {
            continue;
        }

        if (name === 'Saraswati') {
            list.push('Hari Raya Saraswati');
        } else if (name === 'Sabuh Emas') {
            list.push('Sabuh Mas');
        } else if (name === 'Pager Wesi') {
            list.push('Pagerwesi');
        } else if (name === 'Purnama') {
            list.push(`Purnama ${sasihLabel}`);
        } else if (name === 'Tilem') {
            list.push(`Tilem ${sasihLabel}`);
        } else {
            list.push(name);
        }
    }

    if (raw.includes('Kajeng Kliwon')) {
        const lunarSuffix = phase === 'Penanggal' || phase === 'Purnama' ? 'Enyitan' : 'Uwudan';
        list.push(`Kajeng Keliwon ${lunarSuffix}`);
    }

    if (raw.includes('Anggara Kasih')) {
        list.push(`Anggar Kasih ${wuku}`);
    }

    if (raw.includes('Buda Cemeng')) {
        list.push(`Buda Wage ${wuku}`);
    }

    return list;
}
