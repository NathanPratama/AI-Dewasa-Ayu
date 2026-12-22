import { describe, expect, it } from 'vitest';

import { buildMonth } from '@/lib/calendar';
import { buildBotReply, createConversationMemory, type ChatCalendarContext } from '@/lib/chatEngine';
import { DEFAULT_DATASET } from '@/lib/chatbotDataset';
import { getMonthImportantDays } from '@/lib/importantDays';
import { analyzeQuery, normalizeIndonesian } from '@/lib/nlp';

function makeContext(year = 2026, month = 11, selectedDayNum = 21, replyDayNum?: number): ChatCalendarContext {
    const days = buildMonth(year, month);
    const selectedDay = days.find((d) => d.inMonth && d.day === selectedDayNum) ?? null;
    const replyDay = replyDayNum ? (days.find((d) => d.inMonth && d.day === replyDayNum) ?? null) : null;
    const rerainan = days
        .filter((day) => day.inMonth && day.rahinan.length > 0)
        .flatMap((day) => day.rahinan.map((name) => ({ day, name })));
    const importantDays = getMonthImportantDays(year, month, days);

    return {
        year,
        month,
        days,
        selectedDay,
        replyDay,
        rerainan,
        importantDays,
    };
}

async function ask(
    query: string,
    ctx = makeContext(2026, 11, 21),
    cursor = new Map<string, number>(),
    memory?: ReturnType<typeof createConversationMemory>,
) {
    return buildBotReply(query, ctx, DEFAULT_DATASET, cursor, memory, { delayMs: 0 });
}

