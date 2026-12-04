# DAMARTIFICIAL

Asisten produktivitas berbasis web yang terinspirasi dari J.A.R.V.I.S. untuk mengatasi kebiasaan terdistraksi *game* saat *coding* atau mengerjakan tugas. Dirancang sebagai "alter-ego digital" yang bertugas mengingatkan fokus secara otomatis dan terukur.

---

## Fitur Utama

- **Focus Timer & Sesi Manual:** Mengatur durasi sesi fokus dan memantau waktu bermain *game* secara terpisah.
- **Anti-Distraction Guard:** Sistem pengingat aktif melalui *Web Notification* agar sesi istirahat atau bermain tidak kebablasan.
- **Target Tugas & Command Log:** Pencatatan daftar target harian beserta riwayat aktivitas (*command log*) selama sesi berlangsung.
- **Penyimpanan Lokal (`localStorage`):** Seluruh data tugas, catatan fokus, dan pengaturan tersimpan otomatis di browser tanpa perlu *backend*.

---

## Tech Stack

- **Frontend:** HTML5, CSS3 (HUD Dark Interface)
- **Logic & Storage:** Vanilla JavaScript (ES6+), Web Notification API, `localStorage`

---

## Struktur Proyek

```text
DAMARTIFICIAL/
├── assets/          # Ikon dan aset visual pendukung
├── index.html       # Struktur utama antarmuka HUD
├── styles.css       # Styling tema gelap dan tata letak responsif
├── app.js           # Logika timer, notifikasi, command log, dan localStorage
└── README.md        # Dokumentasi proyek
