import { Head, Link } from '@inertiajs/react';
import { useEffect, useMemo, useRef, useState } from 'react';

import KalenderChat, { type ScheduleItem } from '@/components/KalenderChat';
import {
    BHATARA,
    MAX_YEAR,
    MIN_YEAR,
    MONTHS,
    WEEKDAYS,
    buildMonth,
    dateKey,
    formatCivil,
    formatDateId,
    isHariRaya,
    isSupportedYear,
    phaseLabel,
    wewaran,
    type BaliDay,
} from '@/lib/calendar';
import { evaluateDewasaDay, type DewasaEvaluation } from '@/lib/dewasaAyu';
import { getMonthImportantDays, type ImportantDayItem } from '@/lib/importantDays';
import { rahinanNote } from '@/lib/rahinan';

const YEARS = Array.from({ length: MAX_YEAR - MIN_YEAR + 1 }, (_, index) => MIN_YEAR + index);
const SCHEDULE_STORAGE_KEY = 'kalenderbali:schedules:v1';
const WEWARAN_LABELS = [
    'Ekawara',
    'Dwiwara',
    'Triwara',
    'Caturwara',
    'Pancawara',
    'Sadwara',
    'Saptawara',
    'Astawara',
    'Sangawara',
    'Dasawara',
] as const;

const LEGEND_ITEMS = [
    { label: 'Hari Raya', color: '#E09F3E' },
    { label: 'Hari Penting', color: '#E06C75' },
    { label: 'Dewasa Ayu', color: '#4E9F76' },
    { label: 'Purnama', color: '#E2B764' },
    { label: 'Tilem', color: '#7C8CE0' },
] as const;

