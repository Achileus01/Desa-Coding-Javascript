// ==========================================
// KASUS UJI TERSEMBUNYI PER LEVEL
// Mencegah lolos dengan menulis jawaban langsung (mis. `return 50;`).
// ==========================================
export function applyStageTests(stages, fireStages, bossStage, rebuildStages = []) {
    stages.forEach((s, i) => { s.key = 'S' + (i + 1); });
    fireStages.forEach((s, i) => { s.key = 'F' + (i + 1); });
    bossStage.key = 'BOSS';
    rebuildStages.forEach((s, i) => { s.key = 'R' + (i + 1); });

    // PERBAIKAN BUG: kode awal Rumah 1 sebelumnya sudah lolos tanpa diubah,
    // karena 10 - '5' = 5 (JavaScript mengonversi otomatis). Dengan operator + bug-nya nyata: 10 + '5' = '105'.
    Object.assign(stages[0], {
        bugDesc: "Hasil penjumlahan seharusnya 15, tetapi JavaScript malah menggabungkan teks. Perbaiki tipe data variabel y.",
        initialCode: "let x = 10;\nlet y = '5'; // Perbaiki baris ini\n\nreturn x + y;",
        expectedResult: 15,
        clue: "Tanda petik membuat '5' bertipe String, sehingga 10 + '5' menghasilkan '105'. Hapus tanda petiknya agar menjadi Number.",
        successFeedback: "✨ Sempurna! Kamu sukses melakukan type casting dari String '5' menjadi Number 5. Dalam JavaScript, operator '+' pada string akan menggabungkan teks ('105'), sedangkan pada tipe data Number akan mengeksekusi penjumlahan matematis (10 + 5 = 15).",
        tests: [{ vars: { x: 10 }, expect: 15 }, { vars: { x: 20 }, expect: 25 }]
    });
    stages[1].tests = [{ vars: { panjang: 10, lebar: 5 }, expect: 50 }, { vars: { panjang: 7, lebar: 3 }, expect: 21 }];
    stages[2].tests = [
        { vars: { nilai: 75 }, expect: 'Lulus' }, { vars: { nilai: 74 }, expect: 'Gagal' },
        { vars: { nilai: 90 }, expect: 'Lulus' }, { vars: { nilai: 60 }, expect: 'Gagal' }
    ];
    stages[3].tests = [
        { vars: { sensorAktif: true, bateraiPenuh: true }, expect: 'Mesin Menyala' },
        { vars: { sensorAktif: true, bateraiPenuh: false }, expect: 'Mesin Mati' },
        { vars: { sensorAktif: false, bateraiPenuh: true }, expect: 'Mesin Mati' },
        { vars: { sensorAktif: false, bateraiPenuh: false }, expect: 'Mesin Mati' }
    ];
    stages[4].tests = [{ vars: {}, expect: 'Prosesor' }, { vars: { komponen: ['Sensor', 'Motor', 'Layar'] }, expect: 'Layar' }];

    fireStages[1].tests = [
        { vars: { kata1: 'Mantra', kata2: 'Air' }, expect: 'Mantra Air' },
        { vars: { kata1: 'Api', kata2: 'Padam' }, expect: 'Api Padam' }
    ];
    fireStages[2].tests = [{ vars: { apiMenyala: true }, expect: false }, { vars: { apiMenyala: false }, expect: true }];
    fireStages[3].tests = [{ vars: { suhu: 100 }, expect: 0 }, { vars: { suhu: 250 }, expect: 150 }];
    fireStages[4].tests = [{ vars: {}, expect: 5 }, { vars: { rumahAman: ['R1', 'R2', 'R3'] }, expect: 3 }];

    bossStage.tests = [{ vars: {}, expect: 3000 }];
    bossStage.mustMatch = /\b(for|while)\s*\(/;
    bossStage.mustMsg = "🔁 Mantra pamungkas wajib memakai perulangan (for/while), bukan langsung menulis angka 3000.";

    // ---------- KASUS UJI REKONSTRUKSI DESA (CHAPTER 3: CODING DARI 0) ----------
    if (rebuildStages && rebuildStages.length >= 3) {
        // R1: Function buatMaterial(jumlah)
        rebuildStages[0].tests = [{ vars: {}, expect: "Membuat 50 bata sihir" }];
        rebuildStages[0].mustMatch = /\bfunction\s+buatMaterial\s*\(|const\s+buatMaterial\s*=\s*(function|\()/;
        rebuildStages[0].mustMsg = "⚠️ Kamu wajib membuat fungsi dengan nama 'buatMaterial' yang menerima parameter 'jumlah' dan mengembalikan hasilnya!";

        // R2: Objek dataWarga
        rebuildStages[1].tests = [{ vars: {}, expect: "Pak Budi adalah Tukang Kayu" }];
        rebuildStages[1].mustMatch = /\b(let|const|var)\s+dataWarga\s*=\s*\{/;
        rebuildStages[1].mustMsg = "⚠️ Kamu wajib mendeklarasikan objek 'dataWarga' menggunakan notasi kurung kurawal { ... }!";

        // R3: Array & .join(' - ')
        rebuildStages[2].tests = [{ vars: {}, expect: "Merah - Kuning - Hijau" }];
        rebuildStages[2].mustMatch = /\.join\s*\(/;
        rebuildStages[2].mustMsg = "⚠️ Kamu wajib menggabungkan elemen array menggunakan method bawaan .join(' - ')!";
    }

    // ---------- PETUNJUK BERTINGKAT (scaffolding) ----------
    // Tier 1 = konseptual, Tier 2 = menunjuk lokasi masalah, Tier 3 = `clue` (langkah eksplisit).
    const H = (obj, h1, h2) => { obj.hints = [h1, h2]; };
    H(stages[0], "Perhatikan hasilnya: apakah 10 + '5' menghasilkan angka atau teks? Tanda petik mengubah tipe data.", "Periksa baris kedua: let y = '5'. Tipe data apa yang dibentuk oleh tanda petik?");
    H(stages[1], "Pesan 'not defined' berarti JavaScript tidak mengenal nama yang dipanggil.", "Bandingkan nama variabel di baris return dengan nama pada deklarasi di atasnya, huruf demi huruf.");
    H(stages[2], "Uji nilai batas: 75 seharusnya Lulus. Apakah 75 > 75 bernilai true?", "Perhatikan baris if. Operator mana yang berarti 'lebih besar dari ATAU sama dengan'?");
    H(stages[3], "AND hanya true bila KEDUA sisi true, sedangkan OR true bila salah satunya true.", "Periksa operator di dalam kurung if. Apakah sesuai dengan kata 'DAN' pada soal?");
    H(stages[4], "Indeks array dimulai dari 0, bukan 1. Hitung posisi 'Prosesor' dari depan mulai dari 0.", "Array ini punya 3 elemen, jadi indeks yang valid hanya 0, 1, dan 2. Periksa angka di dalam kurung siku.");
    H(fireStages[0], "Variabel menyimpan nilai yang bisa diganti dengan nilai baru.", "Lihat baris pertama: berapa nilai awal volumeAir, dan berapa yang diminta?");
    H(fireStages[1], "Operator + pada String menggabungkan teks apa adanya, tanpa spasi otomatis.", "Hasil sekarang 'MantraAir'. Spasi juga sebuah String, yaitu ' '.");
    H(fireStages[2], "Operator NOT membalik nilai boolean: true menjadi false dan sebaliknya.", "Tanda apa yang ditulis tepat di depan variabel untuk membalik nilainya?");
    H(fireStages[3], "Bandingkan hasil pengurangan sekarang dengan target 0. Berapa seharusnya yang dikurangkan?", "Periksa angka di sebelah kanan tanda minus pada baris return.");
    H(fireStages[4], "Array memiliki properti bawaan yang menyimpan jumlah elemennya.", "Properti itu ditulis setelah nama array, dipisahkan tanda titik.");
    H(bossStage, "Perulangan mengulang blok kode selama kondisinya bernilai true.", "Hitung: berapa kali loop berjalan sekarang, dan berapa kali yang dibutuhkan agar total 3000?");
    bossStage.hintCost = [0, 0, 0]; // level pamungkas tidak memberi skor, jadi petunjuk tidak dikenai penalti

    if (rebuildStages && rebuildStages.length >= 3) {
        H(rebuildStages[0], "Gunakan sintaks: function buatMaterial(jumlah) { ... } untuk membuat fungsi dengan parameter.", "Di dalam kurung kurawal tulis: return 'Membuat ' + jumlah + ' bata sihir'; lalu panggil di luar fungsi: return buatMaterial(50);");
        H(rebuildStages[1], "Objek dideklarasikan dengan kurung kurawal { }, berisi key dan value yang dipisahkan koma.", "Contoh: let dataWarga = { nama: 'Pak Budi', pekerjaan: 'Tukang Kayu', status: 'Selamat' }; lalu return dataWarga.nama + ' adalah ' + dataWarga.pekerjaan;");
        H(rebuildStages[2], "Deklarasikan array: let warnaLampion = ['Merah', 'Kuning', 'Hijau'];", "Panggil method .join(' - ') pada array untuk merangkai elemen array menjadi string yang dipisahkan strip.");
        rebuildStages.forEach(s => { s.hintCost = [2, 3, 5]; });
    }
}