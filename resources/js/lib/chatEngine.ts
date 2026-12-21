import {
    BHATARA,
    MONTHS,
    buildMonth,
    formatCivil,
    formatDateId,
    isSupportedYear,
    phaseLabel,
    readDay,
    wewaran,
    type BaliDay,
} from '@/lib/calendar';
import { matchDatasetEntry, type DatasetEntry } from '@/lib/chatbotDataset';
import {
    detectActivityIntent,
    evaluateDewasaDay,
    evaluateDewasaMonth,
    formatDewasaDayReport,
    formatDewasaMonthReport,
} from '@/lib/dewasaAyu';
import { getImportantDaysForDate, getMonthImportantDays, type MonthImportantDays } from '@/lib/importantDays';
import {
    analyzeQuery,
    describeDayNatural,
    isPrefixMatchEvent,
    joinNaturalList,
    pickNaturalPhrase,
    type ChatIntent,
    type ParsedQuery,
} from '@/lib/nlp';
import { generateDiscourseResponse } from '@/lib/naturalResponder';
import { rahinanNote } from '@/lib/rahinan';

export interface ChatCalendarContext {
    year: number;
    month: number;
    days: BaliDay[];
    selectedDay: BaliDay | null;
    replyDay?: BaliDay | null;
    rerainan: Array<{ day: BaliDay; name: string }>;
    importantDays: MonthImportantDays;
}

export interface ConversationMemory {
    lastDay: BaliDay | null;
    lastEvent: string | null;
    lastActivityKey: string | null;
    lastIntent: ChatIntent | null;
}

export interface BotReplyResult {
    text: string;
    source?: string;
    suggestions?: string[];
}

export function createConversationMemory(): ConversationMemory {
    return {
        lastDay: null,
        lastEvent: null,
        lastActivityKey: null,
        lastIntent: null,
    };
}

