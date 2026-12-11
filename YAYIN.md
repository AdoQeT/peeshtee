# Yayın notları (v1.41.0)

## Sırayla yapılacaklar
1. Yeni kodu projeye kopyala. Eski dosyaların üstüne yaz; `.git` klasörün sende kalsın.
2. `npm ci && npm test && npm run build`
3. **Veritabanı kurallarını ayrıca yayınla.** `github_deploy.bat` bunu yapmaz:
   `npx firebase-tools login`
   `npx firebase-tools deploy --only database --project project-peeshtee`
4. Hemen ardından kodu push et (Vercel). Kurallar ve kod birlikte çıkmalı.
5. Kurucu tacı: profilde 👑 düğmesine bas, çıkan UID'yi Firebase Console > Realtime Database altında
   `admins/<UID> = true` olarak ekle, sonra tekrar bas.
6. Firebase Console'da `profiles` altında sana ait olmayan `isOwner: true` kayıtlarını ve şüpheli puanları sil.
7. Eski kurucu şifreleri git geçmişinde duruyor. Başka yerde kullanıldılarsa değiştir.
8. İki gerçek cihazla dene: oda kurma/katılma, arkadaş isteği, davet, lonca kurma/katılma, sesli sohbet.

## Bilinen sınırlar
- XP/ELO/galibiyet istemcide hesaplanıyor. Kurallar yalnızca aralık denetliyor; tam hile koruması sunucu tarafı (Cloud Functions) ister.
- Sesli sohbet için TURN sunucusu `.env.example` içindeki `VITE_TURN_*` değişkenleriyle eklenmeli.
- Telefon dik tutulduğunda oyun masası taşıyor; "telefonu yatay çevir" uyarısı çıkıyor ama kapatılabilir.
- `usePistiGame.ts` hâlâ ~2300 satır: kural ve puanlama motoru ayrıldı (testli), dağıtım/animasyon koreografisi hâlâ hook içinde. `UnoGameView.tsx` bölünmedi.
- Ad: `src/config/brand.ts` içindeki BRAND_NAME (şu an Deckly). `index.html`, `public/manifest.json`, README elle değişir.
- Erişilebilirlik tamamlanmadı (ekran okuyucu metinleri, pencerelerde odak yönetimi).

## Bu sürümde dikkat
- Zip'e `.env` koymadım. Elindeki `.env` içinde gerçek bir Discord webhook adresi var. Dosya `.gitignore`'da, ama
  hiç commit'lendiyse ya da bir yere yapıştırıldıysa Discord'dan webhook'u silip yenisini oluştur.
- Animasyon hissini `src/motion/config.ts` içindeki profillerden ayarlayabilirsin (`?motionlab=1` ile canlı denersin).
