import { useEffect, useRef, useState } from 'react';

import {
    BHATARA,
    MONTHS,
    buildMonth,
    formatCivil,
    formatDateId,
    phaseLabel,
    wewaran,
    type BaliDay,
} from '@/lib/calendar';
import { getImportantDaysForDate, type MonthImportantDays } from '@/lib/importantDays';
import { rahinanNote } from '@/lib/rahinan';

export interface ChatMessage {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    timestamp: string;
}

export interface ChatCalendarContext {
    year: number;
    month: number;
    selectedDay: BaliDay | null;
    rerainan: Array<{ day: BaliDay; name: string }>;
    importantDays: MonthImportantDays;
}

interface KalenderChatProps {
    context: ChatCalendarContext;
    onSendMessage?: (message: string, context: ChatCalendarContext) => Promise<string>;
}

const QUICK_PROMPTS = [
    'Rerainan bulan ini',
    'Hari libur & penting',
    'Info tanggal terpilih',
    'Kapan Galungan terdekat?',
] as const;

const WELCOME_MESSAGE: ChatMessage = {
    id: 'welcome',
    role: 'assistant',
    content:
        'Om Swastyastu! Saya Asisten Kalender Bali. Tanyakan daftar rerainan, hari libur nasional, hari fakultatif, hari peringatan, atau detail tanggal yang sedang dipilih.',
    timestamp: 'Siap',
};

