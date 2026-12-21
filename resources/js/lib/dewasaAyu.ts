import dewasaRulesRaw from '@/data/dewasaRules.json';
import { formatCivil, formatDateId, phaseLabel, type BaliDay } from '@/lib/calendar';
import { bigramSimilarity, joinNaturalList, normalizeIndonesian, stemIndonesianWord } from '@/lib/nlp';

export interface DewasaSyarat {
    sapta?: string[];
    panca?: string[];
    tri?: string[];
    wuku?: string[];
    ingkel?: string[];
    sasih?: string[];
    phase?: string[];
    ekaJalaRsi?: string[];
    pancaSuda?: string[];
    rakam?: string[];
    pararasan?: string[];
    uripTotal?: number[];
}

export interface DewasaRule {
    id: string;
    nama: string;
    jenis: 'ayu' | 'ala';
    bobot: number;
    cocokUntuk: string[];
    hindariUntuk: string[];
    syarat: DewasaSyarat;
    deskripsi: string;
}

export type DewasaVerdict = 'Sangat Baik' | 'Baik' | 'Cukup / Netral' | 'Kurang Dianjurkan';

export interface DewasaEvaluation {
    day: BaliDay;
    score: number;
    verdict: DewasaVerdict;
    ayu: DewasaRule[];
    ala: DewasaRule[];
    matchedForActivity: DewasaRule[];
    avoidedForActivity: DewasaRule[];
}

export const DEWASA_RULES: DewasaRule[] = dewasaRulesRaw as DewasaRule[];

const ACTIVITY_PATTERNS: Array<{ key: string; label: string; terms: string[] }> = [
    {
        key: 'usaha',
        label: 'membuka usaha / berdagang',
        terms: ['usaha', 'dagang', 'toko', 'warung', 'kedai', 'bisnis', 'jualan', 'niaga', 'lapak', 'startup', 'umkm'],
    },
    {
        key: 'perdagangan',
        label: 'perdagangan / transaksi keuangan',
        terms: ['perdagangan', 'jual beli', 'transaksi', 'kontrak', 'investasi', 'keuangan'],
    },
    {
        key: 'rumah',
        label: 'membangun / pindah rumah',
        terms: ['rumah', 'bangun', 'renovasi', 'pindah', 'bangunan', 'ngecor', 'atap', 'pindahan'],
    },
    {
        key: 'pernikahan',
        label: 'pernikahan (pawiwahan)',
        terms: ['pernikahan', 'nikah', 'kawin', 'pawiwahan', 'wiwaha', 'lamaran', 'tunangan', 'restu', 'camer'],
    },
    {
        key: 'potong rambut',
        label: 'potong rambut',
        terms: ['potong rambut', 'cukur', 'pangkas', 'gunting rambut'],
    },
    {
        key: 'pitra yadnya',
        label: 'upacara pitra yadnya / penguburan',
        terms: ['pitra yadnya', 'penguburan', 'atiwa', 'pemakaman', 'kremasi'],
    },
    {
        key: 'yadnya',
        label: 'upacara / persembahyangan',
        terms: ['yadnya', 'sembahyang', 'piodalan', 'upacara', 'pura', 'penyucian', 'dewa yadnya', 'manusa yadnya'],
    },
    {
        key: 'pertanian',
        label: 'pertanian / bercocok tanam',
        terms: ['tanam', 'menanam', 'pertanian', 'sawah', 'kebun', 'bertani', 'berkebun', 'panen', 'bibit'],
    },
    {
        key: 'ternak',
        label: 'beternak / memelihara hewan',
        terms: ['ternak', 'beternak', 'hewan', 'unggas', 'sapi', 'babi', 'ayam', 'bebek'],
    },
    {
        key: 'perikanan',
        label: 'perikanan / melaut',
        terms: ['perikanan', 'ikan', 'tambak', 'kolam', 'melaut', 'mancing', 'nelayan'],
    },
    {
        key: 'pekerjaan',
        label: 'pekerjaan / karier',
        terms: ['kerja', 'lamar', 'karier', 'karir', 'jabatan', 'interview', 'wawancara'],
    },
    {
        key: 'perjalanan',
        label: 'bepergian / perjalanan',
        terms: ['perjalanan', 'bepergian', 'pergi', 'merantau', 'mudik', 'traveling', 'berangkat'],
    },
    {
        key: 'perkumpulan',
        label: 'perkumpulan / rapat / gotong royong',
        terms: ['perkumpulan', 'rapat', 'meeting', 'organisasi', 'komunitas', 'gotong royong'],
    },
];

