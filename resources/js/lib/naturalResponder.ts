import { MONTHS, formatCivil, formatDateId, type BaliDay } from '@/lib/calendar';
import { pickNaturalPhrase, type ParsedQuery } from '@/lib/nlp';

export interface DiscourseReplyContext {
    year: number;
    month: number;
    targetDay: BaliDay | null;
    contextDay: BaliDay | null;
    lastEvent: string | null;
}

export interface DiscourseReplyResult {
    text: string;
    source: string;
    suggestions?: string[];
}

export function generateDiscourseResponse(
    query: string,
    parsed: ParsedQuery,
    ctx: DiscourseReplyContext,
    cursor: Map<string, number>,
): DiscourseReplyResult {
    const trimmed = query.trim();
    const norm = parsed.normalized;
    const monthLabel = `${MONTHS[ctx.month]} ${ctx.year}`;

    switch (parsed.discourseIntent) {
        case 'Casual Conversation':
            return handleCasualConversation(norm, monthLabel, cursor);

        case 'Humor and Absurd':
            return handleHumorAndAbsurd(trimmed, norm, parsed, cursor);

        case 'Figurative Language':
            return handleFigurativeLanguage(norm, cursor);

        case 'Hypothetical Question':
            return handleHypotheticalQuestion(trimmed, norm, parsed, cursor);

        case 'Personal Information':
            return handlePersonalInformation(norm, cursor);

        case 'Ambiguous Intent':
            return handleAmbiguousIntent(trimmed, norm, monthLabel, ctx, cursor);

        case 'Out of Scope':
            return handleOutOfScope(trimmed, norm, monthLabel, cursor);

        default:
            return handleOutOfScope(trimmed, norm, monthLabel, cursor);
    }
}

