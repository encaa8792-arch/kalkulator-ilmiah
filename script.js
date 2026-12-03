const $ = id => document.getElementById(id);
const layar = $("layar"), rumus = $("rumus"), daftarRiwayat = $("daftar-riwayat");

let token = [];          // 1. Input Builder: ekspresi disimpan per ketukan
let selesai = false;
let modeDeg = true;
let shift = false;
let ans = 0;
let memori = 0;
const riwayat = [];

class Galat extends Error {}
const mathError = () => { throw new Galat("Math Error"); };
const syntaxError = () => { throw new Galat("Syntax Error"); };

/* ========== 2. TOKENIZER ========== */
function tokenisasi(daftar) {
  const hasil = [];
  for (let i = 0; i < daftar.length; i++) {
    if (!/^[\d.]$/.test(daftar[i])) {
      if (daftar[i] === "E") syntaxError();
      hasil.push(daftar[i]);
      continue;
    }
    let teks = "";
    while (/^[\d.]$/.test(daftar[i])) teks += daftar[i++];
    if (daftar[i] === "E") {                 // notasi EXP, mis. 2E-3
      teks += "e";
      i++;
      if (daftar[i] === "-") teks += daftar[i++];
      while (/^\d$/.test(daftar[i])) teks += daftar[i++];
    }
    i--;
    const n = Number(teks);
    if (Number.isNaN(n)) syntaxError();
    hasil.push(n);
  }
  return hasil;
}

/* ========== 3 & 4. MESIN MATEMATIKA ========== */
const keRadian = x => modeDeg ? x * Math.PI / 180 : x;
const dariRadian = x => modeDeg ? x * 180 / Math.PI : x;
const nolkan = x => Math.abs(x) < 1e-12 ? 0 : x;

function cek(x) {
  if (Number.isNaN(x)) mathError();
  if (!Number.isFinite(x)) throw new Galat("Overflow");
  return x;
}

function faktorial(n) {
  if (n < 0 || !Number.isInteger(n)) mathError();
  if (n > 170) throw new Galat("Overflow");
  let h = 1;
  for (let i = 2; i <= n; i++) h *= i;
  return h;
}

function akarN(n, x) {
  if (n === 0) mathError();
  if (x < 0) {
    if (Math.abs(n % 2) !== 1) mathError();
    return -((-x) ** (1 / n));
  }
  if (x === 0 && n < 0) mathError();
  return x ** (1 / n);
}

const fungsi = {
  "sin(": x => nolkan(Math.sin(keRadian(x))),
  "cos(": x => nolkan(Math.cos(keRadian(x))),
  "tan(": x => {
    if (Math.abs(Math.cos(keRadian(x))) < 1e-12) mathError();
    return nolkan(Math.tan(keRadian(x)));
  },
  "asin(": x => Math.abs(x) > 1 ? mathError() : dariRadian(Math.asin(x)),
  "acos(": x => Math.abs(x) > 1 ? mathError() : dariRadian(Math.acos(x)),
  "atan(": x => dariRadian(Math.atan(x)),
  "√(": x => x < 0 ? mathError() : Math.sqrt(x),
  "∛(": x => Math.cbrt(x),
  "log(": x => x <= 0 ? mathError() : Math.log10(x),
  "ln(": x => x <= 0 ? mathError() : Math.log(x)
};

/* Evaluator recursive descent.
   Prioritas: kurung/fungsi, pangkat, kali/bagi, tambah/kurang */
