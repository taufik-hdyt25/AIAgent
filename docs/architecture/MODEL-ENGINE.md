# Engine model gabungan

## Sumber katalog

Untuk AiConnect / AIClient2API, set `AICONNECT_URL` ke URL root gateway (tanpa token di URL), misalnya `http://127.0.0.1:3013`.
TH Agent memakai `<AICONNECT_URL>/auto/v1` untuk katalog dan inferensi semua provider yang terhubung.
Endpoint provider lama pada gateway yang sama dinormalisasi ke endpoint gabungan saat Get Model / sinkronisasi.
Provider eksternal dengan origin lain tidak diubah. CLIProxy lama tetap memakai `/v1` ketika `AICONNECT_URL` tidak diset.

ID model dari gateway dipertahankan, termasuk prefix routing, misalnya:

- `openai-codex-oauth:gpt-5.6-luna`
- `gemini-antigravity:gemini-3-flash`

Jangan membuang prefix: mode `auto` gateway memerlukannya untuk memilih provider.
Nama/ID aktual mengikuti katalog gateway, bukan daftar hardcoded.

## Katalog vs pilihan tampilan

- `~/.pi/agent/models.json`: katalog lengkap provider, digunakan Pi CLI dan layanan TH Agent.
- `data/models.json`: pilihan tampilan TH Agent, dengan `piProvider`, `piModels`, dan `piModelSelection` (`all` / `custom`).
- Web Settings dan Telegram `/model` menampilkan subset pilihan pengguna. Katalog lengkap tetap tersedia di Pi CLI `/model`; pengaturan cycle native Pi tetap independen.
- Menghapus chip menyembunyikan model; input penambahan menyediakan saran dari seluruh katalog, termasuk model tersembunyi.
- **Tampilkan Semua** menghapus filter dan memakai katalog provider saat ini, bukan daftar fallback hardcoded.
- Filter kosong tetap kosong; tidak memunculkan model fallback yang tidak terhubung.
- Get Model, refresh status akun, perubahan kredensial, dan startup memperbarui katalog tanpa menimpa filter `custom`.
- Daftar lama yang sama persis dengan katalog lama dimigrasikan sebagai `all`; subset sebagai `custom`. ID lama tanpa prefix dipetakan hanya jika cocok unik.
- Model yang sementara hilang dari katalog tidak ditampilkan, tetapi preferensi filternya disimpan agar dapat muncul kembali.

`GET /api/settings` menyediakan `options.piModels` (tampilan) dan `options.piModelCatalog` (katalog).
`POST /api/models/sync-pi` mengembalikan `models` (tampilan), `catalog` (katalog), dan model aktif.
Filter tampilan bukan pembatas keamanan atau batas pemakaian API.

## Verifikasi

Dari `telegram-ai-agent/`:

```sh
node --test test/model-*.test.js
npm run bundle
```

Tes meliputi normalisasi URL, migrasi ID, refresh katalog, filter kosong, provider save/default, tambah/hapus, dan reset melalui HTTP.
Uji inferensi nyata per provider juga diperlukan: model terdaftar tidak menjamin kuota/kesehatan akun upstream tersedia.