function handleCasualConversation(norm: string, monthLabel: string, cursor: Map<string, number>): DiscourseReplyResult {
    if (/\b(terima kasih|makasih|thanks|thank you|suksma|suwun)\b/.test(norm)) {
        return {
            text: pickNaturalPhrase(
                'casual-thanks',
                [
                    'Sama-sama! Senang bisa bantu. Kalau nanti ada tanggal atau hari baik lain yang ingin dicek, langsung tanya saja ya.',
                    'Matur suksma kembali! Semoga rencananya berjalan lancar.',
                ],
                cursor,
            ),
            source: 'Asisten',
        };
    }

    if (/\b(kamu siapa|siapa kamu|kamu bot|kamu ai|lagi apa|lagi ngapain)\b/.test(norm)) {
        return {
            text: pickNaturalPhrase(
                'casual-identity',
                [
                    `Saya Asisten Kalender Bali—siap menemani Anda mengecek tanggal (${monthLabel}), Wuku, Wewaran, Dewasa Ayu, atau ngobrol santai soal budaya kalender Bali. Lagi ada rencana atau pertanyaan apa nih?`,
                    'Saya asisten digital untuk Kalender Bali. Lagi standby nih—Anda mau cek hari baik, cari jadwal rerainan, atau tanya istilah wariga?',
                ],
                cursor,
            ),
            source: 'Asisten',
            suggestions: ['Cek Dewasa Ayu hari ini', 'Rerainan bulan ini'],
        };
    }

    if (/\b(apa kabar|gimana kabarnya|kabar baik)\b/.test(norm)) {
        return {
            text: pickNaturalPhrase(
                'casual-howareyou',
                [
                    'Kabar baik, Om Swastyastu! Semoga hari Anda juga berjalan tenang dan lancar. Ada yang ingin dicek di kalender hari ini?',
                    'Baik dan siap bantu! Gimana kabar Anda? Kalau mau cek info tanggal atau hari baik bulan ini, kabari saja ya.',
                ],
                cursor,
            ),
            source: 'Asisten',
            suggestions: ['Cek Dewasa Ayu hari ini', 'Hari baik membuka usaha'],
        };
    }

    if (/\b(mletup|meledak|banyak pikiran)\b/.test(norm)) {
        return {
            text: pickNaturalPhrase(
                'casual-mletup',
                [
                    'Waduh, kenapa tuh? Lagi banyak pikiran? 😅 Tarik napas dulu ya—kalau mau, aku juga bisa bantu mencari Dewasa Ayu atau hari baik berdasarkan Kalender Bali.',
                    'Wah, kedengarannya kepala lagi penuh banget ya! Pelan-pelan dulu, kasih waktu buat diri sendiri bernapas. Kalau nanti butuh cek hari baik atau info Kalender Bali, aku siap bantu.',
                ],
                cursor,
            ),
            source: 'Asisten',
            suggestions: ['Cek Dewasa Ayu hari ini', 'Rerainan bulan ini'],
        };
    }

    if (/\b(bosan|gabut|capek|lelah|ngantuk|lapar|pusing|mumet|penat|stres|overthinking|tugas|skripsi)\b/.test(norm)) {
        return {
            text: pickNaturalPhrase(
                'casual-mood',
                [
                    'Kedengarannya lagi cukup menguras pikiran ya. Tarik napas sebentar, minum air, dan selesaikan pelan-pelan satu per satu biar tidak makin berat.',
                    'Wajar banget kalau sesekali merasa penat atau pusing. Istirahat sebentar dulu tidak apa-apa—nanti kalau pikiran sudah lebih tenang dan ada hal yang mau dicek, saya di sini.',
                ],
                cursor,
            ),
            source: 'Asisten',
            suggestions: ['Cek Dewasa Ayu hari ini'],
        };
    }

    if (
        /\b(kesel|sebel|berantakan|hancur|kacau|galau|sedih|nangis|bete|badmood|ruwet|membaik|gak baik baik|tidak baik baik)\b/.test(
            norm,
        )
    ) {
        return {
            text: pickNaturalPhrase(
                'casual-empathy',
                [
                    'Wah, kedengarannya lagi penuh banget rasanya ya. Pelan-pelan dulu, kasih ruang buat diri sendiri bernapas sebelum ambil keputusan apa pun. Kalau mau cerita santai atau sekadar mengalihkan pikiran, silakan saja.',
                    'Saya tangkap situasi Anda lagi tidak mudah. Tidak harus langsung beres semua hari ini kok—ambil jeda sejenak dulu supaya hati dan pikiran lebih tenang.',
                ],
                cursor,
            ),
            source: 'Asisten',
        };
    }

    if (/\b(healing|kabur|liburan dulu|istirahat)\b/.test(norm)) {
        return {
            text: pickNaturalPhrase(
                'casual-healing',
                [
                    'Sesekali memang perlu jeda buat menenangkan pikiran biar tidak jenuh. Semoga waktunya bikin Anda lebih segar lagi nanti!',
                    'Setuju, kalau pikiran sudah penuh, ambil waktu *healing* sebentar itu sehat banget. Selamat menikmati waktu istirahatnya!',
                ],
                cursor,
            ),
            source: 'Asisten',
        };
    }

    if (/\b(mantan|kangen|patah hati|kecewa|sakit hati)\b/.test(norm)) {
        return {
            text: pickNaturalPhrase(
                'casual-story',
                [
                    'Waduh, situasi seperti itu memang sering bikin campur aduk ya. Ambil waktu sebentar buat menenangkan diri biar tidak kebawa suasana sesaat.',
                    'Kedengarannya cukup mengagetkan ya. Yang penting jaga ketenangan hati dulu sebelum merespons apa-apa.',
                ],
                cursor,
            ),
            source: 'Asisten',
        };
    }

    if (/\b(aneh|bingung|kosong|hampa|rasanya|kayaknya|nak|tiang|cang|kenken|jeg|keto)\b/.test(norm)) {
        return {
            text: pickNaturalPhrase(
                'casual-reflective',
                [
                    'Kadang memang ada hari-hari yang rasanya agak janggal atau penuh pikiran tanpa alasan jelas. Santai saja dulu—kalau ada sesuatu yang ingin Anda obrolkan atau cek di Kalender Bali, kabari saja.',
                    'Kedengarannya hari ini lagi terasa kurang biasa ya. Tenangkan diri dulu saja, nanti kalau butuh info kalender atau sekadar ngobrol ringan, saya siap menemani.',
                ],
                cursor,
            ),
            source: 'Asisten',
            suggestions: ['Cek Dewasa Ayu hari ini', 'Hari baik membuka usaha'],
        };
    }

    if (/\b(oke|sip|mantap|siap|dadah|bye|sampai jumpa)\b/.test(norm)) {
        return {
            text: pickNaturalPhrase(
                'casual-ack',
                [
                    'Siap! Kalau sewaktu-waktu butuh cek tanggal atau Dewasa Ayu lagi, silakan mampir.',
                    'Oke, senang bisa membantu!',
                ],
                cursor,
            ),
            source: 'Asisten',
        };
    }

    if (
        /^(halo|hai|hi|hello|pagi|siang|sore|malam|selamat|om swastyastu|swastyastu|permisi|tes|test|ping)\b/.test(norm)
    ) {
        return {
            text: pickNaturalPhrase(
                'casual-greeting',
                [
                    `Om Swastyastu! Ada yang bisa saya bantu hari ini—mau cek kalender ${monthLabel}, cari Dewasa Ayu, atau ngobrol santai soal tradisi Bali?`,
                    'Halo! Silakan cerita atau tanya apa saja seputar Kalender Bali, hari baik, maupun makna rerainan.',
                ],
                cursor,
            ),
            source: 'Asisten',
            suggestions: ['Cek Dewasa Ayu hari ini', 'Hari baik membuka usaha', 'Rerainan bulan ini'],
        };
    }

    return {
        text: pickNaturalPhrase(
            'casual-everyday-chat',
            [
                'Oh begitu ya—cerita yang cukup menarik. Kalau nanti di tengah kesibukan itu Anda butuh cek tanggal atau rencana kegiatan di Kalender Bali, tinggal bilang saja.',
                'Saya ikut menyimak ceritanya. Santai saja, kalau sewaktu-waktu butuh info tanggal, Wuku, atau Dewasa Ayu, saya siap bantu.',
            ],
            cursor,
        ),
        source: 'Asisten',
    };
}