function evaluasi(daftar) {
  const t = tokenisasi(daftar);
  let i = 0;
  const awalNilai = x => typeof x === "number" || x in fungsi || ["(", "π", "e", "Ans", "M"].includes(x);

  function jumlah() {
    let a = kali();
    while (t[i] === "+" || t[i] === "-") {
      const op = t[i++];
      const b = kali();
      const h = op === "+" ? a + b : a - b;
      // 0.1+0.2-0.3 harus menjadi 0
      a = cek(Math.abs(h) < 1e-14 * Math.max(Math.abs(a), Math.abs(b)) ? 0 : h);
    }
    return a;
  }

  function kali() {
    let a = tanda();
    while (true) {
      if (t[i] === "×") { i++; a = cek(a * tanda()); }
      else if (t[i] === "÷") {
        i++;
        const b = tanda();
        if (b === 0) mathError();
        a = cek(a / b);
      }
      else if (i < t.length && awalNilai(t[i])) a = cek(a * tanda()); // perkalian implisit
      else return a;
    }
  }

  function tanda() {
    if (t[i] === "-") { i++; return -tanda(); }
    return pangkat();
  }

  function pangkat() {
    const a = akhiran();
    if (t[i] === "^") { i++; return cek(a ** tanda()); }
    if (t[i] === "ʸ√") { i++; return cek(akarN(a, tanda())); }
    return a;
  }

  function akhiran() {
    let a = dasar();
    while (true) {
      if (t[i] === "²") a = a ** 2;
      else if (t[i] === "³") a = a ** 3;
      else if (t[i] === "!") a = faktorial(a);
      else if (t[i] === "⁻¹") a = a === 0 ? mathError() : 1 / a;
      else return a;
      cek(a);
      i++;
    }
  }

  function dalamKurung() {
    const a = jumlah();
    if (t[i++] !== ")") syntaxError();
    return a;
  }

  function dasar() {
    const x = t[i++];
    if (typeof x === "number") return cek(x);
    if (x === "π") return Math.PI;
    if (x === "e") return Math.E;
    if (x === "Ans") return ans;
    if (x === "M") return memori;
    if (x === "(") return dalamKurung();
    if (x in fungsi) return cek(fungsi[x](dalamKurung()));
    return syntaxError();
  }

  const h = jumlah();
  if (i < t.length) syntaxError();
  return cek(h);
}

/* ========== 5. POST-PROCESSOR ========== */
const format = n => String(Number(n.toPrecision(12)));

/* ========== TAMPILAN ========== */
const simbol = { "asin(": "sin⁻¹(", "acos(": "cos⁻¹(", "atan(": "tan⁻¹(", "-": "−", "E": "ᴇ" };
const teksRumus = () => token.map(x => simbol[x] || x).join("");

function status() {
  $("status").textContent = [modeDeg ? "DEG" : "RAD", shift ? "SHIFT" : "", memori !== 0 ? "M" : ""].join("  ");
}

function segarkan() {
  rumus.textContent = teksRumus();
  rumus.scrollLeft = rumus.scrollWidth;
  status();
}

function setShift(nyala) {
  shift = nyala;
  $("shift").classList.toggle("aktif", shift);
  $("shift").setAttribute("aria-pressed", shift);
  document.querySelectorAll("[data-shift]").forEach(b => {
    b.textContent = shift ? b.dataset.labelShift : b.dataset.label;
  });
  status();
}

/* ========== AKSI ========== */
function masukkan(x) {
  if (selesai) {
    // operator atau fungsi akhiran melanjutkan dari hasil sebelumnya
    token = ["+", "-", "×", "÷", "^", "ʸ√", "²", "³", "!", "⁻¹"].includes(x) ? ["Ans"] : [];
    selesai = false;
    layar.value = "0";
  }
  if (x === "10^(") token.push("1", "0", "^", "(");
  else if (x === "e^(") token.push("e", "^", "(");
  else token.push(x);
  segarkan();
}

function hitungEkspresi() {
  try {
    return evaluasi(token);
  } catch (err) {
    // rumus tetap ada supaya bisa diperbaiki dengan DEL
    selesai = false;
    layar.value = err instanceof Galat ? err.message : "Overflow";
    return null;
  }
}

function hasilAkhir() {
  if (!token.length) return null;
  const h = hitungEkspresi();
  if (h === null) return null;
  ans = Number(format(h));
  layar.value = format(h);
  if (!selesai) catatRiwayat(teksRumus(), format(h), modeDeg ? "DEG" : "RAD");
  selesai = true;
  segarkan();
  return ans;
}

