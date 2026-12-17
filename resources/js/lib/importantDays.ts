import { dateKey, formatDateId, type BaliDay } from '@/lib/calendar';

export type ImportantCategory = 'libur' | 'fakultatif' | 'peringatan';
export type ImportantScope = 'nasional' | 'bali' | 'umum';

export interface ImportantDayItem {
    key: string;
    dateLabel: string;
    day: number;
    title: string;
    category: ImportantCategory;
    scope: ImportantScope;
    isCutiBersama?: boolean;
}

interface HolidayEntry {
    title: string;
    isCutiBersama?: boolean;
}

interface CommemorationRule {
    month: number;
    day: number;
    title: string;
    scope: ImportantScope;
}

const FIXED_NATIONAL_HOLIDAYS: Array<{ month: number; day: number; title: string }> = [
    { month: 1, day: 1, title: 'Tahun Baru Masehi' },
    { month: 5, day: 1, title: 'Hari Buruh Internasional' },
    { month: 6, day: 1, title: 'Hari Lahir Pancasila' },
    { month: 8, day: 17, title: 'Hari Kemerdekaan Republik Indonesia' },
    { month: 12, day: 25, title: 'Hari Raya Natal' },
];

const VARIABLE_HOLIDAYS: Record<string, HolidayEntry[]> = {
    // 2026 (SKB 3 Menteri)
    '2026-01-16': [{ title: 'Isra Mikraj Nabi Muhammad SAW' }],
    '2026-02-16': [{ title: 'Cuti Bersama Tahun Baru Imlek 2577 Kongzili', isCutiBersama: true }],
    '2026-02-17': [{ title: 'Tahun Baru Imlek 2577 Kongzili' }],
    '2026-03-18': [{ title: 'Cuti Bersama Hari Suci Nyepi', isCutiBersama: true }],
    '2026-03-20': [{ title: 'Cuti Bersama Idulfitri 1447 Hijriah', isCutiBersama: true }],
    '2026-03-21': [{ title: 'Hari Raya Idulfitri 1447 Hijriah' }],
    '2026-03-22': [{ title: 'Hari Raya Idulfitri 1447 Hijriah' }],
    '2026-03-23': [{ title: 'Cuti Bersama Idulfitri 1447 Hijriah', isCutiBersama: true }],
    '2026-03-24': [{ title: 'Cuti Bersama Idulfitri 1447 Hijriah', isCutiBersama: true }],
    '2026-05-15': [{ title: 'Cuti Bersama Kenaikan Yesus Kristus', isCutiBersama: true }],
    '2026-05-27': [{ title: 'Hari Raya Iduladha 1447 Hijriah' }],
    '2026-05-28': [{ title: 'Cuti Bersama Hari Raya Iduladha 1447 Hijriah', isCutiBersama: true }],
    '2026-05-31': [{ title: 'Hari Raya Waisak 2570 BE' }],
    '2026-06-16': [{ title: 'Tahun Baru Islam 1448 Hijriah' }],
    '2026-08-25': [{ title: 'Maulid Nabi Muhammad SAW' }],
    '2026-12-24': [{ title: 'Cuti Bersama Hari Raya Natal', isCutiBersama: true }],

    // 2027 (SKB 3 Menteri)
    '2027-01-05': [{ title: 'Isra Mikraj Nabi Muhammad SAW' }],
    '2027-02-05': [{ title: 'Cuti Bersama Tahun Baru Imlek 2578 Kongzili', isCutiBersama: true }],
    '2027-02-06': [{ title: 'Tahun Baru Imlek 2578 Kongzili' }],
    '2027-03-09': [{ title: 'Cuti Bersama Idulfitri 1448 Hijriah', isCutiBersama: true }],
    '2027-03-10': [{ title: 'Hari Raya Idulfitri 1448 Hijriah' }],
    '2027-03-11': [{ title: 'Hari Raya Idulfitri 1448 Hijriah' }],
    '2027-03-12': [{ title: 'Cuti Bersama Idulfitri 1448 Hijriah', isCutiBersama: true }],
    '2027-03-15': [{ title: 'Cuti Bersama Idulfitri 1448 Hijriah', isCutiBersama: true }],
    '2027-03-25': [{ title: 'Cuti Bersama Wafat Yesus Kristus', isCutiBersama: true }],
    '2027-05-17': [{ title: 'Hari Raya Iduladha 1448 Hijriah' }],
    '2027-05-18': [{ title: 'Cuti Bersama Hari Raya Iduladha 1448 Hijriah', isCutiBersama: true }],
    '2027-05-19': [{ title: 'Cuti Bersama Hari Raya Waisak 2571 BE', isCutiBersama: true }],
    '2027-05-20': [{ title: 'Hari Raya Waisak 2571 BE' }],
    '2027-06-06': [{ title: 'Tahun Baru Islam 1449 Hijriah' }],
    '2027-08-15': [{ title: 'Maulid Nabi Muhammad SAW' }],
    '2027-12-24': [{ title: 'Cuti Bersama Hari Raya Natal', isCutiBersama: true }],

    // 2028 (Prakiraan kalender astronomis & Hijriah)
    '2028-01-26': [{ title: 'Tahun Baru Imlek 2579 Kongzili' }],
    '2028-02-26': [{ title: 'Hari Raya Idulfitri 1449 Hijriah' }],
    '2028-02-27': [{ title: 'Hari Raya Idulfitri 1449 Hijriah' }],
    '2028-05-05': [{ title: 'Hari Raya Iduladha 1449 Hijriah' }],
    '2028-05-26': [{ title: 'Tahun Baru Islam 1450 Hijriah' }],
    '2028-06-08': [{ title: 'Hari Raya Waisak 2572 BE' }],
    '2028-08-03': [{ title: 'Maulid Nabi Muhammad SAW' }],
    '2028-12-14': [{ title: 'Isra Mikraj Nabi Muhammad SAW' }],

    // 2029 (Prakiraan kalender astronomis & Hijriah)
    '2029-02-13': [{ title: 'Tahun Baru Imlek 2580 Kongzili' }],
    '2029-02-14': [{ title: 'Hari Raya Idulfitri 1450 Hijriah' }],
    '2029-02-15': [{ title: 'Hari Raya Idulfitri 1450 Hijriah' }],
    '2029-04-24': [{ title: 'Hari Raya Iduladha 1450 Hijriah' }],
    '2029-05-14': [{ title: 'Tahun Baru Islam 1451 Hijriah' }],
    '2029-05-28': [{ title: 'Hari Raya Waisak 2573 BE' }],
    '2029-07-23': [{ title: 'Maulid Nabi Muhammad SAW' }],
    '2029-12-03': [{ title: 'Isra Mikraj Nabi Muhammad SAW' }],

    // 2030 (Prakiraan kalender astronomis & Hijriah)
    '2030-02-02': [{ title: 'Tahun Baru Imlek 2581 Kongzili' }],
    '2030-02-03': [{ title: 'Hari Raya Idulfitri 1451 Hijriah' }],
    '2030-02-04': [{ title: 'Hari Raya Idulfitri 1451 Hijriah' }],
    '2030-04-13': [{ title: 'Hari Raya Iduladha 1451 Hijriah' }],
    '2030-05-03': [{ title: 'Tahun Baru Islam 1452 Hijriah' }],
    '2030-05-17': [{ title: 'Hari Raya Waisak 2574 BE' }],
    '2030-07-12': [{ title: 'Maulid Nabi Muhammad SAW' }],
    '2030-11-22': [{ title: 'Isra Mikraj Nabi Muhammad SAW' }],
};

