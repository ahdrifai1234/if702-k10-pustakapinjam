# 02. Arsitektur Sistem & Entity Relationship Diagram (ERD)

Seluruh diagram di bawah dirender otomatis oleh GitHub menggunakan **Mermaid**.

## 1. Arsitektur Deployment (Vercel + Managed MySQL)

Express.js dan front-end statis (`public/`) berjalan menjadi satu di **Vercel** (Node.js `26.x` LTS, _Fluid compute_), sedangkan database **MySQL** dipisahkan ke **TiDB Cloud Starter** (TLS port `4000`) untuk produksi dan MySQL 8 lokal sebagai cadangan demo.

```mermaid
flowchart LR
    U["Browser Pengguna<br/>(Peminjam / Petugas / Admin)"] -->|HTTPS| V["Vercel Platform<br/>(Node.js 26.x - Fluid compute)"]
    subgraph VercelApp["Monolith Modular: if702-k10-pustakapinjam"]
        FE["public/<br/>(HTML, CSS, JS)"]
        API["src/server.js<br/>(Express REST API + JWT/RBAC)"]
    end
    V --> FE
    V --> API
    API -->|TLS Port 4000<br/>mysql2/promise pool| DB[("TiDB Cloud Starter<br/>(MySQL-compatible)")]
    API -.->|Pengembangan / Cadangan| LOCAL[("MySQL 8 Lokal")]
```