export async function buildBotReply(
    query: string,
    context: ChatCalendarContext,
    dataset: DatasetEntry[],
    answerCursor: Map<string, number>,
    memory?: ConversationMemory,
    options?: { delayMs?: number },
): Promise<BotReplyResult> {
    const delayMs = options?.delayMs ?? 200;
    if (delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
    }

    const activity = detectActivityIntent(query);
    const parsed = analyzeQuery(query, { year: context.year, month: context.month }, activity !== null);

    if (parsed.dateIssue) {
        return {
            text: `${parsed.dateIssue.message}\n\nAnda dapat memilih tanggal langsung pada kalender atau menanyakan tanggal lain yang valid dalam rentang tahun tersebut.`,
            source: 'Kalender Bali',
        };
    }

    const replyDay = context.replyDay ?? null;
    const asksMonthScope = /\b(bulan|sebulan|rekomendasi|daftar)\b/.test(parsed.normalized);
    const useReplyDay = Boolean(
        replyDay && !parsed.dateRef && !asksMonthScope && parsed.intent !== 'next_event' && !parsed.isMythOrTrap,
    );

    const hasPronounOrFollowUp =
        parsed.isFollowUp ||
        parsed.warigaAspect !== null ||
        (activity !== null &&
            !parsed.hasCalendarTarget &&
            !asksMonthScope &&
            /\b(itu|tersebut|cocok|bagus|baik)\b/.test(parsed.normalized));

    const useMemoryDay = Boolean(
        !useReplyDay &&
        memory?.lastDay &&
        !parsed.dateRef &&
        !asksMonthScope &&
        parsed.intent !== 'next_event' &&
        !parsed.isMythOrTrap &&
        !parsed.isGreeting &&
        hasPronounOrFollowUp,
    );

    const contextDay = useReplyDay ? replyDay : useMemoryDay ? (memory?.lastDay ?? null) : null;
    const asksDateQuestion =
        /\b(info|detail|bagaimana|cek|lihat|wuku|wewaran|sasih|ingkel|rerainan|dewasa|cocok|baik|bagus|hari|tanggal|urip|bhatara)\b/.test(
            parsed.normalized,
        );

    let effectiveIntent: ChatIntent = parsed.intent;

    if (contextDay) {
        if (parsed.intent === 'dewasa_month' && !parsed.dateRef?.rangeDays) {
            effectiveIntent = 'dewasa_day';
        } else if (parsed.intent === 'definition' && (activity !== null || parsed.warigaAspect === 'dewasa_reason')) {
            effectiveIntent = 'dewasa_day';
        } else if (parsed.intent === 'definition' && parsed.warigaAspect !== null) {
            effectiveIntent = 'day_info';
        } else if (parsed.intent === 'general' && (asksDateQuestion || activity !== null)) {
            effectiveIntent = activity !== null ? 'dewasa_day' : 'day_info';
        }
    }

    const targetYear = parsed.dateRef?.year ?? (contextDay ? contextDay.date.getFullYear() : context.year);
    const targetMonth = parsed.dateRef?.month ?? (contextDay ? contextDay.date.getMonth() : context.month);
    const monthLabel = `${MONTHS[targetMonth]} ${targetYear}`;
    const isCurrentView = targetYear === context.year && targetMonth === context.month;

    const targetMonthDays = isCurrentView ? context.days : buildMonth(targetYear, targetMonth);
    const targetDay = contextDay ?? resolveTargetDay(parsed.dateRef, targetMonthDays, context.selectedDay);
    const targetImportant = isCurrentView
        ? context.importantDays
        : getMonthImportantDays(targetYear, targetMonth, targetMonthDays);
    const targetRerainan = isCurrentView
        ? context.rerainan
        : targetMonthDays
              .filter((day) => day.inMonth && day.rahinan.length > 0)
              .flatMap((day) => day.rahinan.map((name) => ({ day, name })));

    const templateContext = {
        year: targetYear,
        month: targetMonth,
        selectedDay: targetDay,
    };

    const datasetMatch = matchDatasetEntry(query, dataset, templateContext, answerCursor);

    // 1. Discourse-first smart routing: handle non-calendar-evaluation intents before Dewasa Ayu/calendar evaluators
    if (
        parsed.discourseIntent === 'Hypothetical Question' ||
        parsed.discourseIntent === 'Figurative Language' ||
        parsed.discourseIntent === 'Personal Information' ||
        parsed.discourseIntent === 'Out of Scope'
    ) {
        return generateDiscourseResponse(
            query,
            parsed,
            {
                year: targetYear,
                month: targetMonth,
                targetDay,
                contextDay,
                lastEvent: memory?.lastEvent ?? null,
            },
            answerCursor,
        );
    }

    if (parsed.discourseIntent === 'Humor and Absurd') {
        if (
            datasetMatch &&
            datasetMatch.score >= 0.72 &&
            (datasetMatch.entry.kategori === 'Santai & Analogi' ||
                datasetMatch.entry.kategori === 'Klarifikasi & Mitos')
        ) {
            return {
                text: datasetMatch.answer,
                source: datasetMatch.entry.kategori ?? 'Dataset',
            };
        }

        return generateDiscourseResponse(
            query,
            parsed,
            {
                year: targetYear,
                month: targetMonth,
                targetDay,
                contextDay,
                lastEvent: memory?.lastEvent ?? null,
            },
            answerCursor,
        );
    }

    if (parsed.discourseIntent === 'Casual Conversation' && !useReplyDay) {
        if (datasetMatch && datasetMatch.score >= 0.78 && datasetMatch.entry.kategori === 'Umum') {
            return {
                text: datasetMatch.answer,
                source: datasetMatch.entry.kategori ?? 'Dataset',
            };
        }

        return generateDiscourseResponse(
            query,
            parsed,
            {
                year: targetYear,
                month: targetMonth,
                targetDay,
                contextDay,
                lastEvent: memory?.lastEvent ?? null,
            },
            answerCursor,
        );
    }

    if (parsed.discourseIntent === 'Ambiguous Intent' && !contextDay) {
        return generateDiscourseResponse(
            query,
            parsed,
            {
                year: targetYear,
                month: targetMonth,
                targetDay,
                contextDay,
                lastEvent: memory?.lastEvent ?? null,
            },
            answerCursor,
        );
    }

    if (parsed.isGreeting && !parsed.hasCalendarTarget && !useReplyDay) {
        return generateDiscourseResponse(
            query,
            { ...parsed, discourseIntent: 'Casual Conversation' },
            {
                year: targetYear,
                month: targetMonth,
                targetDay,
                contextDay,
                lastEvent: memory?.lastEvent ?? null,
            },
            answerCursor,
        );
    }

    if (effectiveIntent === 'definition' && datasetMatch && datasetMatch.score >= (parsed.isMythOrTrap ? 0.45 : 0.48)) {
        return {
            text: datasetMatch.answer,
            source: datasetMatch.entry.kategori ?? 'Dataset',
        };
    }

    if (
        !parsed.hasCalendarTarget &&
        !contextDay &&
        parsed.discourseIntent !== 'Dewasa Ayu Evaluation' &&
        datasetMatch &&
        datasetMatch.score >= 0.62
    ) {
        return {
            text: datasetMatch.answer,
            source: datasetMatch.entry.kategori ?? 'Dataset',
        };
    }

    if (contextDay && effectiveIntent === 'general' && datasetMatch && datasetMatch.score >= 0.65) {
        return {
            text: datasetMatch.answer,
            source: datasetMatch.entry.kategori ?? 'Dataset',
        };
    }

    if (parsed.dateRef?.rangeDays && (effectiveIntent === 'dewasa_day' || effectiveIntent === 'dewasa_month')) {
        const result = formatRangeDewasaReport(
            parsed.dateRef.label,
            parsed.dateRef.rangeDays,
            activity?.key,
            activity?.label,
        );
        updateMemory(memory, {
            lastDay: result.bestDay,
            lastActivityKey: activity?.key ?? null,
            lastIntent: effectiveIntent,
        });
        return {
            text: result.text,
            source: 'Evaluator Dewasa Ayu',
        };
    }

    if (parsed.dateRef?.rangeDays && effectiveIntent === 'rerainan') {
        const text = formatRangeRerainanReport(parsed.dateRef.label, parsed.dateRef.rangeDays);
        return {
            text,
            source: 'Kalender Bali',
        };
    }

    if (effectiveIntent === 'dewasa_day') {
        if (!targetDay) {
            return {
                text: 'Silakan pilih salah satu tanggal di kalender atau sebutkan tanggal yang ingin dicek (misal *"cek 18 April"*).',
                source: 'Evaluator Dewasa Ayu',
            };
        }

        const evaluation = evaluateDewasaDay(targetDay, activity?.key);
        updateMemory(memory, {
            lastDay: targetDay,
            lastActivityKey: activity?.key ?? null,
            lastIntent: 'dewasa_day',
        });

        return {
            text: formatDewasaDayReport(evaluation, activity?.label),
            source: 'Evaluator Dewasa Ayu',
        };
    }

    if (effectiveIntent === 'dewasa_month') {
        const results = evaluateDewasaMonth(targetMonthDays, activity?.key, 5);
        updateMemory(memory, {
            lastActivityKey: activity?.key ?? null,
            lastIntent: 'dewasa_month',
        });

        return {
            text: formatDewasaMonthReport(monthLabel, results, activity?.label),
            source: 'Evaluator Dewasa Ayu',
        };
    }

    const effectiveEvent = parsed.targetEvent ?? (parsed.isFollowUp ? (memory?.lastEvent ?? null) : null);
    if (effectiveIntent === 'next_event' && effectiveEvent) {
        const { text, matchedDay } = findNextEvent(targetYear, targetMonth, effectiveEvent, answerCursor);
        updateMemory(memory, {
            lastDay: matchedDay ?? memory?.lastDay ?? null,
            lastEvent: effectiveEvent,
            lastIntent: 'next_event',
        });

        return {
            text,
            source: 'Kalender Bali',
        };
    }

    if (effectiveIntent === 'rerainan') {
        if ((parsed.dateRef?.day || contextDay) && targetDay) {
            updateMemory(memory, { lastDay: targetDay, lastIntent: 'rerainan' });

            if (targetDay.rahinan.length === 0) {
                return {
                    text: `Pada ${describeDayNatural(targetDay)} tidak ada rerainan khusus yang tercatat.`,
                    source: 'Kalender Bali',
                };
            }

            const notes = targetDay.rahinan.map((name) => `• **${name}** — ${rahinanNote(name)}`);

            return {
                text: `Pada ${describeDayNatural(targetDay)}, terdapat rerainan berikut:\n\n${notes.join('\n')}`,
                source: 'Kalender Bali',
            };
        }

        if (targetRerainan.length === 0) {
            return {
                text: `Pada bulan **${monthLabel}**, tidak ada rerainan yang tercatat.`,
                source: 'Kalender Bali',
            };
        }

        const intro = pickNaturalPhrase(
            'rerainan-intro',
            [
                `Pada bulan **${monthLabel}**, tercatat **${targetRerainan.length} momen rerainan** Bali:`,
                `Berikut daftar rerainan yang jatuh pada bulan **${monthLabel}**:`,
            ],
            answerCursor,
        );
        const lines = targetRerainan.map(({ day, name }) => `• **${formatDateId(day.date)}** — ${name}`);

        return {
            text: `${intro}\n\n${lines.join('\n')}\n\nSebutkan salah satu tanggal (misal *"info 4 April"*) jika ingin melihat detail maknanya.`,
            source: 'Kalender Bali',
        };
    }

    if (effectiveIntent === 'important_days') {
        if ((parsed.dateRef?.day || contextDay) && targetDay && query.trim().toLowerCase() !== 'hari libur & penting') {
            updateMemory(memory, { lastDay: targetDay, lastIntent: 'important_days' });
            const importantForDay = getImportantDaysForDate(targetDay, targetImportant);

            if (importantForDay.length === 0) {
                return {
                    text: `Pada ${describeDayNatural(targetDay)} tidak ada hari libur nasional, fakultatif, atau peringatan yang tercatat.`,
                    source: 'Kalender Bali',
                };
            }

            const categoryLabels: Record<string, string> = {
                libur: 'Hari Libur Nasional',
                fakultatif: 'Hari Fakultatif Bali',
                peringatan: 'Hari Peringatan',
            };

            return {
                text: `Hari penting pada ${describeDayNatural(targetDay)}:\n\n${importantForDay
                    .map((item) => `• **${item.title}** (${categoryLabels[item.category] ?? item.category})`)
                    .join('\n')}`,
                source: 'Kalender Bali',
            };
        }

        const parts: string[] = [];
        const { libur, fakultatif, peringatan } = targetImportant;

        if (libur.length > 0) {
            parts.push(
                `**Hari Libur Nasional:**\n${libur.map((item) => `• ${item.dateLabel} — ${item.title}`).join('\n')}`,
            );
        }
        if (fakultatif.length > 0) {
            parts.push(
                `**Hari Fakultatif Bali:**\n${fakultatif.map((item) => `• ${item.dateLabel} — ${item.title}`).join('\n')}`,
            );
        }
        if (peringatan.length > 0) {
            parts.push(
                `**Hari Peringatan (Nasional & Bali):**\n${peringatan.map((item) => `• ${item.dateLabel} — ${item.title}`).join('\n')}`,
            );
        }

        return {
            text:
                parts.length > 0
                    ? `Rangkuman hari penting untuk **${monthLabel}**:\n\n${parts.join('\n\n')}`
                    : `Belum ada hari libur atau peringatan yang tercatat pada bulan **${monthLabel}**.`,
            source: 'Kalender Bali',
        };
    }

    if (effectiveIntent === 'day_info') {
        if (!targetDay) {
            return {
                text: 'Silakan klik salah satu tanggal di kalender atau tuliskan tanggalnya, misalnya *"info 21 April 2026"*.',
                source: 'Kalender Bali',
            };
        }

        updateMemory(memory, { lastDay: targetDay, lastIntent: 'day_info' });

        if (parsed.warigaAspect) {
            const focused = buildFocusedWarigaAnswer(targetDay, parsed, activity);
            if (focused) {
                return focused;
            }
        }

        return buildFullDayInfo(targetDay, targetImportant);
    }

    if (datasetMatch && datasetMatch.score >= 0.48) {
        return {
            text: datasetMatch.answer,
            source: datasetMatch.entry.kategori ?? 'Dataset',
        };
    }

    return generateDiscourseResponse(
        query,
        {
            ...parsed,
            discourseIntent:
                parsed.warigaAspect !== null || parsed.hasCalendarTarget ? 'Ambiguous Intent' : 'Out of Scope',
        },
        {
            year: targetYear,
            month: targetMonth,
            targetDay,
            contextDay,
            lastEvent: memory?.lastEvent ?? null,
        },
        answerCursor,
    );
}

