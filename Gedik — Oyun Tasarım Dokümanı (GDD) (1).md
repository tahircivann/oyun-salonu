# Gedik — Oyun Tasarım Dokümanı (GDD)

Nov 29, 2026 · @Tahir

## Genel bakış

**Gedik**, Saboteur mekaniklerini Osmanlı kuşatmalarına uyarlayan, tarayıcıda online oynanan gizli rollü bir kart oyunudur. Lağımcılar surun altına tünel kazıp gerçek barut fıçılarına ulaşmaya, aralarına sızmış hainler ise bunu engellemeye çalışır.

| Özellik | Değer |
| --- | --- |
| Çalışma adı | Gedik (alternatif: Lağımcılar) |
| Tema | Osmanlı kuşatması, lağımcılar surun altına barut yerleştirir |
| Oyuncu sayısı | 3–10 |
| Süre | 3 kuşatma günü (tur), tur başına \~10 dk |
| Platform | Web, online çok oyunculu, oda kodu ile |
| Temel duygu | Şüphe ve blöf: "Kandilimi neden kırdı, hain mi?" |

Oyun mekanikleri Saboteur'den uyarlanır. Ad, görseller ve kart metinleri tamamen özgündür.

## Roller

Her turun başında rol kartları karıştırılır ve herkese gizlice bir rol dağıtılır. Oyuncu sayısından bir fazla rol kartı kullanılır ve bir kart kapalı kalır. Böylece hain sayısı kesin olarak bilinmez.

- **Lağımcı:** Tüneli gerçek barut fıçılarına ulaştırmaya çalışır.
- **Hain (Bizans casusu):** Gizlice tüneli bozar, lağımcıları oyalar, kartlar tükenene kadar barutu bulmalarını engeller.

| Oyuncu | Hain kartı | Lağımcı kartı | Eldeki kart |
| --- | --- | --- | --- |
| 3 | 1 | 3 | 6 |
| 4 | 1 | 4 | 6 |
| 5 | 2 | 4 | 6 |
| 6 | 2 | 5 | 5 |
| 7 | 3 | 5 | 5 |
| 8 | 3 | 6 | 4 |
| 9 | 3 | 7 | 4 |
| 10 | 4 | 7 | 4 |

Toplam rol kartı: 4 hain + 7 lağımcı = 11.

## Kartlar

Destede 40 yol kartı ve 27 aksiyon kartı vardır (toplam 67). Başlangıç ve hedef kartları desteye karışmaz, ganimet kartları ayrı tutulur.

### Yol kartları (40)

Her kartın 4 kenarı (K, D, G, B) açık ya da kapalıdır. Açık tüneller kenarları ortadan birbirine bağlar. Çıkmaz kartların kenarları açık görünür ama ortada kapalıdır, yani geçiş vermez. Kartlar 180° döndürülerek oynanabilir.

| Tür | Açık kenarlar | Adet (başlangıç önerisi) |
| --- | --- | --- |
| Dört yol | K D G B | 5 |
| Üç yol (yatay) | D B + K | 5 |
| Üç yol (dikey) | K G + D | 5 |
| Düz yatay | D B | 4 |
| Düz dikey | K G | 3 |
| Kıvrım sol | B G | 4 |
| Kıvrım sağ | D G | 5 |
| Çıkmaz (çeşitli) | ortası kapalı | 9 |

Adetler ilk denge önerisidir ve playtest sonrası ayarlanacaktır.

### Aksiyon kartları (27)

| Kart | Etki | Adet |
| --- | --- | --- |
| Kırık kazma | Bir oyuncunun kazmasını kırar | 3 |
| Sönük kandil | Bir oyuncunun kandilini söndürür | 3 |
| Delük küfe | Bir oyuncunun küfesini bozar | 3 |
| Tamir (tekli) | Tek bir aleti onarır: kazma, kandil, küfe için 2'şer | 6 |
| Tamir (ikili) | İki aletten birini onarır: kazma/kandil, kazma/küfe, kandil/küfe | 3 |
| Göçük | Tahtadaki bir yol kartını kaldırır (başlangıç ve hedef hariç) | 3 |
| Keşif | Bir hedef kartına gizlice bakar | 6 |

