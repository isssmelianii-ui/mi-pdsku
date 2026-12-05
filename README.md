# E-Commerce Microservices

Repository ini berisi sistem e-commerce berbasis microservices dengan autentikasi JWT di API Gateway. Client hanya mengakses gateway; service dan database hanya tersedia di jaringan internal Docker Compose.

## 1. Architecture

### Service Overview

| Service | Technology | Database | Container port |
|---|---|---|---:|
| API Gateway | Node.js, Express | - | 8080 (public) |
| Product Service | Node.js, Express | MySQL 8 | 3000 (internal) |
| Cart Service | Laravel | PostgreSQL 16 | 3001 (internal) |
| Review Service | Python, Flask | MongoDB 7 | 3002 (internal) |
| Order Service | Laravel | MySQL 8 | 3003 (internal) |

### Architecture Diagram

```mermaid
flowchart TD
    Client[React / API Client]
    Client --> Gateway[API Gateway :8080]

    Gateway --> Product[Product Service :3000]
    Gateway --> Cart[Cart Service :3001]
    Gateway --> Review[Review Service :3002]
    Gateway --> Order[Order Service :3003]

    Product --> ProductDB[(MySQL)]
    Cart --> CartDB[(PostgreSQL)]
    Review --> ReviewDB[(MongoDB)]
    Order --> OrderDB[(MySQL)]

    Cart --> Product
    Review --> Product
    Order --> Product
    Order --> Cart
```

Order Service berkomunikasi dengan Product Service untuk validasi produk dan harga, serta Cart Service untuk mengambil isi keranjang dan menyelesaikan checkout. Cart Service dan Review Service juga menggunakan Product Service sesuai konfigurasi masing-masing.

## 2. Requirements

Pastikan perangkat sudah memiliki:
- Docker
- Docker Compose
- Git
- Insomnia atau API client sejenis

## 3. Running the Application

Clone repository:

```bash
git clone https://github.com/isssmelianii-ui/mi-pdsku.git
cd mi-pdsku
```

Build dan jalankan seluruh service:

```bash
docker compose up --build -d
```

Periksa status container:

```bash
docker compose ps
```

Lihat log seluruh service:

```bash
docker compose logs -f
```

Lihat log Order Service:

```bash
docker compose logs -f order-service
```

Hentikan container:

```bash
docker compose down
```

Database menggunakan named volumes agar data tetap tersedia setelah container dihentikan. Hindari `docker compose down --volumes` apabila data database ingin dipertahankan.

## 4. API Endpoints

### Product Service

Diakses melalui API Gateway: `http://localhost:8080`

| Method | Endpoint | Description |
|---|---|---|
| GET | `/products` | Get all products |
| GET | `/products/{id}` | Get product by ID |
| POST, PUT, PATCH, DELETE | `/products[/{id}]` | Hanya admin |

### Cart Service

Diakses melalui API Gateway: `http://localhost:8080`

| Method | Endpoint | Description |
|---|---|---|
| GET, DELETE | `/carts/{userId}` | Perlu login; hanya pemilik atau admin |
| POST | `/carts` | Perlu login; `user_id` harus milik sendiri |
| PUT, DELETE | `/carts/items/{id}` | Perlu login; service memeriksa kepemilikan item |

Cart Service berkomunikasi dengan Product Service untuk memvalidasi produk sebelum item ditambahkan ke keranjang.

### Review Service

Diakses melalui API Gateway: `http://localhost:8080`

| Method | Endpoint | Description |
|---|---|---|
| POST | `/reviews` | Create review (perlu login; `user_id` harus milik sendiri) |
| GET | `/reviews/product/{product_id}` | Get reviews by product (publik) |

### Order Service

Diakses melalui API Gateway: `http://localhost:8080`