function buildFocusedWarigaAnswer(
    day: BaliDay,
    parsed: ParsedQuery,
    activity: { key: string; label: string } | null,
): BotReplyResult | null {
    const bhatara = BHATARA[day.wuku] ?? '-';

    switch (parsed.warigaAspect) {
        case 'wuku':
            return {
                text: `Pada ${describeDayNatural(day)}, wukunya adalah **Wuku ${day.wuku}** dengan pelindung **Bhatara ${bhatara}** dan **Ingkel ${day.ingkel}**.`,
                source: 'Kalender Bali',
            };
        case 'bhatara':
            return {
                text: `Pelindung pada ${describeDayNatural(day)} adalah **Bhatara ${bhatara}** (dari **Wuku ${day.wuku}**).`,
                source: 'Kalender Bali',
            };
        case 'urip':
            return {
                text: `Total **Urip / Neptu** pada ${describeDayNatural(day)} adalah **${day.uripTotal}** (gabungan Saptawara *${day.sapta}* dan Pancawara *${day.panca}*).`,
                source: 'Kalender Bali',
            };
        case 'wewaran':
            return {
                text: `**Wewaran lengkap** pada ${describeDayNatural(day)}:\n${joinNaturalList(wewaran(day))}.`,
                source: 'Kalender Bali',
            };
        case 'ingkel':
            return {
                text: `**Ingkel** pada ${describeDayNatural(day)} adalah **Ingkel ${day.ingkel}** (mengikuti siklus **Wuku ${day.wuku}**).`,
                source: 'Kalender Bali',
            };
        case 'sasih':
            return {
                text: `Pada ${describeDayNatural(day)}, kalender berada di **Sasih ${day.sasih}** tahun **Çaka ${day.saka}** dengan fase bulan **${phaseLabel(day)}**.`,
                source: 'Kalender Bali',
            };
        case 'wariga_detail':
            return {
                text: `Rincian unsur wariga untuk ${describeDayNatural(day)}:\n• **Eka Jala Rsi:** ${day.ekaJalaRsi}\n• **Panca Suda:** ${day.pancaSuda}\n• **Rakam:** ${day.rakam}\n• **Pararasan:** ${day.pararasan}\n• **Jejepan:** ${day.jejepan}\n• **Lintang:** ${day.lintang}\n• **Watek:** ${day.watekAlit} / ${day.watekMadya}\n• **Pratithi Samut Pada:** ${day.pratithiSamutPada}`,
                source: 'Kalender Bali',
            };
        case 'dewasa_reason': {
            const evaluation = evaluateDewasaDay(day, activity?.key);
            return {
                text: formatDewasaDayReport(evaluation, activity?.label),
                source: 'Evaluator Dewasa Ayu',
            };
        }
        default:
            return null;
    }
}

