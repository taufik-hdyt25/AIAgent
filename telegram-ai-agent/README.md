<p align="center">
  <img src="public/logo.png" width="160" alt="TH Agent Logo" style="border-radius: 24px;" />
</p>

<h1 align="center">⚡ TH Agent</h1>

<p align="center">
  <strong>Autonomous AI Coding Assistant & Server Automation powered by Pi & Telegram</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-v26-68a063?style=flat-square&logo=node.js" alt="Node.js 26" />
  <img src="https://img.shields.io/badge/Engine-Pi%20CLI-8b5cf6?style=flat-square" alt="AI Engines" />
  <img src="https://img.shields.io/badge/Platform-Telegram%20Bot-229ED9?style=flat-square&logo=telegram" alt="Telegram" />
</p>

---

**TH Agent** adalah asisten AI coding & server automation cerdas berbasis Node.js & grammY yang menjalankan Pi Coding Agent (`pi`) memakai login dan katalog model bawaan Pi, memungkinkan Anda mendelegasikan tugas coding langsung dari chat Telegram ke repository di server/VPS.

---

## 📋 Fitur Utama

- **Web UI Settings Control Panel:** Dashboard web modern di `http://localhost:3030` untuk mengatur `BOT_TOKEN`, `ALLOWED_TELEGRAM_IDS`, pilihan default model AI, dan menguji token secara instan tanpa mengedit file secara manual.
- **Otorisasi Ketat:** Hanya Telegram User ID yang terdaftar dalam `ALLOWED_TELEGRAM_IDS` yang dapat berinteraksi dengan bot.
- **Isolasi Branch Git:** Setiap tugas coding dieksekusi di branch terpisah (`agent/task-<timestamp>`), menjaga branch utama tetap bersih.
- **Kredensial Pi:** Login provider disimpan di `~/.pi/agent/auth.json` pada server; Web Settings hanya menerima status, bukan token.
- **Manajemen Proses Aman:** Menjalankan `pi` dengan Process Group (`detached: true`) sehingga pembatalan (`/cancel`) atau timeout mematikan seluruh pohon proses (termasuk compiler, linter, atau subprocess lainnya).
- **Penanganan Otomatis `projects.json`:** Dibuat otomatis jika belum ada.

---

## ⚙️ Engine Pi dan Login Provider

TH Agent menjalankan **Pi Coding Agent CLI (`pi`)** dengan model default `openai-codex/gpt-5.6-luna`. Masuk lewat **Web Settings → Login Provider Pi** (memerlukan `WEB_AUTH_PASS`) atau lewat `pi login` pada server. Pi menyimpan OAuth/API key di `~/.pi/agent/auth.json`; browser hanya menerima status dan tautan login. Dropdown Web Settings dan perintah Telegram `/model` memakai katalog Pi. Profil OpenAI-compatible custom dapat dibuat terpisah dari Web Settings.

```dotenv
PI_PROVIDER=openai-codex
PI_MODEL=openai-codex/gpt-5.6-luna
```

Jalankan Pi CLI dari proses bot dengan stdin tertutup. Contoh untuk uji manual lewat SSH: `ssh -n vps-th 'pi -p --provider openai-codex --model gpt-5.6-luna "Reply OK" </dev/null'`. Pi CLI membaca stdin piped sampai EOF sebelum memproses prompt.

Container AI Connect dan `/pi-api/` yang dipakai layanan lain **tidak** dihapus, tetapi TH Agent tidak lagi memakai login, katalog, atau rute gateway tersebut.

---

## ⚡ Instalasi Cepat Sekali Jalan (One-Line Installer)

### 🍎 macOS, 🐧 Linux VPS & 🍓 Raspberry Pi:
```bash
bash -c "$(curl -fsSL https://raw.githubusercontent.com/taufik-hdyt25/AIAgent/main/install.sh)"
```

### 🪟 Windows (PowerShell):
Buka **PowerShell** (Run as Administrator / User biasa) dan jalankan:
```powershell
irm https://raw.githubusercontent.com/taufik-hdyt25/AIAgent/main/telegram-ai-agent/install.ps1 | iex
```
*(Atau jalankan file `install.bat` dengan klik dua kali).*

Atau jika sudah melakukan git clone:
```bash
./install.sh
```

### Apa yang Dilakukan Installer Ini Secara Otomatis?
1. Mengunduh repository ke folder `telegram-ai-agent` (jika belum di-clone).
2. Memeriksa & memasang runtime **Node.js**, **Pi Coding Agent CLI (`pi`)**, dan binary runner.
3. Menyiapkan folder kerja, file `.env`, dan model AI default.
4. **Auto-Start & Background Service:** Mengonfigurasi bot agar langsung berjalan di latar belakang dan otomatis aktif kembali saat komputer/VPS menyala (*auto-start on boot*).
5. Di Linux VPS & Raspberry Pi: Memberikan opsi instalasi **systemd service** (sangat ringan ~60MB RAM) atau **Docker Container**.
6. Mengaktifkan **Web UI Control Panel** di `http://localhost:3030` (atau IP server Anda).