function handleHumorAndAbsurd(
    trimmed: string,
    norm: string,
    parsed: ParsedQuery,
    cursor: Map<string, number>,
): DiscourseReplyResult {
    if (parsed.hasSarcasmOrIrony) {
        return {
            text: pickNaturalPhrase(
                'humor-sarcasm',
                [
                    'Haha, terdengar lagi cukup berat ya harinya. Tenang, itu bukan salah Wuku atau salah tanggal kok—kadang memang cuma butuh waktu istirahat sebentar. Kalau nanti benar-benar mau cek kondisi hari baik untuk mulai rencana baru, tinggal bilang saja.',
                    'Sepertinya lagi mode sindir halus nih. Kalender Bali sendiri tidak pernah menghukum siapa pun lewat hari lahir atau wuku—semua tetap kembali ke proses dan langkah kita. Mau istirahat dulu atau ada tanggal yang memang mau dicek serius?',
                ],
                cursor,
            ),
            source: 'Asisten',
        };
    }

    if (/\b(kapan\s+(?:saya\s+)?(?:bisa\s+)?(?:jadi\s+)?(?:kaya|tajir|sultan|miliarder))\b/.test(norm)) {
        return {
            text: pickNaturalPhrase(
                'humor-when-rich',
                [
                    'Kalau tanggal pasti menjadi kaya, belum ada rumusnya. 😂 Tapi kalau mau memulai usaha, aku bisa bantu mencarikan hari baiknya.',
                    'Haha, di Kalender Bali belum ada tanggal "auto kaya" nih! Yang ada hanyalah hari baik (*Sedana Yoga* / *Ayu Nulus*) buat merintis usaha dan ikhtiar. Mau aku carikan hari baik membuka usaha?',
                ],
                cursor,
            ),
            source: 'Asisten',
            suggestions: ['Hari baik membuka usaha', 'Cek Dewasa Ayu hari ini'],
        };
    }

    if (/\b(sultan|kaya mendadak|dalam semalam|miliarder|pesugihan|tuyul|dukun|gacha)\b/.test(norm)) {
        return {
            text: pickNaturalPhrase(
                'humor-instant-wealth',
                [
                    'Wah, kalau ada tanggal yang langsung bikin kaya mendadak dalam semalam, kalendernya pasti sudah antre panjang dari tahun lalu! 😂 Dalam tradisi Bali, Dewasa Ayu lebih ke mencari keselarasan waktu untuk berikhtiar (seperti mulai usaha), bukan jalan pintas instan.',
                    'Sayangnya belum ada fitur "auto kaya" di wariga Bali. Tapi kalau Anda serius berencana merintis usaha atau perdagangan, saya bisa bantu cek tanggal Dewasa Ayu yang selaras untuk memulainya.',
                ],
                cursor,
            ),
            source: 'Asisten',
            suggestions: ['Hari baik membuka usaha', 'Cek Dewasa Ayu hari ini'],
        };
    }

    if (/\b(push rank|lose streak|waifu|husbu|anime|alien|mars|zombie|rebahan|mager|gabut)\b/.test(norm)) {
        return {
            text: pickNaturalPhrase(
                'humor-playful',
                [
                    `Hehe, pertanyaan soal *"${trimmed}"* seru juga, walaupun lontar wariga belum sampai mengatur urusan itu. Yang jelas kalau lagi mager atau butuh jeda sebentar, dinikmati saja—nanti kalau ada kegiatan nyata yang mau dicari hari baiknya, saya siap hitungkan.`,
                    'Lucu juga idenya, tapi jelas itu di luar cakupan perhitungan wariga Bali. Anggap saja hari ini cocok untuk istirahat pikiran sejenak, lalu kalau mau cek jadwal atau Dewasa Ayu beneran, langsung tanya ya.',
                ],
                cursor,
            ),
            source: 'Asisten',
            suggestions: ['Cek Dewasa Ayu hari ini'],
        };
    }

    if (/\b(gebetan|crush|mantan|jomblo)\b/.test(norm)) {
        return {
            text: pickNaturalPhrase(
                'humor-love',
                [
                    'Haha, wariga memang tidak punya kolom khusus untuk urusan gebetan atau mantan. Tapi kalau nanti sudah sampai tahap serius seperti lamaran atau pawiwahan dan butuh tanggal baiknya, baru deh saya bisa bantu hitungkan Dewasa Ayu-nya.',
                    'Soal hati memang paling rumit—jauh lebih rumit dari menghitung Wewaran! Yang penting niatnya tulus dan komunikasinya baik dulu ya.',
                ],
                cursor,
            ),
            source: 'Asisten',
        };
    }

    return {
        text: pickNaturalPhrase(
            'humor-generic',
            [
                `Haha, ada-ada saja pertanyaannya. Untuk *"${trimmed}"* tentu tidak ada aturannya di Kalender Bali, tapi kalau nanti Anda ingin mengecek hari raya, wuku, atau Dewasa Ayu sungguhan, saya siap bantu.`,
                'Terdengar bercanda nih! Saya tangkap santainya saja ya—kalau ada tanggal atau tradisi Bali yang ingin ditanyakan beneran, silakan lanjut.',
            ],
            cursor,
        ),
        source: 'Asisten',
        suggestions: ['Cek Dewasa Ayu hari ini', 'Rerainan bulan ini'],
    };
}

