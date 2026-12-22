import { MONTHS, type BaliDay } from '@/lib/calendar';
import { pickNaturalPhrase, type ParsedQuery } from '@/lib/nlp';

export interface DiscourseReplyContext {
    year: number;
    month: number;
    targetDay: BaliDay | null;
    contextDay: BaliDay | null;
    lastEvent: string | null;
}

export interface DiscourseReplyResult {
    text: string;
    source: string;
    suggestions?: string[];
}

export function generateDiscourseResponse(
    _query: string,
    parsed: ParsedQuery,
    ctx: DiscourseReplyContext,
    cursor: Map<string, number>,
): DiscourseReplyResult {
    const norm = parsed.normalized;
    const monthLabel = `${MONTHS[ctx.month]} ${ctx.year}`;

    if (parsed.discourseIntent === 'Casual Conversation') {
        if (/\b(terima kasih|makasih|thanks|thank you|suksma|suwun)\b/.test(norm)) {
            return {
                text: pickNaturalPhrase(
                    'db-thanks',
                    [
                        'Sama-sama! Apakah kamu ingin mencari hari baik untuk pawiwahan, membangun rumah, atau kegiatan lainnya?',
                        'Matur suksma kembali! Jika butuh cek Wuku, Wewaran, Rerainan, atau Dewasa Ayu lainnya, silakan beri tahu.',
                        'Senang bisa membantu. Apakah ada tanggal atau perhitungan Dewasa Ayu lain di Kalender Bali yang ingin dicek?',
                    ],
                    cursor,
                ),
                source: 'Asisten',
                suggestions: ['Cek Dewasa Ayu hari ini', 'Hari baik membuka usaha', 'Rerainan bulan ini'],
            };
        }

        if (
            /^(halo|hai|hi|hello|pagi|siang|sore|malam|selamat|om swastyastu|swastyastu|permisi|tes|test|ping)\b/.test(
                norm,
            ) ||
            /\b(apa kabar|gimana kabarnya|kamu siapa|siapa kamu)\b/.test(norm)
        ) {
            return {
                text: pickNaturalPhrase(
                    'db-greeting',
                    [
                        `Om Swastyastu! Saya Asisten Kalender Bali (${monthLabel}). Apakah kamu ingin mencari hari baik untuk pawiwahan, membangun rumah, atau kegiatan lainnya?`,
                        `Halo! Saya siap membantu informasi Kalender Bali, Wuku, Wewaran, Rerainan, dan Dewasa Ayu. Fitur apa yang ingin kamu cek hari ini?`,
                        `Om Swastyastu! Silakan pilih atau tanyakan seputar Dewasa Ayu, jadwal Rerainan, atau detail tanggal di Kalender Bali.`,
                    ],
                    cursor,
                ),
                source: 'Asisten',
                suggestions: ['Cek Dewasa Ayu hari ini', 'Hari baik membuka usaha', 'Rerainan bulan ini'],
            };
        }
    }

    if (parsed.discourseIntent === 'Ambiguous Intent') {
        return {
            text: pickNaturalPhrase(
                'db-ambiguous',
                [
                    'Informasi yang diminta belum cukup spesifik untuk dicari di database Kalender Bali. Apakah kamu ingin mencari hari baik untuk pawiwahan, membangun rumah, atau kegiatan lainnya?',
                    'Pertanyaan tersebut belum merujuk pada data Kalender Bali yang jelas. Apakah kamu ingin mengecek Dewasa Ayu, Wuku, Wewaran, atau jadwal Rerainan di bulan ini?',
                    `Silakan sebutkan informasi Kalender Bali yang ingin dicek (misalnya Dewasa Ayu, Rerainan, atau tanggal di ${monthLabel}). Kegiatan atau tanggal apa yang sedang kamu cari?`,
                ],
                cursor,
            ),
            source: 'Klarifikasi',
            suggestions: ['Cek Dewasa Ayu hari ini', 'Hari baik membuka usaha', 'Rerainan bulan ini'],
        };
    }

    return {
        text: pickNaturalPhrase(
            'db-out-of-scope',
            [
                'Maaf, informasi tersebut tidak tersedia dalam database Kalender Bali kami. Apakah kamu ingin mencari hari baik untuk pawiwahan, membangun rumah, atau kegiatan lainnya?',
                `Topik tersebut berada di luar data Kalender Bali yang tersedia (${monthLabel}). Apakah kamu ingin mengecek Dewasa Ayu, Wuku, Wewaran, atau hari raya Bali?`,
                'Database kami hanya memuat informasi Kalender Bali, Dewasa Ayu, Wuku, Wewaran, dan Rerainan. Apakah ada tanggal atau rencana kegiatan yang ingin dicari hari baiknya?',
                'Pertanyaan tersebut tidak berkaitan dengan database Kalender Bali yang tersedia. Apakah kamu ingin melihat jadwal Rerainan, hari penting, atau evaluasi Dewasa Ayu?',
            ],
            cursor,
        ),
        source: 'Asisten',
        suggestions: ['Cek Dewasa Ayu hari ini', 'Hari baik membuka usaha', 'Rerainan bulan ini'],
    };
}
