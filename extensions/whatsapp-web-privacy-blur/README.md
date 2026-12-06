# WhatsApp Web Privacy Blur

Chrome/Edge Manifest V3 extension untuk memburamkan WhatsApp Web.

## Fitur

- Blur sidebar, nama, preview, isi pesan, gambar, video, dan media.
- Konten terbuka saat hover/focus.
- Toggle floating `PB`.
- Shortcut `Alt+B`.
- Status tersimpan di extension storage.
- `MutationObserver` menangani chat/pesan yang dimuat dinamis.

## Instalasi lokal

1. Buka `chrome://extensions` atau `edge://extensions`.
2. Aktifkan **Developer mode**.
3. Pilih **Load unpacked**.
4. Pilih folder `whatsapp-web-privacy-blur`.
5. Buka atau refresh `https://web.whatsapp.com`.

Selector WhatsApp Web dapat berubah sewaktu-waktu. Jika sebagian elemen tidak blur setelah update WhatsApp, selector di `content.js` perlu disesuaikan.
