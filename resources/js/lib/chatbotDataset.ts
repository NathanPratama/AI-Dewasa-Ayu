import defaultDatasetRaw from '@/data/chatbotDataset.json';
import { MONTHS, formatDateId, type BaliDay } from '@/lib/calendar';
import { normalizeIndonesian, stemIndonesianWord, tokenizeNlp, wordSimilarity } from '@/lib/nlp';

export interface DatasetEntry {
    id: string;
    kategori?: string;
    pertanyaan: string[];
    kataKunci?: string[];
    jawaban: string | string[];
}

export interface DatasetMatch {
    entry: DatasetEntry;
    answer: string;
    score: number;
}

export const DATASET_STORAGE_KEY = 'kalenderbali:custom-dataset:v1';

export const DEFAULT_DATASET: DatasetEntry[] = normalizeEntries(defaultDatasetRaw);

export interface StoredDatasetState {
    name: string;
    entries: DatasetEntry[];
}

export function loadCustomDatasetState(): StoredDatasetState | null {
    if (typeof window === 'undefined') {
        return null;
    }

    try {
        const saved = window.localStorage.getItem(DATASET_STORAGE_KEY);

        if (!saved) {
            return null;
        }

        const parsed = JSON.parse(saved) as { name?: unknown; entries?: unknown };

        if (!Array.isArray(parsed.entries)) {
            return null;
        }

        const entries = normalizeEntries(parsed.entries);

        if (entries.length === 0) {
            return null;
        }

        return {
            name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim() : 'Dataset Kustom',
            entries,
        };
    } catch {
        return null;
    }
}

export function saveCustomDatasetState(name: string, entries: DatasetEntry[]): void {
    if (typeof window === 'undefined') {
        return;
    }

    window.localStorage.setItem(DATASET_STORAGE_KEY, JSON.stringify({ name, entries }));
}

export function clearCustomDatasetState(): void {
    if (typeof window === 'undefined') {
        return;
    }

    window.localStorage.removeItem(DATASET_STORAGE_KEY);
}

