# 📦 Manajer Inventaris Perusahaan

Sistem inventaris internal untuk melacak stok barang. Catat transaksi pembelian & penjualan berdasarkan **kode barang**, lihat stok terkini, dan jelajahi riwayat transaksi lengkap.

> 🇮🇩 **Bahasa Indonesia** | 💰 **Rupiah (Rp)** | ☁️ **Vercel Ready** | 🐘 **PostgreSQL (Neon)**

---

## 🚀 Mulai Cepat

### 1. Backend API
```bash
npm install
node api/index.js
# Berjalan di http://localhost:3001
```

### 2. Frontend React
```bash
cd client
npm install
npm run dev
# Berjalan di http://localhost:5173
```

### 3. Buka Aplikasi
Buka **http://localhost:5173** lalu **daftar akun baru**.

---

## ☁️ Deploy ke Vercel

1. Push project ini ke GitHub
2. Import ke [Vercel](https://vercel.com)
3. Set environment variable:
   ```
   DATABASE_URL=postgresql://neondb_owner:...@ep-....neon.tech/neondb?sslmode=require
   ```
4. Deploy!

Struktur project sudah Vercel-compatible:
- `/api/index.js` → serverless function (semua endpoint API)
- `/client/` → React SPA (static build)
- `vercel.json` → konfigurasi routing

---

## 🔑 Fitur

| Tab | Fungsi |
|-----|--------|
| 📋 **Inventaris** | Lihat semua barang & stok. Tambah barang baru (kode + nama). Badge status: Tersedia / Stok Menipis / Stok Habis. |
| 🛒 **Pembelian** | Catat pembelian. **Ketik kode barang** (bukan dropdown). Jika kode baru, isi nama untuk otomatis membuat barang. Stok bertambah otomatis. |
| 💰 **Penjualan** | Catat penjualan. Ketik kode barang — cek stok dulu. Diblokir jika stok tidak cukup. Validasi server-side. |
| 📜 **Riwayat** | Log transaksi lengkap. Filter: Tipe (Beli/Jual), Kode Barang, Rentang Tanggal. Total Pembelian & Penjualan. |

---

## 🏗️ Tech Stack

| Layer | Teknologi |
|-------|-----------|
| **Frontend** | React 18 + Vite + React Router + Axios |
| **Backend** | Node.js + Express (Vercel Serverless) |
| **Database** | PostgreSQL (Neon) via `pg` |
| **Auth** | JWT + bcryptjs |
| **Format** | Rupiah (Rp) dengan pemisah ribuan (.) |

---

## 📁 Struktur Project

```
coding 2/
├── api/
│   └── index.js              # Express API (Vercel serverless entry)
├── lib/
│   └── db.js                 # PostgreSQL pool + helpers
├── client/
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── api.js            # Axios + JWT interceptor
│       ├── utils/format.js   # formatRupiah, formatNumber
│       ├── context/AuthContext.jsx
│       ├── pages/
│       │   ├── LoginPage.jsx
│       │   ├── DashboardLayout.jsx
│       │   ├── InventoryTab.jsx
│       │   ├── BuyTab.jsx
│       │   ├── SellTab.jsx
│       │   └── HistoryTab.jsx
│       └── styles/app.css
├── vercel.json
├── package.json
└── README.md
```

---

## 📡 API Endpoints

| Method | Route | Auth | Deskripsi |
|--------|-------|------|-----------|
| POST | /api/auth/register | ❌ | Daftar akun |
| POST | /api/auth/login | ❌ | Login (dapat JWT) |
| GET | /api/auth/me | ✅ | Info user |
| GET | /api/items | ✅ | List inventaris |
| POST | /api/items | ✅ | Tambah barang |
| GET | /api/items/:code | ✅ | Detail barang |
| POST | /api/transactions/buy | ✅ | Catat pembelian |
| POST | /api/transactions/sell | ✅ | Catat penjualan |
| GET | /api/transactions | ✅ | List transaksi |

---

## 💡 Catatan

- **Kode barang diketik manual**, bukan pilih dropdown. Inventaris otomatis terupdate saat ada kode unik.
- Saat pembelian dengan kode baru, isi **Nama Barang Baru** untuk otomatis membuat item.
- Harga menggunakan **Rupiah** dengan format pemisah ribuan: `Rp 8.500.000`
- Semua validasi stok dilakukan **server-side** — backend adalah sumber kebenaran.
- Database PostgreSQL di-hosting di **Neon** (serverless PostgreSQL).
