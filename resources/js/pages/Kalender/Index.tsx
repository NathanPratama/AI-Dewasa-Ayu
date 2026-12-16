import { Head } from '@inertiajs/react';
import { useMemo, useState } from 'react';

import {
    INGKEL_MEANING,
    MONTHS,
    PANCA_TONE,
    WEEKDAYS,
    buildMonth,
    formatCivil,
    leadRahinan,
    phaseLabel,
    type BaliDay,
} from '@/lib/calendar';
import { rahinanNote } from '@/lib/rahinan';

const YEARS = [2027, 2028, 2029, 2030] as const;

const PANCA_DOT: Record<string, string> = {
    Umanis: 'bg-[#c4a36a]',
    Paing: 'bg-[#8f1d2c]',
    Pon: 'bg-[#e2b340]',
    Wage: 'bg-[#24170f]',
    Kliwon: 'bg-[#1d4e89]',
};

export default function Index() {
    const [year, setYear] = useState<(typeof YEARS)[number]>(2027);
    const [selectedKey, setSelectedKey] = useState('2027-01-01');

    const months = useMemo(() => MONTHS.map((_, month) => buildMonth(year, month)), [year]);

    const selected = useMemo(() => {
        for (const month of months) {
            const day = month.find((cell) => cell.inMonth && cell.key === selectedKey);

            if (day) {
                return day;
            }
        }

        return months[0]?.find((cell) => cell.inMonth) ?? null;
    }, [months, selectedKey]);

    function chooseYear(next: (typeof YEARS)[number]) {
        setYear(next);
        setSelectedKey(`${next}-01-01`);
    }

    return (
        <>
            <Head title={`Kalender Bali ${year}`} />

            <div className="min-h-screen bg-[#f4efe4] text-[#24170f]">
                <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8">
                    <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
                        <div>
                            <p className="text-xs font-medium tracking-[0.22em] text-[#8a7355] uppercase">Pawukon</p>
                            <h1 className="font-serif text-4xl tracking-tight sm:text-5xl">Kalender Bali</h1>
                            <p className="mt-2 text-sm text-[#6d5b45]">Januari 2027 sampai Desember 2030</p>
                        </div>

                        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Tahun">
                            {YEARS.map((item) => (
                                <button
                                    key={item}
                                    type="button"
                                    role="tab"
                                    aria-selected={item === year}
                                    onClick={() => chooseYear(item)}
                                    className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                                        item === year
                                            ? 'bg-[#24170f] text-[#f7f1e4]'
                                            : 'bg-white text-[#24170f] ring-1 ring-[#e4d7bf] hover:bg-[#f7f3ea]'
                                    }`}
                                >
                                    {item}
                                </button>
                            ))}
                        </div>
                    </header>

                    {selected ? <DayDetail day={selected} /> : null}

                    <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-[#6d5b45]">
                        {Object.keys(PANCA_DOT).map((name) => (
                            <span key={name} className="inline-flex items-center gap-2">
                                <span className={`size-2 rounded-full ${PANCA_DOT[name]}`} />
                                {name}
                            </span>
                        ))}
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        {months.map((days, month) => (
                            <MonthCard
                                key={MONTHS[month]}
                                name={MONTHS[month]}
                                days={days}
                                selectedKey={selected?.key ?? ''}
                                onSelect={setSelectedKey}
                            />
                        ))}
                    </div>
                </div>
            </div>
        </>
    );
}

function MonthCard({
    name,
    days,
    selectedKey,
    onSelect,
}: {
    name: string;
    days: BaliDay[];
    selectedKey: string;
    onSelect: (key: string) => void;
}) {
    return (
        <section className="rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(36,23,15,0.04)] ring-1 ring-[#e4d7bf]">
            <h2 className="font-serif text-2xl">{name}</h2>

            <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[11px] font-medium tracking-wide text-[#8a7355] uppercase">
                {WEEKDAYS.map((weekday) => (
                    <div key={weekday.civil} className="py-1">
                        {weekday.civil}
                    </div>
                ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
                {days.map((day) =>
                    day.inMonth ? (
                        <button
                            key={day.key}
                            type="button"
                            aria-pressed={day.key === selectedKey}
                            aria-label={formatCivil(day.date)}
                            onClick={() => onSelect(day.key)}
                            className={`flex min-h-12 flex-col items-center justify-center rounded-lg px-0.5 py-1 text-sm transition ${
                                day.key === selectedKey
                                    ? 'bg-[#24170f] text-[#f7f1e4]'
                                    : 'hover:bg-[#f7f3ea]'
                            }`}
                        >
                            <span className="leading-none font-medium">{day.day}</span>
                            <span
                                className={`mt-1 size-1.5 rounded-full ${
                                    day.key === selectedKey ? 'bg-[#e2b340]' : (PANCA_DOT[day.panca] ?? 'bg-[#c4a36a]')
                                }`}
                            />
                        </button>
                    ) : (
                        <div key={day.key} />
                    ),
                )}
            </div>
        </section>
    );
}

function DayDetail({ day }: { day: BaliDay }) {
    const headline = leadRahinan(day.rahinan);

    return (
        <section className="rounded-2xl bg-[#24170f] p-5 text-[#f7f1e4] sm:p-6">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
                <div className="max-w-xl">
                    <p className="text-xs tracking-[0.18em] text-[#e2b340] uppercase">
                        Saka {day.saka} · {day.sasih}
                    </p>
                    <h2 className="mt-1 font-serif text-3xl">{formatCivil(day.date)}</h2>
                    <p className="mt-2 text-sm text-[#f7f1e4]/80">
                        {phaseLabel(day)} · Wuku {day.wuku}
                    </p>
                </div>

                <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
                    <Detail label="Sapta wara" value={day.sapta} />
                    <Detail label="Panca wara" value={day.panca} tone={PANCA_TONE[day.panca]} />
                    <Detail label="Tri wara" value={day.tri} />
                    <Detail label="Ingkel" value={`${day.ingkel} · ${INGKEL_MEANING[day.ingkel] ?? day.ingkel}`} />
                </dl>
            </div>

            <div className="mt-5 border-t border-white/10 pt-5">
                {day.rahinan.length === 0 ? (
                    <p className="text-sm text-[#f7f1e4]/70">Tidak ada rahinan pada hari ini.</p>
                ) : (
                    <ul className="flex flex-col gap-3">
                        {day.rahinan.map((name) => (
                            <li key={name} className="text-sm">
                                <span className={name === headline ? 'font-medium text-[#e2b340]' : 'font-medium'}>
                                    {name}
                                </span>
                                <span className="text-[#f7f1e4]/70"> — {rahinanNote(name)}</span>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </section>
    );
}

function Detail({ label, value, tone }: { label: string; value: string; tone?: string }) {
    return (
        <div>
            <dt className="text-[11px] tracking-wide text-[#f7f1e4]/55 uppercase">{label}</dt>
            <dd className="mt-1">
                {tone ? (
                    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${tone}`}>
                        {value}
                    </span>
                ) : (
                    value
                )}
            </dd>
        </div>
    );
}