describe('Smart Intent Recognition & Guided Conversation', () => {
    describe('1. Normalization & Entity Extraction', () => {
        it('normalizes slang and elongation for Galungan queries', () => {
            expect(normalizeIndonesian('kpn galungn???')).toBe('kapan galungan');
        });

        it('normalizes abbreviations and phrase rewrites for Dewasa Ayu', () => {
            expect(normalizeIndonesian('hri bgs bwt nkh bln dpn')).toBe('dewasa ayu untuk pernikahan bulan depan');
        });

        it('normalizes repeated vowel typos in Nyepi queries', () => {
            expect(normalizeIndonesian('kapaaan nyepii bsk')).toBe('kapan nyepi besok');
        });

        it('handles invalid calendar date 30 Februari gracefully', async () => {
            const res = await ask('cek tanggal 30 februari 2026');
            expect(res.text).toContain('tidak ada di kalender Masehi');
        });

        it('handles out-of-range year 2020 gracefully', async () => {
            const res = await ask('galungan tahun 2020');
            expect(res.text).toContain('2026');
        });
    });

    describe('2. Calendar Information & Date Inquiry', () => {
        it('answers factual question about 10 Wewaran', async () => {
            const res = await ask('apa saja 10 wewaran dalam kalender bali?');
            expect(res.text).toContain('Ekawara');
            expect(res.text).toContain('Dasawara');
        });

        it('answers factual question about 30 Wuku', async () => {
            const res = await ask('sebutkan urutan wuku dalam kalender bali');
            expect(res.text).toContain('Sinta');
            expect(res.text).toContain('Watugunung');
        });

        it('answers factual question about Urip Saptawara and Pancawara', async () => {
            const res = await ask('berapa urip saptawara dan pancawara?');
            expect(res.text).toContain('Redite');
            expect(res.text).toContain('Kliwon');
        });

        it('answers factual question about Eka Jala Rsi and Panca Suda', async () => {
            const res = await ask('jelaskan fungsi eka jala rsi dan panca suda');
            expect(res.text).toContain('Eka Jala Rsi');
            expect(res.text).toContain('Panca Suda');
        });

        it('answers specific date full info for 21 April 2026', async () => {
            const res = await ask('info tanggal 21 april 2026', makeContext(2026, 3, 1));
            expect(res.source).toBe('Kalender Bali');
            expect(res.text).toContain('21 April 2026');
            expect(res.text).toContain('Wewaran lengkap');
        });

        it('answers focused Wuku aspect for a specific date', async () => {
            const res = await ask('wuku tanggal 21 april 2026 apa?', makeContext(2026, 3, 1));
            expect(res.source).toBe('Kalender Bali');
            expect(res.text).toContain('Wuku');
        });

        it('answers focused Bhatara protector for a specific date', async () => {
            const res = await ask('siapa bhatara pelindung tanggal 25 desember 2026?');
            expect(res.text).toContain('Bhatara');
        });

        it('answers focused Urip total for a specific date', async () => {
            const res = await ask('berapa urip tanggal 25 desember 2026?');
            expect(res.text).toContain('Urip');
        });

        it('finds next Galungan date accurately', async () => {
            const res = await ask('kpn galungan terdekat?', makeContext(2026, 3, 1));
            expect(res.source).toBe('Kalender Bali');
            expect(res.text).toContain('Galungan');
        });

        it('finds next Hari Raya Saraswati date accurately', async () => {
            const res = await ask('kapan hari raya saraswati berikutnya?', makeContext(2026, 3, 1));
            expect(res.source).toBe('Kalender Bali');
            expect(res.text).toContain('Saraswati');
        });

        it('lists rerainan in current month', async () => {
            const res = await ask('Rerainan bulan ini');
            expect(res.source).toBe('Kalender Bali');
            expect(res.text).toContain('Desember 2026');
        });

        it('lists national holidays & important days in current month', async () => {
            const res = await ask('Hari libur & penting');
            expect(res.source).toBe('Kalender Bali');
            expect(res.text).toContain('Hari Raya Natal');
        });
    });

    describe('3. Dewasa Ayu Evaluation & Context Routing', () => {
        it('evaluates Dewasa Ayu for opening a business next month (regression)', async () => {
            const res = await ask('Hari baik untuk membuka usaha bulan depan?');
            expect(res.source).toBe('Evaluator Dewasa Ayu');
            expect(res.text).toContain('Januari 2027');
            expect(res.text.toLowerCase()).toContain('membuka usaha');
        });

        it('evaluates Dewasa Ayu for raising livestock tomorrow (regression)', async () => {
            const res = await ask('Besok bagus untuk beternak ayam?');
            expect(res.source).toBe('Evaluator Dewasa Ayu');
            expect(res.text.toLowerCase()).toContain('beternak');
        });

        it('evaluates Dewasa Ayu for marriage (regression)', async () => {
            const res = await ask('Kapan Dewasa Ayu untuk menikah?');
            expect(res.source).toBe('Evaluator Dewasa Ayu');
            expect(res.text.toLowerCase()).toContain('pernikahan');
        });

        it('evaluates Dewasa Ayu for building a house (regression)', async () => {
            const res = await ask('Tanggal berapa yang bagus untuk membangun rumah?');
            expect(res.source).toBe('Evaluator Dewasa Ayu');
            expect(res.text.toLowerCase()).toContain('rumah');
        });

        it('handles suggested prompt "Cek Dewasa Ayu hari ini"', async () => {
            const res = await ask('Cek Dewasa Ayu hari ini');
            expect(res.source).toBe('Evaluator Dewasa Ayu');
            expect(res.text).toContain('padewasan');
        });

        it('handles suggested prompt "Hari baik membuka usaha"', async () => {
            const res = await ask('Hari baik membuka usaha');
            expect(res.source).toBe('Evaluator Dewasa Ayu');
            expect(res.text.toLowerCase()).toContain('membuka usaha');
        });

        it('evaluates Dewasa Ayu for a specific date using replyDay context', async () => {
            const ctx = makeContext(2026, 3, 1, 18);
            const res = await ask('bagaimana dewasa ayunya?', ctx);
            expect(res.source).toBe('Evaluator Dewasa Ayu');
            expect(res.text).toContain('18 April 2026');
        });

        it('evaluates focused Wuku using replyDay context', async () => {
            const ctx = makeContext(2026, 3, 1, 18);
            const res = await ask('wukunya apa?', ctx);
            expect(res.text).toContain('18 April 2026');
            expect(res.text).toContain('Wuku');
        });

        it('supports multi-turn conversation memory for follow-up Dewasa Ayu question', async () => {
            const ctx = makeContext(2026, 3, 1);
            const memory = createConversationMemory();
            await ask('info tanggal 22 april 2026', ctx, new Map(), memory);
            const followUp = await ask('kalau buat nikah cocok?', ctx, new Map(), memory);
            expect(followUp.source).toBe('Evaluator Dewasa Ayu');
            expect(followUp.text).toContain('22 April 2026');
        });
    });

    describe('4. Cultural Explanation & Myth-Busting', () => {
        it('explains Otonan from casual phrasing', async () => {
            const res = await ask('otonan tuh maksudnya gimana sih min?');
            expect(res.text).toContain('210 hari');
        });

        it('corrects myth that Galungan happens once a year', async () => {
            const res = await ask('galungan selalu setahun sekali ya?');
            expect(res.text).toContain('210 hari');
        });

        it('corrects myth that Nyepi is always March 21', async () => {
            const res = await ask('nyepi selalu tanggal 21 maret ya');
            expect(res.text.toLowerCase()).toContain('tidak selalu tanggal 21 maret');
        });

        it('explains philosophy of Penjor Galungan', async () => {
            const res = await ask('kenapa saat galungan umat memasang penjor?');
            expect(res.text.toLowerCase()).toContain('gunung agung');
        });

        it('explains Sapuh Leger for Wuku Wayang births', async () => {
            const res = await ask('kenapa yang lahir di wuku wayang disarankan sapuh leger?');
            expect(res.text).toContain('Sapuh Leger');
        });
    });

    describe('5. Everyday Casual Conversation & Curhat (No False Evaluator)', () => {
        it('responds empathetically to Balinese slang curhat "Aku nak mletup."', async () => {
            const res = await ask('Aku nak mletup.');
            expect(res.source).toBe('Asisten');
            expect(res.text).not.toContain('beternak');
            expect(res.suggestions).toContain('Cek Dewasa Ayu hari ini');
        });

        it('responds empathetically to "Aduh capek banget."', async () => {
            const res = await ask('Aduh capek banget.');
            expect(res.source).toBe('Asisten');
            expect(res.source).not.toBe('Evaluator Dewasa Ayu');
        });

        it('responds naturally to "Besok mau healing." without running evaluator', async () => {
            const res = await ask('Besok mau healing.');
            expect(res.source).toBe('Asisten');
            expect(res.text).not.toContain('padewasan');
        });

        it('responds empathetically to "Kayaknya hidupku lagi berantakan."', async () => {
            const res = await ask('Kayaknya hidupku lagi berantakan.');
            expect(res.source).toBe('Asisten');
        });

        it('responds naturally to "Aku mau kabur sebentar."', async () => {
            const res = await ask('Aku mau kabur sebentar.');
            expect(res.source).toBe('Asisten');
            expect(res.text).not.toContain('bepergian');
        });

        it('responds empathetically to "Pusing mikirin tugas."', async () => {
            const res = await ask('Pusing mikirin tugas.');
            expect(res.source).toBe('Asisten');
        });

        it('responds empathetically to "Kapan ya hidupku membaik?"', async () => {
            const res = await ask('Kapan ya hidupku membaik?');
            expect(res.source).toBe('Asisten');
        });

        it('responds naturally to "Mantan tiba-tiba datang lagi."', async () => {
            const res = await ask('Mantan tiba-tiba datang lagi.');
            expect(res.source).toBe('Asisten');
        });

        it('responds naturally to "Hari ini rasanya aneh."', async () => {
            const res = await ask('Hari ini rasanya aneh.');
            expect(res.source).toBe('Asisten');
        });

        it('does not trigger marriage evaluator on "Temenku baru aja nikah kemarin."', async () => {
            const res = await ask('Temenku baru aja nikah kemarin.');
            expect(res.source).toBe('Asisten');
            expect(res.text).not.toContain('Padewasan');
            expect(res.text).toMatch(/Kalender Bali|Dewasa Ayu|hari baik/i);
        });

        it('does not trigger meeting evaluator on "Besok ada rapat penting di kantor."', async () => {
            const res = await ask('Besok ada rapat penting di kantor.');
            expect(res.source).toBe('Asisten');
        });

        it('does not trigger travel evaluator on "Aku mau pergi beli kopi dulu."', async () => {
            const res = await ask('Aku mau pergi beli kopi dulu.');
            expect(res.source).toBe('Asisten');
        });

        it('does not trigger Dewasa Ayu evaluator on "Hari ini aku lagi gak baik-baik aja."', async () => {
            const res = await ask('Hari ini aku lagi gak baik-baik aja.');
            expect(res.source).toBe('Asisten');
        });

        it('does not trigger house evaluator on "Rumah temanku bagus banget."', async () => {
            const res = await ask('Rumah temanku bagus banget.');
            expect(res.source).toBe('Asisten');
        });

        it('does not trigger livestock evaluator on "Kemarin kucingku tidur seharian di teras."', async () => {
            const res = await ask('Kemarin kucingku tidur seharian di teras.');
            expect(res.source).toBe('Asisten');
        });

        it('varies responses across repeated casual curhat queries', async () => {
            const cursor = new Map<string, number>();
            const first = await ask('Aku nak mletup.', makeContext(), cursor);
            const second = await ask('Aku nak mletup.', makeContext(), cursor);
            expect(first.text).not.toBe(second.text);
        });
    });

    describe('6. Humor, Absurd, Sarcasm & Figurative Language', () => {
        it('redirects "Kapan aku kaya?" concisely to Kalender Bali database without inventing', async () => {
            const res = await ask('Kapan aku kaya?');
            expect(res.source).toBe('Asisten');
            expect(res.text).toMatch(/Kalender Bali|Dewasa Ayu|hari baik/i);
            expect(res.suggestions).toContain('Hari baik membuka usaha');
        });

        it('handles absurd query "apakah menikah dengan alien di planet mars cocok?" without evaluator', async () => {
            const res = await ask('apakah menikah dengan alien di planet mars cocok?');
            expect(res.source).toBe('Asisten');
            expect(res.text).not.toContain('Padewasan');
        });

        it('handles sarcasm "bagus banget harinya buat nangis di pojokan" without evaluator or guessing', async () => {
            const res = await ask('bagus banget harinya buat nangis di pojokan');
            expect(res.source).toBe('Asisten');
            expect(res.text).not.toContain('Padewasan');
            expect(res.text).toMatch(/Kalender Bali|Dewasa Ayu|hari baik/i);
        });

        it('handles figurative metaphor without guessing feelings', async () => {
            const res = await ask('hidupku lagi kayak pangelong, gelap terus, kapan terang?');
            expect(res.source).toBe('Asisten');
            expect(res.text).not.toContain('Padewasan');
            expect(res.text).toMatch(/Kalender Bali|Dewasa Ayu|hari baik/i);
        });

        it('handles figurative wallet complaint without guessing or running evaluator', async () => {
            const res = await ask('dompetku lagi kering banget nih');
            expect(res.source).toBe('Asisten');
            expect(res.text).not.toContain('Padewasan');
            expect(res.suggestions).toContain('Hari baik membuka usaha');
        });

        it('handles absurd gaming query "dewasa ayu buat push rank biar ga lose streak"', async () => {
            const res = await ask('dewasa ayu buat push rank biar ga lose streak');
            expect(res.text.toLowerCase()).toContain('tanpa guru');
        });
    });

    describe('7. Hypothetical, Personal, Ambiguous & Out-of-Scope Queries', () => {
        it('does not speculate on hypothetical Nyepi duration and redirects to Kalender Bali', async () => {
            const res = await ask('seandainya nyepi berlangsung sebulan penuh apa jadinya?');
            expect(res.source).toBe('Asisten');
            expect(res.text).not.toContain('Padewasan');
            expect(res.text).toMatch(/Kalender Bali|Dewasa Ayu|hari baik/i);
        });

        it('handles personal info question "siapa nama pacar saya?" without fabricating', async () => {
            const res = await ask('siapa nama pacar saya?');
            expect(res.source).toBe('Asisten');
            expect(res.text).toMatch(/tidak tersedia|di luar|Kalender Bali/i);
        });

        it('asks clarification on vague request "Aku pengen buka sesuatu." without guessing intent', async () => {
            const res = await ask('Aku pengen buka sesuatu.');
            expect(res.source).toBe('Klarifikasi');
            expect(res.text).not.toMatch(/maksudnya mau buka/i);
            expect(res.suggestions).toContain('Hari baik membuka usaha');
        });

        it('asks clarification on bare number "18" without guessing date intent', async () => {
            const res = await ask('18');
            expect(res.source).toBe('Klarifikasi');
            expect(res.text).not.toMatch(/Maksud Anda ingin mengecek tanggal 18/i);
            expect(res.text).toMatch(/Kalender Bali|Dewasa Ayu|hari baik/i);
        });

        it('asks clarification on bare word "usaha"', async () => {
            expect(analyzeQuery('usaha', { year: 2026, month: 11 }, true).discourseIntent).toBe('Ambiguous Intent');
            const res = await ask('usaha');
            expect(res.source).toBe('Klarifikasi');
        });

        it('refuses general knowledge math "24 + 18 berapa?" and redirects to Kalender Bali', async () => {
            const res = await ask('24 + 18 berapa?');
            expect(res.source).toBe('Asisten');
            expect(res.text).not.toContain('42');
            expect(res.text).toMatch(/Kalender Bali|Dewasa Ayu|hari baik/i);
        });

        it('refuses general knowledge trivia "ibu kota indonesia apa?" and redirects to Kalender Bali', async () => {
            const res = await ask('ibu kota indonesia apa?');
            expect(res.source).toBe('Asisten');
            expect(res.text).not.toContain('Jakarta');
            expect(res.text).toMatch(/Kalender Bali|Dewasa Ayu|hari baik/i);
        });

        it('handles live weather out-of-scope concisely and redirects to Kalender Bali', async () => {
            const res = await ask('prediksi cuaca hujan besok gimana');
            expect(res.source).toBe('Asisten');
            expect(res.text).toMatch(/Kalender Bali|Dewasa Ayu|hari baik/i);
        });
    });
});