function buildFullDayInfo(day: BaliDay, targetImportant: MonthImportantDays): BotReplyResult {
    const important = getImportantDaysForDate(day, targetImportant);
    const dewasaEval = evaluateDewasaDay(day);
    const bhatara = BHATARA[day.wuku] ?? '-';

    const paragraphs = [
        `${describeDayNatural(day)} berada di bawah lindungan **Bhatara ${bhatara}** dengan fase **${phaseLabel(day)}** dan **Ingkel ${day.ingkel}**.`,
        `**Wewaran lengkap:** ${joinNaturalList(wewaran(day))}.`,
        `**Padewasan:** kondisi hari tergolong **${dewasaEval.verdict}** (${
            dewasaEval.ayu
                .map((rule) => rule.nama)
                .slice(0, 2)
                .join(', ') || 'netral'
        }).`,
    ];

    if (day.rahinan.length > 0) {
        paragraphs.push(
            `**Rerainan hari ini:**\n${day.rahinan.map((name) => `• **${name}** — ${rahinanNote(name)}`).join('\n')}`,
        );
    }

    if (important.length > 0) {
        paragraphs.push(`**Hari penting:**\n${important.map((item) => `• ${item.title}`).join('\n')}`);
    }

    return { text: paragraphs.join('\n\n'), source: 'Kalender Bali' };
}

