# Engine model TH Agent

## Sumber katalog

TH Agent memakai katalog dan login milik Pi. Tidak ada gateway model sendiri.

- Login provider dilakukan lewat **Web Settings → Login Provider Pi** atau `pi login` di server. Kredensial disimpan Pi di `~/.pi/agent/auth.json`; browser hanya menerima status, URL login, dan pesan prompt.
- Katalog model berasal dari runtime Pi (`ModelRuntime`) ditambah profil OpenAI-compatible di `~/.pi/agent/models.json`.
- Default provider adalah `openai-codex`, default model `openai-codex/gpt-5.6-luna`.
- Web Settings dan Telegram `/model` menampilkan **gabungan model dari semua provider yang sudah login** (OAuth) atau punya API key. Mengganti provider aktif tidak diperlukan untuk memakai model provider lain; provider aktif hanya menentukan default saat belum ada model yang dipilih.
- Untuk provider ber-API key, katalog Pi disaring dengan `GET <baseUrl>/models` milik akun (cache 5 menit). Model yang sudah dihentikan provider, misalnya `groq/llama-3.3-70b-versatile`, tidak lagi ditampilkan. Jika pemeriksaan gagal (jaringan, 401, balasan bukan JSON), katalog Pi dipakai apa adanya supaya model tidak hilang karena gangguan sesaat.
- Provider yang belum terhubung tetap muncul sebagai pilihan login, tetapi modelnya tidak masuk daftar.
- Jika belum ada provider terhubung, daftar model kosong. `/model` menjelaskan bahwa login diperlukan.
- ID gateway lama (`aiconnect`, `a2-codex`, `cliproxy`, `local-pi`) dan URL gateway lama dianggap tidak valid untuk routing. Pilihan lama yang tersimpan di `.env` atau `data/models.json` dialihkan ke model native agar tidak kembali ke gateway yang sudah tidak dipakai TH Agent.

## Katalog vs pilihan tampilan

- `~/.pi/agent/models.json`: profil provider kustom Pi.
- `data/models.json`: pilihan tampilan TH Agent, dengan `piProvider`, `piModels`, dan `piModelSelection` (`all` / `custom`).
- Web Settings dan Telegram `/model` menampilkan subset pilihan pengguna dari provider yang terhubung.
- Menghapus chip menyembunyikan model; input penambahan hanya menerima model yang ada di katalog provider aktif.
- **Tampilkan Semua** menghapus filter dan memakai katalog provider saat ini, bukan daftar fallback hardcoded.
- Filter kosong tetap kosong; tidak memunculkan model fallback yang tidak terhubung.
- Daftar lama yang sama persis dengan katalog lama dimigrasikan sebagai `all`; subset sebagai `custom`.

`GET /api/settings` menyediakan `options.piModels` (tampilan) dan `options.piAllModels` (katalog terhubung).
`GET /api/pi-auth/status` (perlu sesi admin) mengembalikan status login provider, model yang tersedia, dan alur login aktif tanpa kredensial.
Filter tampilan bukan pembatas keamanan atau batas pemakaian API.

## Aset Web UI

Web server menyajikan `public/` yang berada di samping source aplikasi. `PUBLIC_DIR` hanya dipakai bila tidak ada folder `public/` di sekitar source; ini mencegah salinan UI lama menutupi hasil deploy terbaru.

## Verifikasi

Dari `telegram-ai-agent/`:

```sh
npm test
npm run bundle
```

Tes meliputi katalog hanya-provider-terhubung, penolakan ID gateway lama, alur login Pi tanpa kebocoran kredensial, dan penyajian aset UI terbaru.
Uji inferensi nyata per provider juga diperlukan: model terdaftar tidak menjamin kuota/kesehatan akun upstream tersedia.
