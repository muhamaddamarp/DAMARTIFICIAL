# DAMARTIFICIAL

Asisten produktivitas berbasis web yang terinspirasi dari J.A.R.V.I.S. untuk mengatasi kebiasaan terdistraksi *game* saat *coding* atau mengerjakan tugas. Dirancang sebagai "alter-ego digital" yang bertugas mengingatkan fokus secara otomatis dan terukur.

**[Live Demo](https://muhamaddamarp.github.io/DAMARTIFICIAL/)**

## Fitur Utama

* **Live Holographic HUD Orb:** Inti visual dinamis berbasis HTML5 Canvas (partikel 3D) dan SVG prosedural (*radial waveform* & cincin skala) yang otomatis berubah warna dan animasi sesuai 4 status aplikasi (`Mode Siaga`, `Fokus`, `Main Game`, dan `Alert`).
* **Focus Timer & Sesi Game:** Mengatur durasi sesi fokus dan memantau waktu bermain *game* secara terpisah lengkap dengan catatan statistik harian (Fokus vs *Game*).
* **Anti-Distraction Guard & Pengingat Bertingkat:** Sistem pengingat aktif melalui *Web Notification*, nada *chime*, dan suara *Text-to-Speech (TTS)* berbahasa Indonesia dengan penyesuaian fonetik serta pemilih suara natural browser.
* **Target Tugas & Command Log:** Pencatatan daftar target harian, kontrol perintah cepat berbasis teks/suara, beserta riwayat aktivitas selama sesi berlangsung.
* **Penyimpanan Lokal (`localStorage`):** Seluruh data tugas, statistik fokus, dan pengaturan tersimpan otomatis di browser tanpa perlu *backend*.

## Tech Stack

* **Frontend:** HTML5, CSS3 (HUD Dark Interface, Responsive Bento Grid)
* **Visual & Animation:** HTML5 Canvas (3D Particle Projection), Procedural SVG
* **Logic & Browser APIs:** Vanilla JavaScript (ES6+), Web Speech API (TTS), Web Notification API, `localStorage`

## Struktur Proyek

```text
DAMARTIFICIAL/
├── assets/          # Ikon dan aset visual pendukung (logo AR)
├── index.html       # Struktur utama antarmuka HUD
├── styles.css       # Styling tema gelap, animasi orb, dan tata letak responsif
├── app.js           # Logika timer, partikel canvas, TTS, guard, dan localStorage
└── README.md        # Dokumentasi proyek
```