export function detectActivityIntent(query: string): { key: string; label: string } | null {
    const normalized = normalizeIndonesian(query);
    const tokens = normalized.split(' ').filter(Boolean);
    const stems = tokens.map(stemIndonesianWord);

    for (const pattern of ACTIVITY_PATTERNS) {
        const matched = pattern.terms.some((term) => {
            if (term.includes(' ')) {
                const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
                return new RegExp(`\\b${escaped}\\b`).test(normalized);
            }

            const termStem = stemIndonesianWord(term);

            return tokens.some((tok, idx) => {
                if (tok === term) {
                    return true;
                }

                // Only match stems or typos when both words are substantial to prevent collisions like "nak" vs "ternak"
                if (tok.length >= 5 && term.length >= 5) {
                    if (stems[idx] === termStem && termStem.length >= 4) {
                        return true;
                    }

                    return bigramSimilarity(tok, term) >= 0.85;
                }

                return false;
            });
        });

        if (matched) {
            return { key: pattern.key, label: pattern.label };
        }
    }

    return null;
}

export function evaluateDewasaDay(day: BaliDay, activityKey?: string): DewasaEvaluation {
    const ayu: DewasaRule[] = [];
    const ala: DewasaRule[] = [];
    const matchedForActivity: DewasaRule[] = [];
    const avoidedForActivity: DewasaRule[] = [];

    let score = 0;

    for (const rule of DEWASA_RULES) {
        if (!matchesSyarat(day, rule.syarat)) {
            continue;
        }

        if (rule.jenis === 'ayu') {
            ayu.push(rule);
            score += rule.bobot;
        } else {
            ala.push(rule);
            score -= rule.bobot;
        }

        if (activityKey) {
            if (rule.cocokUntuk.includes(activityKey)) {
                matchedForActivity.push(rule);
                score += 3;
            }
            if (rule.hindariUntuk.includes(activityKey)) {
                avoidedForActivity.push(rule);
                score -= 4;
            }
        }
    }

    const verdict: DewasaVerdict =
        avoidedForActivity.length > 0 && score < 2
            ? 'Kurang Dianjurkan'
            : score >= 5
              ? 'Sangat Baik'
              : score >= 2
                ? 'Baik'
                : score >= 0
                  ? 'Cukup / Netral'
                  : 'Kurang Dianjurkan';

    return {
        day,
        score,
        verdict,
        ayu,
        ala,
        matchedForActivity,
        avoidedForActivity,
    };
}

export function evaluateDewasaMonth(days: BaliDay[], activityKey?: string, limit = 5): DewasaEvaluation[] {
    const monthDays = days.filter((day) => day.inMonth);
    const evaluated = monthDays.map((day) => evaluateDewasaDay(day, activityKey));

    return evaluated.sort((left, right) => right.score - left.score || left.day.day - right.day.day).slice(0, limit);
}

export function formatDewasaDayReport(evaluation: DewasaEvaluation, activityLabel?: string): string {
    const { day, verdict, ayu, ala, matchedForActivity, avoidedForActivity } = evaluation;
    const verdictPhrase =
        verdict === 'Sangat Baik'
            ? 'tergolong **sangat baik**'
            : verdict === 'Baik'
              ? 'tergolong **baik**'
              : verdict === 'Cukup / Netral'
                ? 'bersifat **cukup / netral**'
                : 'sebaiknya **dipertimbangkan kembali atau ditunda**';

    const opening = activityLabel
        ? `Pada **${formatCivil(day.date)}** (${day.sapta} ${day.panca} Wuku ${day.wuku}, ${phaseLabel(day)} Sasih ${day.sasih}), hari ini ${verdictPhrase} untuk rencana **${activityLabel}**.`
        : `Pada **${formatCivil(day.date)}** (${day.sapta} ${day.panca} Wuku ${day.wuku}, ${phaseLabel(day)} Sasih ${day.sasih}), kondisi padewasannya ${verdictPhrase}.`;

    const sections: string[] = [opening];

    if (matchedForActivity.length > 0) {
        sections.push(
            `Hari ini didukung oleh **${joinNaturalList(matchedForActivity.map((rule) => rule.nama))}** yang selaras untuk ${activityLabel}.`,
        );
    }

    if (avoidedForActivity.length > 0) {
        sections.push(
            `⚠️ Perhatian: terdapat pantangan **${joinNaturalList(avoidedForActivity.map((rule) => rule.nama))}** yang lazim dihindari untuk ${activityLabel}.`,
        );
    }

    if (ayu.length > 0) {
        sections.push(
            `**Unsur baik (Dewasa Ayu):**\n${ayu.map((rule) => `• **${rule.nama}** — ${rule.deskripsi}`).join('\n')}`,
        );
    }

    if (ala.length > 0) {
        sections.push(
            `**Catatan pantangan (Ala):**\n${ala.map((rule) => `• **${rule.nama}** — ${rule.deskripsi}`).join('\n')}`,
        );
    }

    sections.push(
        `Ringkasan wariga: Eka Jala Rsi *${day.ekaJalaRsi}*, Panca Suda *${day.pancaSuda}*, Rakam *${day.rakam}*, dan Ingkel *${day.ingkel}* (skor kecocokan: ${evaluation.score >= 0 ? `+${evaluation.score}` : evaluation.score}).`,
    );

    return sections.join('\n\n');
}

