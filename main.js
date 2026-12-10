import Phaser from 'phaser';
import './style.css';
import { evaluateStage, formatFailure } from './Sandbox.js';
import { applyStageTests } from './Stagetests.js';
import { showSUS } from './Sus.js';
import { EXTRA_PRE, EXTRA_POST } from './Questionbankext.js';
import { prepareQuestions, escapeHTML, levelEnter, levelEvent, levelSolved, getLevelLog, effectivenessLabel, saveBackup, downloadBackup, sendWithRetry } from './Research.js';

// ==========================================
// 1. KONFIGURASI GOOGLE APPS SCRIPT AKTIF
// ==========================================
const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzpT9yd6ZeERpOnQ2WMcZ9c96Q4tQcCbhllIMXYaeT-BviUKzFj88yyhDjw2KQqLieV/exec";

// ==========================================
// 2. VARIABEL GLOBAL RISET & STATE PERMAINAN
// ==========================================
let score = 0;
let timeElapsed = 0;
let isGameStarted = false; 
let isGameFinished = false;
let currentLevelIndex = 0;
let currentFireLevelIndex = 0;
let currentRebuildLevelIndex = 0;
let isPhase2 = false; 
let isPhase3 = false;
let isAudioMuted = false;

// Profil Siswa & Rekap Instrumen Penelitian (N-Gain)
let studentProfile = {
    nama: "",
    kelas: "",
    preTestScore: 0,
    postTestScore: 0,
    nGainScore: 0,
    nGainCategory: "",
    preAnswers: {},
    postAnswers: {}
};

window.selectedEquipment = ""; 
window.selectedWeapon = ""; 

studentProfile.sessionId = (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2, 8);

let scoreTextObj;
let timerTextObj;
let currentBgmInstance = null;
let codeEditorInstance = null;

// ==========================================
// PERSISTENSI GAME STATE (ANTI-LAG / AUTO-SAVE KE LOCALSTORAGE)
// ==========================================
const SAVE_STATE_KEY = "desa_coding_save_state_v2";

export function saveGameState(customState = null) {
    if (!isGameStarted || isGameFinished) return;
    try {
        const payload = {
            savedAt: Date.now(),
            studentProfile,
            score,
            timeElapsed,
            currentLevelIndex,
            currentFireLevelIndex,
            currentRebuildLevelIndex,
            isPhase2,
            isPhase3,
            isGameStarted,
            isGameFinished,
            selectedEquipment: window.selectedEquipment || "",
            selectedWeapon: window.selectedWeapon || "",
            gameState: customState || (game && game.scene && game.scene.getScene('MainStoryScene') ? game.scene.getScene('MainStoryScene').gameState : 'INTRO_STORY')
        };
        localStorage.setItem(SAVE_STATE_KEY, JSON.stringify(payload));
    } catch (e) {
        console.warn("Gagal auto-save:", e);
    }
}