function handleFigurativeLanguage(norm: string, cursor: Map<string, number>): DiscourseReplyResult {
    if (/\b(pangelong|tilem|gelap|mendung|badai|sunyi|sepi|nyepi)\b/.test(norm)) {
        return {
            text: pickNaturalPhrase(
                'figurative-dark-light',
                [
                    'Saya tangkap kiasannya—rasanya seperti lagi berada di fase redup sebelum terang ya. Menariknya, di Kalender Bali pun fase gelap (*Pangelong/Tilem*) bukan akhir, melainkan bagian alami menuju *Penanggal* dan *Purnama* berikutnya. Semoga suasana hati Anda juga pelan-pelan membaik.',
                    'Analogi yang dalam. Dalam filosofi Bali, hening dan gelap (*Tilem* maupun *Nyepi*) justru sering dimaknai sebagai ruang jeda untuk menata diri sebelum melangkah lagi. Kalau butuh sesuatu dari sisi kalender untuk ditanyakan, saya siap di sini.',
                ],
                cursor,
            ),
            source: 'Asisten',
            suggestions: ['Apa beda Penanggal dan Pangelong?'],
        };
    }

    if (/\b(dompet|kering|kempes|tipis|kantong)\b/.test(norm)) {
        return {
            text: pickNaturalPhrase(
                'figurative-wallet',
                [
                    'Kiasan "dompet tipis" memang paling mudah dipahami semua orang! Semoga rezekinya segera mengalir lancar kembali. Kalau suatu saat mau merintis usaha baru dan ingin cari hari baik (*Sedana Yoga* / *Ayu Nulus*), tinggal kabari saja.',
                    'Waduh, kalau urusan isi dompet yang lagi kempes memang butuh strategi nyata di luar kalender—semoga cepat terisi lagi ya!',
                ],
                cursor,
            ),
            source: 'Asisten',
            suggestions: ['Hari baik membuka usaha'],
        };
    }

    return {
        text: pickNaturalPhrase(
            'figurative-generic',
            [
                'Saya menangkap itu sebagai kiasan, bukan pertanyaan harfiah tentang jadwal kalender. Menarik juga analoginya! Jika di balik cerita itu ada rencana atau tanggal tertentu yang ingin dicek secara nyata, beri tahu saja.',
                'Bahasa kiasan Anda terasa cukup puitis. Kalau Anda ingin mengaitkannya dengan filosofi budaya Bali (seperti makna keseimbangan atau *Tri Hita Karana*), atau mau cek tanggal tertentu, silakan lanjutkan saja.',
            ],
            cursor,
        ),
        source: 'Asisten',
    };
}