export function formatDewasaMonthReport(
    monthLabel: string,
    evaluations: DewasaEvaluation[],
    activityLabel?: string,
): string {
    if (evaluations.length === 0) {
        return `Belum ada data evaluasi Dewasa Ayu untuk ${monthLabel}.`;
    }

    const intro = activityLabel
        ? `Berikut ${evaluations.length} rekomendasi tanggal terbaik di **${monthLabel}** untuk **${activityLabel}**:`
        : `Berikut ${evaluations.length} pilihan hari baik (**Dewasa Ayu**) di **${monthLabel}**:`;

    const items = evaluations.map((ev, index) => {
        const ayuNames = joinNaturalList(ev.ayu.map((rule) => rule.nama).slice(0, 3)) || 'kondisi netral';
        const note =
            ev.avoidedForActivity.length > 0
                ? `Hindari karena ada ${joinNaturalList(ev.avoidedForActivity.map((r) => r.nama))}.`
                : ev.ala.length > 0
                  ? `Catatan: perhatikan ${ev.ala[0].nama}.`
                  : 'Tanpa pantangan besar.';

        return `${index + 1}. **${formatDateId(ev.day.date)}** (${ev.day.sapta} ${ev.day.panca} ${ev.day.wuku}) — **${ev.verdict}**\n   Cocok karena ${ayuNames}. ${note}`;
    });

    return `${intro}\n\n${items.join('\n\n')}\n\n*Tip:* Klik salah satu tanggal di kalender atau sebutkan tanggal spesifik (misal *"cek 18 April"*) untuk melihat rincian wariganya.`;
}

export function buildDewasaLlmContext(days: BaliDay[], selectedDay: BaliDay | null, activityKey?: string) {
    const topMonth = evaluateDewasaMonth(days, activityKey, 5);
    const selectedEval = selectedDay ? evaluateDewasaDay(selectedDay, activityKey) : null;

    return {
        selectedDay: selectedEval
            ? {
                  tanggal: formatDateId(selectedEval.day.date),
                  wariga: `${selectedEval.day.sapta} ${selectedEval.day.panca} ${selectedEval.day.wuku}`,
                  sasih: `${selectedEval.day.sasih} (${phaseLabel(selectedEval.day)})`,
                  ekaJalaRsi: selectedEval.day.ekaJalaRsi,
                  pancaSuda: selectedEval.day.pancaSuda,
                  rakam: selectedEval.day.rakam,
                  ingkel: selectedEval.day.ingkel,
                  verdict: selectedEval.verdict,
                  score: selectedEval.score,
                  ayu: selectedEval.ayu.map((r) => r.nama),
                  ala: selectedEval.ala.map((r) => r.nama),
              }
            : null,
        topRecommendations: topMonth.map((ev) => ({
            tanggal: formatDateId(ev.day.date),
            wariga: `${ev.day.sapta} ${ev.day.panca} ${ev.day.wuku}`,
            verdict: ev.verdict,
            score: ev.score,
            ayu: ev.ayu.map((r) => r.nama),
            ala: ev.ala.map((r) => r.nama),
        })),
    };
}

function matchesSyarat(day: BaliDay, syarat: DewasaSyarat): boolean {
    if (syarat.sapta && !syarat.sapta.includes(day.sapta)) return false;
    if (syarat.panca && !syarat.panca.includes(day.panca)) return false;
    if (syarat.tri && !syarat.tri.includes(day.tri)) return false;
    if (syarat.wuku && !syarat.wuku.includes(day.wuku)) return false;
    if (syarat.ingkel && !syarat.ingkel.includes(day.ingkel)) return false;
    if (syarat.sasih && !syarat.sasih.includes(day.sasih)) return false;
    if (syarat.phase && !syarat.phase.includes(day.phase)) return false;
    if (syarat.ekaJalaRsi && !syarat.ekaJalaRsi.includes(day.ekaJalaRsi)) return false;
    if (syarat.pancaSuda && !syarat.pancaSuda.includes(day.pancaSuda)) return false;
    if (syarat.rakam && !syarat.rakam.includes(day.rakam)) return false;
    if (syarat.pararasan && !syarat.pararasan.includes(day.pararasan)) return false;
    if (syarat.uripTotal && !syarat.uripTotal.includes(day.uripTotal)) return false;

    return true;
}