function formatRangeDewasaReport(
    rangeLabel: string,
    dates: Date[],
    activityKey?: string,
    activityLabel?: string,
): { text: string; bestDay: BaliDay | null } {
    const validDays = dates.filter((d) => isSupportedYear(d.getFullYear())).map((d) => readDay(d, true));

    if (validDays.length === 0) {
        return {
            text: `Rentang **${rangeLabel}** berada di luar cakupan tahun yang didukung kalender.`,
            bestDay: null,
        };
    }

    const evaluations = validDays
        .map((day) => evaluateDewasaDay(day, activityKey))
        .sort((a, b) => b.score - a.score || a.day.date.getTime() - b.day.date.getTime());

    const intro = activityLabel
        ? `Evaluasi hari baik pada **${rangeLabel}** untuk **${activityLabel}**:`
        : `Evaluasi kondisi padewasan pada **${rangeLabel}**:`;

    const lines = evaluations.map((ev, idx) => {
        const ayuSummary =
            ev.ayu
                .map((r) => r.nama)
                .slice(0, 2)
                .join(', ') || 'netral';
        const alaNote =
            ev.avoidedForActivity.length > 0
                ? `Hindari (${ev.avoidedForActivity.map((r) => r.nama).join(', ')})`
                : ev.ala.length > 0
                  ? `Catatan: ${ev.ala[0].nama}`
                  : 'Tanpa pantangan besar';

        return `${idx + 1}. **${formatCivil(ev.day.date)}** (${ev.day.sapta} ${ev.day.panca} ${ev.day.wuku}) — **${ev.verdict}**\n   Unsur: ${ayuSummary}. ${alaNote}.`;
    });

    return {
        text: `${intro}\n\n${lines.join('\n\n')}`,
        bestDay: evaluations[0]?.day ?? null,
    };
}