function handleHypotheticalQuestion(
    trimmed: string,
    norm: string,
    parsed: ParsedQuery,
    cursor: Map<string, number>,
): DiscourseReplyResult {
    if (/\bnyepi\b/.test(norm)) {
        return {
            text: pickNaturalPhrase(
                'hypo-nyepi',
                [
                    'Menarik juga membayangkannya! Secara tradisi, **Nyepi** dirancang berlangsung **24 jam** penuh pada Penanggal Apisan Sasih Kedasa karena fungsinya memang sebagai jeda penyelarasan batin dan alam (*Catur Brata Penyepian*), bukan menghentikan kehidupan sosial-ekonomi secara permanen. Jika diperpanjang terus-menerus, tentu ritme masyarakat sehari-hari akan terganggu—karena itu keseimbangan antara diam (*Nyepi*) dan beraktivitas kembali (*Ngembak Geni*) menjadi intinya.',
                    'Pengandaian yang unik! Di Bali sendiri, prinsip *desa, kala, patra* selalu menjaga keseimbangan—Nyepi hanya satu hari penuh setiap tahun Saka agar manusia beristirahat sejenak, lalu esoknya kembali berinteraksi di *Ngembak Geni*.',
                ],
                cursor,
            ),
            source: 'Asisten',
            suggestions: ['Kapan Nyepi berikutnya?', 'Apa itu Catur Brata Penyepian?'],
        };
    }

    if (/\b(galungan|kuningan|saraswati|tumpek)\b/.test(norm) || parsed.targetEvent) {
        const eventLabel = parsed.targetEvent ?? 'hari raya tersebut';
        return {
            text: pickNaturalPhrase(
                'hypo-event',
                [
                    `Itu pertanyaan pengandaian yang menarik. Karena **${eventLabel}** diikat oleh siklus **Pawukon 210 hari** (atau **Sasih** untuk hari raya Saka), sistem kalender Bali sebenarnya sudah berjalan sangat teratur secara matematis dan spiritual. Kalau siklusnya diubah atau ditiadakan dalam pengandaian, tentu tradisi pengingat nilai Dharma dan syukur berkala di masyarakat juga ikut bergeser.`,
                    `Secara hipotesis, kalau aturan **${eventLabel}** diubah dari pakem Pawukon/Sasih, maka keteraturan antara *wewaran*, *wuku*, dan rangkaian upacaranya juga akan berubah total dari tradisi warisan leluhur.`,
                ],
                cursor,
            ),
            source: 'Asisten',
            suggestions: ['Rerainan bulan ini'],
        };
    }

    if (/\b(sasih|wuku|wewaran|dewasa)\b/.test(norm)) {
        return {
            text: pickNaturalPhrase(
                'hypo-calendar-system',
                [
                    'Dalam skenario pengandaian seperti itu, sistem Kalender Bali yang selama ini memadukan siklus matahari-bulan (**Saka**) dan siklus 210 hari (**Pawukon**) tentu tidak lagi selaras seperti pakemnya—padahal perpaduan itulah yang membuat penentuan *otonan*, *piodalan*, dan *padewasan* tetap konsisten hingga kini.',
                    'Pertanyaan "bagaimana jika"-nya cukup menarik! Pada praktiknya, aturan Kalender Bali disusun sebagai pedoman astronomis-budaya agar masyarakat punya ritme waktu yang tetap, bukan sesuatu yang berubah sewaktu-waktu.',
                ],
                cursor,
            ),
            source: 'Asisten',
        };
    }

    return {
        text: pickNaturalPhrase(
            'hypo-generic',
            [
                `Pertanyaan pengandaian *"${trimmed}"* menarik untuk direnungkan. Kalau dilihat dari kacamata tradisi Bali, segala sesuatu biasanya kembali pada prinsip keseimbangan (*desa, kala, patra*)—menyesuaikan tempat, waktu, dan keadaan nyata. Ada bagian tertentu dari Kalender Bali yang ingin Anda bahas lebih lanjut?`,
                'Menarik juga skenario andaikannya! Walaupun sifatnya hipotetis, kalau ada kaitannya dengan aturan nyata di Kalender Bali (seperti Dewasa Ayu, Sasih, atau Wuku), saya bisa jelaskan versi pakem aslinya.',
            ],
            cursor,
        ),
        source: 'Asisten',
    };
}

