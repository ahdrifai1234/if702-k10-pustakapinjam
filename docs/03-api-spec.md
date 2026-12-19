# 03. Spesifikasi REST API – PustakaPinjam

> **Base URL (Lokal):** `http://localhost:3000/api`  
> **Base URL (Produksi):** `https://<domain-vercel>.vercel.app/api`  
> **Autentikasi:** JWT melalui `HttpOnly` cookie (`token`) atau header `Authorization: Bearer <token>`  
> **Format Data:** `application/json` (kecuali ekspor CSV/PDF berupa file stream)

## 1. Standar Format Response

**Sukses:**

```json
{
  "success": true,
  "message": "Pesan singkat hasil operasi",
  "data": {}
}
```
