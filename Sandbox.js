// ==========================================
// SANDBOX EKSEKUSI KODE SISWA
// Berjalan di Web Worker: tanpa akses DOM/window/localStorage,
// dan dihentikan paksa bila melewati batas waktu (mis. loop tak berhingga).
// ==========================================
const WORKER_SRC = String.raw`
self.onmessage = (e) => {
  const { code, vars } = e.data;
  try {
    let src = code;
    // Kasus uji: timpa nilai awal variabel (let/const/var) sebelum kode dijalankan.
    for (const [k, v] of Object.entries(vars || {})) {
      const re = new RegExp('^(\\s*)(let|const|var)\\s+' + k + '\\s*=[^;\\n]+;?', 'm');
      src = src.replace(re, (_, sp, kw) => sp + kw + ' ' + k + ' = ' + JSON.stringify(v) + ';');
    }
    const result = new Function(src)();
    self.postMessage({ ok: true, result });
  } catch (err) {
    self.postMessage({ ok: false, error: String(err.message), name: err.name });
  }
};`;

export function runInSandbox(code, vars = {}, timeoutMs = 1500) {
    return new Promise((resolve) => {
        const url = URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' }));
        const worker = new Worker(url);
        let timer;
        const done = (payload) => {
            clearTimeout(timer);
            worker.terminate();
            URL.revokeObjectURL(url);
            resolve(payload);
        };
        timer = setTimeout(() => done({ ok: false, timeout: true }), timeoutMs);
        worker.onmessage = (e) => done(e.data);
        worker.onerror = (e) => done({ ok: false, error: e.message, name: 'Error' });
        worker.postMessage({ code, vars });
    });
}

// Validasi berbasis perilaku: kode harus lolos SEMUA kasus uji, bukan sekadar satu hasil akhir.
export async function evaluateStage(stage, code) {
    if (stage.mustMatch && !stage.mustMatch.test(code)) {
        return { pass: false, kind: 'concept', message: stage.mustMsg };
    }
    const tests = stage.tests && stage.tests.length ? stage.tests : [{ vars: {}, expect: stage.expectedResult }];
    for (const t of tests) {
        const r = await runInSandbox(code, t.vars);
        if (!r.ok) {
            const kind = r.timeout ? 'timeout' : (r.name === 'SyntaxError' ? 'syntax' : 'runtime');
            return { pass: false, kind, message: r.error };
        }
        if (r.result !== t.expect) return { pass: false, kind: 'logic', got: r.result, test: t };
    }
    return { pass: true, kind: 'ok', tests: tests.length };
}

export function formatFailure(f) {
    if (f.kind === 'timeout') return '⏱️ Mantra berjalan terlalu lama (kemungkinan perulangan tak berhingga).\n💡 Periksa kondisi berhenti pada loop.';
    if (f.kind === 'concept') return f.message;
    if (f.kind === 'syntax') return `⚠️ Error Sintaks:\n${f.message}\n💡 Periksa tanda kurung, tanda kutip, atau titik koma.`;
    if (f.kind === 'runtime') return `⚠️ Error saat dijalankan:\n${f.message}\n💡 Periksa nama variabel yang kamu pakai.`;
    const inputs = Object.entries(f.test.vars || {}).map(([k, v]) => `${k} = ${JSON.stringify(v)}`).join(', ');
    return `❌ Belum tepat.\n🧪 Kasus uji${inputs ? ` (${inputs})` : ''}:\n   harapan : ${JSON.stringify(f.test.expect)}\n   kodemu  : ${JSON.stringify(f.got)}\n💡 Butuh bantuan? Tekan tombol Petunjuk.`;
}