export default function Index() {
    const [year, setYear] = useState<number>(2026);
    const [month, setMonth] = useState(3);
    const [selectedKey, setSelectedKey] = useState('2026-04-01');
    const [chatReplyDay, setChatReplyDay] = useState<BaliDay | null>(null);
    const [schedulesByDate, setSchedulesByDate] = useState<Record<string, ScheduleItem[]>>({});

    useEffect(() => {
        const now = new Date();
        const currentYear = now.getFullYear();

        if (isSupportedYear(currentYear)) {
            setYear(currentYear);
            setMonth(now.getMonth());
            setSelectedKey(dateKey(now));
        }

        if (typeof window !== 'undefined') {
            try {
                const saved = window.localStorage.getItem(SCHEDULE_STORAGE_KEY);

                if (saved) {
                    const parsed = JSON.parse(saved) as Record<string, ScheduleItem[]>;

                    if (parsed && typeof parsed === 'object') {
                        setSchedulesByDate(parsed);
                    }
                }
            } catch {
                // Abaikan bila localStorage rusak...
            }
        }
    }, []);

    const days = useMemo(() => buildMonth(year, month), [year, month]);
    const columns = useMemo(() => chunkColumns(days), [days]);
    const monthLength = new Date(year, month + 1, 0).getDate();
    const monthOptions = useMemo<ComboboxOption[]>(
        () => MONTHS.map((name, index) => ({ value: index, label: name })),
        [],
    );

    const dayOptions = useMemo<ComboboxOption[]>(
        () =>
            Array.from({ length: monthLength }, (_, index) => {
                const day = index + 1;

                return { value: day, label: String(day).padStart(2, '0') };
            }),
        [monthLength],
    );

    const yearOptions = useMemo<ComboboxOption[]>(
        () => YEARS.map((item) => ({ value: item, label: String(item) })),
        [],
    );

    const selected = useMemo(() => {
        return days.find((day) => day.inMonth && day.key === selectedKey) ?? days.find((day) => day.inMonth) ?? null;
    }, [days, selectedKey]);

    const rerainan = useMemo(() => {
        return days
            .filter((day) => day.inMonth && day.rahinan.length > 0)
            .flatMap((day) => day.rahinan.map((name) => ({ day, name })));
    }, [days]);

    const importantDays = useMemo(() => getMonthImportantDays(year, month, days), [year, month, days]);

    const holidayKeys = useMemo(() => {
        return new Set(importantDays.libur.filter((item) => !item.isCutiBersama).map((item) => item.key));
    }, [importantDays]);

    const importantDayKeys = useMemo(() => {
        return new Set([
            ...importantDays.libur.map((item) => item.key),
            ...importantDays.fakultatif.map((item) => item.key),
            ...importantDays.peringatan.map((item) => item.key),
        ]);
    }, [importantDays]);

    const dewasaAyuKeys = useMemo(() => {
        return new Set(days.filter((day) => day.inMonth && evaluateDewasaDay(day).score >= 2).map((day) => day.key));
    }, [days]);

    const selectedDewasa = useMemo(() => {
        return selected ? evaluateDewasaDay(selected) : null;
    }, [selected]);

    const chatContext = useMemo(
        () => ({
            year,
            month,
            days,
            selectedDay: selected,
            rerainan,
            importantDays,
        }),
        [year, month, days, selected, rerainan, importantDays],
    );

    function show(nextYear: number, nextMonth: number, nextDay: number) {
        if (!isSupportedYear(nextYear)) {
            return;
        }

        const length = new Date(nextYear, nextMonth + 1, 0).getDate();
        const day = Math.min(Math.max(nextDay, 1), length);

        setYear(nextYear);
        setMonth(nextMonth);
        setSelectedKey(dateKey(new Date(nextYear, nextMonth, day)));
    }

    function openDay(day: BaliDay) {
        const nextYear = day.date.getFullYear();

        if (!isSupportedYear(nextYear)) {
            return;
        }

        setYear(nextYear);
        setMonth(day.date.getMonth());
        setSelectedKey(day.key);
        setChatReplyDay(day.inMonth ? day : { ...day, inMonth: true });
    }

    function selectImportantDay(key: string) {
        setSelectedKey(key);
        const matchedDay = days.find((day) => day.inMonth && day.key === key);

        if (matchedDay) {
            setChatReplyDay(matchedDay);
        }
    }

    function goToday() {
        const now = new Date();
        const nextYear = now.getFullYear();

        if (!isSupportedYear(nextYear)) {
            return;
        }

        setYear(nextYear);
        setMonth(now.getMonth());
        setSelectedKey(dateKey(now));
    }

    const canGoPrev = year > MIN_YEAR || month > 0;
    const canGoNext = year < MAX_YEAR || month < 11;

    function prevMonth() {
        if (!canGoPrev) {
            return;
        }

        if (month === 0) {
            const nextYear = year - 1;

            if (isSupportedYear(nextYear)) {
                show(nextYear, 11, selected?.day ?? 1);
            }

            return;
        }

        show(year, month - 1, selected?.day ?? 1);
    }

    function nextMonth() {
        if (!canGoNext) {
            return;
        }

        if (month === 11) {
            const nextYear = year + 1;

            if (isSupportedYear(nextYear)) {
                show(nextYear, 0, selected?.day ?? 1);
            }

            return;
        }

        show(year, month + 1, selected?.day ?? 1);
    }

    function updateSchedules(updater: (prev: Record<string, ScheduleItem[]>) => Record<string, ScheduleItem[]>) {
        setSchedulesByDate((prev) => {
            const next = updater(prev);

            if (typeof window !== 'undefined') {
                window.localStorage.setItem(SCHEDULE_STORAGE_KEY, JSON.stringify(next));
            }

            return next;
        });
    }

    function handleAddSchedule(targetDateKey: string, time: string, text: string) {
        const item: ScheduleItem = {
            id: `sched-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            dateKey: targetDateKey,
            time,
            text,
            done: false,
        };

        updateSchedules((prev) => ({
            ...prev,
            [targetDateKey]: [...(prev[targetDateKey] ?? []), item],
        }));
    }

    function handleToggleSchedule(targetDateKey: string, id: string) {
        updateSchedules((prev) => ({
            ...prev,
            [targetDateKey]: (prev[targetDateKey] ?? []).map((item) =>
                item.id === id ? { ...item, done: !item.done } : item,
            ),
        }));
    }

    function handleDeleteSchedule(targetDateKey: string, id: string) {
        updateSchedules((prev) => {
            const filtered = (prev[targetDateKey] ?? []).filter((item) => item.id !== id);
            const next = { ...prev };

            if (filtered.length > 0) {
                next[targetDateKey] = filtered;
            } else {
                delete next[targetDateKey];
            }

            return next;
        });
    }

    return (
        <>
            <Head title={`Kalender Bali ${selected?.day ?? 1} ${MONTHS[month]} ${year}`} />

            <div className="min-h-screen bg-[#0B0F17] text-[#F1F5F9]">
                <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-5 px-3 py-4 sm:px-6 sm:py-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
                    <div className="flex min-w-0 flex-col gap-4">
                        <header className="rounded-2xl border border-[#232C3B] bg-[#131922] px-4 py-4 sm:px-5">
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                <div className="flex items-center gap-3">
                                    <button
                                        type="button"
                                        onClick={prevMonth}
                                        disabled={!canGoPrev}
                                        aria-label="Bulan sebelumnya"
                                        className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-[#273244] bg-[#18202C] text-sm font-semibold text-[#F1F5F9] transition hover:border-[#D4A853]/60 hover:bg-[#1F2937] disabled:cursor-not-allowed disabled:opacity-35"
                                    >
                                        &lt;
                                    </button>

                                    <div>
                                        <h1 className="font-sans text-2xl leading-tight font-bold tracking-normal text-[#F1F5F9] sm:text-3xl">
                                            {MONTHS[month]} {year}
                                        </h1>
                                        <p className="mt-0.5 text-xs font-medium tracking-wider text-[#D4A853] uppercase">
                                            Tahun Çaka {selected?.saka ?? '—'}
                                            {selected ? ` · Sasih ${selected.sasih}` : ''}
                                        </p>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={nextMonth}
                                        disabled={!canGoNext}
                                        aria-label="Bulan berikutnya"
                                        className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-[#273244] bg-[#18202C] text-sm font-semibold text-[#F1F5F9] transition hover:border-[#D4A853]/60 hover:bg-[#1F2937] disabled:cursor-not-allowed disabled:opacity-35"
                                    >
                                        &gt;
                                    </button>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={goToday}
                                        className="rounded-xl border border-[#D4A853]/50 bg-[#D4A853]/12 px-3 py-1.5 text-xs font-semibold text-[#D4A853] transition hover:bg-[#D4A853] hover:text-[#0B0F17]"
                                    >
                                        Hari Ini
                                    </button>

                                    <DateCombobox
                                        id="tanggal"
                                        label="Tanggal"
                                        value={selected?.day ?? 1}
                                        options={dayOptions}
                                        widthClass="w-[68px]"
                                        inputMode="numeric"
                                        parseInput={(raw) => {
                                            const parsed = Number.parseInt(raw.trim(), 10);

                                            if (!Number.isInteger(parsed) || parsed < 1 || parsed > 31) {
                                                return null;
                                            }

                                            return Math.min(parsed, monthLength);
                                        }}
                                        onSelect={(nextDay) => show(year, month, nextDay)}
                                    />

                                    <DateCombobox
                                        id="bulan"
                                        label="Bulan"
                                        value={month}
                                        options={monthOptions}
                                        widthClass="w-[132px]"
                                        parseInput={(raw) => {
                                            const q = raw.trim().toLowerCase();

                                            if (!q) {
                                                return null;
                                            }

                                            const asNumber = Number(q);

                                            if (Number.isInteger(asNumber) && asNumber >= 1 && asNumber <= 12) {
                                                return asNumber - 1;
                                            }

                                            const byPrefix = MONTHS.findIndex((name) =>
                                                name.toLowerCase().startsWith(q),
                                            );

                                            if (byPrefix !== -1) {
                                                return byPrefix;
                                            }

                                            const byContains = MONTHS.findIndex((name) =>
                                                name.toLowerCase().includes(q),
                                            );

                                            return byContains !== -1 ? byContains : null;
                                        }}
                                        onSelect={(nextMonth) => show(year, nextMonth, selected?.day ?? 1)}
                                    />

                                    <DateCombobox
                                        id="tahun"
                                        label="Tahun"
                                        value={year}
                                        options={yearOptions}
                                        widthClass="w-[88px]"
                                        inputMode="numeric"
                                        parseInput={(raw) => {
                                            const trimmed = raw.trim();

                                            if (!/^\d{4}$/.test(trimmed)) {
                                                return null;
                                            }

                                            const parsed = Number(trimmed);

                                            return isSupportedYear(parsed) ? parsed : null;
                                        }}
                                        onSelect={(nextYear) => show(nextYear, month, selected?.day ?? 1)}
                                    />
                                </div>
                            </div>
                        </header>

                        <div className="flex flex-wrap items-center gap-2">
                            {LEGEND_ITEMS.map((item) => (
                                <span
                                    key={item.label}
                                    className="inline-flex items-center gap-1.5 rounded-full border border-[#232C3B] bg-[#131922] px-3 py-1 text-xs font-medium text-[#94A3B8]"
                                >
                                    <span
                                        className="inline-block size-2 rounded-full"
                                        style={{ backgroundColor: item.color }}
                                    />
                                    <span>{item.label}</span>
                                </span>
                            ))}
                        </div>

                        <div className="overflow-x-auto rounded-2xl border border-[#232C3B] bg-[#131922] p-3 sm:p-4">
                            <table className="w-full min-w-[660px] table-fixed border-separate border-spacing-1.5 text-left text-sm">
                                <caption className="sr-only">
                                    Kalender Bali {MONTHS[month]} {year}
                                </caption>
                                <thead>
                                    <tr>
                                        <th scope="col" className="w-24 px-2 py-2 align-bottom leading-tight">
                                            <span className="block text-xs font-semibold tracking-wider text-[#D4A853] uppercase">
                                                Wuku
                                            </span>
                                            <span className="block text-[11px] font-medium text-[#94A3B8]">
                                                Bhatara
                                            </span>
                                        </th>
                                        {columns.map((column) => {
                                            const head = column.find((day) => day.inMonth) ?? column[0];

                                            return (
                                                <th
                                                    key={head.key}
                                                    scope="col"
                                                    className="rounded-xl border border-[#232C3B] bg-[#18202C]/70 px-2 py-2 text-center leading-tight"
                                                >
                                                    <span className="block text-xs font-semibold text-[#F1F5F9]">
                                                        {head.wuku}
                                                    </span>
                                                    <span className="mt-0.5 block text-[11px] font-normal text-[#94A3B8]">
                                                        {BHATARA[head.wuku] ?? head.wuku}
                                                    </span>
                                                </th>
                                            );
                                        })}
                                    </tr>
                                </thead>
                                <tbody>
                                    {WEEKDAYS.map((weekday, row) => (
                                        <tr key={weekday.label}>
                                            <th scope="row" className="px-2 py-1 align-middle">
                                                <span className="block text-xs font-semibold text-[#F1F5F9]">
                                                    {weekday.label}
                                                </span>
                                                <span className="block text-[11px] font-normal text-[#94A3B8]">
                                                    {weekday.bali}
                                                </span>
                                            </th>
                                            {columns.map((column) => {
                                                const day = column[row];

                                                return (
                                                    <td key={day.key} className="p-0 align-top">
                                                        <DayCell
                                                            day={day}
                                                            selected={day.key === selected?.key}
                                                            holiday={day.inMonth && holidayKeys.has(day.key)}
                                                            important={day.inMonth && importantDayKeys.has(day.key)}
                                                            dewasaAyu={day.inMonth && dewasaAyuKeys.has(day.key)}
                                                            scheduleCount={(schedulesByDate[day.key] ?? []).length}
                                                            onSelect={openDay}
                                                        />
                                                    </td>
                                                );
                                            })}
                                        </tr>
                                    ))}
                                    <tr>
                                        <th scope="row" className="px-2 py-2 align-middle">
                                            <span className="text-xs font-semibold tracking-wider text-[#D4A853] uppercase">
                                                Ingkel
                                            </span>
                                        </th>
                                        {columns.map((column) => {
                                            const head = column.find((day) => day.inMonth) ?? column[0];

                                            return (
                                                <td
                                                    key={head.key}
                                                    className="rounded-xl border border-[#232C3B] bg-[#18202C]/60 py-2 text-center text-xs font-medium text-[#94A3B8]"
                                                >
                                                    {head.ingkel}
                                                </td>
                                            );
                                        })}
                                    </tr>
                                </tbody>
                            </table>
                        </div>

                        {selected ? (
                            <section
                                aria-label="Detail Wewaran Tanggal Terpilih"
                                className="rounded-2xl border border-[#232C3B] bg-[#131922] p-4 sm:p-5"
                            >
                                <div className="flex flex-col gap-2 border-b border-[#232C3B] pb-3.5 sm:flex-row sm:items-center sm:justify-between">
                                    <div>
                                        <p className="text-[11px] font-semibold tracking-wider text-[#D4A853] uppercase">
                                            Detail &amp; Wewaran Tanggal Terpilih
                                        </p>
                                        <h2 className="mt-0.5 font-sans text-lg font-bold tracking-normal text-[#F1F5F9] sm:text-xl">
                                            {formatCivil(selected.date)}
                                        </h2>
                                    </div>
                                    <div className="flex flex-wrap gap-1.5 text-xs">
                                        <span className="rounded-lg border border-[#273244] bg-[#18202C] px-2.5 py-1 text-[#F1F5F9]">
                                            Wuku {selected.wuku} ({BHATARA[selected.wuku] ?? selected.wuku})
                                        </span>
                                        <span className="rounded-lg border border-[#273244] bg-[#18202C] px-2.5 py-1 text-[#94A3B8]">
                                            {phaseLabel(selected)} · Sasih {selected.sasih}
                                        </span>
                                        <span className="rounded-lg border border-[#273244] bg-[#18202C] px-2.5 py-1 text-[#94A3B8]">
                                            Ingkel {selected.ingkel}
                                        </span>
                                    </div>
                                </div>

                                <div className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-5">
                                    {wewaran(selected).map((name, index) => (
                                        <div
                                            key={`${WEWARAN_LABELS[index]}-${name}`}
                                            className="rounded-xl border border-[#273244] bg-[#18202C] px-3 py-2"
                                        >
                                            <p className="text-[10px] font-medium tracking-wider text-[#94A3B8] uppercase">
                                                {WEWARAN_LABELS[index]}
                                            </p>
                                            <p className="mt-0.5 truncate text-xs font-semibold text-[#F1F5F9]">
                                                {name}
                                            </p>
                                        </div>
                                    ))}
                                </div>

                                {selectedDewasa ? <DewasaAyuPanel evaluation={selectedDewasa} /> : null}
                            </section>
                        ) : null}

                        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <div className="overflow-hidden rounded-2xl border border-[#232C3B] bg-[#131922]">
                                <div className="border-b border-[#232C3B] px-4 py-3">
                                    <h2 className="text-xs font-semibold tracking-wider text-[#D4A853] uppercase">
                                        Daftar Rerainan
                                    </h2>
                                </div>
                                <div className="p-4">
                                    {rerainan.length === 0 ? (
                                        <p className="text-sm text-[#94A3B8]">Tidak ada rerainan pada bulan ini.</p>
                                    ) : (
                                        <ul className="space-y-1.5 text-sm">
                                            {rerainan.map(({ day, name }) => {
                                                const isSelected = day.key === selected?.key;

                                                return (
                                                    <li key={`${day.key}-${name}`}>
                                                        <button
                                                            type="button"
                                                            title={rahinanNote(name)}
                                                            onClick={() => {
                                                                setSelectedKey(day.key);
                                                                setChatReplyDay(day);
                                                            }}
                                                            className={`flex w-full items-start gap-2 rounded-xl border px-3 py-2 text-left transition ${
                                                                isSelected
                                                                    ? 'border-[#D4A853]/60 bg-[#D4A853]/12 font-medium text-[#F1F5F9]'
                                                                    : 'border-transparent text-[#F1F5F9] hover:border-[#273244] hover:bg-[#18202C]'
                                                            }`}
                                                        >
                                                            <span
                                                                className="mt-1.5 inline-block size-1.5 shrink-0 rounded-full bg-[#E09F3E]"
                                                                aria-hidden="true"
                                                            />
                                                            <span className="min-w-0 flex-1">
                                                                <span className="text-xs font-medium text-[#94A3B8]">
                                                                    {formatDateId(day.date)}
                                                                </span>
                                                                <span className="mx-1.5 text-[#475569]">·</span>
                                                                <span>{name}</span>
                                                            </span>
                                                        </button>
                                                    </li>
                                                );
                                            })}
                                        </ul>
                                    )}
                                </div>
                            </div>

                            <div className="overflow-hidden rounded-2xl border border-[#232C3B] bg-[#131922]">
                                <div className="border-b border-[#232C3B] px-4 py-3">
                                    <h2 className="text-xs font-semibold tracking-wider text-[#D4A853] uppercase">
                                        Hari-Hari Penting
                                    </h2>
                                </div>
                                <div className="flex flex-col gap-5 p-4 text-sm">
                                    <ImportantGroup
                                        title="Hari Libur"
                                        emptyText="Tidak ada hari libur nasional pada bulan ini."
                                        items={importantDays.libur}
                                        selectedKey={selected?.key}
                                        onSelect={selectImportantDay}
                                    />

                                    <ImportantGroup
                                        title="Hari Fakultatif"
                                        emptyText="Tidak ada hari fakultatif Bali pada bulan ini."
                                        items={importantDays.fakultatif}
                                        selectedKey={selected?.key}
                                        onSelect={selectImportantDay}
                                    />

                                    <ImportantGroup
                                        title="Hari Peringatan"
                                        emptyText="Tidak ada hari peringatan pada bulan ini."
                                        items={importantDays.peringatan}
                                        selectedKey={selected?.key}
                                        onSelect={selectImportantDay}
                                    />
                                </div>
                            </div>
                        </section>
                    </div>

                    <KalenderChat
                        context={chatContext}
                        replyDay={chatReplyDay}
                        onClearReplyDay={() => setChatReplyDay(null)}
                        schedulesByDate={schedulesByDate}
                        onAddSchedule={handleAddSchedule}
                        onToggleSchedule={handleToggleSchedule}
                        onDeleteSchedule={handleDeleteSchedule}
                    />
                </div>

                <footer className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 border-t border-[#232C3B]/80 px-3 py-4 text-xs text-[#64748B] sm:px-6">
                    <p>Kalender Bali &amp; Padewasan · Çaka {selected?.saka ?? '—'}</p>
                    <Link
                        href="/pengaturan/basis-pengetahuan"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#232C3B] bg-[#131922] px-3 py-1.5 font-medium text-[#94A3B8] transition hover:border-[#D4A853]/50 hover:text-[#F1F5F9]"
                    >
                        <span>Pengaturan Basis Pengetahuan</span>
                    </Link>
                </footer>
            </div>
        </>
    );
}

function ImportantGroup({
    title,
    emptyText,
    items,
    selectedKey,
    onSelect,
}: {
    title: string;
    emptyText: string;
    items: ImportantDayItem[];
    selectedKey?: string;
    onSelect: (key: string) => void;
}) {
    return (
        <div>
            <h3 className="mb-2 text-xs font-semibold tracking-wider text-[#94A3B8] uppercase">{title}</h3>
            {items.length === 0 ? (
                <p className="text-xs text-[#475569]">{emptyText}</p>
            ) : (
                <ul className="space-y-1.5 text-sm">
                    {items.map((item) => {
                        const isSelected = item.key === selectedKey;

                        return (
                            <li key={`${item.category}-${item.key}-${item.title}`}>
                                <button
                                    type="button"
                                    onClick={() => onSelect(item.key)}
                                    className={`flex w-full flex-wrap items-center gap-2 rounded-xl border px-3 py-2 text-left transition ${
                                        isSelected
                                            ? 'border-[#D4A853]/60 bg-[#D4A853]/12 font-medium text-[#F1F5F9]'
                                            : 'border-transparent text-[#F1F5F9] hover:border-[#273244] hover:bg-[#18202C]'
                                    }`}
                                >
                                    <span
                                        className="inline-block size-1.5 shrink-0 rounded-full bg-[#E06C75]"
                                        aria-hidden="true"
                                    />
                                    <span className="min-w-0 flex-1">
                                        <span className="text-xs font-medium text-[#94A3B8]">{item.dateLabel}</span>
                                        <span className="mx-1.5 text-[#475569]">·</span>
                                        <span>{item.title}</span>
                                    </span>
                                    {item.category === 'peringatan' && item.scope === 'bali' ? (
                                        <span className="rounded-md border border-[#D4A853]/35 bg-[#D4A853]/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-[#D4A853] uppercase">
                                            Bali
                                        </span>
                                    ) : null}
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}

function DayCell({
    day,
    selected,
    holiday,
    important,
    dewasaAyu,
    scheduleCount,
    onSelect,
}: {
    day: BaliDay;
    selected: boolean;
    holiday: boolean;
    important: boolean;
    dewasaAyu: boolean;
    scheduleCount: number;
    onSelect: (day: BaliDay) => void;
}) {
    const redText = day.date.getDay() === 0 || holiday;
    const hariRaya = isHariRaya(day);
    const tilem = day.inMonth && day.phase === 'Tilem';
    const purnama = day.inMonth && day.phase === 'Purnama';
    const outside = !isSupportedYear(day.date.getFullYear());

    const tileStyle = selected
        ? 'border-[#D4A853] bg-[#D4A853]/10'
        : hariRaya
          ? 'border-[#E09F3E]/40 bg-[#E09F3E]/8 hover:bg-[#E09F3E]/12'
          : holiday
            ? 'border-[#E06C75]/35 bg-[#E06C75]/8 hover:bg-[#E06C75]/12'
            : day.inMonth
              ? 'border-[#273244] bg-[#18202C] hover:border-[#36445B] hover:bg-[#1F2937]'
              : 'border-[#1D2432] bg-[#10151E] hover:bg-[#161D2A]';

    const numberColor = !day.inMonth
        ? 'text-[#475569]'
        : redText
          ? 'text-[#E06C75]'
          : selected
            ? 'text-[#D4A853]'
            : 'text-[#F1F5F9]';

    const highlightLabel = hariRaya ? day.rahinan[0] : purnama ? 'Purnama' : tilem ? 'Tilem' : null;

    const highlightColor = hariRaya ? 'text-[#E09F3E]' : purnama ? 'text-[#E2B764]' : 'text-[#7C8CE0]';

    return (
        <button
            type="button"
            disabled={outside}
            aria-pressed={selected}
            aria-label={`${day.day} ${day.wuku}`}
            onClick={() => onSelect(day)}
            className={`flex h-[68px] w-full flex-col justify-between rounded-xl border p-2 text-left transition sm:h-[74px] ${tileStyle} disabled:cursor-not-allowed disabled:opacity-40`}
        >
            <div className="flex w-full items-start justify-between gap-1">
                <span className={`text-sm leading-none font-semibold ${numberColor}`}>{day.day}</span>

                {scheduleCount > 0 ? (
                    <span
                        title={`${scheduleCount} jadwal`}
                        className="inline-flex items-center justify-center rounded-full border border-[#D4A853]/35 bg-[#D4A853]/12 px-1.5 py-0.5 text-[10px] leading-none font-semibold text-[#D4A853]"
                    >
                        {scheduleCount}
                    </span>
                ) : null}
            </div>

            <div className="flex w-full flex-col gap-1">
                {highlightLabel ? (
                    <span className={`truncate text-[10px] leading-none font-medium ${highlightColor}`}>
                        {highlightLabel}
                    </span>
                ) : null}

                {hariRaya || important || dewasaAyu || purnama || tilem ? (
                    <div className="flex flex-wrap items-center gap-1">
                        {hariRaya ? (
                            <span title="Hari Raya" className="inline-block size-1.5 rounded-full bg-[#E09F3E]" />
                        ) : null}
                        {important ? (
                            <span
                                title="Hari Penting / Libur"
                                className="inline-block size-1.5 rounded-full bg-[#E06C75]"
                            />
                        ) : null}
                        {dewasaAyu ? (
                            <span title="Dewasa Ayu" className="inline-block size-1.5 rounded-full bg-[#4E9F76]" />
                        ) : null}
                        {purnama ? (
                            <span title="Purnama" className="inline-block size-1.5 rounded-full bg-[#E2B764]" />
                        ) : null}
                        {tilem ? (
                            <span title="Tilem" className="inline-block size-1.5 rounded-full bg-[#7C8CE0]" />
                        ) : null}
                    </div>
                ) : null}
            </div>
        </button>
    );
}

interface ComboboxOption {
    value: number;
    label: string;
}

function DateCombobox({
    id,
    label,
    value,
    options,
    widthClass,
    inputMode = 'text',
    parseInput,
    onSelect,
}: {
    id: string;
    label: string;
    value: number;
    options: ComboboxOption[];
    widthClass: string;
    inputMode?: 'numeric' | 'text';
    parseInput: (raw: string) => number | null;
    onSelect: (value: number) => void;
}) {
    const selectedOption = options.find((opt) => opt.value === value);
    const displayLabel = selectedOption?.label ?? String(value);

    const [query, setQuery] = useState(displayLabel);
    const [isOpen, setIsOpen] = useState(false);
    const [isFiltering, setIsFiltering] = useState(false);
    const [activeIndex, setActiveIndex] = useState(-1);

    const containerRef = useRef<HTMLDivElement | null>(null);
    const inputRef = useRef<HTMLInputElement | null>(null);
    const listRef = useRef<HTMLUListElement | null>(null);
    const skipBlurCommitRef = useRef(false);

    useEffect(() => {
        setQuery(displayLabel);
        setIsFiltering(false);
    }, [displayLabel]);

    const visibleOptions = useMemo(() => {
        if (!isFiltering) {
            return options;
        }

        const q = query.trim().toLowerCase();

        if (!q) {
            return options;
        }

        const numericQuery = Number(q);
        const strippedNumeric = q.replace(/^0+/, '');

        return options.filter((opt) => {
            if (opt.label.toLowerCase().includes(q)) {
                return true;
            }

            if (strippedNumeric && String(opt.value).startsWith(strippedNumeric)) {
                return true;
            }

            if (inputMode === 'text' && Number.isInteger(numericQuery) && opt.value + 1 === numericQuery) {
                return true;
            }

            return false;
        });
    }, [isFiltering, options, query, inputMode]);

    useEffect(() => {
        if (!isOpen || !listRef.current) {
            return;
        }

        const targetValue =
            activeIndex >= 0 && activeIndex < visibleOptions.length ? visibleOptions[activeIndex].value : value;
        const targetEl = listRef.current.querySelector<HTMLElement>(`[data-value="${targetValue}"]`);

        targetEl?.scrollIntoView({ block: 'nearest' });
    }, [isOpen, activeIndex, value, visibleOptions]);

    function commitAndClose() {
        const parsed = parseInput(query);

        if (parsed !== null) {
            onSelect(parsed);
            const matched = options.find((opt) => opt.value === parsed);
            setQuery(matched?.label ?? String(parsed));
        } else {
            setQuery(displayLabel);
        }

        setIsFiltering(false);
        setIsOpen(false);
        setActiveIndex(-1);
    }

    function pickOption(option: ComboboxOption) {
        onSelect(option.value);
        setQuery(option.label);
        setIsFiltering(false);
        setIsOpen(false);
        setActiveIndex(-1);
    }

    function toggleDropdown() {
        if (isOpen) {
            setIsOpen(false);
            setIsFiltering(false);
            setActiveIndex(-1);
            return;
        }

        setIsFiltering(false);
        setIsOpen(true);
        const currentIdx = options.findIndex((opt) => opt.value === value);
        setActiveIndex(currentIdx);
        inputRef.current?.focus();
    }

    const listboxId = `${id}-listbox`;

    return (
        <div
            ref={containerRef}
            onBlur={(event) => {
                if (!containerRef.current?.contains(event.relatedTarget as Node | null)) {
                    if (skipBlurCommitRef.current) {
                        skipBlurCommitRef.current = false;
                        return;
                    }

                    commitAndClose();
                }
            }}
            className={`relative ${widthClass}`}
        >
            <label className="sr-only" htmlFor={id}>
                {label}
            </label>
            <div
                className={`flex items-center rounded-xl border bg-[#18202C] transition ${
                    isOpen
                        ? 'border-[#D4A853]'
                        : 'border-[#273244] focus-within:border-[#D4A853] hover:border-[#36445B]'
                }`}
            >
                <input
                    ref={inputRef}
                    id={id}
                    type="text"
                    role="combobox"
                    aria-autocomplete="list"
                    aria-expanded={isOpen}
                    aria-controls={listboxId}
                    inputMode={inputMode}
                    value={query}
                    onFocus={(event) => {
                        event.currentTarget.select();
                    }}
                    onChange={(event) => {
                        setQuery(event.target.value);
                        setIsFiltering(true);
                        setIsOpen(true);
                        setActiveIndex(0);
                    }}
                    onKeyDown={(event) => {
                        if (event.key === 'ArrowDown') {
                            event.preventDefault();

                            if (!isOpen) {
                                setIsOpen(true);
                                const idx = visibleOptions.findIndex((opt) => opt.value === value);
                                setActiveIndex(idx >= 0 ? idx : 0);
                            } else {
                                setActiveIndex((prev) =>
                                    visibleOptions.length === 0 ? -1 : Math.min(prev + 1, visibleOptions.length - 1),
                                );
                            }
                        } else if (event.key === 'ArrowUp') {
                            event.preventDefault();

                            if (!isOpen) {
                                setIsOpen(true);
                                const idx = visibleOptions.findIndex((opt) => opt.value === value);
                                setActiveIndex(idx >= 0 ? idx : visibleOptions.length - 1);
                            } else {
                                setActiveIndex((prev) => (visibleOptions.length === 0 ? -1 : Math.max(prev - 1, 0)));
                            }
                        } else if (event.key === 'Enter') {
                            event.preventDefault();

                            if (isOpen && isFiltering && activeIndex >= 0 && activeIndex < visibleOptions.length) {
                                pickOption(visibleOptions[activeIndex]);
                            } else {
                                commitAndClose();
                            }

                            skipBlurCommitRef.current = true;
                            inputRef.current?.blur();
                        } else if (event.key === 'Escape') {
                            event.preventDefault();
                            setQuery(displayLabel);
                            setIsFiltering(false);
                            setIsOpen(false);
                            setActiveIndex(-1);
                            skipBlurCommitRef.current = true;
                            inputRef.current?.blur();
                        }
                    }}
                    className="w-full min-w-0 bg-transparent py-1.5 pr-1 pl-2.5 text-sm text-[#F1F5F9] focus:outline-none"
                />
                <button
                    type="button"
                    tabIndex={-1}
                    aria-label={`Buka daftar ${label.toLowerCase()}`}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={toggleDropdown}
                    className="inline-flex shrink-0 items-center justify-center px-2 py-1.5 text-[10px] text-[#94A3B8] transition hover:text-[#F1F5F9]"
                >
                    ▼
                </button>
            </div>

            {isOpen ? (
                <ul
                    ref={listRef}
                    id={listboxId}
                    role="listbox"
                    tabIndex={-1}
                    aria-label={`Pilihan ${label.toLowerCase()}`}
                    className="absolute left-0 z-30 mt-1.5 max-h-56 w-full min-w-[84px] overflow-y-auto rounded-xl border border-[#273244] bg-[#131922] p-1 shadow-xl focus:outline-none"
                >
                    {visibleOptions.length === 0 ? (
                        <li className="px-2.5 py-1.5 text-xs text-[#94A3B8]">Tidak cocok</li>
                    ) : (
                        visibleOptions.map((option, index) => {
                            const isSelected = option.value === value;
                            const isHighlighted = index === activeIndex;

                            return (
                                <li
                                    key={option.value}
                                    role="option"
                                    aria-selected={isSelected}
                                    data-value={option.value}
                                    onMouseDown={(event) => event.preventDefault()}
                                    onClick={() => pickOption(option)}
                                    className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-xs transition ${
                                        isSelected
                                            ? 'bg-[#D4A853]/18 font-semibold text-[#D4A853]'
                                            : isHighlighted
                                              ? 'bg-[#1F2937] text-[#F1F5F9]'
                                              : 'text-[#F1F5F9] hover:bg-[#18202C]'
                                    }`}
                                >
                                    {option.label}
                                </li>
                            );
                        })
                    )}
                </ul>
            ) : null}
        </div>
    );
}