const FAKULTATIF_MAP: Record<string, string> = {
    'Siwa Ratri': 'Hari Suci Siwa Ratri',
    'Tawur Agung Kasanga': 'Hari Pengrupukan (Tawur Agung Kasanga)',
    'Ngembak Geni': 'Hari Ngembak Geni',
    'Hari Raya Saraswati': 'Hari Saraswati',
    Pagerwesi: 'Hari Pagerwesi',
    'Penampahan Galungan': 'Penampahan Galungan',
    Galungan: 'Hari Raya Galungan',
    'Manis Galungan': 'Umanis Galungan',
    'Penampahan Kuningan': 'Penampahan Kuningan',
    Kuningan: 'Hari Raya Kuningan',
};

const COMMEMORATIONS: CommemorationRule[] = [
    // Januari
    { month: 1, day: 3, title: 'Hari Amal Bhakti Kementerian Agama RI', scope: 'nasional' },
    { month: 1, day: 5, title: 'Hari Korps Wanita Angkatan Laut (KOWAL)', scope: 'nasional' },
    { month: 1, day: 10, title: 'Hari Gerakan Satu Juta Pohon', scope: 'umum' },
    { month: 1, day: 15, title: 'Hari Dharma Samudera', scope: 'nasional' },
    { month: 1, day: 22, title: 'Hari Pejalan Kaki Nasional', scope: 'nasional' },
    { month: 1, day: 25, title: 'Hari Gizi Nasional', scope: 'nasional' },
    { month: 1, day: 31, title: 'Hari Lahir Nahdlatul Ulama (NU)', scope: 'nasional' },

    // Februari
    { month: 2, day: 5, title: 'Peristiwa Kapal Tujuh Provinsi', scope: 'nasional' },
    { month: 2, day: 9, title: 'Hari Pers Nasional', scope: 'nasional' },
    { month: 2, day: 14, title: 'Hari Peringatan Pembela Tanah Air (PETA)', scope: 'nasional' },
    { month: 2, day: 21, title: 'Hari Peduli Sampah Nasional', scope: 'nasional' },
    { month: 2, day: 22, title: 'Hari Istiqlal', scope: 'nasional' },
    { month: 2, day: 27, title: 'Hari Jadi Kota Denpasar', scope: 'bali' },

    // Maret
    { month: 3, day: 1, title: 'Hari Penegakan Kedaulatan Negara (Serangan Umum 1 Maret)', scope: 'nasional' },
    { month: 3, day: 6, title: 'Hari Kostrad', scope: 'nasional' },
    { month: 3, day: 9, title: 'Hari Musik Nasional', scope: 'nasional' },
    { month: 3, day: 11, title: 'Hari Supersemar', scope: 'nasional' },
    { month: 3, day: 23, title: 'Hari Bandung Lautan Api', scope: 'nasional' },
    { month: 3, day: 27, title: 'Hari Jadi Kota Singaraja (Buleleng)', scope: 'bali' },
    { month: 3, day: 30, title: 'Hari Film Nasional', scope: 'nasional' },

    // April
    { month: 4, day: 6, title: 'Hari Nelayan Nasional', scope: 'nasional' },
    { month: 4, day: 7, title: 'Hari Kesehatan Sedunia', scope: 'umum' },
    { month: 4, day: 9, title: 'Hari Penerbangan Nasional (HUT TNI AU)', scope: 'nasional' },
    { month: 4, day: 15, title: 'Hari Zeni TNI AD', scope: 'nasional' },
    { month: 4, day: 16, title: 'Hari Kopassus', scope: 'nasional' },
    { month: 4, day: 18, title: 'Hari Konferensi Asia Afrika', scope: 'nasional' },
    { month: 4, day: 19, title: 'Hari Hansip & Peringatan Puputan Jagaraga', scope: 'bali' },
    { month: 4, day: 20, title: 'Hari Konsumen Nasional', scope: 'nasional' },
    { month: 4, day: 21, title: 'Hari Kartini', scope: 'nasional' },
    { month: 4, day: 24, title: 'Hari Angkutan Nasional', scope: 'nasional' },
    { month: 4, day: 25, title: 'Hari Otonomi Daerah', scope: 'nasional' },
    { month: 4, day: 27, title: 'Hari Pemasyarakatan Indonesia', scope: 'nasional' },
    { month: 4, day: 28, title: 'Hari Puputan Klungkung Bali', scope: 'bali' },

    // Mei
    { month: 5, day: 2, title: 'Hari Pendidikan Nasional', scope: 'nasional' },
    { month: 5, day: 5, title: 'Hari Bidan Nasional', scope: 'nasional' },
    { month: 5, day: 17, title: 'Hari Buku Nasional', scope: 'nasional' },
    { month: 5, day: 20, title: 'Hari Kebangkitan Nasional', scope: 'nasional' },
    { month: 5, day: 21, title: 'Hari Peringatan Reformasi', scope: 'nasional' },
    { month: 5, day: 29, title: 'Hari Lanjut Usia Nasional', scope: 'nasional' },
    { month: 5, day: 31, title: 'Hari Tanpa Tembakau Sedunia', scope: 'umum' },

    // Juni
    { month: 6, day: 1, title: 'Hari Susu Nusantara', scope: 'nasional' },
    { month: 6, day: 5, title: 'Hari Lingkungan Hidup Sedunia', scope: 'umum' },
    { month: 6, day: 17, title: 'Hari Dermaga Nasional', scope: 'nasional' },
    { month: 6, day: 22, title: 'Hari Ulang Tahun Kota Jakarta', scope: 'nasional' },
    { month: 6, day: 24, title: 'Hari Bidan Nasional', scope: 'nasional' },
    { month: 6, day: 26, title: 'Hari Anti Narkoba Internasional', scope: 'umum' },
    { month: 6, day: 29, title: 'Hari Keluarga Nasional', scope: 'nasional' },

    // Juli
    { month: 7, day: 1, title: 'Hari Bhayangkara (HUT Polri)', scope: 'nasional' },
    { month: 7, day: 12, title: 'Hari Koperasi Indonesia', scope: 'nasional' },
    { month: 7, day: 22, title: 'Hari Kejaksaan RI', scope: 'nasional' },
    { month: 7, day: 23, title: 'Hari Anak Nasional', scope: 'nasional' },
    { month: 7, day: 27, title: 'Hari Sungai Nasional', scope: 'nasional' },

    // Agustus
    { month: 8, day: 10, title: 'Hari Veteran Nasional & Hakteknas', scope: 'nasional' },
    { month: 8, day: 14, title: 'Hari Jadi Provinsi Bali', scope: 'bali' },
    { month: 8, day: 14, title: 'Hari Pramuka', scope: 'nasional' },
    { month: 8, day: 18, title: 'Hari Konstitusi Republik Indonesia', scope: 'nasional' },
    { month: 8, day: 19, title: 'Hari Departemen Luar Negeri RI', scope: 'nasional' },
    { month: 8, day: 21, title: 'Hari Maritim Nasional', scope: 'nasional' },
    { month: 8, day: 24, title: 'Hari Televisi Republik Indonesia (TVRI)', scope: 'nasional' },

    // September
    { month: 9, day: 1, title: 'Hari Polisi Wanita (Polwan)', scope: 'nasional' },
    { month: 9, day: 3, title: 'Hari Palang Merah Indonesia (PMI)', scope: 'nasional' },
    { month: 9, day: 4, title: 'Hari Pelanggan Nasional', scope: 'nasional' },
    { month: 9, day: 9, title: 'Hari Olahraga Nasional (Haornas)', scope: 'nasional' },
    { month: 9, day: 11, title: 'Hari Radio Nasional (RRI)', scope: 'nasional' },
    { month: 9, day: 14, title: 'Hari Kunjung Perpustakaan', scope: 'nasional' },
    { month: 9, day: 17, title: 'Hari Perhubungan Nasional', scope: 'nasional' },
    { month: 9, day: 20, title: 'Hari Puputan Badung Bali', scope: 'bali' },
    { month: 9, day: 24, title: 'Hari Tani Nasional', scope: 'nasional' },
    { month: 9, day: 26, title: 'Hari Statistik Nasional', scope: 'nasional' },
    { month: 9, day: 28, title: 'Hari Kereta Api Indonesia', scope: 'nasional' },
    { month: 9, day: 30, title: 'Hari Peringatan G30S/PKI', scope: 'nasional' },

    // Oktober
    { month: 10, day: 1, title: 'Hari Kesaktian Pancasila', scope: 'nasional' },
    { month: 10, day: 2, title: 'Hari Batik Nasional', scope: 'nasional' },
    { month: 10, day: 5, title: 'Hari Tentara Nasional Indonesia (TNI)', scope: 'nasional' },
    { month: 10, day: 22, title: 'Hari Santri Nasional', scope: 'nasional' },
    { month: 10, day: 24, title: 'Hari Dokter Nasional', scope: 'nasional' },
    { month: 10, day: 27, title: 'Hari Listrik Nasional', scope: 'nasional' },
    { month: 10, day: 28, title: 'Hari Sumpah Pemuda', scope: 'nasional' },
    { month: 10, day: 30, title: 'Hari Keuangan Nasional', scope: 'nasional' },

    // November
    { month: 11, day: 5, title: 'Hari Cinta Puspa dan Satwa Nasional', scope: 'nasional' },
    { month: 11, day: 10, title: 'Hari Pahlawan', scope: 'nasional' },
    { month: 11, day: 12, title: 'Hari Kesehatan Nasional & Hari Ayah Nasional', scope: 'nasional' },
    { month: 11, day: 14, title: 'Hari Brimob', scope: 'nasional' },
    { month: 11, day: 20, title: 'Hari Puputan Margarana Bali', scope: 'bali' },
    { month: 11, day: 25, title: 'Hari Guru Nasional', scope: 'nasional' },
    { month: 11, day: 28, title: 'Hari Menanam Pohon Indonesia', scope: 'nasional' },
    { month: 11, day: 29, title: 'Hari KORPRI', scope: 'nasional' },

    // Desember
    { month: 12, day: 1, title: 'Hari AIDS Sedunia', scope: 'umum' },
    { month: 12, day: 4, title: 'Hari Artileri Nasional', scope: 'nasional' },
    { month: 12, day: 9, title: 'Hari Anti Korupsi Sedunia', scope: 'umum' },
    { month: 12, day: 10, title: 'Hari Hak Asasi Manusia', scope: 'umum' },
    { month: 12, day: 12, title: 'Hari Bakti Pekerjaan Umum', scope: 'nasional' },
    { month: 12, day: 15, title: 'Hari Juang Kartika (Infanteri TNI AD)', scope: 'nasional' },
    { month: 12, day: 19, title: 'Hari Bela Negara', scope: 'nasional' },
    { month: 12, day: 22, title: 'Hari Ibu Nasional', scope: 'nasional' },
];

