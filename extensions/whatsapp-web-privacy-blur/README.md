# WhatsApp Web Privacy Blur

Chrome/Edge Manifest V3 extension untuk memburamkan WhatsApp Web.

## Fitur

- Blur sidebar, nama, preview, isi pesan, gambar, video, dan media.
- Konten terbuka saat hover/focus.
- Pengaturan granular melalui popup extension:
  - nama kontak/grup di daftar chat
  - last chat / preview pesan
  - nama profile di header chat
  - isi pesan
  - avatar
  - gambar, video, dan media
  - status/story
- Blur dapat diaktifkan/nonaktifkan dari popup.
- Shortcut `Alt+B` untuk toggle blur.
- Tidak ada floating button di halaman WhatsApp.
- Sembunyikan chat tertentu berdasarkan nama kontak/grup melalui popup.
- Daftar chat tersembunyi tersimpan lokal di extension storage.
- Popup pengaturan dilindungi PIN lokal.
- PIN disimpan sebagai hash SHA-256, bukan teks biasa.
- Status dan daftar chat tersembunyi tersimpan di extension storage.
- `MutationObserver` menangani chat/pesan yang dimuat dinamis.

## Instalasi lokal

1. Buka `chrome://extensions` atau `edge://extensions`.
2. Aktifkan **Developer mode**.
3. Pilih **Load unpacked**.
4. Pilih folder `whatsapp-web-privacy-blur`.
5. Buka atau refresh `https://web.whatsapp.com`.

Selector WhatsApp Web dapat berubah sewaktu-waktu. Jika sebagian elemen tidak blur setelah update WhatsApp, selector di `content.js` perlu disesuaikan.

## Catatan keamanan PIN

PIN ini mengunci popup pengaturan agar orang lain tidak dapat membukanya secara langsung. PIN tidak mengenkripsi data dan tidak melindungi dari pengguna yang memiliki akses developer ke profil Chrome atau source extension.
