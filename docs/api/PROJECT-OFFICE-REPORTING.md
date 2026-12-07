# Project Office Reporting API

TH Blog dan Shopee AI Caption mengirim aktivitas publikasi ke Kantor 3D. Kantor menyimpan salinan untuk hari berjalan di `Asia/Jakarta` dan menghapusnya saat pukul 00.00 WIB atau saat layanan kembali aktif setelah tengah malam. Riwayat di aplikasi asal tidak berubah.

## Konfigurasi

Atur `PROJECT_REPORT_TOKEN` secara privat pada TH Agent dan project pengirim. Atur `PROJECT_REPORT_URL` pada project pengirim ke URL lengkap endpoint yang dapat dijangkau dari prosesnya.

## Kirim aktivitas

```http
POST /api/office/projects/report
Authorization: Bearer <PROJECT_REPORT_TOKEN>
Content-Type: application/json
```

```json
{
  "projectId": "th-blog",
  "projectName": "TH Blog",
  "activity": [{
    "id": "publish-123",
    "type": "article_published",
    "status": "success",
    "title": "Artikel terbit"
  }]
}
```

Gunakan `shopee-ai-caption` untuk Shopee AI Caption. Gunakan ID yang sama jika mengirim ulang laporan yang sama. `occurredAt` bersifat opsional; jika diisi, gunakan timestamp ISO 8601 dengan offset atau `Z`. Aktivitas di luar hari berjalan tidak disimpan. Jangan masukkan credential, caption lengkap, atau data pribadi ke judul atau ringkasan.

Endpoint baca terautentikasi: `GET /api/office/state` dan `GET /api/office/projects/activity`. File lokal default: `~/.th-agent/data/project-reports.json`.
