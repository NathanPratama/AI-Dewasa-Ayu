import { useEffect, useRef, useState } from 'react';

import { MONTHS, formatCivil, type BaliDay } from '@/lib/calendar';
import { buildBotReply, createConversationMemory, type ChatCalendarContext } from '@/lib/chatEngine';
import { DEFAULT_DATASET, loadCustomDatasetState, type DatasetEntry } from '@/lib/chatbotDataset';

export type { ChatCalendarContext };

export interface ScheduleItem {
    id: string;
    dateKey: string;
    time: string;
    text: string;
    done: boolean;
}

export interface ChatReplyContext {
    dateKey: string;
    label: string;
    subtitle?: string;
}

export interface ChatMessage {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    timestamp: string;
    source?: string;
    replyContext?: ChatReplyContext;
    suggestions?: string[];
}

interface KalenderChatProps {
    context: ChatCalendarContext;
    replyDay?: BaliDay | null;
    onClearReplyDay?: () => void;
    dataset?: DatasetEntry[];
    onSendMessage?: (message: string, context: ChatCalendarContext) => Promise<string>;
    schedulesByDate?: Record<string, ScheduleItem[]>;
    onAddSchedule?: (dateKey: string, time: string, text: string) => void;
    onToggleSchedule?: (dateKey: string, id: string) => void;
    onDeleteSchedule?: (dateKey: string, id: string) => void;
}

const SCHEDULE_STORAGE_KEY = 'kalenderbali:schedules:v1';