### Hedef kartları (3)

- **1 Barut fıçıları:** Gerçek hedef. Ulaşılırsa sur havaya uçar, gedik açılır.
- **2 Tuzak:** Bizans'ın sahte hedefleri, temaları: **Su baskını** ve **Bizans pususu**. Temel kurallarda etkisi yoktur, sadece açılır.

### Ganimet kartları (28)

| Değer | Adet |
| --- | --- |
| 1 akçe kesesi | 16 |
| 2 akçe kesesi | 8 |
| 3 akçe kesesi | 4 |

## Tahta düzeni

Başlangıç kartı (lağım girişi) (0, 0) noktasındadır. Üç hedef kartı kapalı olarak 8 sütun sağa, (8, -2), (8, 0) ve (8, 2) noktalarına karışık sırayla yerleştirilir. Aradaki 7 sütun boştur.

```text
        x=0  1  2  3  4  5  6  7  8
y=-2     .   .  .  .  .  .  .  .  [?]
y=-1     .   .  .  .  .  .  .  .   .
y= 0    [G]  .  .  .  .  .  .  .  [?]
y= 1     .   .  .  .  .  .  .  .   .
y= 2     .   .  .  .  .  .  .  .  [?]

[G] = Lağım girişi   [?] = Kapalı hedef (1 barut, 2 tuzak)
```

Tahta sınırsızdır: tünel her yöne, hedeflerin ötesine de uzayabilir.

## Sıra akışı ve kurallar

Sıradaki oyuncu tek bir eylem yapar, sonra desteden bir kart çeker (deste bitmediyse).

1. **Eylem seçimi:** Aşağıdakilerden biri.
   - Bir yol kartı oynamak
   - Bir aksiyon kartı oynamak
   - Pas geçmek: bir kartı kapalı olarak atık yığınına atmak
2. **Kart çekme:** Deste bitmişse kart çekilmez, oyuncular ellerindeki kartlarla devam eder.

### Yol kartı kuralları

- Kart, mevcut bir kartın yanına konur ve **tüm komşu kenarlarla uyumlu** olmalıdır: açık açığa, kapalı kapalıya.
- Kart, lağım girişine kesintisiz bir yolla bağlanan bir kenara değmelidir.
- Çıkmaz kartlar da kenar uyumu kuralına tabidir.
- Oyuncunun önünde **en az bir kırık alet** varsa yol kartı oynayamaz.

### Aksiyon kartı kuralları

- **Kırık alet:** Herhangi bir oyuncunun önüne konur. Bir oyuncunun önünde aynı türden en fazla bir kırık alet olabilir.
- **Tamir:** Herhangi bir oyuncunun (kendisi dahil) eşleşen kırık aletini kaldırır. İkisi de atık yığınına gider.
- **Göçük:** Tahtadaki bir yol kartını (başlangıç ve hedef hariç) kaldırır.
- **Keşif:** Oyuncu bir hedef kartına gizlice bakar. Ne gördüğünü söyleyip söylememek ve doğru söyleyip söylememek ona kalmıştır.

### Hedefe ulaşma

- Bir yol kartı kapalı bir hedefe bağlanırsa hedef açılır.
- **Tuzaksa:** Kart açık kalır ve oyun devam eder. Tuzak kartının kenarları uymuyorsa, bağlanan yola uyacak şekilde döndürülür.
- **Barut fıçılarıysa:** Tur hemen biter ve lağımcılar kazanır.

## Tur sonu ve puanlama

Oyun 3 kuşatma günü (tur) sürer. Her tur başında roller yeniden dağıtılır, tahta sıfırlanır, hedefler karıştırılır.

**Lağımcılar kazanırsa** (barut fıçılarına ulaşıldı):

1. Oyuncu sayısı kadar ganimet kartı kapalı çekilir (10 oyuncuda 9).
2. Barutu bulan oyuncu bunları görür, birini seçer.
3. Kalanlar sırayla diğer lağımcılara geçer, hainler atlanır. Kartlar bitene kadar döner.
4. Barutu bir hain bağlasa bile lağımcılar kazanır, hainler bir şey almaz.

**Hainler kazanırsa** (deste ve tüm eller bitti, barut bulunamadı):

