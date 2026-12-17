import { useEffect, useRef, useState } from 'react';

import {
    BHATARA,
    MONTHS,
    buildMonth,
    formatCivil,
    formatDateId,
    phaseLabel,
    readDay,
    wewaran,
    type BaliDay,
} from '@/lib/calendar';
import { DEFAULT_DATASET, matchDatasetEntry, parseDatasetFile, type DatasetEntry } from '@/lib/chatbotDataset';
import {
    detectActivityIntent,
    evaluateDewasaDay,
    evaluateDewasaMonth,
    formatDewasaDayReport,
    formatDewasaMonthReport,
} from '@/lib/dewasaAyu';
import { getImportantDaysForDate, getMonthImportantDays, type MonthImportantDays } from '@/lib/importantDays';
import { analyzeQuery, describeDayNatural, joinNaturalList, pickNaturalPhrase } from '@/lib/nlp';
import { rahinanNote } from '@/lib/rahinan';

export interface ChatMessage {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    timestamp: string;
    source?: string;
}

export interface ChatCalendarContext {
    year: number;
    month: number;
    days: BaliDay[];
    selectedDay: BaliDay | null;
    rerainan: Array<{ day: BaliDay; name: string }>;
    importantDays: MonthImportantDays;
}

interface KalenderChatProps {
    context: ChatCalendarContext;
    dataset?: DatasetEntry[];
    onSendMessage?: (message: string, context: ChatCalendarContext) => Promise<string>;
}

const STORAGE_KEY = 'kalenderbali:custom-dataset:v1';

const QUICK_PROMPTS = [
    'Dewasa ayu bulan ini',
    'Dewasa ayu tanggal terpilih',
    'Rerainan bulan ini',
    'Hari libur & penting',
] as const;

const WELCOME_MESSAGE: ChatMessage = {
    id: 'welcome',
    role: 'assistant',
    content:
        'Om Swastyastu! Saya Asisten Kalender Bali. Anda bisa menanyakan info kalender, rerainan, hari penting, atau hari baik untuk pawiwahan dan upacara lainnya',
    timestamp: 'Siap',
};