function formatRangeRerainanReport(rangeLabel: string, dates: Date[]): string {
    const hits: string[] = [];

    for (const date of dates) {
        if (!isSupportedYear(date.getFullYear())) continue;
        const day = readDay(date, true);
        if (day.rahinan.length > 0) {
            hits.push(`• **${formatCivil(day.date)}** — ${day.rahinan.join(', ')}`);
        }
    }

    if (hits.length === 0) {
        return `Pada **${rangeLabel}**, tidak tercatat adanya rerainan khusus.`;
    }

    return `Rerainan yang jatuh pada **${rangeLabel}**:\n\n${hits.join('\n')}`;
}

function updateMemory(memory: ConversationMemory | undefined, patch: Partial<ConversationMemory>) {
    if (!memory) {
        return;
    }

    if (patch.lastDay !== undefined) memory.lastDay = patch.lastDay;
    if (patch.lastEvent !== undefined) memory.lastEvent = patch.lastEvent;
    if (patch.lastActivityKey !== undefined) memory.lastActivityKey = patch.lastActivityKey;
    if (patch.lastIntent !== undefined) memory.lastIntent = patch.lastIntent;
}

function resolveTargetDay(
    dateRef: { year: number; month: number; day?: number } | null,
    monthDays: BaliDay[],
    fallbackDay: BaliDay | null,
): BaliDay | null {
    if (!dateRef?.day) {
        return fallbackDay;
    }

    const found = monthDays.find((item) => item.inMonth && item.day === dateRef.day);

    if (found) {
        return found;
    }

    const candidate = new Date(dateRef.year, dateRef.month, dateRef.day);

    if (candidate.getMonth() === dateRef.month) {
        return readDay(candidate, true);
    }

    return fallbackDay;
}

function findNextEvent(
    startYear: number,
    startMonth: number,
    targetName: string,
    cursor: Map<string, number>,
): { text: string; matchedDay: BaliDay | null } {
    const usePrefix = isPrefixMatchEvent(targetName);

    for (let offset = 0; offset < 14; offset++) {
        const date = new Date(startYear, startMonth + offset, 1);
        if (!isSupportedYear(date.getFullYear())) {
            break;
        }
        const days = buildMonth(date.getFullYear(), date.getMonth());
        const match = days.find(
            (day) =>
                day.inMonth &&
                day.rahinan.some((name) => (usePrefix ? name.startsWith(targetName) : name === targetName)),
        );

        if (match) {
            const matchedLabel =
                match.rahinan.find((name) => (usePrefix ? name.startsWith(targetName) : name === targetName)) ??
                targetName;

            return {
                text: pickNaturalPhrase(
                    `event-${targetName}`,
                    [
                        `**${matchedLabel}** berikutnya jatuh pada **${formatCivil(match.date)}** (${formatDateId(match.date)}), bertepatan dengan Wuku ${match.wuku}, Sasih ${match.sasih} (Çaka ${match.saka}).`,
                        `Berdasarkan kalender Bali, **${matchedLabel}** akan dirayakan pada **${formatCivil(match.date)}** (Wuku ${match.wuku}, Sasih ${match.sasih}).`,
                    ],
                    cursor,
                ),
                matchedDay: match,
            };
        }
    }

    return {
        text: `Dalam 14 bulan ke depan dari ${MONTHS[startMonth]} ${startYear}, belum ditemukan tanggal **${targetName}**.`,
        matchedDay: null,
    };
}
