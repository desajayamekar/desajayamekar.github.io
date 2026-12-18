# Website Desa Jayamekar — Panduan gratis

Website ini disiapkan untuk dikelola oleh **satu admin utama** dari HP maupun komputer.
Pengunjung dapat membaca halaman publik tanpa login. Dashboard admin memakai Supabase
Auth dan berita disimpan di database sehingga bisa dilihat semua pengunjung.

## 1. Yang dibutuhkan
- Akun GitHub gratis: https://github.com/
- Akun Supabase gratis: https://supabase.com/
- Email admin yang bisa Anda akses.

Paket gratis punya batas pemakaian dan ketentuan layanan. Supabase dapat menonaktifkan
project gratis yang tidak aktif; cek ketentuan terbaru sebelum dipakai sebagai layanan
resmi jangka panjang. Domain `github.io` gratis; domain khusus tidak termasuk.

## 2. Siapkan database dan akun admin
1. Buat project baru di Supabase. Simpan password database di tempat aman.
2. Buka **Project Settings → API**. Salin **Project URL** dan **anon/public key**.
   Jangan pernah menaruh `service_role` key di website.
3. Buka **Authentication → Users → Add user**. Buat satu user dengan email dan password
   admin Anda. Gunakan kata sandi kuat dan jangan bagikan.
4. Setelah user dibuat, salin UUID user tersebut dari daftar Users.
5. Buka **SQL Editor → New query**, tempel seluruh isi `database.sql`, lalu jalankan.
6. Di SQL Editor jalankan perintah berikut, ganti UUID contoh dengan UUID user Anda:

   ```sql
   insert into public.admin_users (user_id)
   values ('GANTI-DENGAN-UUID-USER-ADMIN');
   ```

   Baris ini memberikan hak admin kepada akun tersebut. Jangan menambahkan pengguna lain
   jika Anda ingin menjadi satu-satunya admin.

## 3. Hubungkan website ke Supabase
1. Buka file `config.js`.
2. Ganti `ISI_URL_PROJECT_SUPABASE` dengan Project URL.
3. Ganti `ISI_ANON_PUBLIC_KEY` dengan anon/public key.
4. Simpan file. Anon key memang digunakan di website; keamanan data dijaga oleh RLS
   dan tabel admin_users. Jangan masukkan service_role key.

## 4. Terbitkan website gratis dengan GitHub Pages
1. Masuk GitHub dan buat repository baru bernama `jayamekar`.
2. Pilih **Public** dan buat repository.
3. Upload semua file di folder ini ke halaman utama repository (root), bukan ke subfolder.
4. Buka **Settings → Pages**.
5. Pada **Build and deployment**, pilih **Deploy from a branch**.
6. Pilih branch `main` dan folder `/(root)`, lalu Save.
7. Tunggu proses selesai. Alamat biasanya `https://NAMA-USERNAME.github.io/jayamekar/`.
   Jika nama akun GitHub Anda sendiri dipakai sebagai nama repository, format alamatnya
   dapat berbeda.
8. Buka alamat website tersebut. Tes Login Admin dan terbitkan berita uji coba.

## 5. Cara mengelola
- Buka `admin.html` dari alamat website, misalnya
  `https://NAMA-USERNAME.github.io/jayamekar/admin.html`.
- Login dengan email dan password admin.
- Isi judul dan berita, tambahkan foto bila perlu, lalu klik **Terbitkan berita**.
- Berita akan muncul di bagian Berita & Pengumuman pada halaman utama.
- Gunakan tombol Sembunyikan atau Hapus untuk mengelola berita.

## 6. Penting sebelum diumumkan ke masyarakat
- Website saat ini memakai lambang inisial JM, bukan logo/lambang resmi pemerintah.
- Lengkapi alamat kantor, nomor kontak, sejarah, visi-misi, struktur organisasi,
  nama pejabat, statistik, persyaratan layanan, dan foto setelah diverifikasi.
- Jangan unggah NIK, KK, nomor telepon pribadi warga, data kesehatan, atau dokumen
  kependudukan. Website ini bukan sistem penyimpanan data penduduk.
- Halaman informasi pelayanan saat ini hanya memberi informasi umum; belum ada
  pengajuan surat elektronik.
- Pastikan pemerintah desa menyetujui isi dan penggunaan nama “Website Resmi”.
- Untuk menjaga keamanan, aktifkan verifikasi email/atur kebijakan Auth sesuai kebutuhan,
  gunakan password unik, dan jangan bagikan akses admin.

## 7. Jika ada kendala
Jika website tidak memuat berita, periksa URL dan anon key pada `config.js`, pastikan
SQL sudah dijalankan, dan UUID admin sudah dimasukkan ke tabel `admin_users`.
Jika GitHub Pages belum aktif, cek tab Actions dan Settings → Pages.