export default function KalenderChat({ context, dataset: propDataset, onSendMessage }: KalenderChatProps) {
    const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
    const [draft, setDraft] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const [showDatasetPanel, setShowDatasetPanel] = useState(false);
    const [customDataset, setCustomDataset] = useState<DatasetEntry[] | null>(null);
    const [datasetName, setDatasetName] = useState<string | null>(null);
    const [datasetNotice, setDatasetNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

    const listRef = useRef<HTMLDivElement | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const answerCursorRef = useRef<Map<string, number>>(new Map());

    const activeDataset = propDataset ?? customDataset ?? DEFAULT_DATASET;
    const isCustomLoaded = !propDataset && customDataset !== null;

    useEffect(() => {
        if (propDataset || typeof window === 'undefined') {
            return;
        }

        try {
            const saved = window.localStorage.getItem(STORAGE_KEY);

            if (!saved) {
                return;
            }

            const parsed = JSON.parse(saved) as { name?: string; entries?: DatasetEntry[] };

            if (Array.isArray(parsed.entries) && parsed.entries.length > 0) {
                setCustomDataset(parsed.entries);
                setDatasetName(parsed.name ?? 'Dataset Kustom');
            }
        } catch {
            // Abaikan bila localStorage rusak...
        }
    }, [propDataset]);

    useEffect(() => {
        if (listRef.current) {
            listRef.current.scrollTop = listRef.current.scrollHeight;
        }
    }, [messages, isTyping]);

    async function submitText(raw: string) {
        const text = raw.trim();

        if (!text || isTyping) {
            return;
        }

        const userMessage: ChatMessage = {
            id: `user-${Date.now()}`,
            role: 'user',
            content: text,
            timestamp: formatClock(),
        };

        setMessages((prev) => [...prev, userMessage]);
        setDraft('');
        setIsTyping(true);

        try {
            let replyText: string;
            let source: string | undefined;

            if (onSendMessage) {
                replyText = await onSendMessage(text, context);
            } else {
                const reply = await buildBotReply(text, context, activeDataset, answerCursorRef.current);
                replyText = reply.text;
                source = reply.source;
            }

            setMessages((prev) => [
                ...prev,
                {
                    id: `assistant-${Date.now()}`,
                    role: 'assistant',
                    content: replyText,
                    timestamp: formatClock(),
                    source,
                },
            ]);
        } catch {
            setMessages((prev) => [
                ...prev,
                {
                    id: `error-${Date.now()}`,
                    role: 'assistant',
                    content: 'Maaf, terjadi kendala saat memproses pesan. Silakan coba lagi.',
                    timestamp: formatClock(),
                },
            ]);
        } finally {
            setIsTyping(false);
        }
    }

    async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0];
        event.target.value = '';

        if (!file) {
            return;
        }

        try {
            const raw = await file.text();
            const entries = parseDatasetFile(file.name, raw);

            setCustomDataset(entries);
            setDatasetName(file.name);
            answerCursorRef.current.clear();
            setDatasetNotice({
                type: 'ok',
                text: `Berhasil memuat ${entries.length} entri dari "${file.name}".`,
            });

            if (typeof window !== 'undefined') {
                window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ name: file.name, entries }));
            }
        } catch (error) {
            setDatasetNotice({
                type: 'error',
                text: error instanceof Error ? error.message : 'Gagal membaca file dataset.',
            });
        }
    }

    function handleResetDataset() {
        setCustomDataset(null);
        setDatasetName(null);
        answerCursorRef.current.clear();
        setDatasetNotice({
            type: 'ok',
            text: `Dataset dikembalikan ke bawaan (${DEFAULT_DATASET.length} entri).`,
        });

        if (typeof window !== 'undefined') {
            window.localStorage.removeItem(STORAGE_KEY);
        }
    }

    function handleDownloadSample() {
        const blob = new Blob([JSON.stringify(DEFAULT_DATASET, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'chatbot-dataset-contoh.json';
        link.click();
        URL.revokeObjectURL(url);
    }

    function handleResetChat() {
        setMessages([WELCOME_MESSAGE]);
        setDraft('');
    }

    return (
        <section
            aria-label="Chat Asisten Kalender Bali"
            className="flex h-[580px] flex-col overflow-hidden rounded-lg bg-white shadow-sm ring-1 ring-[#d5dbe3] lg:sticky lg:top-6 lg:h-[680px]"
        >
            <header className="flex items-center justify-between gap-2 bg-[#0c3f86] px-4 py-3 text-white">
                <div className="flex min-w-0 items-center gap-2.5">
                    <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-[#f5c400] text-xs font-bold text-[#0c3f86]">
                        KB
                    </span>
                    <div className="min-w-0">
                        <h2 className="truncate text-sm font-semibold leading-tight">Asisten Kalender Bali</h2>
                        <p className="flex items-center gap-1.5 truncate text-[11px] text-white/80">
                            <span className="inline-block size-1.5 shrink-0 rounded-full bg-emerald-400" />
                            <span className="truncate">
                                {isCustomLoaded
                                    ? `${datasetName} (${activeDataset.length})`
                                    : `Dataset Aktif (${activeDataset.length})`}
                            </span>
                        </p>
                    </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                    {!propDataset && !onSendMessage ? (
                        <button
                            type="button"
                            onClick={() => setShowDatasetPanel((open) => !open)}
                            aria-expanded={showDatasetPanel}
                            className={`rounded border px-2 py-1 text-[11px] font-medium transition ${
                                showDatasetPanel
                                    ? 'border-[#f5c400] bg-[#f5c400] text-[#0c3f86]'
                                    : 'border-white/25 text-white/90 hover:bg-white/10'
                            }`}
                        >
                            Dataset
                        </button>
                    ) : null}

                    <button
                        type="button"
                        onClick={handleResetChat}
                        className="rounded border border-white/25 px-2 py-1 text-[11px] font-medium text-white/90 transition hover:bg-white/10"
                    >
                        Reset
                    </button>
                </div>
            </header>

            {showDatasetPanel ? (
                <div className="border-b border-[#d5dbe3] bg-[#eef4fc] px-3.5 py-3 text-xs text-[#1c2430]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold text-[#0c3f86]">
                            Kelola Dataset Bot ({activeDataset.length} entri)
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5">
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept=".json,.csv,application/json,text/csv"
                                onChange={(event) => void handleFileChange(event)}
                                className="hidden"
                            />
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="rounded bg-[#0c3f86] px-2.5 py-1 font-medium text-white transition hover:bg-[#0a336d]"
                            >
                                Upload JSON/CSV
                            </button>
                            <button
                                type="button"
                                onClick={handleDownloadSample}
                                className="rounded border border-[#b9cde8] bg-white px-2 py-1 font-medium text-[#0c3f86] transition hover:bg-[#f7f8fa]"
                            >
                                Contoh JSON
                            </button>
                            {isCustomLoaded ? (
                                <button
                                    type="button"
                                    onClick={handleResetDataset}
                                    className="rounded border border-[#e3b2b2] bg-white px-2 py-1 font-medium text-[#b42318] transition hover:bg-[#fef3f2]"
                                >
                                    Reset Bawaan
                                </button>
                            ) : null}
                        </div>
                    </div>

                    <p className="mt-1.5 leading-relaxed text-[#475467]">
                        Unggah <code className="rounded bg-white px-1 py-0.5">.json</code> atau{' '}
                        <code className="rounded bg-white px-1 py-0.5">.csv</code> (kolom{' '}
                        <code className="rounded bg-white px-1 py-0.5">pertanyaan</code> &amp;{' '}
                        <code className="rounded bg-white px-1 py-0.5">jawaban</code>), atau edit langsung{' '}
                        <code className="rounded bg-white px-1 py-0.5">resources/js/data/chatbotDataset.json</code>.
                    </p>

                    {datasetNotice ? (
                        <p
                            className={`mt-1.5 rounded px-2 py-1 font-medium ${
                                datasetNotice.type === 'error'
                                    ? 'bg-[#fef3f2] text-[#b42318]'
                                    : 'bg-emerald-50 text-emerald-800'
                            }`}
                        >
                            {datasetNotice.text}
                        </p>
                    ) : null}
                </div>
            ) : null}

            <div ref={listRef} className="flex flex-1 flex-col gap-3 overflow-y-auto bg-[#f7f8fa] p-4">
                {messages.map((message) => {
                    const isUser = message.role === 'user';

                    return (
                        <div key={message.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                            <div
                                className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line shadow-xs ${
                                    isUser
                                        ? 'rounded-br-sm bg-[#0c3f86] text-white'
                                        : 'rounded-bl-sm bg-white text-[#1c2430] ring-1 ring-[#e2e7ef]'
                                }`}
                            >
                                <RichChatText text={message.content} />
                            </div>
                            <span className="mt-1 px-1 text-[10px] text-[#667085]">
                                {isUser ? 'Anda' : message.source ? `Asisten (${message.source})` : 'Asisten'} •{' '}
                                {message.timestamp}
                            </span>
                        </div>
                    );
                })}

                {isTyping ? (
                    <div className="flex items-start">
                        <div className="rounded-2xl rounded-bl-sm bg-white px-3.5 py-2.5 text-xs text-[#667085] ring-1 ring-[#e2e7ef]">
                            Mengetik...
                        </div>
                    </div>
                ) : null}
            </div>

            <div className="border-t border-[#e6ebf1] bg-white px-3 pt-2.5 pb-3">
                <div className="mb-2 flex flex-wrap gap-1.5">
                    {QUICK_PROMPTS.map((prompt) => (
                        <button
                            key={prompt}
                            type="button"
                            disabled={isTyping}
                            onClick={() => void submitText(prompt)}
                            className="rounded-full border border-[#d5dbe3] bg-[#f7f8fa] px-2.5 py-1 text-[11px] font-medium text-[#1c2430] transition hover:border-[#0c3f86] hover:bg-[#eef4fc] disabled:opacity-50"
                        >
                            {prompt}
                        </button>
                    ))}
                </div>

                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        void submitText(draft);
                    }}
                    className="flex items-end gap-2"
                >
                    <label htmlFor="chat-input" className="sr-only">
                        Tulis pesan ke asisten kalender
                    </label>
                    <textarea
                        id="chat-input"
                        rows={1}
                        value={draft}
                        onChange={(event) => setDraft(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.key === 'Enter' && !event.shiftKey) {
                                event.preventDefault();
                                void submitText(draft);
                            }
                        }}
                        placeholder="Tulis pertanyaan (mis. rerainan, otonan, wuku)..."
                        className="max-h-24 min-h-[38px] flex-1 resize-none rounded-lg border border-[#d5dbe3] bg-white px-3 py-2 text-sm text-[#1c2430] placeholder:text-[#8a94a6] focus:border-[#0c3f86] focus:outline-none"
                    />
                    <button
                        type="submit"
                        disabled={!draft.trim() || isTyping}
                        className="shrink-0 rounded-lg bg-[#0c3f86] px-3.5 py-2 text-sm font-medium text-white transition hover:bg-[#0a336d] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Kirim
                    </button>
                </form>
            </div>
        </section>
    );
}

function formatClock(): string {
    return new Intl.DateTimeFormat('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
    }).format(new Date());
}

function RichChatText({ text }: { text: string }) {
    const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);

    return (
        <>
            {tokens.map((part, index) => {
                if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
                    return (
                        <strong key={index} className="font-semibold">
                            {part.slice(2, -2)}
                        </strong>
                    );
                }

                if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
                    return (
                        <em key={index} className="italic">
                            {part.slice(1, -1)}
                        </em>
                    );
                }

                return <span key={index}>{part}</span>;
            })}
        </>
    );
}

async function buildBotReply(
    query: string,
    context: ChatCalendarContext,
    dataset: DatasetEntry[],
    answerCursor: Map<string, number>,
): Promise<{ text: string; source?: string }> {
    await new Promise((resolve) => setTimeout(resolve, 200));

    const activity = detectActivityIntent(query);
    const parsed = analyzeQuery(query, { year: context.year, month: context.month }, activity !== null);

    const targetYear = parsed.dateRef?.year ?? context.year;
    const targetMonth = parsed.dateRef?.month ?? context.month;
    const monthLabel = `${MONTHS[targetMonth]} ${targetYear}`;
    const isCurrentView = targetYear === context.year && targetMonth === context.month;

    const targetMonthDays = isCurrentView ? context.days : buildMonth(targetYear, targetMonth);
    const targetDay = resolveTargetDay(parsed.dateRef, targetMonthDays, context.selectedDay);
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

    if (parsed.intent === 'definition' && datasetMatch) {
        return {
            text: datasetMatch.answer,
            source: datasetMatch.entry.kategori ?? 'Dataset',
        };
    }

    if (!parsed.hasCalendarTarget && datasetMatch && datasetMatch.score >= 0.65) {
        return {
            text: datasetMatch.answer,
            source: datasetMatch.entry.kategori ?? 'Dataset',
        };
    }

    if (parsed.intent === 'dewasa_day') {
        if (!targetDay) {
            return {
                text: 'Silakan pilih salah satu tanggal di kalender atau sebutkan tanggal yang ingin dicek (misal *"cek 18 April"*).',
                source: 'Evaluator Dewasa Ayu',
            };
        }

        const evaluation = evaluateDewasaDay(targetDay, activity?.key);

        return {
            text: formatDewasaDayReport(evaluation, activity?.label),
            source: 'Evaluator Dewasa Ayu',
        };
    }

    if (parsed.intent === 'dewasa_month') {
        const results = evaluateDewasaMonth(targetMonthDays, activity?.key, 5);

        return {
            text: formatDewasaMonthReport(monthLabel, results, activity?.label),
            source: 'Evaluator Dewasa Ayu',
        };
    }

    if (parsed.intent === 'next_event' && parsed.targetEvent) {
        return {
            text: findNextEvent(targetYear, targetMonth, parsed.targetEvent, answerCursor),
            source: 'Kalender Bali',
        };
    }

    if (parsed.intent === 'rerainan') {
        if (parsed.dateRef?.day && targetDay) {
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

    if (parsed.intent === 'important_days') {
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

    if (parsed.intent === 'day_info') {
        if (!targetDay) {
            return {
                text: 'Silakan klik salah satu tanggal di kalender atau tuliskan tanggalnya, misalnya *"info 21 April 2026"*.',
                source: 'Kalender Bali',
            };
        }

        const important = getImportantDaysForDate(targetDay, targetImportant);
        const dewasaEval = evaluateDewasaDay(targetDay);
        const bhatara = BHATARA[targetDay.wuku] ?? '-';

        const paragraphs = [
            `${describeDayNatural(targetDay)} berada di bawah lindungan **Bhatara ${bhatara}** dengan fase **${phaseLabel(targetDay)}** dan **Ingkel ${targetDay.ingkel}**.`,
            `**Wewaran lengkap:** ${joinNaturalList(wewaran(targetDay))}.`,
            `**Padewasan:** kondisi hari tergolong **${dewasaEval.verdict}** (${
                dewasaEval.ayu
                    .map((rule) => rule.nama)
                    .slice(0, 2)
                    .join(', ') || 'netral'
            }).`,
        ];

        if (targetDay.rahinan.length > 0) {
            paragraphs.push(
                `**Rerainan hari ini:**\n${targetDay.rahinan.map((name) => `• **${name}** — ${rahinanNote(name)}`).join('\n')}`,
            );
        }

        if (important.length > 0) {
            paragraphs.push(`**Hari penting:**\n${important.map((item) => `• ${item.title}`).join('\n')}`);
        }

        return { text: paragraphs.join('\n\n'), source: 'Kalender Bali' };
    }

    if (datasetMatch) {
        return {
            text: datasetMatch.answer,
            source: datasetMatch.entry.kategori ?? 'Dataset',
        };
    }

    const fallbacks = [
        `Maaf, saya belum menangkap maksud pertanyaan *"${query}"* secara spesifik. Anda bisa bertanya dengan bahasa santai seperti *"kpn galungan?"*, *"hari baik buka usaha bulan ini"*, *"besok ada rerainan apa?"*, atau menambahkannya lewat tombol **Dataset**.`,
        `Saya belum menemukan jawaban yang cocok di dataset untuk *"${query}"*. Coba tanyakan misalnya *"cek tanggal 18 april"*, *"libur bulan depan"*, atau unggah dataset tanya-jawab Anda di menu **Dataset**.`,
    ];

    return {
        text: pickNaturalPhrase('__fallback__', fallbacks, answerCursor),
    };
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

function findNextEvent(startYear: number, startMonth: number, targetName: string, cursor: Map<string, number>): string {
    for (let offset = 0; offset < 12; offset++) {
        const date = new Date(startYear, startMonth + offset, 1);
        const days = buildMonth(date.getFullYear(), date.getMonth());
        const match = days.find((day) => day.inMonth && day.rahinan.includes(targetName));

        if (match) {
            return pickNaturalPhrase(
                `event-${targetName}`,
                [
                    `**${targetName}** berikutnya jatuh pada **${formatCivil(match.date)}** (${formatDateId(match.date)}), bertepatan dengan Wuku ${match.wuku}, Sasih ${match.sasih} (Çaka ${match.saka}).`,
                    `Berdasarkan kalender Bali, **${targetName}** akan dirayakan pada **${formatCivil(match.date)}** (Wuku ${match.wuku}, Sasih ${match.sasih}).`,
                ],
                cursor,
            );
        }
    }

    return `Dalam 12 bulan ke depan dari ${MONTHS[startMonth]} ${startYear}, belum ditemukan tanggal **${targetName}**.`;
}
