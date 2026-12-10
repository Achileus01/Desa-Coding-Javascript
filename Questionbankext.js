// ==========================================
// BUTIR SOAL TAMBAHAN (6-10): melengkapi cakupan konsep Fase Pemadaman & Ujian Pamungkas.
// Setiap butir Pre-Test berpasangan (paralel) dengan butir Post-Test bernomor sama.
// CATATAN RISET: ini DRAF. Wajib divalidasi (uji ahli/validitas isi, validitas butir,
// reliabilitas, tingkat kesukaran, daya pembeda) sebelum dipakai mengambil data.
// Nonaktifkan dengan EXTENDED_BANK = false di main.js.
// ==========================================
export const EXTRA_PRE = [
    { id: 6, concept: "Penggabungan String (Concatenation)",
      question: "6. Diketahui: let depan = 'Kode'; let belakang = 'Sihir'; Apa hasil dari return depan + ' ' + belakang; ?",
      options: [ { key: "A", text: "KodeSihir" }, { key: "B", text: "Kode Sihir" }, { key: "C", text: "Kode + Sihir" }, { key: "D", text: "Error, karena keduanya bertipe String" } ],
      answer: "B" },
    { id: 7, concept: "Negasi Boolean (!)",
      question: "7. Diketahui: let pintuTerkunci = true; Apa hasil dari return !pintuTerkunci; ?",
      options: [ { key: "A", text: "true" }, { key: "B", text: "false" }, { key: "C", text: "'pintuTerkunci'" }, { key: "D", text: "undefined" } ],
      answer: "B" },
    { id: 8, concept: "Array Length",
      question: "8. Diketahui: let buah = ['Apel', 'Jeruk', 'Mangga', 'Pisang']; Apa hasil dari return buah.length; ?",
      options: [ { key: "A", text: "3" }, { key: "B", text: "4" }, { key: "C", text: "'Pisang'" }, { key: "D", text: "5" } ],
      answer: "B" },
    { id: 9, concept: "Algoritma Perulangan (Looping)",
      question: "9. Diketahui: let total = 0; for (let i = 1; i <= 3; i++) { total = total + 2; } Berapakah nilai total setelah perulangan selesai?",
      options: [ { key: "A", text: "4" }, { key: "B", text: "6" }, { key: "C", text: "8" }, { key: "D", text: "2" } ],
      answer: "B" },
    { id: 10, concept: "Re-assign Variabel & Aritmetika",
      question: "10. Diketahui: let saldo = 100; saldo = saldo - 30; Apa hasil dari return saldo; ?",
      options: [ { key: "A", text: "100" }, { key: "B", text: "70" }, { key: "C", text: "30" }, { key: "D", text: "-30" } ],
      answer: "B" }
];

export const EXTRA_POST = [
    { id: 6, concept: "Penggabungan String (Concatenation)",
      question: "6. Diketahui: let a = 'Api'; let b = 'Padam'; Apa hasil dari return a + ' ' + b; ?",
      options: [ { key: "A", text: "ApiPadam" }, { key: "B", text: "Api + Padam" }, { key: "C", text: "Api Padam" }, { key: "D", text: "Error, karena ada tanda petik kosong" } ],
      answer: "C" },
    { id: 7, concept: "Negasi Boolean (!)",
      question: "7. Diketahui: let lampuMenyala = false; Apa hasil dari return !lampuMenyala; ?",
      options: [ { key: "A", text: "false" }, { key: "B", text: "null" }, { key: "C", text: "'lampuMenyala'" }, { key: "D", text: "true" } ],
      answer: "D" },
    { id: 8, concept: "Array Length",
      question: "8. Diketahui: let warna = ['Merah', 'Hijau', 'Biru']; Apa hasil dari return warna.length; ?",
      options: [ { key: "A", text: "2" }, { key: "B", text: "4" }, { key: "C", text: "3" }, { key: "D", text: "'Biru'" } ],
      answer: "C" },
    { id: 9, concept: "Algoritma Perulangan (Looping)",
      question: "9. Diketahui: let jumlah = 0; for (let i = 1; i <= 4; i++) { jumlah = jumlah + 5; } Berapakah nilai jumlah setelah perulangan selesai?",
      options: [ { key: "A", text: "15" }, { key: "B", text: "25" }, { key: "C", text: "5" }, { key: "D", text: "20" } ],
      answer: "D" },
    { id: 10, concept: "Re-assign Variabel & Aritmetika",
      question: "10. Diketahui: let energi = 50; energi = energi + 25; Apa hasil dari return energi; ?",
      options: [ { key: "A", text: "25" }, { key: "B", text: "50" }, { key: "C", text: "75" }, { key: "D", text: "30" } ],
      answer: "C" }
];