function handlePersonalInformation(norm: string, cursor: Map<string, number>): DiscourseReplyResult {
    if (/\b(kamu|mu)\b/.test(norm) && /\b(tinggal|asal|umur|pacar|nama|laki|perempuan)\b/.test(norm)) {
        return {
            text: pickNaturalPhrase(
                'personal-bot',
                [
                    'Saya asisten digital untuk aplikasi Kalender Bali ini, jadi saya tidak punya data pribadi, tempat tinggal fisik, atau usia seperti manusia. Tapi saya selalu siap bantu Anda mengecek kalender dan tradisi Bali!',
                    'Sebagai asisten virtual, saya tidak memiliki kehidupan pribadi—tugas utama saya membantu Anda membaca Kalender Bali, Dewasa Ayu, dan hari raya dengan akurat.',
                ],
                cursor,
            ),
            source: 'Asisten',
            suggestions: ['Cek Dewasa Ayu hari ini', 'Rerainan bulan ini'],
        };
    }

    if (/\b(jodoh|nikah|pernikahan|pacar|kaya|nasib)\b/.test(norm)) {
        return {
            text: pickNaturalPhrase(
                'personal-fate',
                [
                    'Saya tidak memiliki akses ke data pribadi Anda dan tidak bisa meramalkan nasib atau jodoh seseorang secara personal. Namun, kalau Anda sudah memiliki rencana tanggal untuk acara tertentu (misalnya lamaran atau pawiwahan), saya bisa bantu mengecek **Dewasa Ayu**-nya.',
                    'Kalender Bali di sini tidak dipakai untuk menebak identitas atau nasib pribadi tanpa data. Kalau Anda punya tanggal spesifik yang ingin dicek kecocokannya menurut wariga, silakan sebutkan tanggalnya ya.',
                ],
                cursor,
            ),
            source: 'Asisten',
            suggestions: ['Hari baik pernikahan bulan ini', 'Cek Dewasa Ayu hari ini'],
        };
    }

    return {
        text: pickNaturalPhrase(
            'personal-privacy',
            [
                'Saya tidak menyimpan maupun mengetahui informasi pribadi pengguna (seperti nama, alamat, tanggal lahir, atau data privat lainnya), karena seluruh percakapan berlangsung lokal di halaman ini tanpa melacak profil Anda.',
                'Maaf, saya tidak tahu data pribadi Anda karena saya tidak memiliki akses ke informasi personal pengguna. Saya hanya bisa membaca tanggal kalender yang Anda pilih atau tanyakan.',
            ],
            cursor,
        ),
        source: 'Asisten',
    };
}