export interface MonthImportantDays {
    libur: ImportantDayItem[];
    fakultatif: ImportantDayItem[];
    peringatan: ImportantDayItem[];
}

export function getMonthImportantDays(year: number, monthIndex: number, days: BaliDay[]): MonthImportantDays {
    const monthDays = days.filter((day) => day.inMonth);
    const monthNumber = monthIndex + 1;
    const libur: ImportantDayItem[] = [];
    const fakultatif: ImportantDayItem[] = [];
    const peringatan: ImportantDayItem[] = [];

    const easter = easterSunday(year);
    const goodFriday = new Date(easter.getFullYear(), easter.getMonth(), easter.getDate() - 2);
    const ascension = new Date(easter.getFullYear(), easter.getMonth(), easter.getDate() + 39);

    const movableChristian: Record<string, string> = {
        [dateKey(goodFriday)]: 'Wafat Yesus Kristus',
        [dateKey(easter)]: 'Kebangkitan Yesus Kristus (Paskah)',
        [dateKey(ascension)]: 'Kenaikan Yesus Kristus',
    };

    for (const day of monthDays) {
        const dateLabel = formatDateId(day.date);

        for (const fixed of FIXED_NATIONAL_HOLIDAYS) {
            if (fixed.month === monthNumber && fixed.day === day.day) {
                libur.push({
                    key: day.key,
                    dateLabel,
                    day: day.day,
                    title: fixed.title,
                    category: 'libur',
                    scope: 'nasional',
                });
            }
        }

        if (movableChristian[day.key]) {
            libur.push({
                key: day.key,
                dateLabel,
                day: day.day,
                title: movableChristian[day.key],
                category: 'libur',
                scope: 'nasional',
            });
        }

        if (day.rahinan.includes('Nyepi')) {
            libur.push({
                key: day.key,
                dateLabel,
                day: day.day,
                title: `Hari Suci Nyepi (Tahun Baru Saka ${day.saka})`,
                category: 'libur',
                scope: 'nasional',
            });
        }

        for (const entry of VARIABLE_HOLIDAYS[day.key] ?? []) {
            libur.push({
                key: day.key,
                dateLabel,
                day: day.day,
                title: entry.title,
                category: 'libur',
                scope: 'nasional',
                isCutiBersama: entry.isCutiBersama,
            });
        }

        for (const name of day.rahinan) {
            const fakultatifTitle = FAKULTATIF_MAP[name];

            if (fakultatifTitle) {
                fakultatif.push({
                    key: day.key,
                    dateLabel,
                    day: day.day,
                    title: fakultatifTitle,
                    category: 'fakultatif',
                    scope: 'bali',
                });
            }
        }

        for (const rule of COMMEMORATIONS) {
            if (rule.month === monthNumber && rule.day === day.day) {
                peringatan.push({
                    key: day.key,
                    dateLabel,
                    day: day.day,
                    title: rule.title,
                    category: 'peringatan',
                    scope: rule.scope,
                });
            }
        }
    }

    return { libur, fakultatif, peringatan };
}

export function getImportantDaysForDate(day: BaliDay, monthImportant: MonthImportantDays): ImportantDayItem[] {
    return [...monthImportant.libur, ...monthImportant.fakultatif, ...monthImportant.peringatan].filter(
        (item) => item.key === day.key,
    );
}

function easterSunday(year: number): Date {
    const a = year % 19;
    const b = Math.floor(year / 100);
    const c = year % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31);
    const day = ((h + l - 7 * m + 114) % 31) + 1;

    return new Date(year, month - 1, day);
}