const QUICK_PROMPTS = [
    'Cek Dewasa Ayu hari ini',
    'Hari baik membuka usaha',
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

export default function KalenderChat({
    context,
    replyDay,
    onClearReplyDay,
    dataset: propDataset,
    onSendMessage,
    schedulesByDate: propSchedulesByDate,
    onAddSchedule,
    onToggleSchedule,
    onDeleteSchedule,
}: KalenderChatProps) {
    const [activeTab, setActiveTab] = useState<'chatbot' | 'jadwal'>('chatbot');
    const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
    const [draft, setDraft] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const [customDataset, setCustomDataset] = useState<DatasetEntry[] | null>(null);

    const [internalSchedules, setInternalSchedules] = useState<Record<string, ScheduleItem[]>>({});
    const [scheduleTime, setScheduleTime] = useState('');
    const [scheduleText, setScheduleText] = useState('');

    const listRef = useRef<HTMLDivElement | null>(null);
    const answerCursorRef = useRef<Map<string, number>>(new Map());
    const memoryRef = useRef(createConversationMemory());

    const activeDataset = propDataset ?? customDataset ?? DEFAULT_DATASET;
    const activeReplyDay = replyDay !== undefined ? replyDay : (context.replyDay ?? null);
    const replyPreview = activeReplyDay ? formatReplyContext(activeReplyDay) : null;

    const schedulesMap = propSchedulesByDate ?? internalSchedules;
    const selectedDateKey = context.selectedDay?.key ?? '';
    const selectedSchedules = selectedDateKey ? (schedulesMap[selectedDateKey] ?? []) : [];

    useEffect(() => {
        if (propSchedulesByDate || typeof window === 'undefined') {
            return;
        }

        try {
            const saved = window.localStorage.getItem(SCHEDULE_STORAGE_KEY);

            if (saved) {
                const parsed = JSON.parse(saved) as Record<string, ScheduleItem[]>;

                if (parsed && typeof parsed === 'object') {
                    setInternalSchedules(parsed);
                }
            }
        } catch {
            // Abaikan bila localStorage rusak...
        }
    }, [propSchedulesByDate]);

    useEffect(() => {
        if (propDataset) {
            return;
        }

        const stored = loadCustomDatasetState();

        if (stored) {
            setCustomDataset(stored.entries);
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

        const currentReplyDay = activeReplyDay;
        const replyContext = currentReplyDay ? formatReplyContext(currentReplyDay) : undefined;
        const requestContext: ChatCalendarContext = {
            ...context,
            replyDay: currentReplyDay,
        };

        const userMessage: ChatMessage = {
            id: `user-${Date.now()}`,
            role: 'user',
            content: text,
            timestamp: formatClock(),
            ...(replyContext ? { replyContext } : {}),
        };

        setMessages((prev) => [...prev, userMessage]);
        setDraft('');
        if (currentReplyDay) {
            onClearReplyDay?.();
        }
        setIsTyping(true);

        try {
            let replyText: string;
            let source: string | undefined;
            let suggestions: string[] | undefined;

            if (onSendMessage) {
                replyText = await onSendMessage(text, requestContext);
            } else {
                const reply = await buildBotReply(
                    text,
                    requestContext,
                    activeDataset,
                    answerCursorRef.current,
                    memoryRef.current,
                );
                replyText = reply.text;
                source = reply.source;
                suggestions = reply.suggestions;
            }

            setMessages((prev) => [
                ...prev,
                {
                    id: `assistant-${Date.now()}`,
                    role: 'assistant',
                    content: replyText,
                    timestamp: formatClock(),
                    source,
                    suggestions,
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

    function handleResetChat() {
        setMessages([WELCOME_MESSAGE]);
        setDraft('');
        memoryRef.current = createConversationMemory();
    }

    function updateInternalSchedules(
        updater: (prev: Record<string, ScheduleItem[]>) => Record<string, ScheduleItem[]>,
    ) {
        setInternalSchedules((prev) => {
            const next = updater(prev);

            if (typeof window !== 'undefined') {
                window.localStorage.setItem(SCHEDULE_STORAGE_KEY, JSON.stringify(next));
            }

            return next;
        });
    }

    function handleAddSchedule(event: React.FormEvent) {
        event.preventDefault();
        const trimmed = scheduleText.trim();

        if (!trimmed || !selectedDateKey) {
            return;
        }

        if (onAddSchedule) {
            onAddSchedule(selectedDateKey, scheduleTime, trimmed);
        } else {
            const newItem: ScheduleItem = {
                id: `sched-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                dateKey: selectedDateKey,
                time: scheduleTime,
                text: trimmed,
                done: false,
            };

            updateInternalSchedules((prev) => ({
                ...prev,
                [selectedDateKey]: [...(prev[selectedDateKey] ?? []), newItem],
            }));
        }

        setScheduleText('');
        setScheduleTime('');
    }

    function handleToggleSchedule(id: string) {
        if (!selectedDateKey) {
            return;
        }

        if (onToggleSchedule) {
            onToggleSchedule(selectedDateKey, id);
        } else {
            updateInternalSchedules((prev) => ({
                ...prev,
                [selectedDateKey]: (prev[selectedDateKey] ?? []).map((item) =>
                    item.id === id ? { ...item, done: !item.done } : item,
                ),
            }));
        }
    }

    function handleDeleteSchedule(id: string) {
        if (!selectedDateKey) {
            return;
        }

        if (onDeleteSchedule) {
            onDeleteSchedule(selectedDateKey, id);
        } else {
            updateInternalSchedules((prev) => {
                const filtered = (prev[selectedDateKey] ?? []).filter((item) => item.id !== id);
                const next = { ...prev };

                if (filtered.length > 0) {
                    next[selectedDateKey] = filtered;
                } else {
                    delete next[selectedDateKey];
                }

                return next;
            });
        }
    }

    const selectedScheduleHeading = context.selectedDay
        ? `Jadwal untuk ${context.selectedDay.day} ${MONTHS[context.selectedDay.date.getMonth()].toUpperCase()} ${context.selectedDay.date.getFullYear()}`
        : 'Jadwal Tanggal Terpilih';

    return (
        <section
            aria-label="Sidebar Asisten dan Jadwal Kalender Bali"
            className="flex h-[600px] flex-col overflow-hidden rounded-2xl border border-[#232C3B] bg-[#131922] lg:sticky lg:top-6 lg:h-[700px]"
        >
            <header className="flex items-center justify-between gap-2 border-b border-[#232C3B] bg-[#131922] px-4 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                    <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl border border-[#D4A853]/35 bg-[#D4A853]/12 text-xs font-semibold tracking-wider text-[#D4A853]">
                        KB
                    </span>
                    <div className="min-w-0">
                        <h2 className="truncate text-xs font-semibold tracking-[0.08em] text-[#F1F5F9] uppercase">
                            ASISTEN KALENDER BALI
                        </h2>
                        <p className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-[#94A3B8]">
                            <span className="inline-block size-1.5 shrink-0 rounded-full bg-[#4E9F76]" />
                            <span className="truncate">online — Om Swastyastu</span>
                        </p>
                    </div>
                </div>

                {activeTab === 'chatbot' ? (
                    <div className="flex shrink-0 items-center gap-1.5">
                        <button
                            type="button"
                            onClick={handleResetChat}
                            className="rounded-lg border border-[#273244] bg-[#18202C] px-2.5 py-1 text-[11px] font-medium text-[#94A3B8] transition hover:border-[#344259] hover:text-[#F1F5F9]"
                        >
                            Reset
                        </button>
                    </div>
                ) : null}
            </header>

            <div className="border-b border-[#232C3B] bg-[#131922] px-3 py-2.5">
                <div
                    role="tablist"
                    aria-label="Mode Sidebar"
                    className="grid grid-cols-2 gap-1 rounded-xl border border-[#232C3B] bg-[#0B0F17] p-1"
                >
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'chatbot'}
                        onClick={() => setActiveTab('chatbot')}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                            activeTab === 'chatbot'
                                ? 'bg-[#D4A853] text-[#0B0F17]'
                                : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                        }`}
                    >
                        Chatbot
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'jadwal'}
                        onClick={() => setActiveTab('jadwal')}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                            activeTab === 'jadwal'
                                ? 'bg-[#D4A853] text-[#0B0F17]'
                                : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                        }`}
                    >
                        <span>Jadwal</span>
                        {selectedSchedules.length > 0 ? (
                            <span
                                className={`rounded-full px-1.5 py-0.5 text-[10px] leading-none font-semibold ${
                                    activeTab === 'jadwal'
                                        ? 'bg-[#0B0F17]/15 text-[#0B0F17]'
                                        : 'bg-[#D4A853]/15 text-[#D4A853]'
                                }`}
                            >
                                {selectedSchedules.length}
                            </span>
                        ) : null}
                    </button>
                </div>
            </div>

            {activeTab === 'chatbot' ? (
                <>
                    <div ref={listRef} className="flex flex-1 flex-col gap-3 overflow-y-auto bg-[#0E141D] p-4">
                        {messages.map((message, index) => {
                            const isUser = message.role === 'user';
                            const isLatest = index === messages.length - 1;

                            return (
                                <div
                                    key={message.id}
                                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                                >
                                    <div
                                        className={`max-w-[88%] rounded-2xl border px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line ${
                                            isUser
                                                ? 'rounded-br-sm border-[#D4A853]/35 bg-[#1E2736] text-[#F1F5F9]'
                                                : 'rounded-bl-sm border-[#273244] bg-[#18202C] text-[#F1F5F9]'
                                        }`}
                                    >
                                        {message.replyContext ? (
                                            <div className="mb-2 rounded-lg border border-[#273244] border-l-4 border-l-[#D4A853] bg-[#131922] px-2.5 py-1.5 text-left">
                                                <p className="text-[10px] font-semibold tracking-wide text-[#D4A853]">
                                                    Konteks Tanggal
                                                </p>
                                                <p className="text-xs leading-snug font-medium text-[#F1F5F9]">
                                                    {message.replyContext.label}
                                                </p>
                                                {message.replyContext.subtitle ? (
                                                    <p className="text-[11px] leading-snug text-[#94A3B8]">
                                                        {message.replyContext.subtitle}
                                                    </p>
                                                ) : null}
                                            </div>
                                        ) : null}
                                        <RichChatText text={message.content} />
                                    </div>
                                    {!isUser && isLatest && message.suggestions && message.suggestions.length > 0 ? (
                                        <div className="mt-2 flex max-w-[90%] flex-wrap gap-1.5">
                                            {message.suggestions.map((suggestion) => (
                                                <button
                                                    key={suggestion}
                                                    type="button"
                                                    disabled={isTyping}
                                                    onClick={() => void submitText(suggestion)}
                                                    className="rounded-full border border-[#D4A853]/40 bg-[#D4A853]/10 px-2.5 py-1 text-[11px] font-medium text-[#D4A853] transition hover:bg-[#D4A853]/20 disabled:opacity-50"
                                                >
                                                    {suggestion}
                                                </button>
                                            ))}
                                        </div>
                                    ) : null}
                                    <span className="mt-1 px-1 text-[10px] text-[#94A3B8]">
                                        {isUser ? 'Anda' : message.source ? `Asisten (${message.source})` : 'Asisten'} •{' '}
                                        {message.timestamp}
                                    </span>
                                </div>
                            );
                        })}

                        {isTyping ? (
                            <div className="flex items-start">
                                <div className="rounded-2xl rounded-bl-sm border border-[#273244] bg-[#18202C] px-3.5 py-2.5 text-xs text-[#94A3B8]">
                                    Mengetik...
                                </div>
                            </div>
                        ) : null}
                    </div>

                    <div className="border-t border-[#232C3B] bg-[#131922] px-3 pt-2.5 pb-3">
                        <div className="mb-2 flex flex-wrap gap-1.5">
                            {QUICK_PROMPTS.map((prompt) => (
                                <button
                                    key={prompt}
                                    type="button"
                                    disabled={isTyping}
                                    onClick={() => void submitText(prompt)}
                                    className="rounded-full border border-[#273244] bg-[#18202C] px-2.5 py-1 text-[11px] font-medium text-[#94A3B8] transition hover:border-[#D4A853]/60 hover:bg-[#1F2937] hover:text-[#F1F5F9] disabled:opacity-50"
                                >
                                    {prompt}
                                </button>
                            ))}
                        </div>

                        {replyPreview ? (
                            <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-[#273244] border-l-4 border-l-[#D4A853] bg-[#18202C] px-3 py-2">
                                <div className="min-w-0 flex-1">
                                    <p className="text-[11px] leading-tight font-semibold text-[#D4A853]">
                                        Konteks Tanggal
                                    </p>
                                    <p className="truncate text-xs font-medium text-[#F1F5F9]">{replyPreview.label}</p>
                                    {replyPreview.subtitle ? (
                                        <p className="truncate text-[11px] text-[#94A3B8]">{replyPreview.subtitle}</p>
                                    ) : null}
                                </div>

                                <button
                                    type="button"
                                    onClick={() => onClearReplyDay?.()}
                                    aria-label="Hapus konteks tanggal"
                                    className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-base leading-none text-[#94A3B8] transition hover:bg-[#1F2937] hover:text-[#F1F5F9]"
                                >
                                    ×
                                </button>
                            </div>
                        ) : null}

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
                                className="max-h-24 min-h-[38px] flex-1 resize-none rounded-xl border border-[#273244] bg-[#18202C] px-3 py-2 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#D4A853] focus:outline-none"
                            />
                            <button
                                type="submit"
                                disabled={!draft.trim() || isTyping}
                                className="shrink-0 rounded-xl bg-[#D4A853] px-3.5 py-2 text-sm font-semibold text-[#0B0F17] transition hover:bg-[#DFB768] disabled:cursor-not-allowed disabled:opacity-45"
                            >
                                Kirim
                            </button>
                        </form>
                    </div>
                </>
            ) : (
                <div className="flex flex-1 flex-col overflow-hidden bg-[#0E141D]">
                    <div className="border-b border-[#232C3B] bg-[#131922] px-4 py-3">
                        <p className="text-xs font-semibold tracking-wider text-[#D4A853] uppercase">
                            {selectedScheduleHeading}
                        </p>
                        {context.selectedDay ? (
                            <p className="mt-0.5 text-xs text-[#94A3B8]">
                                {context.selectedDay.sapta} {context.selectedDay.panca} · Wuku{' '}
                                {context.selectedDay.wuku} · Sasih {context.selectedDay.sasih}
                            </p>
                        ) : null}
                    </div>

                    <form
                        onSubmit={handleAddSchedule}
                        className="flex flex-col gap-2 border-b border-[#232C3B] bg-[#131922] p-3.5"
                    >
                        <div className="flex items-center gap-2">
                            <label htmlFor="schedule-time" className="sr-only">
                                Jam jadwal
                            </label>
                            <input
                                id="schedule-time"
                                type="time"
                                value={scheduleTime}
                                onChange={(event) => setScheduleTime(event.target.value)}
                                className="w-28 shrink-0 rounded-xl border border-[#273244] bg-[#18202C] px-2.5 py-2 text-xs text-[#F1F5F9] focus:border-[#D4A853] focus:outline-none"
                            />
                            <label htmlFor="schedule-note" className="sr-only">
                                Catatan jadwal
                            </label>
                            <input
                                id="schedule-note"
                                type="text"
                                value={scheduleText}
                                onChange={(event) => setScheduleText(event.target.value)}
                                placeholder="Tulis catatan / jadwal..."
                                className="min-w-0 flex-1 rounded-xl border border-[#273244] bg-[#18202C] px-3 py-2 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#D4A853] focus:outline-none"
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={!scheduleText.trim() || !selectedDateKey}
                            className="w-full rounded-xl bg-[#D4A853] px-3.5 py-2 text-xs font-semibold tracking-wide text-[#0B0F17] uppercase transition hover:bg-[#DFB768] disabled:cursor-not-allowed disabled:opacity-45"
                        >
                            Tambah
                        </button>
                    </form>

                    <div className="flex-1 space-y-2 overflow-y-auto p-4">
                        {selectedSchedules.length === 0 ? (
                            <div className="rounded-xl border border-dashed border-[#273244] bg-[#131922] px-4 py-6 text-center">
                                <p className="text-sm font-medium text-[#F1F5F9]">Belum ada jadwal tersimpan</p>
                                <p className="mt-1 text-xs text-[#94A3B8]">
                                    Tambahkan catatan atau pengingat untuk tanggal ini pada formulir di atas.
                                </p>
                            </div>
                        ) : (
                            selectedSchedules.map((item) => (
                                <div
                                    key={item.id}
                                    className={`flex items-start justify-between gap-2.5 rounded-xl border px-3 py-2.5 transition ${
                                        item.done ? 'border-[#232C3B] bg-[#131922]/70' : 'border-[#273244] bg-[#18202C]'
                                    }`}
                                >
                                    <button
                                        type="button"
                                        onClick={() => handleToggleSchedule(item.id)}
                                        aria-label={item.done ? 'Tandai belum selesai' : 'Tandai selesai'}
                                        className={`mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-md border text-xs transition ${
                                            item.done
                                                ? 'border-[#4E9F76] bg-[#4E9F76]/20 text-[#4E9F76]'
                                                : 'border-[#344259] bg-[#131922] text-transparent hover:border-[#D4A853]'
                                        }`}
                                    >
                                        ✓
                                    </button>

                                    <div className="min-w-0 flex-1">
                                        {item.time ? (
                                            <span className="mb-1 inline-block rounded-md border border-[#D4A853]/30 bg-[#D4A853]/12 px-1.5 py-0.5 text-[10px] font-semibold text-[#D4A853]">
                                                {item.time}
                                            </span>
                                        ) : null}
                                        <p
                                            className={`text-sm leading-snug break-words ${
                                                item.done ? 'text-[#94A3B8] line-through' : 'text-[#F1F5F9]'
                                            }`}
                                        >
                                            {item.text}
                                        </p>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => handleDeleteSchedule(item.id)}
                                        aria-label="Hapus jadwal"
                                        className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-base leading-none text-[#94A3B8] transition hover:bg-[#E06C75]/15 hover:text-[#E06C75]"
                                    >
                                        ×
                                    </button>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}
        </section>
    );
}

function formatReplyContext(day: BaliDay): ChatReplyContext {
    const details = [`${day.sapta} ${day.panca}`, `Wuku ${day.wuku}`, `Sasih ${day.sasih}`];

    if (day.rahinan.length > 0) {
        details.push(day.rahinan.join(', '));
    }

    return {
        dateKey: day.key,
        label: formatCivil(day.date),
        subtitle: details.join(' · '),
    };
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
