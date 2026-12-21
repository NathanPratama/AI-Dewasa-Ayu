import { Head, Link } from '@inertiajs/react';
import { useEffect, useMemo, useRef, useState } from 'react';

import {
    DEFAULT_DATASET,
    clearCustomDatasetState,
    downloadSampleDatasetJson,
    loadCustomDatasetState,
    parseDatasetFile,
    saveCustomDatasetState,
    type DatasetEntry,
} from '@/lib/chatbotDataset';

interface EditorDraft {
    id: string;
    kategori: string;
    pertanyaanText: string;
    kataKunciText: string;
    jawabanText: string;
}

const EMPTY_DRAFT: EditorDraft = {
    id: '',
    kategori: 'Kalender Bali',
    pertanyaanText: '',
    kataKunciText: '',
    jawabanText: '',
};

export default function Dataset() {
    const [customDataset, setCustomDataset] = useState<DatasetEntry[] | null>(null);
    const [datasetName, setDatasetName] = useState<string | null>(null);
    const [notice, setNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState<string>('Semua');

    const [editorMode, setEditorMode] = useState<'list' | 'json'>('list');
    const [editingId, setEditingId] = useState<string | null>(null);
    const [draft, setDraft] = useState<EditorDraft>(EMPTY_DRAFT);
    const [rawJsonDraft, setRawJsonDraft] = useState('');

    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const activeDataset = customDataset ?? DEFAULT_DATASET;
    const isCustomLoaded = customDataset !== null;

    useEffect(() => {
        const stored = loadCustomDatasetState();

        if (stored) {
            setCustomDataset(stored.entries);
            setDatasetName(stored.name);
        }
    }, []);

    const totalQuestions = useMemo(
        () => activeDataset.reduce((sum, entry) => sum + entry.pertanyaan.length, 0),
        [activeDataset],
    );

    const categories = useMemo(() => {
        const set = new Set<string>();
        for (const entry of activeDataset) {
            if (entry.kategori) {
                set.add(entry.kategori);
            }
        }
        return ['Semua', ...Array.from(set)];
    }, [activeDataset]);

    const filteredEntries = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();

        return activeDataset.filter((entry) => {
            if (selectedCategory !== 'Semua' && (entry.kategori ?? 'Umum') !== selectedCategory) {
                return false;
            }

            if (!q) {
                return true;
            }

            const answers = Array.isArray(entry.jawaban) ? entry.jawaban : [entry.jawaban];
            return (
                entry.id.toLowerCase().includes(q) ||
                (entry.kategori ?? '').toLowerCase().includes(q) ||
                entry.pertanyaan.some((p) => p.toLowerCase().includes(q)) ||
                (entry.kataKunci ?? []).some((k) => k.toLowerCase().includes(q)) ||
                answers.some((a) => a.toLowerCase().includes(q))
            );
        });
    }, [activeDataset, searchQuery, selectedCategory]);

    function persistEntries(nextEntries: DatasetEntry[], label: string, successMessage: string) {
        setCustomDataset(nextEntries);
        setDatasetName(label);
        saveCustomDatasetState(label, nextEntries);
        setNotice({ type: 'ok', text: successMessage });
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

            persistEntries(
                entries,
                file.name,
                `Berhasil memuat ${entries.length} entri dari "${file.name}" dan menerapkannya ke asisten.`,
            );
            setEditingId(null);
            if (editorMode === 'json') {
                setRawJsonDraft(JSON.stringify(entries, null, 2));
            }
        } catch (error) {
            setNotice({
                type: 'error',
                text: error instanceof Error ? error.message : 'Gagal membaca file dataset.',
            });
        }
    }

    function handleResetDataset() {
        setCustomDataset(null);
        setDatasetName(null);
        setEditingId(null);
        clearCustomDatasetState();
        setNotice({
            type: 'ok',
            text: `Basis pengetahuan dikembalikan ke bawaan (${DEFAULT_DATASET.length} entri).`,
        });

        if (editorMode === 'json') {
            setRawJsonDraft(JSON.stringify(DEFAULT_DATASET, null, 2));
        }
    }

    function startCreateEntry() {
        setEditorMode('list');
        setEditingId('__new__');
        setDraft({
            id: `entri-${Date.now().toString(36)}`,
            kategori: 'Kalender Bali',
            pertanyaanText: '',
            kataKunciText: '',
            jawabanText: '',
        });
    }

    function startEditEntry(entry: DatasetEntry) {
        setEditorMode('list');
        setEditingId(entry.id);
        setDraft({
            id: entry.id,
            kategori: entry.kategori ?? 'Umum',
            pertanyaanText: entry.pertanyaan.join('\n'),
            kataKunciText: (entry.kataKunci ?? []).join(', '),
            jawabanText: Array.isArray(entry.jawaban) ? entry.jawaban.join('\n---\n') : entry.jawaban,
        });
    }

    function handleSaveEntry(event: React.FormEvent) {
        event.preventDefault();

        const id = draft.id.trim() || `entri-${Date.now().toString(36)}`;
        const pertanyaan = draft.pertanyaanText
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean);
        const kataKunci = draft.kataKunciText
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean);
        const jawabanList = draft.jawabanText
            .split('\n---\n')
            .map((item) => item.trim())
            .filter(Boolean);

        if (pertanyaan.length === 0 || jawabanList.length === 0) {
            setNotice({
                type: 'error',
                text: 'Pertanyaan (minimal 1 baris) dan jawaban wajib diisi.',
            });
            return;
        }

        const newEntry: DatasetEntry = {
            id,
            kategori: draft.kategori.trim() || undefined,
            pertanyaan,
            kataKunci: kataKunci.length > 0 ? kataKunci : undefined,
            jawaban: jawabanList.length === 1 ? jawabanList[0] : jawabanList,
        };

        const nextEntries =
            editingId === '__new__'
                ? [newEntry, ...activeDataset]
                : activeDataset.map((item) => (item.id === editingId ? newEntry : item));

        persistEntries(
            nextEntries,
            datasetName ?? 'Dataset Kustom (Diedit)',
            `Entri "${newEntry.id}" berhasil disimpan (${nextEntries.length} total entri).`,
        );
        setEditingId(null);
    }

    function handleDeleteEntry(id: string) {
        const nextEntries = activeDataset.filter((item) => item.id !== id);

        if (nextEntries.length === 0) {
            setNotice({
                type: 'error',
                text: 'Minimal harus tersisa 1 entri pada dataset. Gunakan "Reset ke Bawaan" untuk memulihkan data asli.',
            });
            return;
        }

        persistEntries(
            nextEntries,
            datasetName ?? 'Dataset Kustom (Diedit)',
            `Entri "${id}" dihapus. Tersisa ${nextEntries.length} entri.`,
        );

        if (editingId === id) {
            setEditingId(null);
        }
    }

    function openJsonEditor() {
        setRawJsonDraft(JSON.stringify(activeDataset, null, 2));
        setEditingId(null);
        setEditorMode('json');
    }

    function handleSaveRawJson() {
        try {
            const entries = parseDatasetFile('dataset-editor.json', rawJsonDraft);
            persistEntries(
                entries,
                datasetName ?? 'Dataset Kustom (Editor JSON)',
                `JSON berhasil disimpan (${entries.length} entri aktif).`,
            );
            setEditorMode('list');
        } catch (error) {
            setNotice({
                type: 'error',
                text: error instanceof Error ? error.message : 'Format JSON tidak valid.',
            });
        }
    }

    return (
        <>
            <Head title="Basis Pengetahuan — Kelola Dataset Asisten Kalender Bali" />

            <div className="min-h-screen bg-[#0B0F17] text-[#F1F5F9]">
                <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-3 py-5 sm:px-6 sm:py-8">
                    <header className="flex flex-col gap-4 rounded-2xl border border-[#232C3B] bg-[#131922] px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                        <div>
                            <p className="text-[11px] font-semibold tracking-wider text-[#D4A853] uppercase">
                                Pengaturan Khusus · Kelola Dataset
                            </p>
                            <h1 className="mt-0.5 font-sans text-2xl font-bold tracking-normal text-[#F1F5F9] sm:text-3xl">
                                Basis Pengetahuan
                            </h1>
                            <p className="mt-1 text-sm text-[#94A3B8]">
                                Kelola entri tanya-jawab asisten Kalender Bali melalui unggahan JSON/CSV atau
                                penyuntingan langsung.
                            </p>
                        </div>

                        <Link
                            href="/"
                            className="inline-flex shrink-0 items-center justify-center rounded-xl border border-[#273244] bg-[#18202C] px-4 py-2 text-xs font-semibold text-[#F1F5F9] transition hover:border-[#D4A853]/60 hover:bg-[#1F2937]"
                        >
                            ← Kembali ke Kalender
                        </Link>
                    </header>

                    <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <div className="rounded-2xl border border-[#232C3B] bg-[#131922] p-4">
                            <p className="text-xs font-medium tracking-wider text-[#94A3B8] uppercase">
                                Jumlah Entri Dataset
                            </p>
                            <p className="mt-1.5 font-sans text-2xl font-bold text-[#D4A853]">
                                {activeDataset.length} entri
                            </p>
                        </div>

                        <div className="rounded-2xl border border-[#232C3B] bg-[#131922] p-4">
                            <p className="text-xs font-medium tracking-wider text-[#94A3B8] uppercase">
                                Variasi Pertanyaan
                            </p>
                            <p className="mt-1.5 font-sans text-2xl font-bold text-[#F1F5F9]">
                                {totalQuestions} variasi
                            </p>
                        </div>

                        <div className="rounded-2xl border border-[#232C3B] bg-[#131922] p-4">
                            <p className="text-xs font-medium tracking-wider text-[#94A3B8] uppercase">Sumber Aktif</p>
                            <p className="mt-1.5 truncate text-sm font-semibold text-[#F1F5F9]">
                                {isCustomLoaded ? (datasetName ?? 'Dataset Kustom') : 'Dataset Bawaan Aplikasi'}
                            </p>
                            <p className="mt-0.5 text-xs text-[#94A3B8]">
                                {isCustomLoaded ? 'Tersimpan di browser lokal' : 'Sumber default dari aplikasi'}
                            </p>
                        </div>
                    </section>

                    <section className="rounded-2xl border border-[#232C3B] bg-[#131922] p-4 sm:p-5">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                                <h2 className="text-sm font-semibold text-[#F1F5F9]">
                                    Impor, Ekspor &amp; Pengeditan Dataset
                                </h2>
                                <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
                                    Unggah file <code className="rounded bg-[#18202C] px-1.5 py-0.5">.json</code> atau{' '}
                                    <code className="rounded bg-[#18202C] px-1.5 py-0.5">.csv</code> (kolom{' '}
                                    <code className="rounded bg-[#18202C] px-1.5 py-0.5">pertanyaan</code> &amp;{' '}
                                    <code className="rounded bg-[#18202C] px-1.5 py-0.5">jawaban</code>), atau edit
                                    langsung file sumber{' '}
                                    <code className="rounded bg-[#18202C] px-1.5 py-0.5">
                                        resources/js/data/chatbotDataset.json
                                    </code>
                                    .
                                </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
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
                                    className="rounded-xl bg-[#D4A853] px-3.5 py-2 text-xs font-semibold text-[#0B0F17] transition hover:bg-[#DFB768]"
                                >
                                    Upload JSON/CSV
                                </button>
                                <button
                                    type="button"
                                    onClick={() => downloadSampleDatasetJson(activeDataset)}
                                    className="rounded-xl border border-[#273244] bg-[#18202C] px-3.5 py-2 text-xs font-medium text-[#F1F5F9] transition hover:border-[#344259] hover:bg-[#1F2937]"
                                >
                                    Contoh JSON
                                </button>
                                <button
                                    type="button"
                                    onClick={startCreateEntry}
                                    className="rounded-xl border border-[#D4A853]/40 bg-[#D4A853]/12 px-3.5 py-2 text-xs font-semibold text-[#D4A853] transition hover:bg-[#D4A853]/20"
                                >
                                    + Tambah Entri
                                </button>
                                <button
                                    type="button"
                                    onClick={() => (editorMode === 'json' ? setEditorMode('list') : openJsonEditor())}
                                    className="rounded-xl border border-[#273244] bg-[#18202C] px-3.5 py-2 text-xs font-medium text-[#94A3B8] transition hover:border-[#344259] hover:text-[#F1F5F9]"
                                >
                                    {editorMode === 'json' ? 'Tampilan Daftar' : 'Editor JSON'}
                                </button>
                                {isCustomLoaded ? (
                                    <button
                                        type="button"
                                        onClick={handleResetDataset}
                                        className="rounded-xl border border-[#E06C75]/40 bg-[#E06C75]/10 px-3.5 py-2 text-xs font-medium text-[#E06C75] transition hover:bg-[#E06C75]/15"
                                    >
                                        Reset Bawaan
                                    </button>
                                ) : null}
                            </div>
                        </div>

                        {notice ? (
                            <p
                                className={`mt-3 rounded-xl border px-3 py-2 text-xs font-medium ${
                                    notice.type === 'error'
                                        ? 'border-[#E06C75]/35 bg-[#E06C75]/10 text-[#E06C75]'
                                        : 'border-[#4E9F76]/35 bg-[#4E9F76]/10 text-[#4E9F76]'
                                }`}
                            >
                                {notice.text}
                            </p>
                        ) : null}
                    </section>

                    {editorMode === 'json' ? (
                        <section className="rounded-2xl border border-[#232C3B] bg-[#131922] p-4 sm:p-5">
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                <h2 className="text-sm font-semibold text-[#D4A853]">Editor JSON Basis Pengetahuan</h2>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setEditorMode('list')}
                                        className="rounded-xl border border-[#273244] bg-[#18202C] px-3 py-1.5 text-xs font-medium text-[#94A3B8] transition hover:text-[#F1F5F9]"
                                    >
                                        Batal
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleSaveRawJson}
                                        className="rounded-xl bg-[#D4A853] px-4 py-1.5 text-xs font-semibold text-[#0B0F17] transition hover:bg-[#DFB768]"
                                    >
                                        Simpan JSON
                                    </button>
                                </div>
                            </div>
                            <textarea
                                rows={18}
                                value={rawJsonDraft}
                                onChange={(event) => setRawJsonDraft(event.target.value)}
                                spellCheck={false}
                                className="w-full rounded-xl border border-[#273244] bg-[#0B0F17] p-3 font-mono text-xs leading-relaxed text-[#F1F5F9] focus:border-[#D4A853] focus:outline-none"
                            />
                        </section>
                    ) : (
                        <>
                            {editingId ? (
                                <section className="rounded-2xl border border-[#D4A853]/40 bg-[#131922] p-4 sm:p-5">
                                    <h2 className="text-sm font-semibold text-[#D4A853]">
                                        {editingId === '__new__' ? 'Tambah Entri Baru' : `Edit Entri: ${editingId}`}
                                    </h2>

                                    <form
                                        onSubmit={handleSaveEntry}
                                        className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2"
                                    >
                                        <div>
                                            <label
                                                htmlFor="entry-id"
                                                className="mb-1 block text-xs font-medium text-[#94A3B8]"
                                            >
                                                ID Entri
                                            </label>
                                            <input
                                                id="entry-id"
                                                type="text"
                                                value={draft.id}
                                                onChange={(event) => setDraft({ ...draft, id: event.target.value })}
                                                className="w-full rounded-xl border border-[#273244] bg-[#18202C] px-3 py-2 text-sm text-[#F1F5F9] focus:border-[#D4A853] focus:outline-none"
                                            />
                                        </div>

                                        <div>
                                            <label
                                                htmlFor="entry-category"
                                                className="mb-1 block text-xs font-medium text-[#94A3B8]"
                                            >
                                                Kategori
                                            </label>
                                            <input
                                                id="entry-category"
                                                type="text"
                                                value={draft.kategori}
                                                onChange={(event) =>
                                                    setDraft({ ...draft, kategori: event.target.value })
                                                }
                                                className="w-full rounded-xl border border-[#273244] bg-[#18202C] px-3 py-2 text-sm text-[#F1F5F9] focus:border-[#D4A853] focus:outline-none"
                                            />
                                        </div>

                                        <div className="sm:col-span-2">
                                            <label
                                                htmlFor="entry-questions"
                                                className="mb-1 block text-xs font-medium text-[#94A3B8]"
                                            >
                                                Variasi Pertanyaan (pisahkan tiap variasi dengan baris baru)
                                            </label>
                                            <textarea
                                                id="entry-questions"
                                                rows={4}
                                                value={draft.pertanyaanText}
                                                onChange={(event) =>
                                                    setDraft({ ...draft, pertanyaanText: event.target.value })
                                                }
                                                placeholder="apa itu otonan&#10;arti otonan bali"
                                                className="w-full rounded-xl border border-[#273244] bg-[#18202C] px-3 py-2 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#D4A853] focus:outline-none"
                                            />
                                        </div>

                                        <div className="sm:col-span-2">
                                            <label
                                                htmlFor="entry-keywords"
                                                className="mb-1 block text-xs font-medium text-[#94A3B8]"
                                            >
                                                Kata Kunci (opsional, pisahkan dengan koma)
                                            </label>
                                            <input
                                                id="entry-keywords"
                                                type="text"
                                                value={draft.kataKunciText}
                                                onChange={(event) =>
                                                    setDraft({ ...draft, kataKunciText: event.target.value })
                                                }
                                                placeholder="otonan, kelahiran, pawukon"
                                                className="w-full rounded-xl border border-[#273244] bg-[#18202C] px-3 py-2 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#D4A853] focus:outline-none"
                                            />
                                        </div>

                                        <div className="sm:col-span-2">
                                            <label
                                                htmlFor="entry-answers"
                                                className="mb-1 block text-xs font-medium text-[#94A3B8]"
                                            >
                                                Jawaban (pisahkan dengan baris{' '}
                                                <code className="text-[#D4A853]">---</code> untuk variasi jawaban)
                                            </label>
                                            <textarea
                                                id="entry-answers"
                                                rows={4}
                                                value={draft.jawabanText}
                                                onChange={(event) =>
                                                    setDraft({ ...draft, jawabanText: event.target.value })
                                                }
                                                className="w-full rounded-xl border border-[#273244] bg-[#18202C] px-3 py-2 text-sm text-[#F1F5F9] focus:border-[#D4A853] focus:outline-none"
                                            />
                                        </div>

                                        <div className="flex justify-end gap-2 sm:col-span-2">
                                            <button
                                                type="button"
                                                onClick={() => setEditingId(null)}
                                                className="rounded-xl border border-[#273244] bg-[#18202C] px-4 py-2 text-xs font-medium text-[#94A3B8] transition hover:text-[#F1F5F9]"
                                            >
                                                Batal
                                            </button>
                                            <button
                                                type="submit"
                                                className="rounded-xl bg-[#D4A853] px-4 py-2 text-xs font-semibold text-[#0B0F17] transition hover:bg-[#DFB768]"
                                            >
                                                Simpan Perubahan
                                            </button>
                                        </div>
                                    </form>
                                </section>
                            ) : null}

                            <section className="rounded-2xl border border-[#232C3B] bg-[#131922] p-4 sm:p-5">
                                <div className="flex flex-col gap-3 border-b border-[#232C3B] pb-4 sm:flex-row sm:items-center sm:justify-between">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        {categories.map((category) => (
                                            <button
                                                key={category}
                                                type="button"
                                                onClick={() => setSelectedCategory(category)}
                                                className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                                                    selectedCategory === category
                                                        ? 'border-[#D4A853] bg-[#D4A853]/12 text-[#D4A853]'
                                                        : 'border-[#273244] bg-[#18202C] text-[#94A3B8] hover:text-[#F1F5F9]'
                                                }`}
                                            >
                                                {category}
                                            </button>
                                        ))}
                                    </div>

                                    <div className="w-full sm:w-64">
                                        <label htmlFor="dataset-search" className="sr-only">
                                            Cari entri dataset
                                        </label>
                                        <input
                                            id="dataset-search"
                                            type="search"
                                            value={searchQuery}
                                            onChange={(event) => setSearchQuery(event.target.value)}
                                            placeholder="Cari topik, pertanyaan, kata kunci..."
                                            className="w-full rounded-xl border border-[#273244] bg-[#18202C] px-3 py-1.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#D4A853] focus:outline-none"
                                        />
                                    </div>
                                </div>

                                <div className="mt-4 space-y-3">
                                    {filteredEntries.length === 0 ? (
                                        <p className="py-6 text-center text-sm text-[#94A3B8]">
                                            Tidak ada entri yang cocok dengan filter pencarian.
                                        </p>
                                    ) : (
                                        filteredEntries.map((entry) => {
                                            const answers = Array.isArray(entry.jawaban)
                                                ? entry.jawaban
                                                : [entry.jawaban];

                                            return (
                                                <article
                                                    key={entry.id}
                                                    className="rounded-xl border border-[#273244] bg-[#18202C] p-3.5"
                                                >
                                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <span className="text-xs font-semibold text-[#F1F5F9]">
                                                                {entry.id}
                                                            </span>
                                                            {entry.kategori ? (
                                                                <span className="rounded-md border border-[#D4A853]/30 bg-[#D4A853]/10 px-2 py-0.5 text-[10px] font-semibold text-[#D4A853]">
                                                                    {entry.kategori}
                                                                </span>
                                                            ) : null}
                                                            <span className="text-[11px] text-[#94A3B8]">
                                                                {entry.pertanyaan.length} variasi
                                                            </span>
                                                        </div>

                                                        <div className="flex items-center gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => startEditEntry(entry)}
                                                                className="rounded-lg border border-[#273244] bg-[#131922] px-2.5 py-1 text-[11px] font-medium text-[#F1F5F9] transition hover:border-[#D4A853]/60"
                                                            >
                                                                Edit
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleDeleteEntry(entry.id)}
                                                                className="rounded-lg border border-[#E06C75]/35 bg-[#E06C75]/10 px-2.5 py-1 text-[11px] font-medium text-[#E06C75] transition hover:bg-[#E06C75]/15"
                                                            >
                                                                Hapus
                                                            </button>
                                                        </div>
                                                    </div>

                                                    <p className="mt-2 text-xs text-[#94A3B8]">
                                                        <span className="font-semibold text-[#F1F5F9]">
                                                            Pertanyaan:
                                                        </span>{' '}
                                                        {entry.pertanyaan.slice(0, 3).join(' · ')}
                                                        {entry.pertanyaan.length > 3
                                                            ? ` (+${entry.pertanyaan.length - 3} lainnya)`
                                                            : ''}
                                                    </p>
                                                    <p className="mt-1 line-clamp-2 text-xs text-[#94A3B8]">
                                                        <span className="font-semibold text-[#F1F5F9]">Jawaban:</span>{' '}
                                                        {answers[0]}
                                                    </p>
                                                </article>
                                            );
                                        })
                                    )}
                                </div>
                            </section>
                        </>
                    )}
                </div>
            </div>
        </>
    );
}
