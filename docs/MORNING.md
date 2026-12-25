# Günaydın — gece neler yapıldı, sabah ne yapacağız

## Özet

Planın 10 aşamasının hepsinin çekirdeği yazıldı, test edildi ve GitHub'a gönderildi. Her commit'te CI yeşil.

| Aşama | Durum |
|---|---|
| 0 Altyapı | ✅ |
| 1 Giriş + tasarım + 5 sekme | ✅ |
| 2 Dönem, dersler, haftalık program, Today, Calendar | ✅ |
| 3 AI belge okuyucu (program / syllabus / akademik takvim) | ✅ kod hazır — **API anahtarı bekliyor** |
| 4 Devamsızlık (ders sonu bildirimi, 3/4/5 uyarısı) | ✅ |
| 5 Notlar (parçalar, ödevler, sınavlar, harf, GPA, "ne lazım") | ✅ |
| 6 Dosyalar (yükleme, arama, AI ders önerisi) | ✅ — paylaş menüsü Apple hesabı bekliyor |
| 7 Sohbet asistanı (araçlar, onay, geri al, kaynak, hafıza) | ✅ kod hazır — **API anahtarı bekliyor** |
| 8 Sınav çalışma planı (takvime eklenir) | ✅ kod hazır — **API anahtarı bekliyor** |
| 9 Proaktif koç (sabah özeti, sınav/teslim uyarıları, sessiz saatler, günlük not) | ✅ |
| 10 Cilalama | kısmen — yeni dönem, harf skalası, not şablonu, yenileme, uygulama ikonu eklendi; TestFlight bekliyor |

Testler: mobil 83, backend 43 — hepsi geçiyor. Veritabanı güvenliği (RLS) gerçek Supabase üzerinde doğrulandı. Ayrıca geçici bir test kullanıcısıyla gerçek veritabanı + backend üzerinde uçtan uca test yapıldı (uygulamanın sorguları 19/19, asistanın araçları 16/17 — tek hata testin kendi varsayımıydı); bu test bir gerçek hata buldu ve düzeltildi (karar #43). Test kullanıcısı silindi, veritabanı boş.

Gece verdiğim tüm kararlar: [DECISIONS.md](DECISIONS.md) — beğenmediğini söyle, değiştiririz.

## Sabah sırayla yapılacaklar

1. **Supabase e-posta doğrulamasını kapat** — Authentication → Sign In / Providers → Email → *Confirm email* kapalı → Save.
2. **Watchman'i onar** — `brew reinstall watchman`
3. **Anthropic API anahtarı** — console.anthropic.com → API Keys → anahtarı `~/Projects/unipilot/backend/.env` dosyasındaki `ANTHROPIC_API_KEY=` satırına yapıştır (sohbete yazma).
4. **Backend'i başlat** (Mac ve iPhone aynı Wi-Fi'de):
   ```
   cd ~/Projects/unipilot/backend && .venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000
   ```
   Mac'in yerel IP'si değiştiyse `mobile/.env` içindeki `EXPO_PUBLIC_API_URL`'i güncelle (şu an `http://192.168.19.203:8000`).
5. **Uygulamayı aç** — yeni terminalde:
   ```
   cd ~/Projects/unipilot/mobile && npx expo start
   ```
   QR'ı iPhone kamerasıyla okut (Expo Go).
6. **Railway deploy** — anahtar varken backend'i Railway'e alalım mı? (Kullanıma göre ücretli, Hobby en az $5/ay.) Alınca telefon Mac'e bağlı kalmadan her yerden çalışır.
7. **Apple Developer hesabı** — başvurduysan durumunu söyle; paylaş menüsü, güvenilir bildirimler ve TestFlight için gerekiyor.

## Test listesi (iPhone'da)

- [ ] Kayıt ol → Today'de "Good morning, {adın}"
- [ ] Profile → Import Academic Calendar (veya Enter Dates Manually) → dönem oluştu
- [ ] Courses → Import → ders programı fotoğrafı → incele → Save → dersler ve saatler geldi
- [ ] Bir derse gir → Import from Syllabus → not parçaları, sınavlar, ödevler geldi
- [ ] Ders detayında Grades → bir parçaya puan gir → Current grade ve harf güncellendi
- [ ] Today → "Did you attend?" listesinde Attended / Missed → devamsızlık sayacı arttı
- [ ] Profile → Class check-ins aç → ders bitince bildirim geldi, bildirimden cevap verilebildi
- [ ] Profile → Morning summary & reminders aç; sessiz saatleri ayarla
- [ ] Bir derse dosya ekle (PDF/slayt) → "Searchable" oldu
- [ ] AI sekmesi → "What's on my schedule tomorrow?" → doğru cevap
- [ ] AI → "Physics midtermim 12 Nisan saat 10'da" (İngilizce yaz) → eklendi, Undo çalışıyor
- [ ] AI → "HW 1'den 18 aldım" → Proposed kartı → Confirm
- [ ] AI → dosyalarındaki bir konuyu sor → cevap altında dosya + sayfa çipi → tıklayınca açılıyor
- [ ] Bir sınav → Make a Study Plan → Add to Calendar → Today ve Calendar'da göründü
- [ ] Today'in üstünde Coach kartı
- [ ] Profile → AI cost this month artıyor
- [ ] Light / Dark tema geçişi, Sign Out / Sign In

## Bilinen eksikler

- iOS paylaş menüsü ("Share to UniPilot") — development build gerekiyor → Apple hesabı
- Uzaktan push bildirimleri ve TestFlight — Apple hesabı
- Dosya araması anahtar kelime tabanlı (embedding yok, karar #23)
- Çevrimdışıyken kayıt yapılamıyor, sadece okunuyor (karar #2)
