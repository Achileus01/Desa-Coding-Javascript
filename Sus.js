// ==========================================
// ANGKET KEGUNAAN: System Usability Scale (Brooke, 1986), adaptasi bahasa Indonesia.
// Skor 0-100. Rata-rata global ~68. Ubah ENABLE_SUS = false untuk melewati angket ini.
// ==========================================
export const ENABLE_SUS = true;

export const SUS_ITEMS = [
    "Saya ingin sering menggunakan game ini.",
    "Saya merasa game ini terlalu rumit padahal tidak perlu.",
    "Saya merasa game ini mudah digunakan.",
    "Saya membutuhkan bantuan guru atau teknisi agar dapat menggunakan game ini.",
    "Saya merasa fitur-fitur dalam game ini terpadu dengan baik.",
    "Saya merasa ada terlalu banyak ketidakkonsistenan dalam game ini.",
    "Saya membayangkan kebanyakan orang akan cepat belajar menggunakan game ini.",
    "Saya merasa game ini sangat membingungkan untuk digunakan.",
    "Saya merasa sangat percaya diri saat menggunakan game ini.",
    "Saya perlu belajar banyak hal sebelum dapat mulai menggunakan game ini."
];

// Butir ganjil (indeks 0,2,..) bernada positif: nilai-1. Butir genap bernada negatif: 5-nilai. Total x 2,5.
export function scoreSUS(answers) {
    const total = answers.reduce((sum, v, i) => sum + (i % 2 === 0 ? v - 1 : 5 - v), 0);
    return total * 2.5;
}

export function susCategory(score) {
    if (score >= 80.3) return 'Sangat Baik (Grade A)';
    if (score >= 68) return 'Baik (di atas rata-rata)';
    if (score >= 51) return 'Cukup (marjinal)';
    return 'Kurang';
}

export function showSUS(onDone) {
    if (!ENABLE_SUS) return onDone({ susSkor: null, susKategori: '-', susJawaban: [], saran: '' });

    const modal = document.getElementById('sus-modal-container');
    const wrapper = document.getElementById('sus-items-wrapper');
    const errEl = document.getElementById('susError');
    const gameCanvas = document.querySelector('canvas');

    // Berikan efek transisi formal (blur canvas permainan) untuk menegaskan pemisahan fase game dan instrumen riset
    if (gameCanvas) {
        gameCanvas.style.transition = "filter 0.4s ease";
        gameCanvas.style.filter = "blur(8px) brightness(0.4)";
    }

    modal.classList.remove('hidden');
    errEl.innerText = '';

    wrapper.innerHTML = SUS_ITEMS.map((text, i) => `
        <div class="question-item">
            <div class="question-text">${i + 1}. ${text}</div>
            <div class="likert-row">
                ${[1, 2, 3, 4, 5].map((n) => `<label><input type="radio" name="sus_${i}" value="${n}" />${n}</label>`).join('')}
            </div>
            <div class="likert-legend"><span>Sangat Tidak Setuju (1)</span><span>Sangat Setuju (5)</span></div>
        </div>`).join('');

    document.getElementById('submitSusBtn').onclick = () => {
        const answers = SUS_ITEMS.map((_, i) => {
            const el = document.querySelector(`input[name="sus_${i}"]:checked`);
            return el ? Number(el.value) : null;
        });
        if (answers.some((a) => a === null)) {
            errEl.innerText = `⚠️ Mohon berikan penilaian pada seluruh ${SUS_ITEMS.length} pernyataan kuesioner.`;
            return;
        }
        const skor = scoreSUS(answers);

        // Pulihkan tampilan canvas
        if (gameCanvas) {
            gameCanvas.style.filter = "none";
        }

        modal.classList.add('hidden');
        onDone({
            susSkor: skor,
            susKategori: susCategory(skor),
            susJawaban: answers,
            saran: document.getElementById('susFeedback').value.trim()
        });
    };
}