# Oyun Salonu

Arkadaşlarla her biri kendi telefonundan oynanan oyunlar. Açılış sayfası oyun listesidir; her oyunun kendi adresi vardır.

| Oyun | Adres | Açıklama |
| --- | --- | --- |
| Gedik | `/gedik` | Osmanlı kuşatmasında geçen, gizli rollü tünel kazma kart oyunu (3–10 kişi). Tasarım: `Gedik — Oyun Tasarım Dokümanı (GDD) (1).md` |
| Divan | `/divan` | Divan-ı Hümayun'da gizli rollü sosyal çıkarım oyunu (5–10 kişi, sadece online). Tasarım: `Divan — Oyun Tasarım Dokümanı (GDD).md` |

## Yeni oyun eklemek

1. Kuralları `packages/game-<oyun>/` içinde saf TypeScript olarak yaz ve `@salon/platform`'daki `GameEngine` arabirimini uygula (`setup`, `applyMove`, `playerView`, `isOver`, isteğe bağlı `chatAllowed`).
2. Motoru `apps/server/src/index.ts` içindeki `RoomManager` listesine ekle. Oda, oda kodu, QR, yeniden bağlanma ve sohbet hazır gelir.
3. Arayüzü `apps/web/src/games/<oyun>/` altına koy. Online akış için `platform/OnlineShell` kullan; giriş bileşeni `{ onExit }` alsın.
4. `apps/web/src/games/registry.tsx` içindeki `GAMES` listesine bir kayıt ekle. Ana menü kartı, `/oyun` adresi ve sekme başlığı buradan oluşur.

## Hemen oyna (tek cihaz)

**https://tahircivann.github.io/oyun-salonu/**

GitHub Pages sürümünde sadece tek cihaz modları vardır: cihaz elden ele dolaşır. Pages sunucu çalıştıramadığı için online modlar (oda kodu, QR, sohbet) orada gizlidir; onlar için aşağıdaki gibi kendi sunucunu çalıştır. `main` dalına her push'ta GitHub Actions testleri çalıştırıp siteyi yeniden yayınlar (`.github/workflows/pages.yml`).

## Telefondan online oynamak (aynı Wi-Fi)

```bash
npm install
npm start
```

Sunucu açılınca terminalde `Telefondan (aynı Wi-Fi): http://192.168.x.x:3001` satırı çıkar.
Herkes bu adresi telefonunda açar, ana menüden oyunu seçer. Biri **Online oyna → Yeni oda kur** der, diğerleri 4 harfli oda koduyla katılır
ya da oda sahibinin paylaştığı bağlantıyı açar. Oyun 3–10 kişiyle oynanır.

Sayfa yenilenirse ya da bağlantı koparsa aynı telefon aynı koltuğa otomatik geri döner.

## Geliştirme

```bash
npm run dev        # oyun sunucusu (3001) + Vite (5173, yerel ağa açık)
npm test           # kural motoru testleri
npm run typecheck
```

| Klasör | İçerik |
| --- | --- |
| `packages/platform` | Ortak platform: `GameEngine` arabirimi, odalar, oda kodu, yeniden bağlanma, sohbet, mesaj tipleri |
| `packages/game-gedik` | Gedik kural motoru |
| `packages/game-divan` | Divan kural motoru |
| `apps/server` | Socket.IO sunucusu: platform + oyun motorları; derlenmiş web uygulamasını da sunar |
| `apps/web/src/hub` | Ana menü (oyun salonu) |
| `apps/web/src/platform` | Ortak online arayüz: oda bağlantısı, lobi, QR, sohbet |
| `apps/web/src/games/registry.tsx` | Oyun listesi |
| `apps/web/src/games/gedik` | Gedik arayüzü: 2D/3D tahta, tek cihaz modu, sesler |
| `apps/web/src/games/divan` | Divan arayüzü: gece, oylama, yasama, güçler, geçmiş, sohbet |

## Lisans notu: Divan

Divan, [Secret Hitler](https://www.secrethitler.com)'dan uyarlanmıştır. Secret Hitler: Mike Boxleiter, Tommy Maranges ve Max Temkin; çizimler Mackenzie Schubert. Orijinal oyun [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) lisanslıdır; Divan'ın kural metinleri ve oyun içeriği de aynı lisansla paylaşılır. Oyun ücretsizdir, reklam ya da ödeme içermez. "Secret Hitler" adı, logosu ve orijinal çizimleri kullanılmaz.
