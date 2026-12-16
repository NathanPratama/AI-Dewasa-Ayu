import { BalineseDate, BalineseDateUtil } from 'balinese-date-js-lib';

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
    { bali: 'Redite', civil: 'Min' },
    { bali: 'Soma', civil: 'Sen' },
    { bali: 'Anggara', civil: 'Sel' },
    { bali: 'Buda', civil: 'Rab' },
    { bali: 'Wraspati', civil: 'Kam' },
    { bali: 'Sukra', civil: 'Jum' },
    { bali: 'Saniscara', civil: 'Sab' },
] as const;

const RAHINAN_RANK = [
    'Nyepi',
    'Galungan',
    'Kuningan',
    'Saraswati',
    'Siwa Ratri',
    'Pager Wesi',
    'Tawur Agung Kasanga',
    'Ngembak Geni',
    'Tumpek Landep',
    'Tumpek Uduh',
    'Tumpek Kandang',
    'Tumpek Wayang',
    'Purnama',
    'Tilem',
    'Kajeng Kliwon',
    'Anggara Kasih',
    'Buda Cemeng',
];

export const PANCA_TONE: Record<string, string> = {
    Umanis: 'bg-[#f7f3ea] text-[#24170f] ring-[#e4d7bf]',
    Paing: 'bg-[#8f1d2c] text-[#fffaf3]',
    Pon: 'bg-[#e2b340] text-[#24170f]',
    Wage: 'bg-[#24170f] text-[#f7f1e4]',
    Kliwon: 'bg-[#1d4e89] text-white',
};

export const INGKEL_MEANING: Record<string, string> = {
    Wong: 'manusia',
    Sato: 'hewan berkaki empat',
    Mina: 'ikan',
    Manuk: 'burung',
    Taru: 'tumbuh-tumbuhan',
    Buku: 'pustaka',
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
    ingkel: string;
    rahinan: string[];
}

export function dateKey(date: Date): string {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${date.getFullYear()}-${month}-${day}`;
}

export function readDay(date: Date, inMonth = true): BaliDay {
    const bali = new BalineseDate(date);

    return {
        key: dateKey(date),
        date,
        day: date.getDate(),
        inMonth,
        saka: bali.saka,
        sasih: bali.sasih.name,
        phase: bali.sasihDayInfo.name,
        phaseDays: [...bali.sasihDay],
        wuku: bali.wuku.name,
        sapta: bali.saptaWara.name,
        panca: bali.pancaWara.name,
        tri: bali.triWara.name,
        ingkel: bali.ingkel.name,
        rahinan: BalineseDateUtil.getRahinan(bali).map((item) => item.name),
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

export function leadRahinan(names: string[]): string | null {
    if (names.length === 0) {
        return null;
    }

    return [...names].sort((left, right) => rank(left) - rank(right))[0] ?? null;
}

export function formatCivil(date: Date): string {
    return new Intl.DateTimeFormat('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    }).format(date);
}

function rank(name: string): number {
    const index = RAHINAN_RANK.indexOf(name);

    return index === -1 ? RAHINAN_RANK.length : index;
}