### Autentikasi / Login CLI:
Cukup jalankan:
```bash
./auth.sh
```
Sesi login Anda akan tersimpan secara persisten sehingga tidak perlu login berulang kali.

---

### 🍓 Menjalankan 24/7 di Raspberry Pi (Pi 3 / 4 / 5 / Zero 2W)

TH Agent sangat hemat daya dan RAM (~60MB), menjadikannya sangat ideal dijalankan 24/7 di Raspberry Pi tanpa perlu membiarkan laptop/Mac terus menyala:

```bash
# 1. Clone repository
git clone https://github.com/taufik-hdyt25/AIAgent.git
cd AIAgent

# 2. Pasang dependensi
npm install

# 3. Aktifkan auto-start systemd 24/7 (otomatis hidup saat Raspberry Pi dinyalakan)
bash scripts/setup-pi-autostart.sh
```
* **Cek status bot:** `sudo systemctl status th-agent`
* **Cek live logs:** `tail -f logs/pi-service.log`
* **Restart bot:** `sudo systemctl restart th-agent`
* **Hentikan bot:** `sudo systemctl stop th-agent`

---

## 🚀 Panduan Instalasi Manual (Tanpa Docker)

### 1. Prasyarat
- Node.js v20+ atau v22+
- Git
- Pi Coding Agent CLI (`pi`) terpasang (`pi --version`); provider yang dipakai harus sudah login di Pi

### 2. Setup Project
```bash
# Clone atau masuk ke direktori
cd "agent AI"

# Install dependencies
npm install

# Buat konfigurasi .env
cp .env.example .env
```

Edit file `.env` dan isi token Anda:
```dotenv
BOT_TOKEN=123456789:ABCdefGHIjklMNOpqrSTUvwxyz
ALLOWED_TELEGRAM_IDS=987654321
PI_PROVIDER=openai-codex
PI_MODEL=openai-codex/gpt-5.6-luna
WEB_AUTH_PASS=atur-password-admin-di-server
WEB_HOST=0.0.0.0  # 127.0.0.1 untuk Mac lokal, 0.0.0.0 untuk VPS
```

> Installer lama mungkin masih memasang gateway AI Connect untuk layanan lain. TH Agent tidak memakai variabel atau kredensial gateway tersebut.

### 3. Daftarkan Project
Anda bisa menambahkan project secara manual di `data/projects.json`:
```json
{
  "my-app": {
    "path": "/absolute/path/to/my-app",
    "description": "Aplikasi Web Utama"
  }
}
```
Atau gunakan perintah Telegram `/clone nama https://github.com/owner/repo.git`.

### 4. Jalankan Bot

#### Mode Development / Bot & Web UI:
```bash
npm start
```
Saat dijalankan, Web UI Control Panel otomatis dapat diakses di browser: `http://localhost:3030`.

#### Hanya Menjalankan Web UI Settings (Tanpa Bot):
```bash
npm run ui
```

#### Mode Produksi (Service Manager):
macOS memakai **launchd** (`com.taufik.th-agent`), Linux VPS memakai **systemd** (`th-agent`). Keduanya dikonfigurasi otomatis oleh `install.sh`.

```bash
# macOS
launchctl load ~/Library/LaunchAgents/com.taufik.th-agent.plist
launchctl kickstart -k gui/$(id -u)/com.taufik.th-agent   # restart
tail -f ~/.th-agent/logs/bot.log

# Linux
systemctl --user restart th-agent
journalctl --user -u th-agent -f
```

---

## 💬 Daftar Perintah Telegram

| Perintah | Deskripsi |
| :--- | :--- |
| `/start` | Menampilkan pesan selamat datang, status engine, model, dan panduan fitur |
| `/files` | Melihat daftar file dan gambar yang pernah diunggah ke server (`uploads/`) |
| `/exec <cmd>` | Menjalankan perintah terminal langsung di server (misal: `/exec python3 uploads/...`) |
| `/queue` / `/antrean` | Melihat daftar antrean instruksi AI yang sedang menunggu giliran |
| `/clearqueue` | Mengosongkan seluruh antrean instruksi yang menunggu |
| `/model` | Membuka menu pemilihan model AI untuk Pi Coding Agent CLI |
| `/status` | Melihat status task aktif, status antrean, engine, & model yang aktif |
| `/mode [orchestrator\|balanced\|strict]` | Mengatur mode otonomi agent: seberapa sering ia berhenti untuk bertanya |
| `/reset` / `/new` | Memulai sesi obrolan baru dari awal (reset memori percakapan) |
| `/cancel` | Menghentikan task yang sedang diproses / membatalkan antrean |