const aksi = {
  hasil: hasilAkhir,
  bersih() { token = []; selesai = false; layar.value = "0"; segarkan(); },
  del() {
    if (selesai) selesai = false; else token.pop();
    layar.value = "0";
    segarkan();
  },
  shift() { setShift(!shift); },
  sudut() {
    modeDeg = !modeDeg;
    $("sudut").textContent = modeDeg ? "DEG" : "RAD";
    selesai = false;
    status();
  },
  mc() { memori = 0; status(); },
  mr() { masukkan("M"); },
  mplus() { const h = hasilAkhir(); if (h !== null) { memori += h; status(); } },
  mminus() { const h = hasilAkhir(); if (h !== null) { memori -= h; status(); } }
};

/* ========== RIWAYAT (maksimal 5) ========== */
function catatRiwayat(soal, hasil, mode) {
  riwayat.unshift({ soal, hasil, mode });
  if (riwayat.length > 5) riwayat.pop();
  gambarRiwayat();
}

function gambarRiwayat() {
  daftarRiwayat.innerHTML = "";
  if (!riwayat.length) {
    daftarRiwayat.innerHTML = '<li class="kosong">Belum ada perhitungan</li>';
    return;
  }
  riwayat.forEach(d => {
    const li = document.createElement("li");
    const b = document.createElement("button");
    const kecil = document.createElement("small");
    const tebal = document.createElement("strong");
    kecil.textContent = `${d.soal}  [${d.mode}]`;
    tebal.textContent = "= " + d.hasil;
    b.title = "Pakai hasil ini";
    b.append(kecil, tebal);
    b.addEventListener("click", () => {
      if (selesai) token = [];
      selesai = false;
      layar.value = "0";
      token.push("(", ...d.hasil.replace(/e\+?/, "E"), ")");
      segarkan();
      b.blur();
    });
    li.appendChild(b);
    daftarRiwayat.appendChild(li);
  });
}

/* ========== EVENT MOUSE ========== */
document.querySelector(".papan").addEventListener("click", ev => {
  const b = ev.target.closest("button");
  if (!b) return;
  if (b.dataset.aksi) {
    aksi[b.dataset.aksi]();
    if (b.dataset.aksi !== "shift") setShift(false);
  } else {
    masukkan(shift && b.dataset.shift ? b.dataset.shift : b.dataset.token);
    setShift(false);
  }
});

$("hapus-riwayat").addEventListener("click", () => { riwayat.length = 0; gambarRiwayat(); });
$("tema").addEventListener("click", () => {
  const terang = document.body.classList.toggle("terang");
  try { localStorage.setItem("tema", terang ? "terang" : "gelap"); } catch (e) {}
});
try { document.body.classList.toggle("terang", localStorage.getItem("tema") === "terang"); } catch (e) {}

/* ========== EVENT KEYBOARD ========== */
const tk = x => `[data-token="${x}"]`, ak = x => `[data-aksi="${x}"]`;
const pintasan = {
  Enter: ak("hasil"), "=": ak("hasil"), Backspace: ak("del"), Escape: ak("bersih"), Delete: ak("bersih"),
  "*": tk("×"), x: tk("×"), "/": tk("÷"), ",": tk("."),
  s: tk("sin("), o: tk("cos("), t: tk("tan("), r: tk("√("), q: tk("²"),
  g: tk("log("), l: tk("ln("), p: tk("π"), e: tk("e"), a: tk("Ans"), d: ak("sudut")
};

document.addEventListener("keydown", ev => {
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const k = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
  const pemilih = pintasan[k] || (/^[0-9+\-.^()!]$/.test(k) ? tk(k) : null);
  if (!pemilih) return;
  ev.preventDefault(); // Enter tidak "mengklik ulang" tombol yang sedang fokus
  const b = document.querySelector(".papan " + pemilih);
  b.click();
  b.classList.add("ditekan");
  setTimeout(() => b.classList.remove("ditekan"), 120);
});

gambarRiwayat();
segarkan();