function handleAmbiguousIntent(
    trimmed: string,
    norm: string,
    monthLabel: string,
    ctx: DiscourseReplyContext,
    cursor: Map<string, number>,
): DiscourseReplyResult {
    if (/\bsesuatu\b/.test(norm)) {
        return {
            text: pickNaturalPhrase(
                'ambiguous-vague-something',
                [
                    'Menarik nih—maksudnya mau buka **usaha/toko baru** dan ingin cari hari baiknya, atau sekadar lagi kepikiran ide baru saja? Ceritakan sedikit ya.',
                    'Boleh diperjelas sedikit rencana yang ingin dibuka itu? Kalau memang terkait jadwal atau hari baik (*Dewasa Ayu*), tinggal sebutkan rencananya biar saya bantu hitungkan.',
                ],
                cursor,
            ),
            source: 'Klarifikasi',
            suggestions: ['Hari baik membuka usaha', 'Cek Dewasa Ayu hari ini'],
        };
    }

    if (/^\d{1,2}$/.test(norm)) {
        const num = Number(norm);
        if (num >= 1 && num <= 31) {
            return {
                text: `Maksud Anda ingin mengecek **tanggal ${num} ${monthLabel}**? Boleh sebutkan ingin melihat **info wariga/wuku**, **Dewasa Ayu**, atau **rerainan**-nya.`,
                source: 'Klarifikasi',
                suggestions: [
                    `Cek tanggal ${num} ${MONTHS[ctx.month]}`,
                    `Dewasa ayu tanggal ${num} ${MONTHS[ctx.month]}`,
                ],
            };
        }
    }

    if (ctx.contextDay) {
        return {
            text: `Untuk **${formatCivil(ctx.contextDay.date)}** (${ctx.contextDay.sapta} ${ctx.contextDay.panca} Wuku ${ctx.contextDay.wuku}), Anda ingin saya cek **Dewasa Ayu**, **Rerainan**, atau **detail Wewaran**-nya?`,
            source: 'Klarifikasi',
            suggestions: ['Dewasa ayu tanggal terpilih', 'Rerainan bulan ini'],
        };
    }

    if (ctx.lastEvent) {
        return {
            text: `Maksud Anda terkait **${ctx.lastEvent}** yang barusan dibahas, atau ada pertanyaan lain? Coba perjelas sedikit ya.`,
            source: 'Klarifikasi',
        };
    }

    const refLabel = ctx.targetDay ? formatDateId(ctx.targetDay.date) : monthLabel;
    return {
        text: pickNaturalPhrase(
            'ambiguous-generic',
            [
                `Saya masih kurang menangkap maksud *"${trimmed}"*. Maksud Anda ingin:\n• Cek **info tanggal / Wuku** (${refLabel})?\n• Cari **Dewasa Ayu** untuk suatu kegiatan?\n• Atau menanyakan **pengertian tradisi / hari raya** Bali?`,
                `Boleh diperjelas sedikit maksud *"${trimmed}"*? Misalnya tambahkan konteks seperti tanggalnya, kegiatannya, atau hal yang ingin diketahui.`,
            ],
            cursor,
        ),
        source: 'Klarifikasi',
        suggestions: ['Cek Dewasa Ayu hari ini', 'Hari baik membuka usaha', 'Rerainan bulan ini'],
    };
}