| Method | Endpoint | Description |
|---|---|---|
| POST | `/orders` | Create order / checkout (perlu login; `user_id` harus milik sendiri) |
| GET | `/orders/{id}` | Get order detail (perlu login; service memeriksa kepemilikan) |
| GET | `/orders/user/{userId}` | Get orders by user (hanya milik sendiri atau admin) |
| PATCH | `/orders/{id}/pay` | Pay an order (perlu login; service memeriksa kepemilikan) |

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/auth/login` | Login dan memperoleh JWT |
| GET | `/auth/me` | Profil pengguna dari token (perlu login) |

Akun belajar: `budi`, `siti`, atau `admin`; password ketiganya `rahasia123`. Jangan gunakan akun contoh atau password ini di lingkungan produksi.

Semua endpoint yang tidak tercantum dalam kebijakan gateway ditolak. Penulisan review dan operasi yang membutuhkan kepemilikan objek juga diverifikasi di service terkait.

Endpoint login dibatasi hingga 10 percobaan per menit per IP secara default; `LOGIN_LIMIT` dapat mengubah batas tersebut.

#### Create Order

Request:

```http
POST /orders
Content-Type: application/json
Authorization: Bearer <token>
```

```json
{
  "user_id": 1
}
```

Order Service mengambil item dari keranjang, memvalidasi produk dan stok, membuat order beserta order items, kemudian menyimpan snapshot harga produk pada saat transaksi.

#### Response Status

| HTTP Status | Meaning |
|---|---|
| 201 | Order berhasil dibuat |
| 404 | Order atau resource tidak ditemukan |
| 409 | Konflik transaksi, misalnya keranjang kosong atau stok tidak mencukupi |
| 422 | Validasi request gagal |
| 503 | Service dependency tidak tersedia |

## 5. Environment Configuration

Variabel utama yang digunakan melalui Docker Compose:

| Service | Environment Variables |
|---|---|
| Product Service | `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` |
| Cart Service | `DB_CONNECTION`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`, `PRODUCT_SERVICE_URL`, `LOG_CHANNEL` |
| Review Service | `HOST`, `PORT`, `FLASK_DEBUG`, `MONGO_URI`, `MONGO_DB_NAME`, `PRODUCT_SERVICE_URL` |
| Order Service | `APP_URL`, `DB_CONNECTION`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`, `PRODUCT_SERVICE_URL`, `CART_SERVICE_URL`, `LOG_CHANNEL` |
| API Gateway | `PORT`, `PRODUCT_URL`, `CART_URL`, `REVIEW_URL`, `ORDER_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `LOGIN_LIMIT` |

Hanya port gateway `8080` yang dibuka ke host. Port service dan database tetap tersedia untuk komunikasi internal Compose, tetapi tidak dapat dipanggil langsung dari browser atau API client. React memakai `VITE_GATEWAY_URL=http://localhost:8080` di `ecommerce-ui/.env`.

Untuk menjalankan Docker Compose, salin `.env.example` di root repository menjadi `.env`, lalu isi `JWT_SECRET` dengan secret acak minimal 32 byte. Contoh membuat secret 256-bit:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Compose dan Gateway akan menolak secret yang kosong atau kurang dari 32 byte. Untuk menjalankan Gateway langsung, gunakan `gateway/.env.example` sebagai template `gateway/.env`. Template environment Order Service tersedia di `order-service/.env.example`. Jangan memasukkan file `.env` yang berisi kredensial atau rahasia ke repository publik.

## 6. Order Service Design Decisions

- Order Service dipisahkan dari Product Service dan Cart Service.
- Komunikasi antarlayanan menggunakan HTTP.
- Data order dan order items disimpan dalam database Order Service.
- Harga produk disimpan sebagai snapshot pada order item agar perubahan harga produk berikutnya tidak mengubah riwayat transaksi.
- Validasi produk dan stok dilakukan sebelum order diselesaikan.
- Kegagalan komunikasi dengan service dependency ditangani menggunakan response error yang sesuai.
- Kegagalan pengosongan cart ditangani agar kegagalan proses tersebut tidak dianggap berhasil tanpa konfirmasi.

## 7. Limitations

- Checkout bergantung pada ketersediaan Product Service dan Cart Service.
- Setiap service memiliki database terpisah.
- Konfigurasi Docker Compose ditujukan untuk lingkungan development.
- Pembayaran saat ini berupa perubahan status order menjadi PAID, bukan integrasi payment gateway.

## 8. Repository Structure

```text
mi-pdsku/
|-- cart-service/
|-- product-service/
|-- review-service/
|-- order-service/
|-- docker-compose.yml
|-- README.md
```

## 9. Testing

Pengujian API dilakukan menggunakan Insomnia. Pengujian Order Service mencakup:
- Health check.
- Checkout order.
- Validasi user ID.
- Pengambilan detail order.
- Pengambilan daftar order berdasarkan user.
- Pembayaran order.
- Skenario kegagalan transaksi dan komunikasi antarlayanan.

## 10. Demo

Video demonstrasi sistem: **TBA**

## 11. Submission Information

- **Repository:** https://github.com/isssmelianii-ui/mi-pdsku
- **Demo Video:** TBA
- **Final Commit SHA:** TBA






