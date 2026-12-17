import { Head } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';

import KalenderChat from '@/components/KalenderChat';
import {
    BHATARA,
    MONTHS,
    WEEKDAYS,
    buildMonth,
    dateKey,
    formatDateId,
    isHariRaya,
    wewaran,
    type BaliDay,
} from '@/lib/calendar';
import { getMonthImportantDays, type ImportantDayItem } from '@/lib/importantDays';
import { rahinanNote } from '@/lib/rahinan';

const YEARS = [2026, 2027, 2028, 2029, 2030] as const;

export default function Index() {
    const [year, setYear] = useState<(typeof YEARS)[number]>(2026);
    const [month, setMonth] = useState(3);
    const [selectedKey, setSelectedKey] = useState('2026-04-01');

    useEffect(() => {
        const now = new Date();
        const currentYear = now.getFullYear();

        if (isYear(currentYear)) {
            setYear(currentYear);
            setMonth(now.getMonth());
            setSelectedKey(dateKey(now));
        }
    }, []);

    const days = useMemo(() => buildMonth(year, month), [year, month]);
    const columns = useMemo(() => chunkColumns(days), [days]);
    const monthLength = new Date(year, month + 1, 0).getDate();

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

    function show(nextYear: (typeof YEARS)[number], nextMonth: number, nextDay: number) {
        const length = new Date(nextYear, nextMonth + 1, 0).getDate();
        const day = Math.min(Math.max(nextDay, 1), length);

        setYear(nextYear);
        setMonth(nextMonth);
        setSelectedKey(dateKey(new Date(nextYear, nextMonth, day)));
    }

    function openDay(day: BaliDay) {
        const nextYear = day.date.getFullYear();

        if (!isYear(nextYear)) {
            return;
        }

        setYear(nextYear);
        setMonth(day.date.getMonth());
        setSelectedKey(day.key);
    }

    function goToday() {
        const now = new Date();
        const nextYear = now.getFullYear();

        if (!isYear(nextYear)) {
            return;
        }

        setYear(nextYear);
        setMonth(now.getMonth());
        setSelectedKey(dateKey(now));
    }

    return (
        <>
            <Head title={`Kalender Bali ${selected?.day ?? 1} ${MONTHS[month]} ${year}`} />

            <div className="min-h-screen bg-[#eef1f4] text-[#1c2430]">
                <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-5 px-3 py-4 sm:px-6 sm:py-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
                    <div className="flex min-w-0 flex-col gap-4">
                        <header className="overflow-hidden rounded-t-lg bg-[#0c3f86] text-white shadow-sm">
                            <div className="flex flex-col gap-3 px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
                                <p className="font-serif text-2xl text-[#f5c400]">Çaka {selected?.saka ?? '—'}</p>

                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={goToday}
                                        className="rounded border border-white/30 px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-white/10"
                                    >
                                        Hari Ini
                                    </button>

                                    <label className="sr-only" htmlFor="tanggal">
                                        Tanggal
                                    </label>
                                    <select
                                        id="tanggal"
                                        value={selected?.day ?? 1}
                                        onChange={(event) => show(year, month, Number(event.target.value))}
                                        className="rounded bg-white px-2 py-1.5 text-sm text-[#1c2430]"
                                    >
                                        {Array.from({ length: monthLength }, (_, index) => index + 1).map((day) => (
                                            <option key={day} value={day}>
                                                {String(day).padStart(2, '0')}
                                            </option>
                                        ))}
                                    </select>

                                    <label className="sr-only" htmlFor="bulan">
                                        Bulan
                                    </label>
                                    <select
                                        id="bulan"
                                        value={month}
                                        onChange={(event) => show(year, Number(event.target.value), selected?.day ?? 1)}
                                        className="rounded bg-white px-2 py-1.5 text-sm text-[#1c2430]"
                                    >
                                        {MONTHS.map((name, index) => (
                                            <option key={name} value={index}>
                                                {name}
                                            </option>
                                        ))}
                                    </select>

                                    <label className="sr-only" htmlFor="tahun">
                                        Tahun
                                    </label>
                                    <select
                                        id="tahun"
                                        value={year}
                                        onChange={(event) => {
                                            const nextYear = Number(event.target.value);

                                            if (isYear(nextYear)) {
                                                show(nextYear, month, selected?.day ?? 1);
                                            }
                                        }}
                                        className="rounded bg-white px-2 py-1.5 text-sm text-[#1c2430]"
                                    >
                                        {YEARS.map((item) => (
                                            <option key={item} value={item}>
                                                {item}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        </header>

                        <div className="overflow-x-auto bg-white shadow-sm ring-1 ring-[#d5dbe3]">
                            <table className="w-full min-w-[700px] table-fixed border-collapse text-center text-sm">
                                <caption className="sr-only">
                                    Kalender Bali {MONTHS[month]} {year}
                                </caption>
                                <thead>
                                    <tr className="border-b border-[#d5dbe3]">
                                        <th scope="col" className="w-24 px-2 py-2 text-left leading-tight">
                                            <span className="block font-semibold text-[#e0a800]">Wuku</span>
                                            <span className="block text-xs font-semibold text-[#e0a800]">Bhatara</span>
                                        </th>
                                        {columns.map((column) => {
                                            const head = column.find((day) => day.inMonth) ?? column[0];

                                            return (
                                                <th
                                                    key={head.key}
                                                    scope="col"
                                                    className="px-1 py-2 leading-tight font-semibold"
                                                >
                                                    <span className="block">{head.wuku}</span>
                                                    <span className="block text-xs font-normal text-[#667085]">
                                                        {BHATARA[head.wuku] ?? head.wuku}
                                                    </span>
                                                </th>
                                            );
                                        })}
                                        <th scope="col" className="w-28 bg-[#0c3f86]" />
                                    </tr>
                                </thead>
                                <tbody>
                                    {WEEKDAYS.map((weekday, row) => (
                                        <tr key={weekday.label} className="border-b border-[#e6ebf1]">
                                            <th scope="row" className="px-2 py-1 text-left font-medium">
                                                {weekday.label}
                                            </th>
                                            {columns.map((column) => {
                                                const day = column[row];

                                                return (
                                                    <td key={day.key} className="p-0.5">
                                                        <DayCell
                                                            day={day}
                                                            selected={day.key === selected?.key}
                                                            holiday={day.inMonth && holidayKeys.has(day.key)}
                                                            onSelect={openDay}
                                                        />
                                                    </td>
                                                );
                                            })}
                                            {row === 0 && selected ? (
                                                <td
                                                    rowSpan={WEEKDAYS.length}
                                                    className="w-28 border-l border-[#0c3f86] bg-[#0c3f86] px-2 py-3 align-middle text-white"
                                                >
                                                    <ul className="flex flex-col gap-1.5 text-xs leading-none">
                                                        {wewaran(selected).map((name, index) => (
                                                            <li key={`${name}-${index}`}>{name}</li>
                                                        ))}
                                                    </ul>
                                                </td>
                                            ) : null}
                                        </tr>
                                    ))}
                                    <tr>
                                        <th
                                            scope="row"
                                            className="bg-[#f7f8fa] px-2 py-2 text-left font-semibold text-[#e0a800]"
                                        >
                                            Ingkel
                                        </th>
                                        {columns.map((column) => {
                                            const head = column.find((day) => day.inMonth) ?? column[0];

                                            return (
                                                <td key={head.key} className="bg-[#f7f8fa] py-2 text-sm">
                                                    {head.ingkel}
                                                </td>
                                            );
                                        })}
                                        <td className="bg-[#f7f8fa]" />
                                    </tr>
                                </tbody>
                            </table>
                        </div>

                        <p className="text-xs leading-5 text-[#5c6778]">
                            Angka merah menandai Redite atau hari libur nasional. Lingkaran merah menandai hari raya
                            Bali. Titik hitam adalah Tilem, titik merah adalah Purnama. Tanggal pudar milik bulan di
                            sebelahnya.
                        </p>

                        <section className="grid grid-cols-1 overflow-hidden rounded-lg bg-white shadow-sm ring-1 ring-[#d5dbe3] md:grid-cols-2 md:divide-x md:divide-[#d5dbe3]">
                            <div>
                                <h2 className="bg-[#0c3f86] px-4 py-2.5 text-center text-sm font-semibold tracking-wide text-white uppercase">
                                    Daftar Rerainan
                                </h2>
                                <div className="p-4">
                                    {rerainan.length === 0 ? (
                                        <p className="text-sm text-[#5c6778]">Tidak ada rerainan pada bulan ini.</p>
                                    ) : (
                                        <ul className="list-disc space-y-1.5 pl-5 text-sm text-[#0c3f86]">
                                            {rerainan.map(({ day, name }) => {
                                                const isSelected = day.key === selected?.key;

                                                return (
                                                    <li key={`${day.key}-${name}`}>
                                                        <button
                                                            type="button"
                                                            title={rahinanNote(name)}
                                                            onClick={() => setSelectedKey(day.key)}
                                                            className={`rounded px-1.5 py-0.5 text-left transition hover:bg-[#eef4fc] ${
                                                                isSelected ? 'bg-[#ffe56a] font-medium' : ''
                                                            }`}
                                                        >
                                                            {formatDateId(day.date)}. {name}
                                                        </button>
                                                    </li>
                                                );
                                            })}
                                        </ul>
                                    )}
                                </div>
                            </div>

                            <div>
                                <h2 className="bg-[#0c3f86] px-4 py-2.5 text-center text-sm font-semibold tracking-wide text-white uppercase">
                                    Hari-Hari Penting
                                </h2>
                                <div className="flex flex-col gap-5 p-4 text-sm">
                                    <ImportantGroup
                                        title="Hari Libur"
                                        emptyText="Tidak ada hari libur nasional pada bulan ini."
                                        items={importantDays.libur}
                                        selectedKey={selected?.key}
                                        onSelect={setSelectedKey}
                                    />

                                    <ImportantGroup
                                        title="Hari Fakultatif"
                                        emptyText="Tidak ada hari fakultatif Bali pada bulan ini."
                                        items={importantDays.fakultatif}
                                        selectedKey={selected?.key}
                                        onSelect={setSelectedKey}
                                    />

                                    <ImportantGroup
                                        title="Hari Peringatan"
                                        emptyText="Tidak ada hari peringatan pada bulan ini."
                                        items={importantDays.peringatan}
                                        selectedKey={selected?.key}
                                        onSelect={setSelectedKey}
                                    />
                                </div>
                            </div>
                        </section>
                    </div>

                    <KalenderChat context={chatContext} />
                </div>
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
            <h3 className="mb-2 text-sm font-bold tracking-wide text-[#0c3f86] uppercase">{title}</h3>
            {items.length === 0 ? (
                <p className="text-xs text-[#667085]">{emptyText}</p>
            ) : (
                <ul className="list-disc space-y-1.5 pl-5 text-sm text-[#0c3f86]">
                    {items.map((item) => {
                        const isSelected = item.key === selectedKey;

                        return (
                            <li key={`${item.category}-${item.key}-${item.title}`}>
                                <button
                                    type="button"
                                    onClick={() => onSelect(item.key)}
                                    className={`inline-flex flex-wrap items-center gap-1.5 rounded px-1.5 py-0.5 text-left transition hover:bg-[#eef4fc] ${
                                        isSelected ? 'bg-[#ffe56a] font-medium' : ''
                                    }`}
                                >
                                    <span>
                                        {item.dateLabel}. {item.title}
                                    </span>
                                    {item.category === 'peringatan' && item.scope === 'bali' ? (
                                        <span className="rounded bg-[#eef4fc] px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-[#0c3f86] uppercase ring-1 ring-[#c9daf2]">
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
    onSelect,
}: {
    day: BaliDay;
    selected: boolean;
    holiday: boolean;
    onSelect: (day: BaliDay) => void;
}) {
    const redText = day.date.getDay() === 0 || holiday;
    const circled = isHariRaya(day);
    const tilem = day.inMonth && day.phase === 'Tilem';
    const purnama = day.inMonth && day.phase === 'Purnama';
    const outside = !isYear(day.date.getFullYear());

    return (
        <button
            type="button"
            disabled={outside}
            aria-pressed={selected}
            aria-label={`${day.day} ${day.wuku}`}
            onClick={() => onSelect(day)}
            className={`relative flex h-10 w-full items-center justify-center ${selected ? 'bg-[#ffe56a]' : 'hover:bg-[#f4f7fb]'}`}
        >
            <span
                className={`inline-flex size-7 items-center justify-center rounded-full text-sm font-medium ${
                    circled ? 'ring-2 ring-[#d01212]' : ''
                } ${day.inMonth ? (redText ? 'text-[#d01212]' : 'text-[#1c2430]') : 'text-[#b0b7c3]'}`}
            >
                {day.day}
            </span>
            {tilem ? <span className="absolute top-1 right-1 size-1.5 rounded-full bg-[#1c2430]" /> : null}
            {purnama ? <span className="absolute top-1 right-1 size-1.5 rounded-full bg-[#d01212]" /> : null}
        </button>
    );
}

function chunkColumns(days: BaliDay[]): BaliDay[][] {
    const columns: BaliDay[][] = [];

    for (let index = 0; index < days.length; index += 7) {
        columns.push(days.slice(index, index + 7));
    }

    return columns;
}

function isYear(value: number): value is (typeof YEARS)[number] {
    return (YEARS as readonly number[]).includes(value);
}