function handleOutOfScope(
    trimmed: string,
    norm: string,
    monthLabel: string,
    cursor: Map<string, number>,
): DiscourseReplyResult {
    const mathAnswer = trySolveSimpleArithmetic(trimmed);
    if (mathAnswer !== null) {
        return {
            text: `Hasilnya **${mathAnswer}**. 😊 Ngomong-ngomong, kalau ada tanggal atau Dewasa Ayu di **Kalender Bali** yang ingin dicek juga, kabari saja ya!`,
            source: 'Asisten',
            suggestions: ['Cek Dewasa Ayu hari ini', 'Rerainan bulan ini'],
        };
    }

    if (/\b(jam berapa|pukul berapa)\b/.test(norm)) {
        const nowTime = new Intl.DateTimeFormat('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
        }).format(new Date());
        return {
            text: `Menurut waktu perangkat Anda sekarang pukul **${nowTime}**. Kalau sekalian ingin cek **Dewasa Ayu** atau info Kalender Bali untuk hari ini, langsung klik saran di bawah ya!`,
            source: 'Asisten',
            suggestions: ['Cek Dewasa Ayu hari ini', 'Hari libur & penting'],
        };
    }

    if (/\b(ibu kota|ibukota)\s+indonesia\b/.test(norm)) {
        return {
            text: 'Ibu kota Indonesia saat ini adalah **Jakarta** (dengan rencana pemindahan bertahap ke Nusantara/IKN). Kalau ada pertanyaan seputar **Kalender Bali**, Wuku, atau Dewasa Ayu, saya siap bantu juga!',
            source: 'Asisten',
            suggestions: ['Cek Dewasa Ayu hari ini', 'Rerainan bulan ini'],
        };
    }

    if (/\b(cuaca|hujan|gempa)\b/.test(norm)) {
        return {
            text: pickNaturalPhrase(
                'oos-weather',
                [
                    `Saya tidak punya akses ke data prakiraan cuaca atau BMKG secara real-time untuk *"${trimmed}"*—jadi lebih aman cek aplikasi cuaca resmi ya. Kalau kamu berencana mengadakan acara di luar ruangan dan ingin sekalian lihat hari baik menurut **Kalender Bali** (${monthLabel}), aku bisa bantu carikan.`,
                    `Untuk info cuaca atau hujan, aku tidak bisa memantau data meteorologi langsung. Tapi kalau mau cek tanggal acara atau **Dewasa Ayu** di ${monthLabel}, tinggal tanya saja!`,
                ],
                cursor,
            ),
            source: 'Asisten',
            suggestions: ['Cek Dewasa Ayu hari ini', 'Rerainan bulan ini'],
        };
    }

    if (/\b(saham|bitcoin|kripto|crypto|togel|lotre|judi)\b/.test(norm)) {
        return {
            text: pickNaturalPhrase(
                'oos-finance',
                [
                    `Saya tidak bisa memprediksi harga pasar, kripto, atau angka keberuntungan untuk *"${trimmed}"*. Namun kalau Anda berencana memulai **usaha nyata atau perdagangan** dan ingin melihat keselarasan waktunya di Kalender Bali, aku bisa bantu cek Dewasa Ayu-nya.`,
                    `Soal spekulasi atau prediksi finansial berada di luar kemampuan saya. Tapi kalau ingin mencari **hari baik membuka usaha** di ${monthLabel}, saya siap bantu hitungkan.`,
                ],
                cursor,
            ),
            source: 'Asisten',
            suggestions: ['Hari baik membuka usaha', 'Cek Dewasa Ayu hari ini'],
        };
    }

    return {
        text: pickNaturalPhrase(
            'out-of-scope',
            [
                `Wah, soal *"${trimmed}"* berada di luar keahlian saya—fokus saya ada pada **Kalender Bali, Dewasa Ayu, Wuku, Wewaran, Rerainan, dan Hari Penting** (${monthLabel}). Ada tanggal atau rencana kegiatan yang ingin dicek?`,
                `Saya belum bisa membantu topik tersebut secara mendalam karena keahlian saya khusus di penanggalan Bali, wariga, dan hari-hari penting. Kalau mau cek tanggal hari ini atau hari baik usaha, langsung tanya saja ya!`,
            ],
            cursor,
        ),
        source: 'Asisten',
        suggestions: ['Cek Dewasa Ayu hari ini', 'Hari baik membuka usaha'],
    };
}

function trySolveSimpleArithmetic(raw: string): string | null {
    const match = raw.match(/\b(\d{1,6})\s*([+\-*/x:])\s*(\d{1,6})\b/i);
    if (!match) {
        return null;
    }

    const left = Number(match[1]);
    const op = match[2].toLowerCase();
    const right = Number(match[3]);

    if (!Number.isFinite(left) || !Number.isFinite(right)) {
        return null;
    }

    let result: number;
    if (op === '+') result = left + right;
    else if (op === '-') result = left - right;
    else if (op === '*' || op === 'x') result = left * right;
    else {
        if (right === 0) return null;
        result = Number((left / right).toFixed(4));
    }

    return Number.isInteger(result) ? String(result) : String(result);
}
