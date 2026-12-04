# AntiRot — Anti-Brain-Rot Sanal Münazara Platformu

Yapay zeka kullanımının eleştirel düşünme ve araştırma becerilerini köreltmesine karşı geliştirilen **AntiRot**, kullanıcıları zıt kutuplu konularda eşleştiren, **15 dakika yapay zekasız araştırma** + **20 dakika yazılı münazara** sunan bir platformdur.

## Proje Yapısı

- `apps/web/` — Next.js 15 (App Router, TypeScript, Tailwind CSS) + Supabase (`@supabase/ssr`, Realtime)
- `apps/extension/` — **AntiRot Guard** Chrome/Edge Manifest V3 tarayıcı uzantısı (aktif oturumlarda yapay zeka sitelerini otomatik engeller)
- `supabase/` — PostgreSQL şeması, RLS güvenlik politikaları, atomik RPC fonksiyonları ve Türkçe münazara konu havuzu

## Kurulum

### 1. Bağımlılıkları Yükle
```bash
npm install
```

### 2. Supabase Veritabanını Hazırla
1. Supabase Dashboard üzerinden yeni bir proje oluştur (veya mevcut projeni kullan).
2. **SQL Editor** sekmesinde şu dosyaları sırasıyla çalıştır:
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/migrations/0002_rls_policies.sql`
   - `supabase/migrations/0003_rpc_functions.sql`
   - `supabase/seed.sql`
3. `apps/web/.env.local.example` dosyasını `apps/web/.env.local` olarak kopyala ve `NEXT_PUBLIC_SUPABASE_URL` ile `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` değerlerini gir.

### 3. AntiRot Guard Tarayıcı Uzantısını Kur (Chrome / Edge)
1. Tarayıcıda `chrome://extensions` adresini aç.
2. Sağ üstten **Geliştirici Modu (Developer Mode)** anahtarını aç.
3. **Paketlenmemiş öğe yükle (Load unpacked)** butonuna tıklayıp `apps/extension` klasörünü seç.

### 4. Web Uygulamasını Başlat
```bash
npm run dev
```
Ardından `http://localhost:3000` adresini açabilirsin.
