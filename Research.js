// ==========================================
// MODUL INSTRUMEN RISET: acak opsi, log belajar, N-Gain, cadangan data
// ==========================================
export const escapeHTML = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

// Mengacak urutan soal DAN posisi opsi (Fisher-Yates Shuffle).
// Setiap siswa akan mendapatkan urutan soal dan urutan pilihan (ABCD) yang berbeda.
// `orig` tetap menyimpan kunci asli sehingga evaluasi dan analisis butir soal 100% akurat.
export function prepareQuestions(bank) {
    const shuffledBank = shuffle(bank); // Mengacak urutan soal (Question Randomization)
    return shuffledBank.map((q) => {
        const opts = shuffle(q.options.map((o) => ({ ...o, orig: o.key }))); // Mengacak opsi jawaban
        opts.forEach((o, i) => { o.key = 'ABCD'[i]; });
        return {
            ...q,
            question: q.question.replace(/^\d+\.\s*/, ''),
            options: opts,
            answer: opts.find((o) => o.orig === q.answer).key
        };
    });
}

// ---------- Log aktivitas belajar per level ----------
const levelLog = {};
export function levelEnter(key) {
    levelLog[key] = levelLog[key] || { level: key, percobaan: 0, errSintaks: 0, errLogika: 0, timeout: 0, petunjuk: 0, tierMaks: 0, selesai: false, detik: 0 };
    levelLog[key]._t0 = Date.now();
}
export function levelEvent(key, type, tier = 0) {
    const l = levelLog[key];
    if (!l) return;
    if (type === 'hint') { l.petunjuk++; l.tierMaks = Math.max(l.tierMaks, tier); return; }
    l.percobaan++;
    if (type === 'syntax' || type === 'runtime') l.errSintaks++;
    else if (type === 'logic' || type === 'concept') l.errLogika++;
    else if (type === 'timeout') l.timeout++;
}
export function levelSolved(key) {
    const l = levelLog[key];
    if (!l) return;
    l.selesai = true;
    l.detik += Math.round((Date.now() - l._t0) / 1000);
}
export const getLevelLog = () => Object.values(levelLog).map(({ _t0, ...rest }) => rest);

// ---------- Kategori efektivitas N-Gain (%) ----------
// Acuan umum penelitian pendidikan (Hake, 1999; Meltzer, 2002; klasifikasi efektivitas Hake).
export function effectivenessLabel(g) {
    const pct = g * 100;
    if (pct < 40) return 'Tidak Efektif';
    if (pct <= 55) return 'Kurang Efektif';
    if (pct <= 75) return 'Cukup Efektif';
    return 'Efektif';
}

// ---------- Ketahanan data ----------
const BACKUP_KEY = 'desaCoding_backup_riset';
export function saveBackup(data) {
    try { localStorage.setItem(BACKUP_KEY, JSON.stringify({ ...data, disimpan: new Date().toISOString() })); } catch (e) { /* abaikan */ }
}
export function downloadBackup(data, name = 'data-riset-desa-coding') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    a.download = `${name}_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
// no-cors: browser tidak dapat membaca respons; retry hanya untuk kegagalan jaringan.
export async function sendWithRetry(url, payload, tries = 3) {
    let lastErr;
    for (let i = 0; i < tries; i++) {
        try {
            await fetch(url, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) });
            return true;
        } catch (e) {
            lastErr = e;
            await new Promise((r) => setTimeout(r, 800 * (i + 1)));
        }
    }
    throw lastErr;
}