| Hain sayısı | Hain başına akçe |
| --- | --- |
| 1 | 4 |
| 2–3 | 3 |
| 4 | 2 |

**Oyun sonu:** 3 günün sonunda en çok akçesi olan kazanır. Beraberlikte zafer paylaşılır.

## Tuzak varyantı (opsiyonel)

Varsayılan olarak kapalıdır ve oda ayarıyla açılır. İlk sürüm temel kurallarla dengelendikten sonra test edilir.

| Tuzak | Tetiklenince |
| --- | --- |
| Su baskını | Tuzağa bağlanan yol kartı tahtadan kaldırılır |
| Bizans pususu | Kartı koyan oyuncunun kandili söner (zaten sönükse etkisiz) |

Bu varyant hainlere yeni bir strateji kazandırır: lağımcıları bilerek tuzağa yönlendirmek.

Kural motorunda hedefler bir **"ulaşılınca tetiklenen etki"** (`onReached`) arabirimiyle modellenir. Temel kurallarda tuzakların etkisi boştur, varyant açıkken yukarıdaki etkiler devreye girer.

## Teknik gereksinimler

Sunucu otoriterdir: tüm kurallar sunucuda çalışır, istemci sadece niyet gönderir ve kendine özel görünümü alır.

### Gizli bilgi

- Roller, eldeki kartlar, deste sırası ve kapalı hedefler sadece sunucuda tutulur.
- Her oyuncuya `playerView(state, playerId)` ile filtrelenmiş durum gönderilir: kendi rolü ve eli, diğerlerinin sadece kart sayısı.
- Keşif sonucu sadece kartı oynayan oyuncuya gider.
- Tur sonunda tüm roller açıklanır.

### Kural motoru modeli

- **Yol kartı:** 4 kenarın açık/kapalı bilgisi + birbirine bağlı kenar grupları. Dört yolda tek grup `[K,D,G,B]`, çıkmazda her kenar ayrı grup.
- **Döndürme:** 180° döndürme K↔G ve D↔B değişimidir.
- **Yerleştirme geçerliliği:** Boş hücre + tüm komşu kenarlar uyumlu + en az bir açık kenar, girişe bağlı bir kenara değiyor.
- **Bağlantı:** Girişten başlayan BFS, kart içinde sadece aynı gruptaki kenarlardan geçer. Her yerleştirmeden sonra hedefe ulaşılıp ulaşılmadığı bununla kontrol edilir.
- **Determinizm:** Karıştırma enjekte edilen seed'li bir RNG ile yapılır, böylece testler tekrarlanabilir olur.

### Mimari

| Katman | Teknoloji | Sorumluluk |
| --- | --- | --- |
| `packages/core` | Saf TypeScript, Vitest | Kurallar, durum, `applyMove`, `playerView`; framework bağımlılığı yok |
| `apps/server` | Node + Socket.IO | Odalar, bağlantılar, hamleleri core'a iletme |
| `apps/web` | React + Vite | Tahta (CSS grid/SVG), el, lobi |

Animasyon ve Three.js görselleri sonraki fazlara bırakılır.

## Geliştirme fazları

Her faz Claude Code'da plan modunda planlanır, küçük görevlere bölünür ve her görevden sonra commit atılır.

1. **Faz 1, kural motoru:** `packages/core` içinde kartlar, deste, yerleştirme, BFS bağlantı, aksiyonlar, tur sonu ve puanlama. Önce testler. UI yok.
2. **Faz 2, tek ekran prototip:** Herkes aynı ekranda sırayla oynar, rol geçişlerinde ekran gizlenir. Amaç: oyun eğlenceli mi?
3. **Faz 3, online:** Lobi, oda kodu, gizli roller, yeniden bağlanma.
4. **Faz 4, tema:** Osmanlı görselleri, sesler, barut patlama animasyonu.
5. **Faz 5, varyantlar:** Tuzak varyantı, yeni roller.

### Açık sorular

- [ ] Kesin oyun adı: Gedik mi, Lağımcılar mı?
- [ ] Oyun içi sohbet olacak mı, yoksa sesli sohbet harici mi?
- [ ] Yol kartı adetleri playtest ile kesinleşecek.