export function downloadSampleDatasetJson(entries: DatasetEntry[] = DEFAULT_DATASET): void {
    const blob = new Blob([JSON.stringify(entries, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'chatbot-dataset-contoh.json';
    link.click();
    URL.revokeObjectURL(url);
}

export function parseDatasetFile(filename: string, content: string): DatasetEntry[] {
    const lower = filename.toLowerCase();

    if (lower.endsWith('.csv')) {
        return parseCsvDataset(content);
    }

    const parsed: unknown = JSON.parse(content);
    const items = Array.isArray(parsed)
        ? parsed
        : isRecord(parsed)
          ? (parsed.items ?? parsed.dataset ?? parsed.data ?? [])
          : [];

    if (!Array.isArray(items)) {
        throw new Error('Format JSON harus berupa array objek dataset.');
    }

    const entries = normalizeEntries(items);

    if (entries.length === 0) {
        throw new Error('Tidak ada entri valid yang ditemukan dalam dataset JSON.');
    }

    return entries;
}

interface DatasetIndex {
    idf: Map<string, number>;
    prepared: Array<{
        entry: DatasetEntry;
        patterns: Array<{
            normalized: string;
            tokens: string[];
            stems: string[];
            bigrams: Set<string>;
        }>;
        keywords: Array<{
            normalized: string;
            tokens: string[];
            stems: string[];
        }>;
    }>;
}

const datasetIndexCache = new WeakMap<DatasetEntry[], DatasetIndex>();

function getDatasetIndex(dataset: DatasetEntry[]): DatasetIndex {
    const cached = datasetIndexCache.get(dataset);
    if (cached) {
        return cached;
    }

    const df = new Map<string, number>();
    const prepared = dataset.map((entry) => {
        const entryStems = new Set<string>();

        const patterns = entry.pertanyaan
            .map((pattern) => {
                const normalized = normalizeIndonesian(pattern);
                if (!normalized) return null;
                const tokens = tokenizeNlp(normalized, true);
                const stems = tokens.map(stemIndonesianWord);
                for (const s of stems) entryStems.add(s);
                return {
                    normalized,
                    tokens,
                    stems,
                    bigrams: buildTokenBigrams(stems),
                };
            })
            .filter((item): item is NonNullable<typeof item> => item !== null);

        const seenKeywords = new Set<string>();
        const keywords = (entry.kataKunci ?? [])
            .map((kw) => {
                const normalized = normalizeIndonesian(kw);
                if (!normalized || seenKeywords.has(normalized)) return null;
                seenKeywords.add(normalized);
                const tokens = tokenizeNlp(normalized, true);
                const stems = tokens.map(stemIndonesianWord);
                for (const s of stems) entryStems.add(s);
                return { normalized, tokens, stems };
            })
            .filter((item): item is NonNullable<typeof item> => item !== null);

        for (const stem of entryStems) {
            df.set(stem, (df.get(stem) ?? 0) + 1);
        }

        return { entry, patterns, keywords };
    });

    const n = Math.max(dataset.length, 1);
    const idf = new Map<string, number>();
    for (const [stem, count] of df.entries()) {
        idf.set(stem, Math.log((n + 1) / (count + 1)) + 0.5);
    }

    const index: DatasetIndex = { idf, prepared };
    datasetIndexCache.set(dataset, index);
    return index;
}

function buildTokenBigrams(tokens: string[]): Set<string> {
    const set = new Set<string>();
    for (let i = 0; i < tokens.length - 1; i++) {
        set.add(`${tokens[i]}_${tokens[i + 1]}`);
    }
    return set;
}

export function matchDatasetEntry(
    query: string,
    dataset: DatasetEntry[],
    context: { year: number; month: number; selectedDay: BaliDay | null },
    answerCursor: Map<string, number>,
): DatasetMatch | null {
    const normalizedQuery = normalizeIndonesian(query);

    if (!normalizedQuery) {
        return null;
    }

    const queryTokens = tokenizeNlp(normalizedQuery, true);
    const queryStems = queryTokens.map(stemIndonesianWord);
    const queryBigrams = buildTokenBigrams(queryStems);
    const index = getDatasetIndex(dataset);

    let bestEntry: DatasetEntry | null = null;
    let bestScore = 0;

    for (const item of index.prepared) {
        const score = scorePreparedEntry(normalizedQuery, queryTokens, queryStems, queryBigrams, item, index.idf);

        if (score > bestScore) {
            bestScore = score;
            bestEntry = item.entry;
        }
    }

    if (!bestEntry || bestScore < 0.45) {
        return null;
    }

    const chosen = pickVariedAnswer(bestEntry, answerCursor);
    const answer = applyTemplateVariables(chosen, context);

    return {
        entry: bestEntry,
        answer,
        score: bestScore,
    };
}

function scorePreparedEntry(
    normalizedQuery: string,
    queryTokens: string[],
    queryStems: string[],
    queryBigrams: Set<string>,
    item: DatasetIndex['prepared'][number],
    idf: Map<string, number>,
): number {
    let patternBest = 0;

    for (const pattern of item.patterns) {
        if (normalizedQuery === pattern.normalized) {
            return 1;
        }

        if (
            normalizedQuery.length >= 4 &&
            pattern.normalized.length >= 4 &&
            (normalizedQuery.includes(pattern.normalized) || pattern.normalized.includes(normalizedQuery))
        ) {
            const lengthRatio =
                Math.min(normalizedQuery.length, pattern.normalized.length) /
                Math.max(normalizedQuery.length, pattern.normalized.length);

            const base = pattern.tokens.length >= 3 ? 0.85 : 0.74;
            patternBest = Math.max(patternBest, base + lengthRatio * 0.13);
            continue;
        }

        if (pattern.tokens.length === 0 || queryTokens.length === 0) {
            continue;
        }

        const { matchedWeight, targetWeight } = weightedFuzzyTokenOverlap(
            queryTokens,
            queryStems,
            pattern.tokens,
            pattern.stems,
            idf,
        );

        if (matchedWeight > 0 && targetWeight > 0) {
            const weightedRecall = matchedWeight / targetWeight;
            const rawPrecision = Math.min(1, matchedWeight / Math.max(queryTokens.length, 1));
            let combined = weightedRecall * 0.58 + rawPrecision * 0.32;

            if (pattern.bigrams.size > 0 && queryBigrams.size > 0) {
                let bigramHits = 0;
                for (const bg of pattern.bigrams) {
                    if (queryBigrams.has(bg)) bigramHits += 1;
                }
                if (bigramHits > 0) {
                    combined += Math.min(0.1, (bigramHits / pattern.bigrams.size) * 0.1);
                }
            }

            patternBest = Math.max(patternBest, Math.min(0.95, combined));
        }
    }

    let keywordScore = 0;
    if (item.keywords.length > 0) {
        let weightedHits = 0;
        let hitCount = 0;

        for (const kw of item.keywords) {
            if (normalizedQuery.includes(kw.normalized)) {
                const kwWeight =
                    kw.stems.reduce((sum, s) => sum + (idf.get(s) ?? 1.0), 0) / Math.max(kw.stems.length, 1);
                weightedHits += Math.min(1.6, Math.max(0.7, kwWeight * 0.65));
                hitCount += 1;
            } else if (kw.tokens.length > 0) {
                const { matchedWeight, targetWeight } = weightedFuzzyTokenOverlap(
                    queryTokens,
                    queryStems,
                    kw.tokens,
                    kw.stems,
                    idf,
                );
                if (targetWeight > 0 && matchedWeight / targetWeight >= 0.8) {
                    weightedHits += 0.85;
                    hitCount += 1;
                }
            }
        }

        if (hitCount > 0) {
            const base = hitCount >= 2 ? 0.54 : 0.4;
            const maxCap = hitCount >= 2 ? 0.84 : 0.72;
            keywordScore = Math.min(
                maxCap,
                base + (weightedHits / Math.max(Math.min(item.keywords.length, 3), 1.5)) * 0.3,
            );
        }
    }

    return Math.max(patternBest, keywordScore);
}

function pickVariedAnswer(entry: DatasetEntry, answerCursor: Map<string, number>): string {
    if (typeof entry.jawaban === 'string') {
        return entry.jawaban;
    }

    if (entry.jawaban.length === 0) {
        return '';
    }

    if (entry.jawaban.length === 1) {
        return entry.jawaban[0];
    }

    const previousIndex = answerCursor.get(entry.id) ?? -1;
    const nextIndex = (previousIndex + 1) % entry.jawaban.length;

    answerCursor.set(entry.id, nextIndex);

    return entry.jawaban[nextIndex];
}

function applyTemplateVariables(
    template: string,
    context: { year: number; month: number; selectedDay: BaliDay | null },
): string {
    const selected = context.selectedDay;

    return template
        .replaceAll('{{bulan}}', MONTHS[context.month] ?? '')
        .replaceAll('{{tahun}}', String(context.year))
        .replaceAll('{{tanggal_terpilih}}', selected ? formatDateId(selected.date) : '-')
        .replaceAll('{{wuku}}', selected?.wuku ?? '-')
        .replaceAll('{{sasih}}', selected?.sasih ?? '-')
        .replaceAll('{{saka}}', selected ? String(selected.saka) : '-');
}

function normalizeEntries(raw: unknown[]): DatasetEntry[] {
    const entries: DatasetEntry[] = [];

    for (let index = 0; index < raw.length; index++) {
        const item = raw[index];

        if (!isRecord(item)) {
            continue;
        }

        const pertanyaan = toStringList(
            item.pertanyaan ?? item.question ?? item.questions ?? item.patterns ?? item.input,
        );
        const jawabanRaw = item.jawaban ?? item.answer ?? item.answers ?? item.responses ?? item.output;
        const jawabanList = toStringList(jawabanRaw);

        if (pertanyaan.length === 0 || jawabanList.length === 0) {
            continue;
        }

        const kataKunci = toStringList(item.kataKunci ?? item.kata_kunci ?? item.keywords ?? item.tags);
        const kategori =
            typeof item.kategori === 'string'
                ? item.kategori.trim()
                : typeof item.category === 'string'
                  ? item.category.trim()
                  : undefined;

        const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `entri-${index + 1}`;

        entries.push({
            id,
            kategori: kategori || undefined,
            pertanyaan,
            kataKunci: kataKunci.length > 0 ? kataKunci : undefined,
            jawaban: jawabanList.length === 1 ? jawabanList[0] : jawabanList,
        });
    }

    return entries;
}

function parseCsvDataset(content: string): DatasetEntry[] {
    const rows = parseCsvRows(content).filter((row) => row.some((cell) => cell.trim() !== ''));

    if (rows.length < 2) {
        throw new Error('File CSV harus memiliki baris header dan minimal 1 baris data.');
    }

    const headers = rows[0].map((header) => normalizeText(header).replaceAll(' ', '_'));
    const questionCol = findColumn(headers, ['pertanyaan', 'question', 'patterns', 'input']);
    const answerCol = findColumn(headers, ['jawaban', 'answer', 'responses', 'output']);
    const categoryCol = findColumn(headers, ['kategori', 'category']);
    const keywordCol = findColumn(headers, ['kata_kunci', 'katakunci', 'keywords', 'tags']);

    if (questionCol === -1 || answerCol === -1) {
        throw new Error('Header CSV wajib memuat kolom "pertanyaan" dan "jawaban" (atau "question" dan "answer").');
    }

    const entries: DatasetEntry[] = [];

    for (let rowIndex = 1; rowIndex < rows.length; rowIndex++) {
        const row = rows[rowIndex];
        const rawQuestion = (row[questionCol] ?? '').trim();
        const rawAnswer = (row[answerCol] ?? '').trim();

        if (!rawQuestion || !rawAnswer) {
            continue;
        }

        const pertanyaan = rawQuestion
            .split('|')
            .map((item) => item.trim())
            .filter(Boolean);
        const jawabanList = rawAnswer
            .split('|')
            .map((item) => item.trim())
            .filter(Boolean);
        const kataKunci =
            keywordCol !== -1
                ? (row[keywordCol] ?? '')
                      .split(/[;|]/)
                      .map((item) => item.trim())
                      .filter(Boolean)
                : [];
        const kategori = categoryCol !== -1 ? (row[categoryCol] ?? '').trim() : '';

        entries.push({
            id: `csv-${rowIndex}`,
            kategori: kategori || undefined,
            pertanyaan,
            kataKunci: kataKunci.length > 0 ? kataKunci : undefined,
            jawaban: jawabanList.length === 1 ? jawabanList[0] : jawabanList,
        });
    }

    if (entries.length === 0) {
        throw new Error('Tidak ada baris data valid di dalam file CSV.');
    }

    return entries;
}

function parseCsvRows(text: string): string[][] {
    const rows: string[][] = [];
    let currentRow: string[] = [];
    let currentCell = '';
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
        const char = text[i];
        const next = text[i + 1];

        if (char === '"') {
            if (inQuotes && next === '"') {
                currentCell += '"';
                i += 1;
            } else {
                inQuotes = !inQuotes;
            }
            continue;
        }

        if (char === ',' && !inQuotes) {
            currentRow.push(currentCell);
            currentCell = '';
            continue;
        }

        if ((char === '\n' || char === '\r') && !inQuotes) {
            if (char === '\r' && next === '\n') {
                i += 1;
            }
            currentRow.push(currentCell);
            rows.push(currentRow);
            currentRow = [];
            currentCell = '';
            continue;
        }

        currentCell += char;
    }

    if (currentCell.length > 0 || currentRow.length > 0) {
        currentRow.push(currentCell);
        rows.push(currentRow);
    }

    return rows;
}

function findColumn(headers: string[], candidates: string[]): number {
    for (const candidate of candidates) {
        const idx = headers.indexOf(candidate);
        if (idx !== -1) {
            return idx;
        }
    }

    return -1;
}

function toStringList(value: unknown): string[] {
    if (typeof value === 'string') {
        const trimmed = value.trim();

        return trimmed ? [trimmed] : [];
    }

    if (Array.isArray(value)) {
        return value
            .filter((item): item is string => typeof item === 'string')
            .map((item) => item.trim())
            .filter(Boolean);
    }

    return [];
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeText(value: string): string {
    return value
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function weightedFuzzyTokenOverlap(
    queryTokens: string[],
    queryStems: string[],
    targetTokens: string[],
    targetStems: string[],
    idf: Map<string, number>,
): { matchedWeight: number; targetWeight: number } {
    let matchedWeight = 0;
    let targetWeight = 0;

    for (let i = 0; i < targetTokens.length; i++) {
        const tWord = targetTokens[i];
        const tStem = targetStems[i];
        const weight = idf.get(tStem) ?? 1.0;
        targetWeight += weight;

        let best = 0;

        for (let j = 0; j < queryTokens.length; j++) {
            if (queryTokens[j] === tWord || queryStems[j] === tStem) {
                best = 1;
                break;
            }

            const sim = Math.max(wordSimilarity(queryTokens[j], tWord), wordSimilarity(queryStems[j], tStem));

            if (sim >= 0.78) {
                best = Math.max(best, sim * 0.92);
            }
        }

        matchedWeight += best * weight;
    }

    return { matchedWeight, targetWeight };
}
