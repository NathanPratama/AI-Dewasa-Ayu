import defaultDatasetRaw from '@/data/chatbotDataset.json';
import { MONTHS, formatDateId, type BaliDay } from '@/lib/calendar';
import { bigramSimilarity, normalizeIndonesian, stemIndonesianWord, tokenizeNlp } from '@/lib/nlp';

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

export const DEFAULT_DATASET: DatasetEntry[] = normalizeEntries(defaultDatasetRaw);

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
    let bestEntry: DatasetEntry | null = null;
    let bestScore = 0;

    for (const entry of dataset) {
        const score = scoreEntry(normalizedQuery, queryTokens, queryStems, entry);

        if (score > bestScore) {
            bestScore = score;
            bestEntry = entry;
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

function scoreEntry(normalizedQuery: string, queryTokens: string[], queryStems: string[], entry: DatasetEntry): number {
    let patternBest = 0;

    for (const pattern of entry.pertanyaan) {
        const normalizedPattern = normalizeIndonesian(pattern);

        if (!normalizedPattern) {
            continue;
        }

        if (normalizedQuery === normalizedPattern) {
            return 1;
        }

        if (
            normalizedQuery.length >= 4 &&
            normalizedPattern.length >= 4 &&
            (normalizedQuery.includes(normalizedPattern) || normalizedPattern.includes(normalizedQuery))
        ) {
            const lengthRatio =
                Math.min(normalizedQuery.length, normalizedPattern.length) /
                Math.max(normalizedQuery.length, normalizedPattern.length);

            patternBest = Math.max(patternBest, 0.72 + lengthRatio * 0.23);
            continue;
        }

        const patternTokens = tokenizeNlp(normalizedPattern, true);

        if (patternTokens.length === 0 || queryTokens.length === 0) {
            continue;
        }

        const patternStems = patternTokens.map(stemIndonesianWord);
        const overlap = fuzzyTokenOverlap(queryTokens, queryStems, patternTokens, patternStems);

        if (overlap > 0) {
            const recall = overlap / patternTokens.length;
            const precision = overlap / queryTokens.length;
            const f1 = (2 * recall * precision) / (recall + precision);

            patternBest = Math.max(patternBest, f1 * 0.88);
        }
    }

    let keywordScore = 0;
    const keywords = entry.kataKunci ?? [];

    if (keywords.length > 0) {
        let hits = 0;

        for (const keyword of keywords) {
            const normalizedKeyword = normalizeIndonesian(keyword);

            if (!normalizedKeyword) {
                continue;
            }

            if (normalizedQuery.includes(normalizedKeyword)) {
                hits += 1;
            } else {
                const keywordTokens = tokenizeNlp(normalizedKeyword, true);
                const keywordStems = keywordTokens.map(stemIndonesianWord);
                const overlap = fuzzyTokenOverlap(queryTokens, queryStems, keywordTokens, keywordStems);

                if (keywordTokens.length > 0 && overlap >= keywordTokens.length * 0.8) {
                    hits += 0.85;
                }
            }
        }

        if (hits > 0) {
            keywordScore = Math.min(0.9, 0.48 + (hits / Math.min(keywords.length, 2)) * 0.4);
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

function fuzzyTokenOverlap(
    queryTokens: string[],
    queryStems: string[],
    targetTokens: string[],
    targetStems: string[],
): number {
    let score = 0;

    for (let i = 0; i < targetTokens.length; i++) {
        const tWord = targetTokens[i];
        const tStem = targetStems[i];
        let best = 0;

        for (let j = 0; j < queryTokens.length; j++) {
            if (queryTokens[j] === tWord || queryStems[j] === tStem) {
                best = 1;
                break;
            }

            const sim = Math.max(bigramSimilarity(queryTokens[j], tWord), bigramSimilarity(queryStems[j], tStem));

            if (sim >= 0.78) {
                best = Math.max(best, sim * 0.9);
            }
        }

        score += best;
    }

    return score;
}