export default function KalenderChat({ context, onSendMessage }: KalenderChatProps) {
    const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
    const [draft, setDraft] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const listRef = useRef<HTMLDivElement | null>(null);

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
            const replyText = onSendMessage
                ? await onSendMessage(text, context)
                : await simulateLocalReply(text, context);

            setMessages((prev) => [
                ...prev,
                {
                    id: `assistant-${Date.now()}`,
                    role: 'assistant',
                    content: replyText,
                    timestamp: formatClock(),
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

    function handleReset() {
        setMessages([WELCOME_MESSAGE]);
        setDraft('');
    }

    return (
        <section
            aria-label="Chat Asisten Kalender Bali"
            className="flex h-[560px] flex-col overflow-hidden rounded-lg bg-white shadow-sm ring-1 ring-[#d5dbe3] lg:sticky lg:top-6 lg:h-[680px]"
        >
            <header className="flex items-center justify-between bg-[#0c3f86] px-4 py-3 text-white">
                <div className="flex items-center gap-2.5">
                    <span className="inline-flex size-8 items-center justify-center rounded-full bg-[#f5c400] text-xs font-bold text-[#0c3f86]">
                        KB
                    </span>
                    <div>
                        <h2 className="text-sm font-semibold leading-tight">Asisten Kalender Bali</h2>
                        <p className="flex items-center gap-1.5 text-[11px] text-white/80">
                            <span className="inline-block size-1.5 rounded-full bg-emerald-400" />
                            Antarmuka Chatbot Siap Pakai
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={handleReset}
                    className="rounded border border-white/25 px-2 py-1 text-[11px] font-medium text-white/90 transition hover:bg-white/10"
                >
                    Reset
                </button>
            </header>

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
                                {message.content}
                            </div>
                            <span className="mt-1 px-1 text-[10px] text-[#667085]">
                                {isUser ? 'Anda' : 'Asisten'} • {message.timestamp}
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
                        placeholder="Tulis pertanyaan (mis. rerainan, libur, wuku)..."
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

async function simulateLocalReply(query: string, context: ChatCalendarContext): Promise<string> {
    await new Promise((resolve) => setTimeout(resolve, 250));

    const lower = query.toLowerCase();
    const monthLabel = `${MONTHS[context.month]} ${context.year}`;

    if (lower.includes('galungan')) {
        return findNextEvent(context.year, context.month, 'Galungan');
    }

    if (lower.includes('kuningan')) {
        return findNextEvent(context.year, context.month, 'Kuningan');
    }

    if (lower.includes('nyepi')) {
        return findNextEvent(context.year, context.month, 'Nyepi');
    }

    if (lower.includes('saraswati')) {
        return findNextEvent(context.year, context.month, 'Hari Raya Saraswati');
    }

    if (lower.includes('rerainan') || lower.includes('rainan') || lower.includes('rahinan')) {
        if (context.rerainan.length === 0) {
            return `Tidak ada rerainan tercatat pada ${monthLabel}.`;
        }

        const lines = context.rerainan.map(({ day, name }) => `• ${formatDateId(day.date)}. ${name}`);

        return `Daftar Rerainan ${monthLabel}:\n${lines.join('\n')}`;
    }

    if (
        lower.includes('libur') ||
        lower.includes('penting') ||
        lower.includes('fakultatif') ||
        lower.includes('peringatan')
    ) {
        const parts: string[] = [];
        const { libur, fakultatif, peringatan } = context.importantDays;

        if (libur.length > 0) {
            parts.push(`Hari Libur:\n${libur.map((item) => `• ${item.dateLabel}. ${item.title}`).join('\n')}`);
        }
        if (fakultatif.length > 0) {
            parts.push(
                `Hari Fakultatif:\n${fakultatif.map((item) => `• ${item.dateLabel}. ${item.title}`).join('\n')}`,
            );
        }
        if (peringatan.length > 0) {
            parts.push(
                `Hari Peringatan:\n${peringatan.map((item) => `• ${item.dateLabel}. ${item.title}`).join('\n')}`,
            );
        }

        return parts.length > 0
            ? `Hari-Hari Penting ${monthLabel}:\n\n${parts.join('\n\n')}`
            : `Belum ada hari penting tercatat pada ${monthLabel}.`;
    }

    if (lower.includes('tanggal') || lower.includes('terpilih') || lower.includes('info') || lower.includes('wuku')) {
        if (!context.selectedDay) {
            return 'Silakan pilih salah satu tanggal di kalender untuk melihat detailnya.';
        }

        const day = context.selectedDay;
        const important = getImportantDaysForDate(day, context.importantDays);
        const lines = [
            `${formatCivil(day.date)} (Çaka ${day.saka})`,
            `Sasih: ${day.sasih} (${phaseLabel(day)})`,
            `Wuku: ${day.wuku} • Bhatara: ${BHATARA[day.wuku] ?? '-'} • Ingkel: ${day.ingkel}`,
            `Wewaran: ${wewaran(day).join(', ')}`,
        ];

        if (day.rahinan.length > 0) {
            lines.push(`Rerainan:\n${day.rahinan.map((name) => `• ${name} — ${rahinanNote(name)}`).join('\n')}`);
        }

        if (important.length > 0) {
            lines.push(`Hari Penting:\n${important.map((item) => `• ${item.title}`).join('\n')}`);
        }

        return lines.join('\n');
    }

    return [
        `Saat ini tampilan chatbot terhubung dengan pratinjau lokal Kalender Bali (${monthLabel}).`,
        'Anda bisa mencoba kata kunci seperti: "Rerainan bulan ini", "Hari libur & penting", "Info tanggal terpilih", atau "Kapan Galungan terdekat?".',
        'Nantinya Anda cukup mengisi prop onSendMessage dengan endpoint API chatbot Anda.',
    ].join('\n\n');
}

function findNextEvent(startYear: number, startMonth: number, targetName: string): string {
    for (let offset = 0; offset < 12; offset++) {
        const date = new Date(startYear, startMonth + offset, 1);
        const days = buildMonth(date.getFullYear(), date.getMonth());
        const match = days.find((day) => day.inMonth && day.rahinan.includes(targetName));

        if (match) {
            return `${targetName} terdekat jatuh pada ${formatCivil(match.date)} (${formatDateId(match.date)}), Wuku ${match.wuku}, Sasih ${match.sasih} (Çaka ${match.saka}).`;
        }
    }

    return `${targetName} tidak ditemukan dalam 12 bulan ke depan dari bulan yang dipilih.`;
}
