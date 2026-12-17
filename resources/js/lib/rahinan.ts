export const RAHINAN_NOTES: Record<string, string> = {
    'Hari Urip': 'Buda wuku Watugunung. Hari memohon kekuatan hidup dan kesehatan menjelang Saraswati.',
    'Hari Patetegan': 'Wraspati wuku Watugunung. Hari memohon keteguhan lahir dan batin menjelang Saraswati.',
    'Hari Pangredanaan': 'Sukra wuku Watugunung. Hari penyucian diri dan persiapan anugerah menjelang Saraswati.',
    'Hari Raya Saraswati':
        'Saniscara Umanis wuku Watugunung. Hari turunnya ilmu pengetahuan suci dan penghormatan kepada pustaka.',
    'Banyu Pinaruh': 'Redite Paing wuku Sinta. Penyucian diri di sumber air setelah Hari Raya Saraswati.',
    'Soma Ribek': 'Soma Pon wuku Sinta. Hari syukur atas hasil bumi, terutama pangan dan padi.',
    'Sabuh Mas': 'Anggara Wage wuku Sinta. Hari syukur atas harta benda, ternak, dan rezeki.',
    Pagerwesi: 'Buda Kliwon wuku Sinta. Hari pemantapan keteguhan iman dan batin setelah Saraswati.',
    'Tumpek Landep': 'Saniscara Kliwon wuku Landep. Penghormatan kepada ketajaman pikiran, senjata, dan perkakas.',
    'Tumpek Uduh': 'Saniscara Kliwon wuku Wariga. Penghormatan kepada tumbuh-tumbuhan dan alam.',
    'Tumpek Krulut': 'Saniscara Kliwon wuku Krulut. Hari kasih sayang dan penyucian kesenian serta tetabuhan.',
    'Tumpek Kandang': 'Saniscara Kliwon wuku Uye. Penghormatan dan kasih sayang kepada hewan ternak.',
    'Tumpek Wayang': 'Saniscara Kliwon wuku Wayang. Penghormatan kepada kesenian wayang dan seni budaya.',
    'Sugihan Jawa': 'Wraspati Wage wuku Sungsang. Penyucian bhuwana agung menjelang Galungan.',
    'Sugihan Bali': 'Sukra Kliwon wuku Sungsang. Penyucian bhuwana alit (diri) menjelang Galungan.',
    'Penyekeban Galungan': 'Redite Paing wuku Dungulan. Hari persiapan buah dan sarana upacara Galungan.',
    'Penyajan Galungan': 'Soma Pon wuku Dungulan. Hari menata sesajen dan jajan menjelang Galungan.',
    'Penampahan Galungan': 'Anggara Wage wuku Dungulan. Hari persiapan hidangan dan penjor menjelang Galungan.',
    Galungan: 'Buda Kliwon wuku Dungulan. Perayaan kemenangan dharma atas adharma.',
    'Manis Galungan': 'Wraspati Umanis wuku Dungulan. Hari silaturahmi dan berbagi setelah Galungan.',
    'Pemaridan Guru': 'Saniscara Pon wuku Dungulan. Hari memohon kerahayuan dan menghormati guru.',
    Ulihan: 'Redite Wage wuku Kuningan. Hari kembali dari rangkaian kunjungan Galungan.',
    'Pemacekan Agung': 'Soma Kliwon wuku Kuningan. Peneguhan batin menjelang Kuningan.',
    'Penampahan Kuningan': 'Sukra Wage wuku Kuningan. Hari persiapan sarana dan hidangan Kuningan.',
    Kuningan: 'Saniscara Kliwon wuku Kuningan. Penutupan rangkaian Galungan dan penghormatan leluhur.',
    'Pegat Uwakan': 'Buda Kliwon wuku Pahang. Penutup rangkaian hari raya Galungan dan Kuningan.',
    'Redite Umanis Ukir': 'Redite Umanis wuku Ukir. Pemujaan kepada Bhatara Hyang Guru di kemulan.',
    'Hari Bhatara Sri': 'Sukra Umanis. Hari syukur atas kesuburan, pangan, dan kemakmuran.',
    'Siwa Ratri': 'Malam perenungan dan pemujaan Sang Hyang Siwa sebelum Tilem Sasih Kapitu.',
    'Tawur Agung Kasanga': 'Tilem Sasih Kasanga, sehari sebelum Nyepi. Upacara penyucian alam semesta (Pengrupukan).',
    Nyepi: 'Tahun Baru Saka. Hari hening dengan Catur Brata Penyepian.',
    'Ngembak Geni': 'Sehari setelah Nyepi. Hari kembali beraktivitas dan Dharma Santi.',
    'Kajeng Keliwon':
        'Pertemuan Triwara Kajeng dan Pancawara Kliwon. Hari penyucian dan pemujaan kepada Sang Hyang Siwa.',
    'Anggar Kasih': 'Pertemuan Anggara (Selasa) dan Kliwon. Hari memohon keselamatan dan kerahayuan.',
    'Buda Wage': 'Pertemuan Buda (Rabu) dan Wage (Buda Cemeng). Hari penguatan spiritual dan rezeki.',
    Purnama: 'Bulan purnama penuh. Hari suci persembahyangan kepada Sang Hyang Chandra.',
    Tilem: 'Bulan mati. Hari penyucian diri lahir dan batin.',
};

export function rahinanNote(name: string): string {
    if (RAHINAN_NOTES[name]) {
        return RAHINAN_NOTES[name];
    }

    if (name.startsWith('Purnama ')) return RAHINAN_NOTES.Purnama;
    if (name.startsWith('Tilem ')) return RAHINAN_NOTES.Tilem;
    if (name.startsWith('Kajeng Keliwon')) return RAHINAN_NOTES['Kajeng Keliwon'];
    if (name.startsWith('Anggar Kasih')) return RAHINAN_NOTES['Anggar Kasih'];
    if (name.startsWith('Buda Wage')) return RAHINAN_NOTES['Buda Wage'];
    if (name.startsWith('Buda Kliwon'))
        return 'Pertemuan Buda (Rabu) dan Kliwon. Hari persembahyangan dan pemujaan suci.';

    return 'Rerainan dalam kalender Bali.';
}