---

## 📂 Penerimaan File & Gambar Serta Eksekusi

Bot mendukung penerimaan file kode, skrip, data, dan gambar secara langsung dari chat Telegram:

### 1. Mengirim & Mengeksekusi File/Skrip
- Kirim file skrip seperti `.py`, `.js`, `.sh`, `.php`, `.json`, `.csv`, `.zip` dll. ke chat bot Telegram.
- **Dengan Caption:** Beri caption instruksi seperti:
  * _"jalankan script ini"_
  * _"eksekusi file ini dengan python3 dan cek outputnya"_
  * _"analisis file ini dan perbaiki bug di dalamnya"_
- File otomatis diunduh dan disimpan di folder `./uploads/`.
- Agent AI (`pi`) akan menerima path file beserta cuplikan isinya, lalu mengeksekusi langsung di terminal server dan mengembalikan hasil outputnya ke Telegram!

### 2. Mengirim Gambar / Screenshot Error
- Kirim foto/screenshot terminal error, diagram alur, atau desain UI.
- Agent AI akan menganalisis gambar/teks error tersebut dan memberikan solusi atau perbaikan kode pada project terkait.

### 3. Eksekusi Cepat Shell (`/exec`)
- Jika ingin menjalankan perintah shell langsung tanpa melalui AI:
  ```bash
  /exec python3 uploads/nama_file.py
  /exec ls -la uploads
  /exec node uploads/app.js
  ```



---

## 🤖 Full Automation: GitHub Issue ke Server Deployment

TH Agent kini mendukung otomasi penuh end-to-end tanpa perlu membuka terminal atau IDE manual:

```
[Issue Baru GitHub] ──> [AI Auto-Analyze] ──> [Notifikasi & Analisis ke Tele]
                                                        │
[Deploy ke Server] <── [Review & Merge PR] <── [Auto-Fix & Draft PR di GitHub]
   (via Chat Tele)
```

### Alur Kerja 5 Langkah:
1. **Issue Baru Terdeteksi:** Background Watcher memantau repositori GitHub yang didaftarkan (misal: setiap 5 menit atau via `/checkissues`).
2. **Auto-Analyze:** Jika `autoAnalyze` aktif (default), AI otomatis mengambil detail issue, mendiagnosis akar masalah, dan mengirim laporan analisis ke Telegram lengkap dengan tombol aksi interaktif.
3. **Auto-Fix & Draft PR:**
   - Dijalankan otomatis jika opsi `autoFix` aktif, atau dengan 1-klik tombol `🛠️ Bikin Fix & Draft PR` / command `/autofix <url>`.
   - AI otomatis mengklon/memperbarui repo, membuat branch `fix/issue-<no>`, memperbaiki file kode yang bermasalah, memverifikasi, melakukan commit, push branch, dan membuka **Draft Pull Request** di GitHub.
4. **Review & Merge:** Anda menerima tautan Draft PR langsung di Telegram. Tinggal klik tautan untuk memeriksa diff kode di GitHub dan klik tombol **Merge Pull Request**.
5. **Deploy ke Server via Chat Telegram:**
   - Cukup ketik `/deploy` di chat Telegram atau klik tombol inline `🚀 Deploy ke Server`.
   - Bot akan menjalankan perintah deployment yang telah dikonfigurasi (misal: `git pull && npm install && launchctl kickstart -k gui/$(id -u)/com.taufik.th-agent` atau `docker compose up -d`), lalu mengirimkan laporan status dan durasi deploy ke Telegram.

### Perintah Terkait Otomasi:
- `/watched` - Cek status repositori dan fitur otomasi aktif
- `/watchrepo <owner/repo>` - Daftarkan repositori baru untuk dipantau
- `/checkissues` - Pengecekan manual instan untuk mendeteksi issue baru
- `/autoanalyze [on|off]` - Mengaktifkan / menonaktifkan analisis AI otomatis
- `/autopr [on|off]` - Mengaktifkan / menonaktifkan pembuatan Draft PR otomatis
- `/autofix <url_issue>` - Menjalankan proses perbaikan dan pembukaan Draft PR untuk issue tertentu
- `/deploy [target]` - Menjalankan proses deployment ke server
- `/setdeploy <command>` - Mengubah perintah shell yang dijalankan saat deploy

---

## 🛡️ Alur Kerja Git Setelah Task Selesai
1. Bot akan mengirimkan ringkasan hasil task dan nama branch (`agent/task-<timestamp>` atau `fix/issue-<no>`).
2. Masuk ke folder project di server/VPS:
   ```bash
   cd /path/to/project
   git diff main
   ```
3. Uji hasil perubahan:
   ```bash
   npm run test # atau build
   ```
4. Jika puas, gabungkan perubahan ke branch utama:
   ```bash
   git switch main
   git merge fix/issue-...
   ```