export function loadGameState() {
    try {
        const raw = localStorage.getItem(SAVE_STATE_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch (e) {
        return null;
    }
}

export function clearGameState() {
    try {
        localStorage.removeItem(SAVE_STATE_KEY);
    } catch (e) {}
}

// ==========================================
// 3. BANK SOAL RISET: PRE-TEST & POST-TEST
// ==========================================
const preTestQuestions = [
    {
        id: 1,
        concept: "Tipe Data (String vs Number)",
        question: "1. Pada kode: let x = '10'; let y = 5; Manakah pernyataan yang tepat mengenai tipe data variabel x?",
        options: [
            { key: "A", text: "x bertipe Number karena berisi angka" },
            { key: "B", text: "x bertipe String karena diapit oleh tanda kutip" },
            { key: "C", text: "x bertipe Boolean (hanya bernilai true/false)" },
            { key: "D", text: "x bertipe Array" }
        ],
        answer: "B"
    },
    {
        id: 2,
        concept: "Identifiers (Nama Variabel)",
        question: "2. Dideklarasikan: let kecepatan = 80; Mengapa perintah return kecepatn; menghasilkan error?",
        options: [
            { key: "A", text: "Karena angka 80 melebihi batas sistem" },
            { key: "B", text: "Terjadi kesalahan ketik nama variabel (typo: kurang huruf 'a')" },
            { key: "C", text: "Perintah return dilarang di JavaScript" },
            { key: "D", text: "Karena harus menggunakan huruf kapital semua" }
        ],
        answer: "B"
    },
    {
        id: 3,
        concept: "Operator Relasional (>=)",
        question: "3. Syarat kelulusan adalah nilai 75 ke atas (nilai 75 termasuk lulus). Operator kondisi yang tepat adalah...",
        options: [
            { key: "A", text: "nilai > 75" },
            { key: "B", text: "nilai < 75" },
            { key: "C", text: "nilai >= 75" },
            { key: "D", text: "nilai == 74" }
        ],
        answer: "C"
    },
    {
        id: 4,
        concept: "Logika Boolean (AND vs OR)",
        question: "4. Pintu brankas hanya terbuka jika Kunci A aktif DAN Kunci B aktif secara bersamaan. Operator yang wajib digunakan adalah...",
        options: [
            { key: "A", text: "|| (OR)" },
            { key: "B", text: "&& (AND)" },
            { key: "C", text: "! (NOT)" },
            { key: "D", text: "+ (Tambah)" }
        ],
        answer: "B"
    },
    {
        id: 5,
        concept: "Array Zero-Indexing",
        question: "5. Diketahui: let alat = ['Kabel', 'Baut', 'Obeng']; Berapakah indeks pemanggilan untuk mengambil data 'Kabel'?",
        options: [
            { key: "A", text: "alat[1]" },
            { key: "B", text: "alat[0]" },
            { key: "C", text: "alat['pertama']" },
            { key: "D", text: "alat[3]" }
        ],
        answer: "B"
    }
];

const postTestQuestions = [
    {
        id: 1,
        concept: "Tipe Data (Casting / Karakter)",
        question: "1. Agar let harga = '500'; dapat dihitung secara matematis murni sebagai bilangan angka, apa yang harus diubah?",
        options: [
            { key: "A", text: "Menghapus tanda kutip menjadi let harga = 500;" },
            { key: "B", text: "Menambahkan tanda titik koma ganda" },
            { key: "C", text: "Mengubah kata let menjadi const" },
            { key: "D", text: "Menambahkan tanda kurung siku ['500']" }
        ],
        answer: "A"
    },
    {
        id: 2,
        concept: "Identifiers (Nama Variabel)",
        question: "2. Diketahui: let panjang = 10; let lebar = 5; Mengapa kode return panjng * lebar; gagal dijalankan?",
        options: [
            { key: "A", text: "Perkalian tanda bintang (*) tidak didukung" },
            { key: "B", text: "Variabel 'panjng' belum didefinisikan (salah ketik nama variabel)" },
            { key: "C", text: "Harus menggunakan rumus pembagian" },
            { key: "D", text: "Hasilnya melebihi memori" }
        ],
        answer: "B"
    },
    {
        id: 3,
        concept: "Operator Relasional (>=)",
        question: "3. Syarat wahana adalah tinggi badan minimal 120 cm (120 cm boleh naik). Manakah kondisi if yang tepat?",
        options: [
            { key: "A", text: "if (tinggi > 120)" },
            { key: "B", text: "if (tinggi <= 119)" },
            { key: "C", text: "if (tinggi >= 120)" },
            { key: "D", text: "if (tinggi != 120)" }
        ],
        answer: "C"
    },
    {
        id: 4,
        concept: "Logika Boolean (AND vs OR)",
        question: "4. Diberikan kode: if (sensorAktif && bateraiCukup). Kapankah blok instruksi if tersebut akan dijalankan?",
        options: [
            { key: "A", text: "Hanya jika sensorAktif bernilai true dan bateraiCukup bernilai true" },
            { key: "B", text: "Jika salah satu saja bernilai true" },
            { key: "C", text: "Jika kedua kondisi bernilai false" },
            { key: "D", text: "Jika baterai kosong" }
        ],
        answer: "A"
    },
    {
        id: 5,
        concept: "Array Zero-Indexing",
        question: "5. Diketahui: let item = ['Pedang', 'Perisai', 'Pusaka']; Berapakah indeks pemanggilan untuk mengambil data 'Pusaka'?",
        options: [
            { key: "A", text: "item[3]" },
            { key: "B", text: "item[2]" },
            { key: "C", text: "item[1]" },
            { key: "D", text: "item['Pusaka']" }
        ],
        answer: "B"
    }
];

const EXTENDED_BANK = true; // false = kembali ke 5 butir asli
if (EXTENDED_BANK) {
    preTestQuestions.push(...EXTRA_PRE);
    postTestQuestions.push(...EXTRA_POST);
}

// ==========================================
// 4. DATA TANTANGAN GAMEPLAY PEMBELAJARAN
// ==========================================
const stages = [
    { 
        id: 1, 
        bg: 'rumah1', 
        title: "📜 Rumah 1: Prasasti Tipe Data", 
        topic: "Tipe Data & Type Casting", 
        bloomLevel: "C2 - Pemahaman", 
        introText: "Penyihir Desa: 'Desa Coding dibangun di atas aturan JavaScript purba! Di ruangan ini, Prasasti Tipe Data redup karena angka 5 diselubungi es berupa tanda petik String.\nPerbaiki agar dapat dihitung!'", 
        successText: "Penyihir Desa: 'Luar biasa! Prasasti menyala terang. Kamu sukses memahami perbedaan mendasar tipe data String dan Number!'", 
        bugDesc: "Nilai perkalian menghasilkan error. Ubah nilai '5' (String) menjadi 5 (Number).", 
        initialCode: "let x = 10;\nlet y = '5'; // Perbaiki baris ini\n\nreturn x - y;", 
        expectedResult: 5, 
        clue: "Hapus tanda petik pada '5' agar dikenali sebagai bilangan bulat (Number).",
        successFeedback: "✨ Sempurna! Kamu sukses melakukan type casting dari String '5' menjadi Number 5. Dalam JavaScript, operasi matematika memerlukan tipe data Number agar tidak memicu keanehan tipe data."
    },
    { 
        id: 2, 
        bg: 'rumah2', 
        title: "📜 Rumah 2: Ukiran Sintaks Kuno", 
        topic: "Penamaan Variabel (Identifier)", 
        bloomLevel: "C3 - Penerapan", 
        introText: "Penyihir Desa: 'Penyihir jahat merusak ejaan variabel wadah memori di dinding ini! Ingat, JavaScript bersifat case-sensitive dan variabel wajib sesuai deklarasi.'", 
        successText: "Penyihir Desa: 'Sempurna! Variabel dipanggil tepat sesuai nama deklarasinya di alokasi memori!'", 
        bugDesc: "Perbaiki kesalahan penulisan nama variabel (typo).", 
        initialCode: "let panjang = 10;\nlet lebar = 5;\n\nreturn panjng * lebar;", 
        expectedResult: 50, 
        clue: "Periksa ejaan 'panjng'. Ubah menjadi 'panjang'.",
        successFeedback: "✨ Luar Biasa! Ejaan variabel 'panjang' sudah tepat. JavaScript bersifat case-sensitive dan variabel wajib dideklarasikan sebelum dipanggil ke dalam runtime."
    },
    { 
        id: 3, 
        bg: 'rumah3', 
        title: "📜 Rumah 3: Gerbang Logika Kelulusan", 
        topic: "Operator Relasional (>=)", 
        bloomLevel: "C3 - Penerapan", 
        introText: "Penyihir Desa: 'Gerbang Seleksi Kelulusan ini gagal meluluskan siswa bernilai batas 75! Operator > hanya memeriksa 76 ke atas. Perbaiki syarat kelulusannya!'", 
        successText: "Penyihir Desa: 'Luar biasa! Siswa dengan nilai ambang batas 75 kini berhasil Lulus dengan logika perbandingan yang tepat!'", 
        bugDesc: "Nilai 75 seharusnya berstatus 'Lulus'. Ubah operator '>' menjadi '>='.", 
        initialCode: "let nilai = 75;\n\nif (nilai > 75) {\n  return 'Lulus';\n} else {\n  return 'Gagal';\n}", 
        expectedResult: "Lulus", 
        clue: "Operator '>' hanya memeriksa lebih besar. Gunakan '>=' agar nilai 75 diikutsertakan.",
        successFeedback: "✨ Hebat! Penggunaan operator '>=' (lebih besar sama dengan) berhasil memvalidasi nilai ambang batas 75 sebagai kondisi 'Lulus' pada percabangan if-else."
    },
    { 
        id: 4, 
        bg: 'rumah4', 
        title: "📜 Rumah 4: Segel Operator Logika", 
        topic: "Logika Boolean (&&)", 
        bloomLevel: "C4 - Analisis", 
        introText: "Penyihir Desa: 'Sistem pertahanan mensyaratkan KEDUA sensor aktif sekaligus. Saat ini segel masih memakai OR (||), gantilah menjadi AND (&&)!'", 
        successText: "Penyihir Desa: 'Mantra bekerja tepat! Operator AND (&&) memastikan kestabilan segel ganda!'", 
        bugDesc: "Mesin hanya menyala jika sensor aktif DAN baterai penuh. Ganti '||' menjadi '&&'.", 
        initialCode: "let sensorAktif = true;\nlet bateraiPenuh = false;\n\nif (sensorAktif || bateraiPenuh) {\n  return 'Mesin Menyala';\n} else {\n  return 'Mesin Mati';\n}", 
        expectedResult: "Mesin Mati", 
        clue: "Ganti operator '||' dengan '&&'.",
        successFeedback: "✨ Tepat Sekali! Operator logika '&&' (AND) mensyaratkan seluruh operan bernilai true. Karena bateraiPenuh bernilai false, blok else dijalankan dan mesin aman dalam kondisi mati."
    },
    { 
        id: 5, 
        bg: 'rumah5', 
        title: "📜 Rumah 5: Peti Indeks Array", 
        topic: "Array Zero-Indexing", 
        bloomLevel: "C3 - Penerapan", 
        introText: "Penyihir Desa: 'Peti Indeks Array menyimpan daftar perkakas. Ingat pelajaran dasar RPL: komputer selalu mulai menghitung indeks elemen array dari 0, bukan 1!'", 
        successText: "Penyihir Desa: 'SELAMAT! Kamu memahami bahwa indeks array JavaScript selalu dimulai dari 0 (Zero-Based Indexing)!'", 
        bugDesc: "Ambil elemen 'Prosesor' dari array komponen.", 
        initialCode: "let komponen = ['Baut', 'Kabel', 'Prosesor'];\n\nreturn komponen[3];", 
        expectedResult: "Prosesor", 
        clue: "Indeks array adalah [0: 'Baut', 1: 'Kabel', 2: 'Prosesor']. Ubah 3 menjadi 2.",
        successFeedback: "✨ Mantap! Elemen 'Prosesor' berhasil diakses pada indeks [2]. Ingat prinsip Zero-Based Index: indeks [0] adalah elemen ke-1, indeks [1] ke-2, dan indeks [2] ke-3. Indeks [3] bernilai undefined karena melebihi panjang array."
    }
];

const fireStages = [
    { 
        bg: 'rumah_terbakar1', 
        title: "💧 Pemadaman 1: Gudang Perkakas", 
        topic: "Re-assign Variabel", 
        bloomLevel: "C2 - Pemahaman", 
        introText: "Pemain: 'Gudang ini dipenuhi kobaran api! Ubah nilai variabel volumeAir menjadi tepat 100 liter untuk memicu semburan air!'", 
        successText: "Pemain: 'Bagus! Nilai variabel berhasil diperbarui menjadi 100 liter dan api gudang padam!'", 
        bugDesc: "Ubah nilai variabel volumeAir agar bernilai 100.", 
        initialCode: "let volumeAir = 10;\n\nreturn volumeAir;", 
        expectedResult: 100, 
        clue: "Ganti angka 10 menjadi 100.",
        successFeedback: "✨ Sukses! Variabel 'volumeAir' berhasil di-reassign bernilai 100. Variabel yang dideklarasikan dengan 'let' dapat diubah nilainya sewaktu-waktu."
    },
    { 
        bg: 'rumah_terbakar2', 
        title: "💧 Pemadaman 2: Ruang Pemanas", 
        topic: "String Concatenation", 
        bloomLevel: "C3 - Penerapan", 
        introText: "Pemain: 'Kuali ramuan ini mendidih! Racik formula pendingin dengan menggabungkan string kata1 dan kata2 ditambah spasi pemisah!'", 
        successText: "Pemain: 'Formula 'Mantra Air' berhasil dirangkai dan suhu ruangan kembali sejuk!'", 
        bugDesc: "Gabungkan string kata1 dan kata2 agar menghasilkan 'Mantra Air'.", 
        initialCode: "let kata1 = 'Mantra';\nlet kata2 = 'Air';\n\nreturn kata1 + kata2;", 
        expectedResult: "Mantra Air", 
        clue: "Sisipkan spasi: kata1 + ' ' + kata2",
        successFeedback: "✨ Mantap! Penggabungan teks (String Concatenation) dengan spasi ' ' menghasilkan 'Mantra Air' yang presisi."
    },
    { 
        bg: 'rumah_terbakar3', 
        title: "💧 Pemadaman 3: Dapur Desa", 
        topic: "Negasi Boolean (!)", 
        bloomLevel: "C3 - Penerapan", 
        introText: "Pemain: 'Status api di dapur bernilai true! Gunakan operator logika negasi NOT (!) untuk membalik status api menjadi false!'", 
        successText: "Pemain: 'Dapur aman! Operator '!' sukses membalik nilai boolean apiMenyala!'", 
        bugDesc: "Gunakan operator negasi NOT (!) untuk membalik nilai boolean.", 
        initialCode: "let apiMenyala = true;\n\nreturn apiMenyala;", 
        expectedResult: false, 
        clue: "Gunakan tanda seru di depan variabel: !apiMenyala",
        successFeedback: "✨ Cerdas! Operator NOT (!) membalikkan nilai true menjadi false (api mati) secara elegan tanpa mengubah deklarasi awal."
    },
    { 
        bg: 'rumah_terbakar4', 
        title: "💧 Pemadaman 4: Kandang Peternakan", 
        topic: "Aritmetika Pengurangan", 
        bloomLevel: "C2 - Pemahaman", 
        introText: "Pemain: 'Kandang hewan terpanggang suhu 100 derajat! Lakukan operasi aritmatika pengurangan agar suhu dinetralkan ke 0 derajat!'", 
        successText: "Pemain: 'Suhu dinetralkan menjadi 0 derajat dan hewan ternak selamat!'", 
        bugDesc: "Lakukan pengurangan nilai variabel suhu agar menghasilkan nilai 0.", 
        initialCode: "let suhu = 100;\n\nreturn suhu - 10;", 
        expectedResult: 0, 
        clue: "Ubah angka 10 menjadi 100.",
        successFeedback: "✨ Tepat! Operasi aritmatika pengurangan (suhu - 100 = 0) menetralkan temperatur secara sempurna."
    },
    { 
        bg: 'rumah_terbakar5', 
        title: "💧 Pemadaman 5: Kamar Tidur", 
        topic: "Array Length Property", 
        bloomLevel: "C3 - Penerapan", 
        introText: "Pemain: 'Ini rumah terakhir! Hitung total jumlah rumah yang aman di dalam array menggunakan properti bawaan JavaScript .length!'", 
        successText: "Pemain: 'Properti .length sukses menghitung seluruh 5 rumah yang aman!'", 
        bugDesc: "Kembalikan jumlah elemen array rumahAman dengan .length.", 
        initialCode: "let rumahAman = ['R1', 'R2', 'R3', 'R4', 'R5'];\n\nreturn rumahAman;", 
        expectedResult: 5, 
        clue: "Tambahkan '.length' setelah variabel rumahAman.",
        successFeedback: "✨ Hebat! Properti .length secara dinamis menghitung panjang atau total elemen yang tersimpan di dalam array."
    }
];

const bossStage = {
    title: "⚡ Ujian Pamungkas: Mantra Perisai Kegelapan",
    topic: "Algoritma Perulangan (Looping for)",
    bloomLevel: "C4 - Analisis & Sintesis",
    bugDesc: "Susun loop agar berulang 3 kali (i <= 3) untuk menghasilkan tepat 3000 energi sihir!",
    initialCode: "let energiSihir = 0;\n\nfor (let i = 1; i <= 1; i++) {\n  energiSihir = energiSihir + 1000;\n}\n\nreturn energiSihir;",
    expectedResult: 3000,
    clue: "Ubah batas kondisi perulangan 'i <= 1' menjadi 'i <= 3'.",
    successFeedback: "🔥 MANTRA PAMUNGKAS BERHASIL! Perulangan for berulang tepat 3 kali (i = 1, 2, 3), mengakumulasi 3000 energi sihir dan menghancurkan 3 lapis perisai kegelapan!"
};

// ==========================================
// TANTANGAN CHAPTER 3: REKONSTRUKSI & HARMONI DESA CODING (CODING DARI 0)
// ==========================================
const rebuildStages = [
    { 
        id: 1, 
        bg: 'desa_rekonstruksi', 
        portrait: 'kepala_desa',
        title: "🔨 Rekonstruksi 1: Fabrikasi Material Bangunan", 
        topic: "Fungsi & Nilai Kembalian (Function & Return)", 
        bloomLevel: "C3 - Penerapan (Coding dari 0)", 
        introText: "Kepala Desa: 'Pahlawan, untuk membangun kembali rumah-rumah warga yang hancur, kita memerlukan fungsi otomatis untuk memproduksi batu bata sihir.\nRancanglah fungsi buatMaterial dari awal!'", 
        successText: "Kepala Desa: 'Luar biasa! Pabrik material kini beroperasi otomatis mencetak bata sihir berkualitas tinggi!'", 
        bugDesc: "Buat fungsi 'buatMaterial(jumlah)' yang mengembalikan string: 'Membuat ' + jumlah + ' bata sihir'. Lalu panggil fungsinya dengan argumen 50 dan return hasilnya.", 
        initialCode: "// 🔨 Tulis fungsi buatMaterial(jumlah) dan panggil fungsinya di bawah ini:\n\n", 
        expectedResult: "Membuat 50 bata sihir", 
        clue: "Tulis fungsi:\nfunction buatMaterial(jumlah) {\n  return 'Membuat ' + jumlah + ' bata sihir';\n}\nreturn buatMaterial(50);",
        successFeedback: "✨ Hebat! Kamu berhasil mendefinisikan fungsi (function declaration) dengan parameter dan nilai kembalian (return value) dari nol! Fungsi ini mengotomatisasi produksi material desa secara modular."
    },
    { 
        id: 2, 
        bg: 'desa_rekonstruksi', 
        portrait: 'warga_desa',
        title: "📋 Rekonstruksi 2: Sensus Warga Desa", 
        topic: "Struktur Data Objek & Dot Notation", 
        bloomLevel: "C3 - Penerapan (Coding dari 0)", 
        introText: "Warga Desa: 'Sebelum membagikan rumah baru, kami butuh struktur data digital untuk mencatat identitas warga.\nBuatlah objek dataWarga dengan properti nama, pekerjaan, dan status!'", 
        successText: "Warga Desa: 'Sensus tercatat sempurna! Dot notation memudahkan balai desa mengakses data warga secara terstruktur!'", 
        bugDesc: "Buat objek 'dataWarga' dengan properti: nama: 'Pak Budi', pekerjaan: 'Tukang Kayu', status: 'Selamat'. Kembalikan string: dataWarga.nama + ' adalah ' + dataWarga.pekerjaan.", 
        initialCode: "// 📋 Buat objek dataWarga dan return nama beserta pekerjaannya di bawah ini:\n\n", 
        expectedResult: "Pak Budi adalah Tukang Kayu", 
        clue: "Tulis objek:\nlet dataWarga = {\n  nama: 'Pak Budi',\n  pekerjaan: 'Tukang Kayu',\n  status: 'Selamat'\n};\nreturn dataWarga.nama + ' adalah ' + dataWarga.pekerjaan;",
        successFeedback: "✨ Sempurna! Kamu berhasil membuat objek literal dengan pasangan key-value dan mengakses nilainya menggunakan dot notation (.nama dan .pekerjaan). Data warga kini aman dan terorganisir!"
    },
    { 
        id: 3, 
        bg: 'desa_rekonstruksi', 
        portrait: 'kepala_desa',
        title: "🏮 Rekonstruksi 3: Gapura Harmoni Desa", 
        topic: "Array Manipulation & Method (.join())", 
        bloomLevel: "C4 - Analisis & Sintesis (Coding dari 0)", 
        introText: "Kepala Desa: 'Pembangunan fisik rampung! Sekarang mari kita hias gapura perbatasan dengan lampion warna-warni untuk menyambut Pesta Rakyat Harmoni Desa Coding!'", 
        successText: "Kepala Desa: 'Gapura desa menyala megah dengan barisan lampion yang harmonis! Desa Coding telah bangkit seutuhnya!'", 
        bugDesc: "Buat array 'warnaLampion' berisi ['Merah', 'Kuning', 'Hijau']. Kembalikan gabungan seluruh elemennya dipisahkan strip menggunakan method .join(' - ').", 
        initialCode: "// 🏮 Buat array warnaLampion dan return hasil gabungannya menggunakan .join(' - ') di bawah ini:\n\n", 
        expectedResult: "Merah - Kuning - Hijau", 
        clue: "Tulis array:\nlet warnaLampion = ['Merah', 'Kuning', 'Hijau'];\nreturn warnaLampion.join(' - ');",
        successFeedback: "✨ Spektakuler! Kamu berhasil memanfaatkan method bawaan array .join(' - ') untuk merangkai elemen array menjadi satu string dekorasi festival yang indah!"
    }
];

// ==========================================
// 5. SCENE UTAMA VISUAL NOVEL & PETUALANGAN
// ==========================================
applyStageTests(stages, fireStages, bossStage, rebuildStages);

class MainStoryScene extends Phaser.Scene {
    constructor() { super({ key: 'MainStoryScene' }); }

    preload() {
        this.load.image('desa', 'assets/desa.jpg');
        this.load.image('hutan', 'assets/hutan.png');
        this.load.image('desa_kebakaran', 'assets/desa_kebakaran.jpg');
        this.load.image('player', 'assets/npc_desacoding.png'); // Menggunakan sprite npc_desacoding.png yang serasi
        this.load.image('penyihir_jahat', 'assets/penyihir_jahat.png');
        this.load.image('kepala_desa', 'assets/kepala_desa.png');
        this.load.image('warga_desa', 'assets/warga_desa.png');
        this.load.image('desa_rekonstruksi', 'assets/desa_rekonstruksi.jpg');
        this.load.image('alun_alun_pesta', 'assets/alun_alun_pesta.jpg');
        for (let i = 1; i <= 5; i++) { this.load.image(`rumah${i}`, `assets/rumah${i}.jpg`); }
        this.load.image('rumah_terbakar1', 'assets/rumahapi1.jpg');
        this.load.image('rumah_terbakar2', 'assets/rumahapi2.jpg');
        this.load.image('rumah_terbakar3', 'assets/rumahapi3.jpg');
        this.load.image('rumah_terbakar4', 'assets/rumahapi4.jpg');
        this.load.image('rumah_terbakar5', 'assets/rumahapi5.jpg');
        this.load.image('desa_kebakaran2', 'assets/desa_kebakaran2.jpg');
        this.load.image('hutan_malam1', 'assets/hutan_malam1.jpg');
        this.load.image('hutan_malam2', 'assets/hutan_malam2.jpg');
        this.load.image('naga1', 'assets/naga1.png');
        this.load.image('naga2', 'assets/naga2.png');
        this.load.image('naga3', 'assets/naga3.png');

        // Pose Bertarung Dinamis Karakter & Penyihir (Agar tidak kaku)
        this.load.image('player_idle', 'assets/player_idle.png');
        this.load.image('player_prep', 'assets/player_prep.png');
        this.load.image('player_magic', 'assets/player_magic.png');
        this.load.image('player_slash', 'assets/player_slash.png');
        this.load.image('player_thrust', 'assets/player_thrust.png');
        this.load.image('player_hurt', 'assets/player_hurt.png');
        this.load.image('penyihir_attack', 'assets/penyihir_attack.png');
        this.load.image('penyihir_hurt', 'assets/penyihir_hurt.png');

        this.load.audio('bgm_explore', 'assets/audio/bgm_explore.mp3');
        this.load.audio('bgm_panic', 'assets/audio/bgm_panic.mp3');
        this.load.audio('bgm_boss', 'assets/audio/bgm_boss.mp3');
        this.load.audio('sfx_typing', 'assets/audio/sfx_typing.mp3');
        this.load.audio('sfx_correct', 'assets/audio/sfx_correct.mp3');
        this.load.audio('sfx_error', 'assets/audio/sfx_error.mp3');
        this.load.audio('sfx_attack', 'assets/audio/sfx_attack.mp3');
        this.load.audio('sfx_explosion', 'assets/audio/sfx_explosion.mp3');
    }

    create() {
        const width = this.scale.width;
        const height = this.scale.height;

        this.bg = this.add.image(width / 2, height / 2, 'desa').setDisplaySize(width, height);

        // ==========================================
        // TEKSTUR PARTIKEL SECARA DINAMIS
        // ==========================================
        let gfx = this.make.graphics();
        
        // Tekstur Bara Api (Ember)
        gfx.fillStyle(0xffa500, 1);
        gfx.fillCircle(4, 4, 4);
        gfx.generateTexture('ember_particle', 8, 8);
        gfx.clear();
        
        // Tekstur Rintik Hujan (Rain)
        gfx.fillStyle(0xaaaaaa, 0.7);
        gfx.fillRect(0, 0, 2, 15);
        gfx.generateTexture('rain_particle', 2, 15);
        gfx.destroy(); 

        // Setup Emitter Bara Api Melayang
        this.emberEmitter = this.add.particles(0, 0, 'ember_particle', {
            x: { min: 0, max: width },
            y: height + 10,
            speedY: { min: -100, max: -250 }, 
            speedX: { min: -50, max: 50 },    
            lifespan: { min: 2000, max: 4000 },
            scale: { start: 0.8, end: 0 },
            alpha: { start: 1, end: 0 },
            blendMode: 'ADD', 
            frequency: 35,
            emitting: false 
        }).setDepth(5);

        // Setup Emitter Hujan
        this.rainEmitter = this.add.particles(0, 0, 'rain_particle', {
            x: { min: -200, max: width + 200 },
            y: -20,
            speedY: { min: 500, max: 700 }, 
            speedX: { min: 50, max: 100 },  
            lifespan: 1500,
            alpha: { start: 0.5, end: 0.1 },
            frequency: 8, 
            emitting: false 
        }).setDepth(5);

        // HUD Skor & Timer
        scoreTextObj = this.add.text(25, 20, 'Skor: ' + score, { 
            fontSize: '18px', fill: '#f1c40f', backgroundColor: '#111827', padding: { x: 12, y: 6 }, stroke: '#374151', strokeThickness: 2 
        }).setDepth(10);

        timerTextObj = this.add.text(width - 180, 20, 'Waktu: ' + timeElapsed + 's', { 
            fontSize: '18px', fill: '#38bdf8', backgroundColor: '#111827', padding: { x: 12, y: 6 }, stroke: '#374151', strokeThickness: 2 
        }).setDepth(10);

        this.typingSound = this.sound.add('sfx_typing', { volume: 0.15 });

        this.battlePlayer = this.add.image(width * 0.22, height - 110, 'player_prep').setOrigin(0.5, 1.0).setDepth(6).setVisible(false);
        this.battleWizard = this.add.image(width * 0.78, height - 110, 'penyihir_attack').setOrigin(0.5, 1.0).setDepth(6).setVisible(false);
        this.battleDragon = this.add.image(-200, height - 190, 'naga1').setScale(1.1).setDepth(7).setVisible(false);
        this.playerAura = this.add.circle(this.battlePlayer.x, height - 180, 80, 0xffffff, 0).setDepth(5).setVisible(false);

        this.createHealthBars();

        // UI Dialog Box
        const dialogWidth = Math.min(width * 0.9, 850);
        const dialogHeight = 110; 
        const dialogY = height - 70; 

        this.dialogContainer = this.add.container(width / 2, dialogY).setDepth(10);
        let dialogBg = this.add.rectangle(0, 0, dialogWidth, dialogHeight, 0x0f172a, 0.95).setStrokeStyle(3, 0xf1c40f); 
        this.dialogPortrait = this.add.image(-dialogWidth / 2 + 55, 0, 'player'); 
        this.setDialogPortrait('player');
        
        this.dialogText = this.add.text(-dialogWidth / 2 + 115, -40, '', { 
            fontSize: '14px', fill: '#ffffff', fontFamily: 'Segoe UI, Courier', lineSpacing: 4, wordWrap: { width: dialogWidth - 135 } 
        });

        this.dialogContainer.add([dialogBg, this.dialogPortrait, this.dialogText]);

        this.input.keyboard.removeCapture('SPACE');
        this.spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE, false);
        this.spaceKey.on('down', () => this.processDialogAdvance());

        this.lastClickTime = 0;
        this.isLevelResolved = false;

        this.input.on('pointerdown', () => {
            const now = this.time.now;
            if (now - this.lastClickTime < 250) return; 
            this.lastClickTime = now;
            this.processDialogAdvance();
        });

        this.gameState = 'PAUSED_FOR_PRETEST';
        this.canAdvance = false;

        // Kontrol Audio Lab & Reset Sesi
        const toggleSoundBtn = document.getElementById('toggle-sound-btn');
        if (toggleSoundBtn) {
            toggleSoundBtn.addEventListener('click', () => {
                isAudioMuted = !isAudioMuted;
                this.sound.mute = isAudioMuted;
                toggleSoundBtn.innerText = isAudioMuted ? "🔇 Audio: Bisu" : "🔊 Audio: Aktif";
            });
        }

        const resetSessionBtn = document.getElementById('reset-session-btn');
        if (resetSessionBtn) {
            resetSessionBtn.addEventListener('click', () => {
                if (confirm("Apakah kamu ingin menghapus sesi yang tersimpan dan mengulang permainan dari awal?")) {
                    clearGameState();
                    window.location.reload();
                }
            });
        }

        // Setup Kartu Pusaka
        const equipCards = document.querySelectorAll('.equip-card');
        if (equipCards.length > 0) {
            equipCards.forEach(card => {
                card.addEventListener('click', () => {
                    window.selectedEquipment = card.getAttribute('data-item');
                    document.getElementById('equipment-container').classList.add('hidden');
                    saveGameState('BURNT_VILLAGE_DIALOG_1');
                    this.goToBurntVillage();
                });
            });
        }

        // Cek Auto-Save State jika siswa me-refresh browser (F5) atau koneksi lab lag/terputus
        const savedState = loadGameState();
        if (savedState && savedState.isGameStarted && !savedState.isGameFinished && savedState.studentProfile && savedState.studentProfile.nama) {
            // Pulihkan data sesi
            score = savedState.score || 0;
            timeElapsed = savedState.timeElapsed || 0;
            currentLevelIndex = savedState.currentLevelIndex || 0;
            currentFireLevelIndex = savedState.currentFireLevelIndex || 0;
            currentRebuildLevelIndex = savedState.currentRebuildLevelIndex || 0;
            isPhase2 = !!savedState.isPhase2;
            isPhase3 = !!savedState.isPhase3;
            isGameStarted = true;
            studentProfile = savedState.studentProfile;
            window.selectedEquipment = savedState.selectedEquipment || "";
            window.selectedWeapon = savedState.selectedWeapon || "";

            scoreTextObj.setText('Skor: ' + score);
            timerTextObj.setText('Waktu: ' + timeElapsed + 's');

            const preModal = document.getElementById('pretest-modal-container');
            if (preModal) preModal.classList.add('hidden');
            this.dialogContainer.setVisible(true);

            if (isPhase3) {
                this.bg.setTexture('desa_rekonstruksi');
                this.updateWeather('desa_rekonstruksi');
                this.changeBGM('bgm_explore');
            } else if (isPhase2) {
                this.bg.setTexture('desa_kebakaran');
                this.updateWeather('desa_kebakaran');
                this.changeBGM('bgm_panic');
            } else {
                this.bg.setTexture('desa');
                this.updateWeather('desa');
                this.changeBGM('bgm_explore');
            }

            // Tampilkan notifikasi pemulihan sesi
            const toast = this.add.text(width / 2, 25, `💾 Sesi Belajar Dipulihkan: ${studentProfile.nama} (${studentProfile.kelas}) - Melanjutkan Game`, {
                fontSize: '13px', fill: '#4ade80', backgroundColor: '#0f172a', padding: { x: 14, y: 6 }, stroke: '#22c55e', strokeThickness: 1
            }).setOrigin(0.5).setDepth(100);
            this.tweens.add({ targets: toast, alpha: 0, delay: 3500, duration: 800, onComplete: () => toast.destroy() });

            this.showInteractiveMap();
        } else {
            // Jalankan Asesmen Pre-Test
            renderPreTest();
        }
    }

    // ==========================================
    // SISTEM PENGATUR CUACA / EFEK PARTIKEL (DIPERBAIKI)
    // ==========================================
    updateWeather(bgKey) {
        if (!this.emberEmitter || !this.rainEmitter) return;

        // JIKA 'desa_kebakaran2' (Api Padam) -> Matikan Total Bara Api!
        if (bgKey === 'desa_kebakaran2') {
            this.emberEmitter.stop();
            this.rainEmitter.stop();
            if (typeof this.emberEmitter.killAll === 'function') {
                this.emberEmitter.killAll();
            }
        } 
        // Jika sedang kebakaran aktif
        else if (bgKey === 'desa_kebakaran' || bgKey.includes('terbakar')) {
            this.emberEmitter.start();
            this.rainEmitter.stop();
        } 
        // Jika di Hutan Malam -> Hujan
        else if (bgKey.includes('hutan_malam')) {
            this.rainEmitter.start();
            this.emberEmitter.stop();
            if (typeof this.emberEmitter.killAll === 'function') {
                this.emberEmitter.killAll();
            }
        } 
        // Selain itu (Desa Normal) -> Matikan Semua
        else {
            this.emberEmitter.stop();
            this.rainEmitter.stop();
            if (typeof this.emberEmitter.killAll === 'function') {
                this.emberEmitter.killAll();
            }
        }
    }

    startAfterPreTest() {
        isGameStarted = true;
        this.gameState = 'INTRO_STORY';
        this.changeBGM('bgm_explore');
        this.startStoryIntro();
    }

    changeBGM(key, volume = 0.9) {
        if (currentBgmInstance) currentBgmInstance.stop();
        try {
            currentBgmInstance = this.sound.add(key, { loop: true, volume: volume });
            currentBgmInstance.play();
        } catch (e) { console.warn("Audio error:", e); }
    }

    playSFX(key, volume = 0.6) {
        try { this.sound.play(key, { volume: volume }); } catch (e) { console.warn("SFX error:", e); }
    }

    createHealthBars() {
        const w = this.scale.width;
        this.hpContainer = this.add.container(0, 55).setDepth(9).setVisible(false);

        let pBg = this.add.rectangle(120, 40, 220, 22, 0x1f2937).setOrigin(0, 0.5).setStrokeStyle(2, 0x475569);
        this.playerHpBar = this.add.rectangle(120, 40, 220, 22, 0x2ecc71).setOrigin(0, 0.5);
        this.playerHpLabel = this.add.text(120, 18, 'PAHLAWAN: 100 HP', { fontSize: '13px', fill: '#2ecc71', fontWeight: 'bold' });

        let wBg = this.add.rectangle(w - 340, 40, 220, 22, 0x1f2937).setOrigin(0, 0.5).setStrokeStyle(2, 0x475569);
        this.wizardHpBar = this.add.rectangle(w - 340, 40, 220, 22, 0xe74c3c).setOrigin(0, 0.5);
        this.wizardHpLabel = this.add.text(w - 340, 18, 'PENYIHIR JAHAT: 100 HP', { fontSize: '13px', fill: '#e74c3c', fontWeight: 'bold' });

        this.hpContainer.add([pBg, this.playerHpBar, this.playerHpLabel, wBg, this.wizardHpBar, this.wizardHpLabel]);
    }

    updateHpBars(pPercent, pVal, wPercent, wVal) {
        this.tweens.add({ targets: this.playerHpBar, width: Math.max(0, 220 * (pPercent / 100)), duration: 400 });
        this.playerHpLabel.setText(`PAHLAWAN: ${pVal} HP`);
        if (pPercent < 30) this.playerHpBar.setFillStyle(0xe74c3c);

        this.tweens.add({ targets: this.wizardHpBar, width: Math.max(0, 220 * (wPercent / 100)), duration: 400 });
        this.wizardHpLabel.setText(`PENYIHIR JAHAT: ${wVal} HP`);
    }

    setDialogPortrait(textureKey) {
        if (!this.dialogPortrait || !textureKey) return;
        this.dialogPortrait.setTexture(textureKey);
        this.dialogPortrait.setScale(1);

        // Skala proporsional murni (Mencegah distorsi / gambar gepeng)
        const maxW = 76;
        const maxH = 92;
        const origW = this.dialogPortrait.width;
        const origH = this.dialogPortrait.height;

        if (origW > 0 && origH > 0) {
            const scale = Math.min(maxW / origW, maxH / origH);
            this.dialogPortrait.setScale(scale);
        }
    }

    // ==========================================
    // SISTEM POSE BERTARUNG DINAMIS & GERAKAN KARAKTER
    // ==========================================
    setPlayerPose(poseKey) {
        if (!this.battlePlayer) return;
        this.battlePlayer.setTexture(poseKey);
        const groundY = this.scale.height - 110;
        this.battlePlayer.setOrigin(0.5, 1.0);
        this.battlePlayer.y = groundY;

        const origW = this.battlePlayer.width;
        const origH = this.battlePlayer.height;
        let targetH = 145;
        if (poseKey === 'player_thrust') targetH = 135;
        else if (poseKey === 'player_hurt') targetH = 140;
        else if (poseKey === 'player_prep') targetH = 142;

        if (origH > 0) {
            const scale = targetH / origH;
            this.battlePlayer.setDisplaySize(origW * scale, targetH);
        }
    }

    setWizardPose(poseKey) {
        if (!this.battleWizard) return;
        this.battleWizard.setTexture(poseKey);
        const groundY = this.scale.height - 110;
        this.battleWizard.setOrigin(0.5, 1.0);
        this.battleWizard.y = groundY;

        const origW = this.battleWizard.width;
        const origH = this.battleWizard.height;
        let targetH = 175;
        if (poseKey === 'penyihir_hurt') targetH = 170;

        if (origH > 0) {
            const scale = targetH / origH;
            this.battleWizard.setDisplaySize(origW * scale, targetH);
        }
    }

    startBattleIdleTweens() {
        this.stopBattleIdleTweens();

        const pBaseY = this.scale.height - 110;
        const wBaseY = this.scale.height - 110;

        // Gerakan bernafas / bersiap halus untuk player (agar tidak kaku)
        this.playerIdleTween = this.tweens.add({
            targets: this.battlePlayer,
            y: pBaseY - 4,
            duration: 850,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut'
        });

        // Gerakan melayang aura sihir jahat untuk penyihir
        this.wizardIdleTween = this.tweens.add({
            targets: this.battleWizard,
            y: wBaseY - 8,
            duration: 1100,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut'
        });
    }

    stopBattleIdleTweens() {
        if (this.playerIdleTween) {
            this.playerIdleTween.stop();
            this.playerIdleTween = null;
            if (this.battlePlayer) this.battlePlayer.y = this.scale.height - 110;
        }
        if (this.wizardIdleTween) {
            this.wizardIdleTween.stop();
            this.wizardIdleTween = null;
            if (this.battleWizard) this.battleWizard.y = this.scale.height - 110;
        }
    }

    changeSceneWithFade(newBgKey, portraitKey, dialogText, prompt) {
        this.canAdvance = false; 
        let fadeOverlay = this.add.rectangle(this.scale.width / 2, this.scale.height / 2, this.scale.width, this.scale.height, 0x000000).setDepth(4).setAlpha(0);

        this.tweens.add({
            targets: fadeOverlay, alpha: 1, duration: 400, 
            onComplete: () => {
                this.bg.setTexture(newBgKey);
                if (portraitKey !== "") this.setDialogPortrait(portraitKey);
                this.updateWeather(newBgKey);

                this.tweens.add({
                    targets: fadeOverlay, alpha: 0, duration: 400,
                    onComplete: () => {
                        fadeOverlay.destroy(); 
                        if (dialogText !== "") {
                            this.fullText = dialogText;
                            this.promptText = prompt;
                            this.startTyping(this.fullText);
                        }
                    }
                });
            }
        });
    }

    showInteractiveMap() {
        this.gameState = 'VILLAGE_MAP';
        this.dialogContainer.setVisible(false); 

        let bgKey = isPhase3 ? 'desa_rekonstruksi' : (isPhase2 ? 'desa_kebakaran' : 'desa');
        this.changeSceneWithFade(bgKey, '', "", "");
        
        this.time.delayedCall(900, () => {
            let instructionText = "📍 KLIK RUMAH WARGA UNTUK MEMPERBAIKI SEGEL! 📍";
            let instructionColor = "#f1c40f";
            let markerColor = 0xf1c40f;
            let iconEmoji = '📜';

            if (isPhase3) {
                instructionText = "🔨 KLIK PROYEK REKONSTRUKSI UNTUK MEMBANGUN DESA! 🔨";
                instructionColor = "#38bdf8";
                markerColor = 0x38bdf8;
                iconEmoji = '🏗️';
            } else if (isPhase2) {
                instructionText = "🔥 KLIK RUMAH BERIKUTNYA UNTUK MEMADAMKAN API! 🔥";
                instructionColor = "#ff6b6b";
                markerColor = 0xe74c3c;
                iconEmoji = '🔥';
            }

            this.mapInstruction = this.add.text(this.scale.width / 2, 70, 
                instructionText, 
                { fontSize: '18px', fill: instructionColor, backgroundColor: '#0f172a', padding: {x: 16, y: 8}, stroke: '#3b82f6', strokeThickness: 2 }
            ).setOrigin(0.5).setDepth(15);

            let currentIndex = isPhase3 ? currentRebuildLevelIndex : (isPhase2 ? currentFireLevelIndex : currentLevelIndex);
            const housePositions = [
                { x: 0.12, y: 0.55 }, { x: 0.26, y: 0.48 }, { x: 0.42, y: 0.38 }, { x: 0.88, y: 0.23 }, { x: 0.82, y: 0.65 }  
            ];
            const rebuildPositions = [
                { x: 0.22, y: 0.52 }, // R1: Pabrik Material (Area Kiri)
                { x: 0.50, y: 0.45 }, // R2: Balai Administrasi Warga (Area Tengah)
                { x: 0.78, y: 0.58 }  // R3: Gapura Harmoni (Area Kanan)
            ];

            let pos = isPhase3 ? rebuildPositions[currentIndex] : housePositions[currentIndex];
            let markerX = this.scale.width * pos.x;
            let markerY = this.scale.height * pos.y;

            this.mapMarker = this.add.circle(markerX, markerY, 22, markerColor, 0.85).setDepth(15).setStrokeStyle(2, 0xffffff).setInteractive({ useHandCursor: true });
            this.mapIcon = this.add.text(markerX, markerY, iconEmoji, { fontSize: '18px' }).setOrigin(0.5).setDepth(16);

            this.tweens.add({ targets: [this.mapMarker, this.mapIcon], scale: 1.2, yoyo: true, repeat: -1, duration: 600 });

            this.mapMarker.on('pointerdown', () => {
                this.playSFX('sfx_correct');
                this.mapInstruction.destroy();
                this.mapMarker.destroy();
                this.mapIcon.destroy();
                
                this.dialogContainer.setVisible(true);
                this.gameState = 'LEVEL_INTRO';
                this.loadLevelIntro();
            });
        });
    }

    startStoryIntro() {
        this.bg.setTexture('desa');
        this.updateWeather('desa');
        this.setDialogPortrait('player');
        this.fullText = `Penyihir Desa: 'Salam, ${studentProfile.nama}! Desa Coding ini dibangun di atas fondasi aturan bahasa pemrograman JavaScript.\nPenyihir jahat merusak berkas mantra desa dan mengunci 5 Segel Kuno dengan bug logika!\nMari terapkan pemahaman kodingmu untuk memperbaiki segel Tipe Data, Variabel, Percabangan, dan Array!'`;
        this.promptText = "\n\n>> Klik layar atau tekan [ SPASI ] untuk menjelajah <<";
        this.startTyping(this.fullText);
    }

    loadLevelIntro() {
        let currentStage = isPhase3 ? rebuildStages[currentRebuildLevelIndex] : (isPhase2 ? fireStages[currentFireLevelIndex] : stages[currentLevelIndex]);
        let portrait = isPhase3 ? (currentStage.portrait || 'kepala_desa') : 'player';
        this.changeSceneWithFade(currentStage.bg, portrait, currentStage.introText, "\n\n>> Klik layar untuk membuka Editor Mantra <<");
    }

    loadLevelSuccess() {
        let currentStage = isPhase3 ? rebuildStages[currentRebuildLevelIndex] : (isPhase2 ? fireStages[currentFireLevelIndex] : stages[currentLevelIndex]);
        let portrait = isPhase3 ? (currentStage.portrait || 'kepala_desa') : 'player';
        this.setDialogPortrait(portrait);
        this.fullText = currentStage.successText;
        this.promptText = "\n\n>> Klik layar untuk berlanjut <<";
        this.startTyping(this.fullText);
    }

    goToForestDialog() {
        this.bg.setTexture('desa');
        this.updateWeather('desa');
        this.setDialogPortrait('player');
        this.fullText = "Penyihir Desa: 'Luar biasa! Seluruh 5 segel dasar pemrograman web (Tipe Data, Variabel, Logika Percabangan, dan Array) berhasil dipulihkan!\nSekarang, ikutilah aku ke Hutan Terlarang untuk mengambil Pusaka Kuno sebagai fasilitas strategi belajarmu!'";
        this.promptText = "\n\n>> Klik layar untuk menuju Hutan Terlarang <<";
        this.startTyping(this.fullText);
    }

    goToForestScene() {
        this.changeSceneWithFade('hutan', 'player', "Penyihir Desa: 'Di dalam Hutan ini tersimpan tiga pusaka peninggalan leluhur.\nPilihlah salah satu pusaka yang sesuai dengan gaya belajar dan strategimu!'", "\n\n>> Klik layar untuk memilih Pusaka <<");
    }

    openEquipmentModal() { document.getElementById('equipment-container').classList.remove('hidden'); }

    goToBurntVillage() {
        this.changeBGM('bgm_panic', 0.5);
        this.gameState = 'BURNT_VILLAGE_DIALOG_1';
        this.changeSceneWithFade('desa_kebakaran', 'player', `Penyihir Desa: 'TIDAK! Apa yang terjadi dengan Desa Coding?!'\n[ Kamu memperoleh ${window.selectedEquipment} ] namun api sihir hitam melahap seluruh desa!`, "\n\n>> Klik layar untuk menyelidiki <<");
    }

    evilWizardDialog() {
        this.gameState = 'EVIL_WIZARD_DIALOG';
        this.bg.setTexture('desa_kebakaran');
        this.updateWeather('desa_kebakaran');
        this.setDialogPortrait('penyihir_jahat');
        this.fullText = "Penyihir Jahat: 'Bwahahaha! Kalian terlambat! Selagi kalian di hutan, aku telah merusak variabel lingkungan dan membakar habis Desa Coding dengan virus sintaks hitam!'";
        this.promptText = "\n\n>> Klik layar untuk membalas <<";
        this.startTyping(this.fullText);
    }

    playerCounterAttackDialog() {
        this.gameState = 'PLAYER_COUNTER_ATTACK';
        this.bg.setTexture('desa_kebakaran');
        this.updateWeather('desa_kebakaran');
        this.setDialogPortrait('player');
        this.fullText = `Pemain: 'Aku tidak akan menyerah! Sebagai programmer muda Rekayasa Perangkat Lunak, aku akan menetralkan kobaran api ini dengan logika JavaScript yang bersih dan efisien!'`;
        this.promptText = "\n\n>> Klik layar untuk memulai Fase Pemadaman <<";
        this.startTyping(this.fullText);
    }

    villageSavedDialog() {
        this.gameState = 'WIZARD_DISAPPOINTED';
        this.bg.setTexture('desa_kebakaran2');
        this.updateWeather('desa_kebakaran2');
        this.setDialogPortrait('penyihir_jahat');
        this.fullText = "Penyihir Jahat: 'S-sialan! Bagaimana mungkin re-assign variabel, string concatenation, negasi boolean, dan properti .length milikmu sanggup memadamkan api sihirku begitu cepat?!'";
        this.promptText = "\n\n>> Klik layar untuk mengejar <<";
        this.startTyping(this.fullText);
    }

    wizardFleeDialog() {
        this.gameState = 'PLAYER_CHASE_DIALOG';
        this.bg.setTexture('desa_kebakaran2');
        this.updateWeather('desa_kebakaran2');
        this.setDialogPortrait('penyihir_jahat');
        this.fullText = "Penyihir Jahat: 'Ini belum berakhir! Jika kau berani, hadapi aku di Hutan Malam Terdalam!'\n*Penyihir jahat melesat kabur ke kegelapan*";
        this.promptText = "\n\n>> Klik layar untuk menyusul <<";
        this.startTyping(this.fullText);
    }

    playerChaseDialog() {
        this.gameState = 'FOREST_NIGHT_DIALOG_1';
        this.bg.setTexture('hutan_malam1');
        this.updateWeather('hutan_malam1');
        this.setDialogPortrait('player');
        this.fullText = "Pemain: 'Hawa di hutan ini sangat pekat... Di mana Penyihir Jahat itu bersembunyi?'";
        this.promptText = "\n\n>> Klik layar untuk memeriksa semak-semak <<";
        this.startTyping(this.fullText);
    }

    forestNightDialog2() {
        this.gameState = 'WEAPON_SELECTION';
        this.bg.setTexture('hutan_malam1');
        this.updateWeather('hutan_malam1');
        this.setDialogPortrait('player');
        this.fullText = "Pemain: 'Tunggu! Ada sebuah peti harta karun kuno. Di dalamnya ada 3 jenis senjata tempur berbasis logika algoritma!'";
        this.promptText = "\n\n>> Klik layar untuk memilih Senjata <<";
        this.startTyping(this.fullText);
    }

    openWeaponSelectionDOM() {
        const weaponContainer = document.createElement('div');
        weaponContainer.id = "weapon-selection-container";
        weaponContainer.innerHTML = `
            <h2 style="color:#f1c40f; margin-bottom:15px;">⚔️ Pilih Senjata Tempur Logika</h2>
            <div style="display:flex; gap:15px; flex-wrap:wrap; justify-content:center;">
                <div class="equip-card" data-weapon="Tongkat Sihir" style="width:160px; flex-direction:column; text-align:center;">
                    <div style="font-size:32px;">🪄</div>
                    <h3 style="color:#f1c40f; margin:6px 0;">Tongkat Sihir</h3>
                    <p style="font-size:12px; color:#cbd5e1;">Ledakan Sihir Listrik Arcane</p>
                </div>
                <div class="equip-card" data-weapon="Pedang + Perisai" style="width:160px; flex-direction:column; text-align:center;">
                    <div style="font-size:32px;">⚔️</div>
                    <h3 style="color:#f1c40f; margin:6px 0;">Pedang + Perisai</h3>
                    <p style="font-size:12px; color:#cbd5e1;">Tebasan Silang Emas & Pertahanan</p>
                </div>
                <div class="equip-card" data-weapon="Tombak" style="width:160px; flex-direction:column; text-align:center;">
                    <div style="font-size:32px;">🔱</div>
                    <h3 style="color:#f1c40f; margin:6px 0;">Tombak</h3>
                    <p style="font-size:12px; color:#cbd5e1;">Tusukan Angin Kilat Bertubi-tubi</p>
                </div>
            </div>
        `;
        document.body.appendChild(weaponContainer);

        weaponContainer.querySelectorAll('.equip-card').forEach(c => {
            c.onclick = () => {
                this.playSFX('sfx_correct');
                window.selectedWeapon = c.getAttribute('data-weapon');
                saveGameState('GOTO_DEEPER_FOREST');
                document.body.removeChild(weaponContainer);
                this.afterWeaponSelectedDialog();
            };
        });
    }

    afterWeaponSelectedDialog() {
        this.gameState = 'GOTO_DEEPER_FOREST';
        this.bg.setTexture('hutan_malam1');
        this.updateWeather('hutan_malam1');
        this.setDialogPortrait('player');
        this.fullText = `Pemain: 'Bagus! Aku telah mempersenjatai diri dengan [ ${window.selectedWeapon} ]. Saatnya menuntaskan pertarungan di Hutan Terdalam!'`;
        this.promptText = "\n\n>> Klik layar untuk menerobos ke Sarang Penyihir <<";
        this.startTyping(this.fullText);
    }

    startBattleScene() {
        this.changeBGM('bgm_boss', 0.6);
        this.gameState = 'DUEL_SCENE_WIZARD';
        this.bg.setTexture('hutan_malam2');
        this.updateWeather('hutan_malam2');

        const playerStartX = this.scale.width * 0.22;
        const wizardStartX = this.scale.width * 0.78;

        this.battlePlayer.setX(playerStartX).setVisible(true);
        this.battleWizard.setX(wizardStartX).setVisible(true);
        this.playerAura.setX(playerStartX).setVisible(false);

        this.setPlayerPose('player_prep');
        this.setWizardPose('penyihir_attack');
        this.startBattleIdleTweens();

        this.hpContainer.setVisible(true);
        this.updateHpBars(100, 100, 100, 100);

        this.setDialogPortrait('player_prep');
        this.fullText = `Pemain: 'Akhirnya aku menemukanmu! Rasakan kekuatan dari [ ${window.selectedWeapon} ] milikku ini!'`;
        this.promptText = "\n\n>> Klik layar untuk Menyerang! <<";
        this.startTyping(this.fullText);
    }

    playPlayerAttackAnimation() {
        this.canAdvance = false;
        this.stopBattleIdleTweens();

        const playerStartX = this.scale.width * 0.22;
        const wizardX = this.battleWizard.x;
        const wizardY = this.scale.height - 110;

        // 1. TONGKAT SIHIR: ARCANE LIGHTNING BLAST
        if (window.selectedWeapon === "Tongkat Sihir") {
            this.setPlayerPose('player_magic');
            this.playSFX('sfx_attack');
            
            let magicAura = this.add.circle(this.battlePlayer.x + 35, this.scale.height - 165, 30, 0x00f0ff, 0.4).setDepth(8);
            let magicCore = this.add.circle(this.battlePlayer.x + 35, this.scale.height - 165, 16, 0xffffff, 1).setDepth(9);

            this.tweens.add({
                targets: [magicAura, magicCore],
                x: wizardX - 25,
                duration: 420,
                ease: 'Power2',
                onComplete: () => {
                    magicAura.destroy();
                    magicCore.destroy();

                    this.setWizardPose('penyihir_hurt');

                    let shockwave = this.add.circle(wizardX, wizardY - 80, 15, 0x00f0ff, 0.8).setDepth(8);
                    this.tweens.add({
                        targets: shockwave,
                        scale: 4.5,
                        alpha: 0,
                        duration: 350,
                        onComplete: () => shockwave.destroy()
                    });

                    this.tweens.add({
                        targets: this.battleWizard,
                        x: wizardX + 15,
                        duration: 60,
                        yoyo: true,
                        repeat: 4
                    });

                    this.playSFX('sfx_explosion', 0.8);
                    this.cameras.main.flash(180, 0, 220, 255);
                    this.cameras.main.shake(250, 0.02);
                    this.showDamageText(wizardX, wizardY - 140, "-30 HP (ARCANE BLAST⚡)", "#00f0ff");
                    this.updateHpBars(100, 100, 70, 70);

                    this.time.delayedCall(700, () => {
                        this.setPlayerPose('player_idle');
                        this.setWizardPose('penyihir_attack');
                        this.startBattleIdleTweens();
                        this.duelSceneWizardGloats();
                    });
                }
            });
        } 
        // 2. PEDANG + PERISAI: GOLDEN CROSS SLASH
        else if (window.selectedWeapon === "Pedang + Perisai") {
            this.setPlayerPose('player_slash');
            this.playSFX('sfx_attack');

            this.tweens.add({
                targets: [this.battlePlayer, this.playerAura],
                x: wizardX - 85,
                duration: 250,
                ease: 'Power2',
                onComplete: () => {
                    let slash1 = this.add.rectangle(wizardX, wizardY - 80, 12, 120, 0xf1c40f).setDepth(8).setRotation(0.6);
                    this.tweens.add({ targets: slash1, scaleX: 3.5, alpha: 0, duration: 200, onComplete: () => slash1.destroy() });

                    this.time.delayedCall(120, () => {
                        this.playSFX('sfx_attack');
                        this.setWizardPose('penyihir_hurt');

                        this.tweens.add({
                            targets: this.battleWizard,
                            x: wizardX + 12,
                            duration: 50,
                            yoyo: true,
                            repeat: 3
                        });

                        let slash2 = this.add.rectangle(wizardX, wizardY - 80, 12, 120, 0xffe066).setDepth(8).setRotation(-0.6);
                        this.tweens.add({ targets: slash2, scaleX: 3.5, alpha: 0, duration: 200, onComplete: () => slash2.destroy() });
                        
                        this.cameras.main.shake(250, 0.02);
                        this.showDamageText(wizardX, wizardY - 140, "-30 HP (CROSS SLASH⚔️)", "#f1c40f");
                        this.updateHpBars(100, 100, 70, 70);
                    });

                    this.time.delayedCall(450, () => {
                        this.tweens.add({
                            targets: [this.battlePlayer, this.playerAura],
                            x: playerStartX,
                            duration: 300,
                            ease: 'Power2',
                            onComplete: () => {
                                this.setPlayerPose('player_idle');
                                this.setWizardPose('penyihir_attack');
                                this.startBattleIdleTweens();
                                this.duelSceneWizardGloats();
                            }
                        });
                    });
                }
            });
        } 
        // 3. TOMBAK: TRIPLE SONIC THRUST
        else {
            this.setPlayerPose('player_thrust');
            this.playSFX('sfx_attack');

            this.tweens.add({
                targets: [this.battlePlayer, this.playerAura],
                x: wizardX - 95,
                duration: 180,
                ease: 'Power3',
                onComplete: () => {
                    let thrustCount = 0;
                    let thrustTimer = this.time.addEvent({
                        delay: 90,
                        repeat: 2,
                        callback: () => {
                            thrustCount++;
                            this.playSFX('sfx_attack', 0.5);
                            this.cameras.main.shake(120, 0.012);
                            this.setWizardPose('penyihir_hurt');

                            let spearBeam = this.add.rectangle(wizardX - 15, wizardY - 90 + (thrustCount * 15), 100, 8, 0x2ecc71).setDepth(8);
                            this.tweens.add({
                                targets: spearBeam,
                                alpha: 0,
                                scaleX: 1.8,
                                duration: 150,
                                onComplete: () => spearBeam.destroy()
                            });

                            if (thrustCount === 3) {
                                this.tweens.add({
                                    targets: this.battleWizard,
                                    x: wizardX + 18,
                                    duration: 60,
                                    yoyo: true,
                                    repeat: 3
                                });

                                this.showDamageText(wizardX, wizardY - 140, "-30 HP (TRIPLE THRUST🔱)", "#2ecc71");
                                this.updateHpBars(100, 100, 70, 70);

                                this.time.delayedCall(250, () => {
                                    this.tweens.add({
                                        targets: [this.battlePlayer, this.playerAura],
                                        x: playerStartX,
                                        duration: 250,
                                        ease: 'Power2',
                                        onComplete: () => {
                                            this.setPlayerPose('player_idle');
                                            this.setWizardPose('penyihir_attack');
                                            this.startBattleIdleTweens();
                                            this.duelSceneWizardGloats();
                                        }
                                    });
                                });
                            }
                        }
                    });
                }
            });
        }
    }

    duelSceneWizardGloats() {
        this.gameState = 'DUEL_SCENE_PLAYER_LOSING';
        this.stopBattleIdleTweens();
        this.setWizardPose('penyihir_attack');
        this.setPlayerPose('player_idle');
        this.setDialogPortrait('penyihir_attack');
        this.fullText = "Penyihir Jahat: 'BWAHAHAHA! Serangan itu tidak ada apa-apanya! Rasakan Gelombang Kegelapan Tanpa Batas!'";
        this.promptText = "\n\n>> Klik layar untuk bertahan <<";
        this.startTyping(this.fullText);
    }

    playWizardAttackAnimation() {
        this.canAdvance = false;
        this.stopBattleIdleTweens();
        this.setWizardPose('penyihir_attack');
        this.playSFX('sfx_attack');

        const playerStartX = this.scale.width * 0.22;
        let darkSpell = this.add.circle(this.battleWizard.x - 30, this.scale.height - 180, 35, 0x9b59b6).setDepth(8);
        this.tweens.add({
            targets: darkSpell, x: this.battlePlayer.x + 30, duration: 500,
            onComplete: () => {
                darkSpell.destroy();
                this.playSFX('sfx_explosion');
                this.cameras.main.shake(400, 0.025);

                // Player terkena serangan telak dan terpental
                this.setPlayerPose('player_hurt');
                this.battlePlayer.setTint(0xff6666);
                this.time.delayedCall(450, () => {
                    if (this.battlePlayer) this.battlePlayer.clearTint();
                });

                this.tweens.add({
                    targets: [this.battlePlayer, this.playerAura],
                    x: playerStartX - 35,
                    duration: 250,
                    ease: 'Power2'
                });

                this.showDamageText(this.battlePlayer.x, this.scale.height - 210, "-80 HP", "#e74c3c");
                this.updateHpBars(20, 20, 70, 70);
                this.duelScenePlayerLosing();
            }
        });
    }

    duelScenePlayerLosing() {
        this.gameState = 'DUEL_SCENE_PLOT_TWIST';
        this.setDialogPortrait('player_hurt');
        this.fullText = "Pemain: 'Ugh! S-sihirnya terlalu kuat... Darahku sekarat... Apakah petualanganku terhenti di sini?'";
        this.promptText = "\n\n>> Klik layar untuk lanjut <<";
        this.startTyping(this.fullText);
    }

    duelScenePlotTwist() {
        this.gameState = 'DUEL_SCENE_DRAGON_APPEARS';
        this.setPlayerPose('player_prep');

        const playerStartX = this.scale.width * 0.22;
        this.tweens.add({
            targets: [this.battlePlayer, this.playerAura],
            x: playerStartX,
            duration: 350,
            ease: 'Power2'
        });

        this.playerAura.setX(playerStartX).setVisible(true).setAlpha(0.8);
        this.tweens.add({
            targets: this.playerAura,
            scale: 1.3,
            alpha: 0.3,
            yoyo: true,
            repeat: 3,
            duration: 300
        });

        this.setDialogPortrait('player_prep');
        this.fullText = `[ KEAJAIBAN METAKOGNITIF ]\nPusaka [ ${window.selectedEquipment} ] merespons tekad belajarmu dan memancarkan Cahaya Legendaris!`;
        this.promptText = "\n\n>> Klik layar untuk memanggil Pelindung Kuno <<";
        this.startTyping(this.fullText);
    }

    showDragonAppears() {
        this.gameState = 'DUEL_SCENE_DRAGON_MOVING';
        this.canAdvance = false; 
        
        this.setWizardPose('penyihir_hurt'); // Penyihir terkejut saat naga muncul
        this.battleDragon.setX(-200); 
        this.battleDragon.setVisible(true);

        this.tweens.add({
            targets: this.battleDragon, x: this.battlePlayer.x + 100, duration: 2200, ease: 'Power2',     
            onComplete: () => { this.showDragonAndWizardShock(); }
        });
    }

    showDragonAndWizardShock() {
        this.gameState = 'DUEL_SCENE_DRAGON_FLIES';
        this.setWizardPose('penyihir_attack');
        this.setDialogPortrait('penyihir_attack');
        this.fullText = "Penyihir Jahat: 'A-apa?! Naga Penjaga Logika Kuno telah bangkit?! Jangan senang dulu, perisai kegelapanku 3 lapis tak tertembus!'";
        this.promptText = "\n\n>> Klik layar untuk merapalkan Mantra Pemungkas <<";
        this.startTyping(this.fullText);
    }

    dragonFliesAndWizardDespair() {
        this.gameState = 'BOSS_CODING_CHALLENGE';
        this.battleDragon.setTexture('naga2'); 
        this.tweens.add({ targets: this.battleDragon, y: this.scale.height - 350, duration: 600, ease: 'Sine.easeInOut' });
        
        this.setPlayerPose('player_prep');
        this.setDialogPortrait('player_prep');
        this.fullText = "Naga Penjaga: 'Pahlawan, perisai kegelapan penyihir memiliki 3 lapis! Susunlah algoritma perulangan (for loop) tepat 3 kali agar semburanku berdaya 3000 energi untuk meruntuhkan seluruh perisainya!'";
        this.promptText = "\n\n>> Klik layar untuk membuka Asesmen Akhir Koding <<";
        this.startTyping(this.fullText);
    }

    openBossCodeEditor() {
        this.isLevelResolved = false;
        if (this.dialogContainer) this.dialogContainer.setVisible(false);

        const editorContainer = document.getElementById('editor-container');
        if (editorContainer) {
            editorContainer.classList.remove('hidden');

            levelEnter(bossStage.key);
            document.getElementById('topic-badge').innerText = `Topik: ${bossStage.topic}`;
            document.getElementById('bloom-badge').innerText = `Tingkat: ${bossStage.bloomLevel}`;
            document.getElementById('problem-title').innerText = bossStage.title;
            document.getElementById('problem-desc').innerText = bossStage.bugDesc;

            const outputDiv = document.getElementById('console-output');
            outputDiv.innerText = "Konsol Sihir Tempur: Siap menerima kompilasi algoritma pamungkas...";
            outputDiv.style.color = "#38bdf8";

            if (!codeEditorInstance) {
                // @ts-ignore
                codeEditorInstance = CodeMirror.fromTextArea(document.getElementById('code-input'), {
                    mode: "javascript",
                    theme: "dracula",
                    lineNumbers: true,
                    autoCloseBrackets: true,
                });
            }
            codeEditorInstance.setValue(bossStage.initialCode);
            setTimeout(() => codeEditorInstance.refresh(), 100);

            // Setup Tombol Reset
            document.getElementById('reset-code-btn').onclick = () => {
                codeEditorInstance.setValue(bossStage.initialCode);
                outputDiv.innerText = "🔄 Template kode telah di-reset ke kondisi awal.";
                outputDiv.style.color = "#cbd5e1";
            };

            // Setup Tombol Run
            const runBtn = document.getElementById('run-btn');
            runBtn.replaceWith(runBtn.cloneNode(true));
            const newRunBtn = document.getElementById('run-btn');
            newRunBtn.style.opacity = "1";
            newRunBtn.style.pointerEvents = "auto";
            newRunBtn.removeAttribute("disabled");
            newRunBtn.addEventListener('click', () => { this.executeBossCode(); });

            this.bindHintButton(bossStage, outputDiv);
        }
    }

    async executeBossCode() {
        if (this.isLevelResolved || this.isChecking) return;
        this.isChecking = true;
        const outputDiv = document.getElementById('console-output');
        outputDiv.style.color = "#38bdf8";
        outputDiv.innerText = "⏳ Mengompilasi algoritma pamungkas...";

        const f = await evaluateStage(bossStage, codeEditorInstance.getValue());
        this.isChecking = false;
        levelEvent(bossStage.key, f.pass ? 'pass' : f.kind);

        if (f.pass) {
            this.isLevelResolved = true;
            levelSolved(bossStage.key);
            outputDiv.style.color = "#2ecc71";
            outputDiv.innerHTML = `
                <div style="font-weight:bold; margin-bottom:5px; font-size:1rem;">🔥 MANTRA PAMUNGKAS SEMPURNA! Energi Semburan: 3000⚡</div>
                <div style="font-size:0.86rem; color:#f1f5f9; line-height:1.45; border-top:1px solid #334155; padding-top:6px;">${bossStage.successFeedback}</div>
            `;
            this.playSFX('sfx_correct');
            saveGameState('DUEL_SCENE_DRAGON_ATTACKS');
            setTimeout(() => {
                document.getElementById('editor-container').classList.add('hidden');
                if (this.dialogContainer) this.dialogContainer.setVisible(true);
                this.playDragonAttackAnimation();
            }, 2200);
        } else {
            this.playSFX('sfx_error');
            outputDiv.style.color = "#e74c3c";
            outputDiv.innerText = formatFailure(f);
        }
    }

    playDragonAttackAnimation() {
        this.canAdvance = false;
        this.stopBattleIdleTweens();
        this.battleDragon.setTexture('naga3'); 
        this.cameras.main.shake(2000, 0.04);
        this.cameras.main.flash(800, 255, 100, 0);

        this.playSFX('sfx_explosion', 1.0);

        let fullScreenFire = this.add.rectangle(this.scale.width / 2, this.scale.height / 2, this.scale.width, this.scale.height, 0xff3300).setDepth(8).setAlpha(0);
        
        this.tweens.add({
            targets: fullScreenFire, alpha: 0.85, duration: 180, yoyo: true, repeat: 5,
            onComplete: () => {
                fullScreenFire.destroy();
                this.setWizardPose('penyihir_hurt');
                this.showDamageText(this.battleWizard.x, this.scale.height - 210, "-9999 HP (INFERNO BURST)", "#ff4d4d");
                this.updateHpBars(20, 20, 0, 0);
                
                this.tweens.add({
                    targets: this.battleWizard, alpha: 0, scaleX: 0, scaleY: 0, duration: 800,
                    onComplete: () => {
                        this.tweens.add({ targets: this.battleDragon, alpha: 0, duration: 1000, onComplete: () => { this.duelSceneVictory(); } });
                    }
                });
            }
        });
    }

    duelSceneVictory() {
        this.stopBattleIdleTweens();
        this.battlePlayer.setVisible(false);
        this.battleWizard.setVisible(false);
        this.battleDragon.setVisible(false);
        this.playerAura.setVisible(false);
        this.hpContainer.setVisible(false);

        this.changeBGM('bgm_explore', 0.6);
        this.gameState = 'RETURN_TO_VILLAGE';
        this.updateWeather('desa_rekonstruksi');
        this.changeSceneWithFade('desa_rekonstruksi', 'player', 
            "Pemain: 'Fiuh... Penyihir jahat berhasil ditundukkan dan Naga Penjaga kembali ke peristirahatannya!\nNamun lihatlah ke arah desa... Banyak infrastruktur yang rusak parah akibat pertempuran tadi.\nAku harus segera kembali ke desa untuk membantu warga!'", 
            "\n\n>> Klik layar untuk kembali ke Desa Coding <<"
        );
    }

    chapter3IntroKepalaDesa() {
        this.gameState = 'CHAPTER3_INTRO_KEPALA_DESA';
        this.bg.setTexture('desa_rekonstruksi');
        this.updateWeather('desa_rekonstruksi');
        this.setDialogPortrait('kepala_desa');
        this.fullText = "Kepala Desa: 'Selamat datang kembali, Pahlawan Muda! Berkat keberanianmu, kegelapan telah sirna dari Desa Coding.\nNamun, pabrik material hancur, buku sensus data warga berantakan, dan gapura desa roboh.\nKami butuh kemampuan koding JavaScript-mu untuk membangunnya kembali dari awal!'";
        this.promptText = "\n\n>> Klik layar untuk mendengarkan warga <<";
        this.startTyping(this.fullText);
    }

    chapter3IntroWargaDesa() {
        this.gameState = 'CHAPTER3_INTRO_WARGA_DESA';
        this.bg.setTexture('desa_rekonstruksi');
        this.updateWeather('desa_rekonstruksi');
        this.setDialogPortrait('warga_desa');
        this.fullText = "Warga Desa: 'Benar sekali! Kali ini bukan lagi sekadar memperbaiki kode bug (debugging), melainkan merancang arsitektur koding mandiri (coding dari nol).\nKami warga desa sangat menaruh harapan padamu!'";
        this.promptText = "\n\n>> Klik layar untuk menyanggupi <<";
        this.startTyping(this.fullText);
    }

    chapter3PlayerReady() {
        this.gameState = 'CHAPTER3_PLAYER_READY';
        this.bg.setTexture('desa_rekonstruksi');
        this.updateWeather('desa_rekonstruksi');
        this.setDialogPortrait('player');
        this.fullText = "Pemain: 'Tenang saja Pak Kades dan seluruh warga! Sebagai siswa Rekayasa Perangkat Lunak, aku siap membuat Fungsi, Objek data, dan Manipulasi Array untuk merekonstruksi Desa Coding tercinta ini!'";
        this.promptText = "\n\n>> Klik layar untuk Memulai Rekonstruksi Desa <<";
        this.startTyping(this.fullText);
    }

    victoryFestivalIntro() {
        this.changeBGM('bgm_explore', 0.8);
        this.gameState = 'VICTORY_FESTIVAL_INTRO';
        this.changeSceneWithFade('alun_alun_pesta', 'kepala_desa',
            "Kepala Desa: 'LUAR BIASA! Seluruh penjuru Desa Coding telah berdiri kembali lebih kokoh dan indah!\nPabrik material otomatis berjalan lancar, sensus data warga teratur rapi, dan lampion gapura menyala gemerlap.\nSelamat datang di Pesta Rakyat Harmoni Desa Coding!'",
            "\n\n>> Klik layar untuk merayakan pesta bersama warga <<"
        );
    }

    victoryFestivalPlayer() {
        this.gameState = 'VICTORY_FESTIVAL_PLAYER';
        this.bg.setTexture('alun_alun_pesta');
        this.updateWeather('alun_alun_pesta');
        this.setDialogPortrait('player');
        this.fullText = "Pemain: 'Terima kasih Pak Kades dan seluruh warga Desa Coding! Pengalaman ini membuktikan bahwa keterampilan pemrograman JavaScript bukan sekadar sintaks abstrak di ruang kelas, melainkan logika nyata untuk memecahkan masalah dan membangun peradaban digital.'";
        this.promptText = "\n\n>> Klik layar untuk menuju Evaluasi Akhir <<";
        this.startTyping(this.fullText);
    }

    postTestTriggerDialog() {
        this.gameState = 'POST_TEST_TRIGGER';
        this.bg.setTexture('alun_alun_pesta');
        this.updateWeather('alun_alun_pesta');
        this.setDialogPortrait('player');
        this.fullText = "Pemain: 'Seluruh petualangan dari desa, kebakaran, pertempuran naga, hingga rekonstruksi desa telah tuntas dengan sempurna!\nSekarang, mari kita buka Asesmen Post-Test untuk menguji capaian belajar akhir.'";
        this.promptText = "\n\n>> Klik layar untuk membuka Post-Test <<";
        this.startTyping(this.fullText);
    }

    showDamageText(x, y, textStr, colorHex) {
        let dmgText = this.add.text(x, y, textStr, { fontSize: '22px', fill: colorHex, fontWeight: 'bold', stroke: '#000000', strokeThickness: 4 }).setOrigin(0.5).setDepth(10);
        this.tweens.add({ targets: dmgText, y: y - 50, alpha: 0, duration: 1000, onComplete: () => dmgText.destroy() });
    }

    startTyping(text) {
        if (this.typingTimer) this.typingTimer.remove();
        this.dialogText.setText('');
        this.isTyping = true;
        this.canAdvance = false;
        this.typeIndex = 0;
        
        this.typingTimer = this.time.addEvent({
            delay: 30,
            callback: () => {
                this.dialogText.text += text[this.typeIndex];
                if (this.typeIndex % 3 === 0 && text[this.typeIndex] !== ' ') {
                    if (!this.typingSound.isPlaying && !isAudioMuted) this.typingSound.play();
                }
                this.typeIndex++;
                if (this.typeIndex === text.length) {
                    this.isTyping = false;
                    this.dialogText.text += this.promptText;
                    this.time.delayedCall(250, () => { this.canAdvance = true; });
                }
            },
            repeat: text.length - 1
        });
    }

    processDialogAdvance() {
        const isPreOpen = !document.getElementById('pretest-modal-container').classList.contains('hidden');
        const isPostOpen = !document.getElementById('posttest-modal-container').classList.contains('hidden');
        const isRepOpen = !document.getElementById('report-modal-container').classList.contains('hidden');
        const isEditorOpen = !document.getElementById('editor-container').classList.contains('hidden');
        const isEquipOpen = !document.getElementById('equipment-container').classList.contains('hidden');
        const isWeaponDOMOpen = document.getElementById('weapon-selection-container');

        if (isPreOpen || isPostOpen || isRepOpen || isEditorOpen || isEquipOpen || isWeaponDOMOpen || !document.getElementById('sus-modal-container').classList.contains('hidden')) return;

        if (this.isTyping) {
            this.typingTimer.remove();
            this.dialogText.setText(this.fullText + this.promptText);
            this.isTyping = false;
            this.canAdvance = false;
            this.time.delayedCall(300, () => { this.canAdvance = true; });
        } else if (this.canAdvance) {
            this.canAdvance = false;

            if (this.gameState === 'INTRO_STORY') { 
                this.showInteractiveMap();
            } else if (this.gameState === 'LEVEL_INTRO') { 
                this.openCodeEditor();
            } else if (this.gameState === 'LEVEL_SUCCESS') {
                if (isPhase3) {
                    currentRebuildLevelIndex++;
                    if (currentRebuildLevelIndex < rebuildStages.length) {
                        this.showInteractiveMap();
                    } else {
                        this.victoryFestivalIntro();
                    }
                } else if (!isPhase2) {
                    currentLevelIndex++;
                    if (currentLevelIndex < stages.length) {
                        this.showInteractiveMap();
                    } else {
                        this.gameState = 'GOTO_FOREST_DIALOG';
                        this.goToForestDialog();
                    }
                } else {
                    currentFireLevelIndex++;
                    if (currentFireLevelIndex < fireStages.length) {
                        this.showInteractiveMap();
                    } else {
                        this.gameState = 'WIZARD_DISAPPOINTED';
                        this.villageSavedDialog();
                    }
                }
            } else if (this.gameState === 'GOTO_FOREST_DIALOG') {
                this.gameState = 'FOREST_SCENE';
                this.goToForestScene();
            } else if (this.gameState === 'FOREST_SCENE') {
                this.openEquipmentModal();
            } else if (this.gameState === 'BURNT_VILLAGE_DIALOG_1') {
                this.evilWizardDialog();
            } else if (this.gameState === 'EVIL_WIZARD_DIALOG') {
                this.playerCounterAttackDialog();
            } else if (this.gameState === 'PLAYER_COUNTER_ATTACK') {
                isPhase2 = true;
                currentFireLevelIndex = 0;
                this.showInteractiveMap();
            } else if (this.gameState === 'WIZARD_DISAPPOINTED') {
                this.wizardFleeDialog();
            } else if (this.gameState === 'PLAYER_CHASE_DIALOG') {
                this.playerChaseDialog();
            } else if (this.gameState === 'FOREST_NIGHT_DIALOG_1') {
                this.forestNightDialog2();
            } else if (this.gameState === 'WEAPON_SELECTION') {
                this.openWeaponSelectionDOM();
            } else if (this.gameState === 'GOTO_DEEPER_FOREST') {
                this.startBattleScene();
            } else if (this.gameState === 'DUEL_SCENE_WIZARD') {
                this.playPlayerAttackAnimation();
            } else if (this.gameState === 'DUEL_SCENE_PLAYER_LOSING') {
                this.playWizardAttackAnimation();
            } else if (this.gameState === 'DUEL_SCENE_PLOT_TWIST') {
                this.duelScenePlotTwist();
            } else if (this.gameState === 'DUEL_SCENE_DRAGON_APPEARS') {
                this.showDragonAppears();
            } else if (this.gameState === 'DUEL_SCENE_DRAGON_FLIES') {
                this.dragonFliesAndWizardDespair();
            } else if (this.gameState === 'BOSS_CODING_CHALLENGE') {
                this.openBossCodeEditor();
            } else if (this.gameState === 'RETURN_TO_VILLAGE') {
                this.chapter3IntroKepalaDesa();
            } else if (this.gameState === 'CHAPTER3_INTRO_KEPALA_DESA') {
                this.chapter3IntroWargaDesa();
            } else if (this.gameState === 'CHAPTER3_INTRO_WARGA_DESA') {
                this.chapter3PlayerReady();
            } else if (this.gameState === 'CHAPTER3_PLAYER_READY') {
                isPhase3 = true;
                currentRebuildLevelIndex = 0;
                saveGameState('REBUILD_MAP');
                this.showInteractiveMap();
            } else if (this.gameState === 'VICTORY_FESTIVAL_INTRO') {
                this.victoryFestivalPlayer();
            } else if (this.gameState === 'VICTORY_FESTIVAL_PLAYER') {
                this.postTestTriggerDialog();
            } else if (this.gameState === 'POST_TEST_TRIGGER') {
                isGameFinished = true;
                if (this.dialogContainer) this.dialogContainer.setVisible(false);
                renderPostTest();
            }
        }
    }

    openCodeEditor() {
        this.isLevelResolved = false;
        if (this.dialogContainer) this.dialogContainer.setVisible(false);

        const editorContainer = document.getElementById('editor-container');
        if (editorContainer) {
            editorContainer.classList.remove('hidden');
            let currentStage = isPhase3 ? rebuildStages[currentRebuildLevelIndex] : (isPhase2 ? fireStages[currentFireLevelIndex] : stages[currentLevelIndex]);

            levelEnter(currentStage.key);
            document.getElementById('topic-badge').innerText = `Topik: ${currentStage.topic}`;
            document.getElementById('bloom-badge').innerText = `Tingkat: ${currentStage.bloomLevel}`;
            document.getElementById('problem-title').innerText = currentStage.title;
            document.getElementById('problem-desc').innerText = currentStage.bugDesc;
            
            const outputDiv = document.getElementById('console-output');
            outputDiv.innerText = isPhase3 
                ? "Konsol Rekonstruksi: Form kosong (Coding dari 0). Rancang kodemu dari awal..."
                : "Konsol Kompilasi: Menunggu mantra koding dirapalkan...";
            outputDiv.style.color = isPhase3 ? "#38bdf8" : "#94a3b8";
            
            if (!codeEditorInstance) {
                // @ts-ignore
                codeEditorInstance = CodeMirror.fromTextArea(document.getElementById('code-input'), {
                    mode: "javascript",
                    theme: "dracula",
                    lineNumbers: true,
                    autoCloseBrackets: true,
                });
            }
            codeEditorInstance.setValue(currentStage.initialCode);
            setTimeout(() => codeEditorInstance.refresh(), 100);

            // Setup Tombol Run
            const runBtn = document.getElementById('run-btn');
            runBtn.replaceWith(runBtn.cloneNode(true)); 
            const newRunBtn = document.getElementById('run-btn');
            
            newRunBtn.style.opacity = "1";
            newRunBtn.style.pointerEvents = "auto";
            newRunBtn.removeAttribute("disabled");
            
            newRunBtn.addEventListener('click', () => { 
                this.executeUserCode(currentStage); 
            });

            // Setup Tombol Reset Kode Awal
            const resetBtn = document.getElementById('reset-code-btn');
            resetBtn.onclick = () => {
                codeEditorInstance.setValue(currentStage.initialCode);
                newRunBtn.style.opacity = "1";
                newRunBtn.style.pointerEvents = "auto";
                this.isLevelResolved = false;
                outputDiv.innerText = "🔄 Template kode telah di-reset ke kondisi awal.";
                outputDiv.style.color = "#cbd5e1";
            };

            this.bindHintButton(currentStage, outputDiv);
        }
    }

    bindHintButton(stage, outputDiv) {
        const old = document.getElementById('hint-btn');
        old.replaceWith(old.cloneNode(true));
        const btn = document.getElementById('hint-btn');
        const free = window.selectedEquipment === "Kitab Mantra Kuno";
        const cost = stage.hintCost || [2, 3, 5];
        const texts = [...(stage.hints || []), stage.clue]; // tier 1..n; tier terakhir = langkah eksplisit
        let tier = 0;

        const refreshLabel = () => {
            if (tier >= texts.length) { btn.innerText = "💡 Lihat Petunjuk Lagi"; return; }
            const c = free ? 0 : (cost[tier] || 0);
            btn.innerText = `💡 Petunjuk ${tier + 1}/${texts.length}` + (free ? " (Kitab: Gratis)" : c ? ` (-${c} Skor)` : "");
        };
        refreshLabel();

        btn.addEventListener('click', () => {
            if (tier < texts.length) {
                const c = free ? 0 : (cost[tier] || 0);
                tier++;
                if (c) { score = Math.max(0, score - c); scoreTextObj.setText('Skor: ' + score); }
                levelEvent(stage.key, 'hint', tier);
            }
            outputDiv.innerText = `${free ? '📖 Petunjuk Kitab Kuno' : '💡 Petunjuk Mantra'} ${tier}/${texts.length}:\n${texts[tier - 1]}`;
            outputDiv.style.color = free ? "#38bdf8" : "#f1c40f";
            refreshLabel();
        });
    }

    async executeUserCode(currentStage) {
        if (this.isLevelResolved || this.isChecking) return;
        this.isChecking = true;
        const outputDiv = document.getElementById('console-output');
        outputDiv.style.color = "#94a3b8";
        outputDiv.innerText = "⏳ Menguji mantra dengan beberapa kasus uji...";

        const f = await evaluateStage(currentStage, codeEditorInstance.getValue());
        this.isChecking = false;
        levelEvent(currentStage.key, f.pass ? 'pass' : f.kind);

        if (f.pass) {
            this.isLevelResolved = true;
            levelSolved(currentStage.key);
            document.getElementById('run-btn').style.opacity = "0.5";
            document.getElementById('run-btn').style.pointerEvents = "none";

            let bonus = window.selectedEquipment === "Tongkat Sihir Elemen" ? 30 : 20;
            score += bonus;
            outputDiv.style.color = "#2ecc71";
            const feedbackText = currentStage.successFeedback || "Mantra koding berhasil dieksekusi dengan tepat sesuai kaidah logika.";
            outputDiv.innerHTML = `
                <div style="font-weight:bold; margin-bottom:5px; font-size:1rem;">✔️ BERHASIL! Lolos ${f.tests} kasus uji. (+${bonus} Skor)</div>
                <div style="font-size:0.86rem; color:#f1f5f9; line-height:1.45; border-top:1px solid #334155; padding-top:6px;">${feedbackText}</div>
            `;
            scoreTextObj.setText('Skor: ' + score);
            this.playSFX('sfx_correct');
            saveGameState('LEVEL_SUCCESS');

            setTimeout(() => {
                document.getElementById('editor-container').classList.add('hidden');
                if (this.dialogContainer) this.dialogContainer.setVisible(true);
                this.gameState = 'LEVEL_SUCCESS';
                this.loadLevelSuccess();
            }, 2200);
        } else {
            if (window.selectedEquipment !== "Jubah Pelindung Arcane") score = Math.max(0, score - 2);
            outputDiv.style.color = "#f87171";
            outputDiv.innerText = formatFailure(f);
            scoreTextObj.setText('Skor: ' + score);
            this.playSFX('sfx_error');
        }
    }
}

// ==========================================
// 6. ENGINE ASESMEN RISET (PRE & POST TEST & N-GAIN)
// ==========================================
let preSet = [];
function renderPreTest() {
    preSet = prepareQuestions(preTestQuestions);
    const wrapper = document.getElementById('pretest-questions-wrapper');
    wrapper.innerHTML = "";

    preSet.forEach((q, idx) => {
        const qDiv = document.createElement('div');
        qDiv.className = "question-item";
        qDiv.innerHTML = `
            <div class="question-text">${idx + 1}. ${escapeHTML(q.question)}</div>
            <div class="options-group">
                ${q.options.map(opt => `
                    <label class="option-label">
                        <input type="radio" name="pre_q_${idx}" value="${opt.key}" />
                        <span><strong>${opt.key}.</strong> ${escapeHTML(opt.text)}</span>
                    </label>
                `).join('')}
            </div>
        `;
        wrapper.appendChild(qDiv);
    });

    document.getElementById('submitPreTestBtn').onclick = () => {
        const name = document.getElementById('prePlayerName').value.trim();
        const pClass = document.getElementById('prePlayerClass').value.trim();
        const errEl = document.getElementById('preTestError');

        if (!name || !pClass) {
            errEl.innerText = "⚠️ Harap isi Nama Lengkap dan Kelas!";
            return;
        }

        let answeredCount = 0;
        let earnedScore = 0;
        preSet.forEach((q, idx) => {
            const selected = document.querySelector(`input[name="pre_q_${idx}"]:checked`);
            if (selected) {
                answeredCount++;
                studentProfile.preAnswers[q.id] = { pilih: q.options.find(o => o.key === selected.value).orig, benar: selected.value === q.answer, konsep: q.concept };
                if (selected.value === q.answer) earnedScore += 100 / preSet.length;
            }
        });

        if (answeredCount < preSet.length) {
            errEl.innerText = `⚠️ Mohon jawab seluruh ${preSet.length} pertanyaan Pre-Test sebelum memulai!`;
            return;
        }

        studentProfile.nama = name;
        studentProfile.kelas = pClass;
        studentProfile.preTestScore = earnedScore;

        document.getElementById('pretest-modal-container').classList.add('hidden');
        
        const activeScene = game.scene.getScene('MainStoryScene');
        activeScene.startAfterPreTest();
        saveGameState('INTRO_STORY');
    };
}

let postSet = [];
function renderPostTest() {
    postSet = prepareQuestions(postTestQuestions);
    const postModal = document.getElementById('posttest-modal-container');
    postModal.classList.remove('hidden');

    const wrapper = document.getElementById('posttest-questions-wrapper');
    wrapper.innerHTML = "";

    postSet.forEach((q, idx) => {
        const qDiv = document.createElement('div');
        qDiv.className = "question-item";
        qDiv.innerHTML = `
            <div class="question-text">${idx + 1}. ${escapeHTML(q.question)}</div>
            <div class="options-group">
                ${q.options.map(opt => `
                    <label class="option-label">
                        <input type="radio" name="post_q_${idx}" value="${opt.key}" />
                        <span><strong>${opt.key}.</strong> ${escapeHTML(opt.text)}</span>
                    </label>
                `).join('')}
            </div>
        `;
        wrapper.appendChild(qDiv);
    });

    document.getElementById('submitPostTestBtn').onclick = () => {
        const errEl = document.getElementById('postTestError');
        let answeredCount = 0;
        let earnedScore = 0;

        postSet.forEach((q, idx) => {
            const selected = document.querySelector(`input[name="post_q_${idx}"]:checked`);
            if (selected) {
                answeredCount++;
                studentProfile.postAnswers[q.id] = { pilih: q.options.find(o => o.key === selected.value).orig, benar: selected.value === q.answer, konsep: q.concept };
                if (selected.value === q.answer) earnedScore += 100 / postSet.length;
            }
        });

        if (answeredCount < postSet.length) {
            errEl.innerText = `⚠️ Mohon selesaikan seluruh ${postSet.length} butir soal Post-Test!`;
            return;
        }

        studentProfile.postTestScore = earnedScore;

        // KALKULASI NORMALIZED GAIN (HAKE'S N-GAIN)
        const maxScore = 100;
        let g = 0;
        if (maxScore - studentProfile.preTestScore === 0) {
            g = studentProfile.postTestScore === maxScore ? 1.0 : 0.0;
        } else {
            g = (studentProfile.postTestScore - studentProfile.preTestScore) / (maxScore - studentProfile.preTestScore);
        }
        g = Math.round(g * 100) / 100;
        studentProfile.nGainScore = g;

        let cat = "";
        let badgeClass = "";
        if (g >= 0.70) {
            cat = "Tinggi (High Gain)";
            badgeClass = "gain-high";
        } else if (g >= 0.30) {
            cat = "Sedang (Medium Gain)";
            badgeClass = "gain-medium";
        } else {
            cat = "Rendah (Low Gain)";
            badgeClass = "gain-low";
        }
        studentProfile.nGainCategory = cat;
        studentProfile.efektivitas = effectivenessLabel(g);

        postModal.classList.add('hidden');
        showSUS((hasil) => {
            Object.assign(studentProfile, hasil);
            showResearchReport(badgeClass);
        });
    };
}

function showResearchReport(badgeClass) {
    const reportModal = document.getElementById('report-modal-container');
    reportModal.classList.remove('hidden');

    const summaryBox = document.getElementById('academic-gain-summary');
    summaryBox.innerHTML = `
        <div style="margin-bottom:8px;">👤 <strong>Nama:</strong> ${escapeHTML(studentProfile.nama)} (${escapeHTML(studentProfile.kelas)})</div>
        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; margin: 12px 0;">
            <div style="background:#090d16; padding:10px; border-radius:6px; text-align:center;">
                <div style="font-size:12px; color:#94a3b8;">Nilai Pre-Test</div>
                <div style="font-size:22px; font-weight:bold; color:#38bdf8;">${studentProfile.preTestScore}</div>
            </div>
            <div style="background:#090d16; padding:10px; border-radius:6px; text-align:center;">
                <div style="font-size:12px; color:#94a3b8;">Nilai Post-Test</div>
                <div style="font-size:22px; font-weight:bold; color:#2ecc71;">${studentProfile.postTestScore}</div>
            </div>
        </div>

        <div style="background:#0f172a; padding:12px; border-radius:8px; border:1px solid #334155;">
            <div>📈 <strong>Skor N-Gain Hake:</strong> <span style="font-size:1.1rem; font-weight:bold; color:#f1c40f;">${studentProfile.nGainScore}</span></div>
            <div>🏷️ <strong>Efektivitas Pembelajaran:</strong> <span class="gain-badge-large ${badgeClass}">${studentProfile.nGainCategory}</span></div>
            <div style="font-size:12px; color:#94a3b8; margin-top:4px;">N-Gain: ${Math.round(studentProfile.nGainScore * 100)}% (${studentProfile.efektivitas})</div>
        </div>

        <div style="margin-top:10px; font-size:12px; color:#cbd5e1;">
            🎮 Skor Permainan: <b>${score}</b> | ⏱️ Waktu Selesai: <b>${timeElapsed}s</b><br>
            🧭 Skor SUS: <b>${studentProfile.susSkor ?? '-'}</b> ${studentProfile.susSkor != null ? '(' + studentProfile.susKategori + ')' : ''}
        </div>
    `;

    const snapshot = () => ({
        profil: studentProfile, skorGame: score, totalWaktuDetik: timeElapsed,
        pusaka: window.selectedEquipment || "", senjata: window.selectedWeapon || "", logLevel: getLevelLog()
    });
    saveBackup(snapshot());
    const dlBtn = document.getElementById('downloadBackupBtn');
    if (dlBtn) dlBtn.onclick = () => downloadBackup(snapshot());

    const sendBtn = document.getElementById('sendResearchDataBtn');
    sendBtn.onclick = () => {
        const syncStatus = document.getElementById('syncStatus');
        syncStatus.innerText = "⏳ Menyinkronkan data penelitian ke spreadsheet...";
        syncStatus.style.color = "#f1c40f";
        sendBtn.disabled = true;
        sendBtn.style.opacity = "0.5";

        const payload = {
            timestamp: new Date().toLocaleString('id-ID'),
            nama: studentProfile.nama || "Tanpa Nama",
            kelas: studentProfile.kelas || "-",
            skorPreTest: Number(studentProfile.preTestScore),
            skorPostTest: Number(studentProfile.postTestScore),
            nGainScore: Number(studentProfile.nGainScore),
            kategoriNGain: studentProfile.nGainCategory || "-",
            skorGame: Number(score),
            totalWaktuDetik: Number(timeElapsed),
            pusaka: window.selectedEquipment || "Pusaka Tidak Dipilih",
            senjata: window.selectedWeapon || "Senjata Tidak Dipilih",
            efektivitas: studentProfile.efektivitas || "-",
            idSesi: studentProfile.sessionId,
            susSkor: studentProfile.susSkor ?? null,
            susKategori: studentProfile.susKategori || "-",
            susJawaban: JSON.stringify(studentProfile.susJawaban || []),
            saran: studentProfile.saran || "",
            jawabanPre: JSON.stringify(studentProfile.preAnswers),
            jawabanPost: JSON.stringify(studentProfile.postAnswers),
            logLevel: JSON.stringify(getLevelLog())
        };

        sendWithRetry(GOOGLE_SCRIPT_URL, payload).then(() => {
            syncStatus.innerText = "✔️ Data terkirim ke server. (Browser tidak dapat memverifikasi respons; simpan juga cadangan JSON.)";
            syncStatus.style.color = "#2ecc71";
        }).catch(err => {
            console.error(err);
            syncStatus.innerText = "❌ Koneksi gagal. Tekan 'Unduh Cadangan Data' agar data tidak hilang.";
            syncStatus.style.color = "#e74c3c";
            sendBtn.disabled = false;
            sendBtn.style.opacity = "1";
        });
    };
}

// ==========================================
// 7. INISIALISASI PHASER GAME & TIMER GLOBAL
// ==========================================
const config = {
    type: Phaser.AUTO,
    parent: 'game-container',
    scene: [MainStoryScene],
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: 800,
        height: 450
    }
};

const game = new Phaser.Game(config);

setInterval(() => {
    if (isGameStarted && !isGameFinished) {
        timeElapsed++;
        if (timerTextObj) {
            timerTextObj.setText('Waktu: ' + timeElapsed + 's');
        }
        // Auto-save periodik setiap 5 detik agar waktu dan progress siswa tetap aman
        if (timeElapsed % 5 === 0) {
            saveGameState();
        }
    }
}, 1000);