function DewasaAyuPanel({ evaluation }: { evaluation: DewasaEvaluation }) {
    const { day, verdict, score, ayu, ala } = evaluation;

    const verdictBadgeStyle =
        verdict === 'Sangat Baik' || verdict === 'Baik'
            ? 'border-[#4E9F76]/45 bg-[#4E9F76]/12 text-[#74C69D]'
            : verdict === 'Cukup / Netral'
              ? 'border-[#94A3B8]/35 bg-[#18202C] text-[#CBD5E1]'
              : 'border-[#E06C75]/45 bg-[#E06C75]/12 text-[#F08A92]';

    const warigaMetrics = [
        { label: 'Eka Jala Rsi', value: day.ekaJalaRsi },
        { label: 'Panca Suda', value: day.pancaSuda },
        { label: 'Rakam', value: day.rakam },
        { label: 'Pararasan', value: day.pararasan },
        { label: 'Pratithi Samut Pada', value: day.pratithiSamutPada },
        { label: 'Urip', value: String(day.uripTotal) },
    ];

    return (
        <div className="mt-4 border-t border-[#232C3B] pt-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h3 className="text-xs font-semibold tracking-wider text-[#4E9F76] uppercase">
                        Informasi Dewasa Ayu (Padewasan)
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
                        <strong className="font-semibold text-[#F1F5F9]">Dewasa ayu</strong> adalah hari atau waktu baik
                        dalam tradisi kalender Bali untuk melaksanakan kegiatan, upacara, atau keputusan penting
                        (etimologi: <em className="text-[#CBD5E1]">dewasa</em> = hari/waktu/momentum pilihan,{' '}
                        <em className="text-[#CBD5E1]">ayu</em> = baik, indah, atau utama).
                    </p>
                </div>

                <div className="flex shrink-0 items-center gap-2 self-start sm:self-center">
                    <span
                        className={`rounded-full border px-3 py-1 text-xs font-semibold whitespace-nowrap ${verdictBadgeStyle}`}
                    >
                        {verdict}
                    </span>
                    <span className="rounded-lg border border-[#273244] bg-[#18202C] px-2.5 py-1 text-[11px] font-medium whitespace-nowrap text-[#94A3B8]">
                        Skor {score >= 0 ? `+${score}` : score}
                    </span>
                </div>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-[#273244] bg-[#18202C] p-3">
                    <p className="text-[11px] font-semibold tracking-wider text-[#4E9F76] uppercase">
                        Unsur Dewasa Ayu ({ayu.length})
                    </p>
                    {ayu.length === 0 ? (
                        <p className="mt-2 text-xs text-[#94A3B8]">
                            Tidak ada ketentuan dewasa ayu khusus yang aktif pada tanggal ini.
                        </p>
                    ) : (
                        <ul className="mt-2 space-y-2.5">
                            {ayu.map((rule) => (
                                <li key={rule.id} className="text-xs leading-relaxed">
                                    <p className="font-semibold text-[#F1F5F9]">{rule.nama}</p>
                                    <p className="mt-0.5 text-[#94A3B8]">{rule.deskripsi}</p>
                                    {rule.cocokUntuk.length > 0 ? (
                                        <div className="mt-1.5 flex flex-wrap gap-1">
                                            {rule.cocokUntuk.map((item) => (
                                                <span
                                                    key={item}
                                                    className="rounded-md border border-[#4E9F76]/30 bg-[#4E9F76]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#74C69D]"
                                                >
                                                    {item}
                                                </span>
                                            ))}
                                        </div>
                                    ) : null}
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                <div className="rounded-xl border border-[#273244] bg-[#18202C] p-3">
                    <p className="text-[11px] font-semibold tracking-wider text-[#E06C75] uppercase">
                        Catatan Pantangan / Ala ({ala.length})
                    </p>
                    {ala.length === 0 ? (
                        <p className="mt-2 text-xs text-[#94A3B8]">
                            Tidak ada pantangan ala utama yang tercatat pada tanggal ini.
                        </p>
                    ) : (
                        <ul className="mt-2 space-y-2.5">
                            {ala.map((rule) => (
                                <li key={rule.id} className="text-xs leading-relaxed">
                                    <p className="font-semibold text-[#F1F5F9]">{rule.nama}</p>
                                    <p className="mt-0.5 text-[#94A3B8]">{rule.deskripsi}</p>
                                    {rule.hindariUntuk.length > 0 ? (
                                        <div className="mt-1.5 flex flex-wrap gap-1">
                                            {rule.hindariUntuk.map((item) => (
                                                <span
                                                    key={item}
                                                    className="rounded-md border border-[#E06C75]/30 bg-[#E06C75]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#F08A92]"
                                                >
                                                    hindari: {item}
                                                </span>
                                            ))}
                                        </div>
                                    ) : null}
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                {warigaMetrics.map((metric) => (
                    <div key={metric.label} className="rounded-xl border border-[#273244] bg-[#18202C] px-2.5 py-2">
                        <p className="text-[10px] font-medium tracking-wider text-[#94A3B8] uppercase">
                            {metric.label}
                        </p>
                        <p className="mt-0.5 truncate text-xs font-semibold text-[#F1F5F9]">{metric.value}</p>
                    </div>
                ))}
            </div>
        </div>
    );
}

function chunkColumns(days: BaliDay[]): BaliDay[][] {
    const columns: BaliDay[][] = [];

    for (let index = 0; index < days.length; index += 7) {
        columns.push(days.slice(index, index + 7));
    }

    return columns;
}
