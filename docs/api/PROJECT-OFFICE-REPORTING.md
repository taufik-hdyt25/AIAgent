# Project Office Reporting API

TH Agent menerima status dari project lain dan menampilkannya di 3D Office Board.

## Konfigurasi

Tambahkan ke environment TH Agent:

```bash
PROJECT_REPORT_TOKEN=<random-secret>
```

Gunakan token khusus ini hanya untuk status project. Jangan gunakan `TH_ADMIN_AGENT_API_KEY`.

## Kirim status project

```http
POST /api/office/projects/report
Authorization: Bearer <PROJECT_REPORT_TOKEN>
Content-Type: application/json
```

Contoh Shopee AI Caption:

```bash
curl -fsS -X POST "$TH_AGENT_URL/api/office/projects/report" \
  -H "Authorization: Bearer $PROJECT_REPORT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "projectId": "shopee-ai-caption",
    "projectName": "Shopee AI Caption",
    "status": "working",
    "agent": "coder",
    "task": "Memperbaiki generator caption produk",
    "branch": "main",
    "commit": "abc123",
    "build": "passed",
    "test": "passed",
    "deploy": "success",
    "message": "Perubahan berhasil dipublish",
    "blockers": []
  }'
```

Contoh TH Blog daily report:

```bash
curl -fsS -X POST "$TH_AGENT_URL/api/office/projects/report" \
  -H "Authorization: Bearer $PROJECT_REPORT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "projectId": "th-blog",
    "projectName": "TH Blog",
    "status": "active",
    "reportDate": "2026-12-05",
    "summary": "3 artikel dibuat, 2 berhasil dipublish.",
    "metrics": {
      "articlesCreated": 3,
      "articlesPublished": 2,
      "publishFailed": 0
    },
    "lastArticle": {
      "title": "Cara Membuat Caption Produk dengan AI",
      "url": "https://thblog.web.id/posts/example"
    },
    "blockers": []
  }'
```

## Baca data

```http
GET /api/office/projects
GET /api/office/projects/shopee-ai-caption
GET /api/office/projects/th-blog
GET /api/office/daily-report
GET /api/office/project-events?limit=20
```

Data disimpan pada:

```text
~/.th-agent/data/project-reports.json
```

Board kantor membaca snapshot tersebut melalui `GET /api/office/state` dan melakukan polling setiap 2,5 detik.
