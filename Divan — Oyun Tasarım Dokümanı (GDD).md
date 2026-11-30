# Divan — Oyun Tasarım Dokümanı (GDD)

Nov 29, 2026 · @Tahir

## Genel bakış

**Divan**, Secret Hitler mekaniklerini Osmanlı sarayına uyarlayan, tarayıcıda online oynanan gizli rollü bir sosyal çıkarım oyunudur. Devlete sadık vezirler adalet fermanları çıkarmaya çalışır. Aralarındaki fesat hizbi ise ya fesat fermanlarını geçirmek ya da gizli taht iddiacısı **Düzmece**'yi sadrazamlığa taşımak ister.

| Özellik | Değer |
| --- | --- |
| Çalışma adı | Divan (alternatifler: Fesat, Düzmece, Kubbealtı) |
| Tema | Divan-ı Hümayun'da fesat, gizli bir taht iddiacısı |
| Tarihsel ilham | Düzmece Mustafa: kendini ölü sanılan Şehzade Mustafa olarak tanıtan taht iddiacısı |
| Oyuncu sayısı | 5–10 |
| Süre | 30–45 dk |
| Platform | Web, online çok oyunculu, oda kodu ile |
| Temel duygu | Gizli bilgi ve yalan: "Bana 3 fesat fermanı geldi, yemin ederim!" |

Oyun mekanikleri Secret Hitler'den uyarlanır. Ad, tema, görseller ve metinler özgündür (bkz. Lisans).

## Roller

Oyun başında herkese gizlice bir **gizli rol** ve buna uyan bir **hizip kartı** verilir. Hizip kartı sadece Sadık ya da Fesatçı yazar. Düzmece'nin hizip kartı Fesatçı'dır.

- **Sadıklar:** Çoğunluktadır ama kimin kim olduğunu bilmez.
- **Fesatçılar:** Birbirlerini ve Düzmece'yi tanır.
- **Düzmece:** Fesat hizbinin gizli lideridir. 5–6 kişilik oyunda fesatçıyı tanır, 7 ve üstünde kendi takımını bilmez.

| Oyuncu | Sadık | Fesatçı | Düzmece |
| --- | --- | --- | --- |
| 5 | 3 | 1 | 1 |
| 6 | 4 | 1 | 1 |
| 7 | 4 | 2 | 1 |
| 8 | 5 | 2 | 1 |
| 9 | 5 | 3 | 1 |
| 10 | 6 | 3 | 1 |

**Gece aşaması (otomatik):** Sunucu, başta herkese kimi tanıması gerektiğini kendi ekranında gösterir. Fiziksel oyundaki "gözlerinizi kapatın" ritueli yerine geçer.

## Bileşenler

| Bileşen | İçerik | Not |
| --- | --- | --- |
| Ferman destesi | 6 Adalet fermanı + 11 Fesat fermanı = 17 | Destede 3'ten az kart kalınca atık yığınıyla karıştırılır |
| Adalet tahtası | 5 kutu | 5'i dolunca Sadıklar kazanır |
| Fesat tahtası | 6 kutu, oyuncu sayısına göre 3 farklı tahta | Bazı kutular Padişah gücü açar |
| Ayaklanma sayacı | 0–3 | Başarısız her seçimde 1 ilerler |
| Oy kartları | Kabul / Red | Herkes aynı anda gizli oy verir, sonra hepsi açılır |
| Makam rozetleri | Nöbetçi Vezir, Sadrazam | Bir önceki hükümeti göstermek için "eski" işareti de tutulur |

## Tur akışı

Her tur üç aşamadan oluşur: seçim, yasama, varsa Padişah gücü.

### 1. Seçim

1. **Nöbetçi Vezir** rolü saat yönünde sıradaki yaşayan oyuncuya geçer.
2. Nöbetçi Vezir bir **Sadrazam adayı** gösterir.
3. **Uygunluk:** Son seçilen Sadrazam ve son seçilen Nöbetçi Vezir aday olamaz. 5 yaşayan oyuncu kaldığında sadece son Sadrazam aday olamaz.
4. Yaşayan herkes aynı anda gizlice **Kabul** ya da **Red** oyu verir, oylar birlikte açılır.
5. **Çoğunluk Kabul derse** hükümet kurulur. Beraberlik ret sayılır.
   - En az 3 fesat fermanı geçmişse ve seçilen Sadrazam Düzmece ise oyun hemen biter, Fesatçılar kazanır.
6. **Ret çıkarsa** ayaklanma sayacı 1 ilerler ve Nöbetçi Vezirlik sıradakine geçer.

### 2. Yasama

1. Nöbetçi Vezir desteden 3 ferman çeker, birini gizlice atar, kalan 2'sini Sadrazam'a verir.
2. Sadrazam birini gizlice atar, diğerini **yürürlüğe koyar** ve tahtaya yerleştirir.
3. Yasama sırasında iki oyuncu birbirleriyle konuşamaz. Online sürümde bu adımda iki oyuncunun sohbeti kilitlenir.
4. Ferman geçince ayaklanma sayacı sıfırlanır.

### Padişah'ın reddi (veto)

5 fesat fermanı geçtikten sonra açılır. Sadrazam iki fermanı görünce red önerebilir. Nöbetçi Vezir kabul ederse iki ferman da atılır ve ayaklanma sayacı 1 ilerler. Kabul etmezse Sadrazam birini yürürlüğe koymak zorundadır.

### Halk ayaklanması

Ayaklanma sayacı 3'e ulaşırsa destenin en üstündeki ferman doğrudan yürürlüğe girer.

- Bu fermandan Padişah gücü açılsa bile kullanılmaz.
- Sayaç sıfırlanır ve aday uygunluk kısıtlamaları kalkar.

## Padişah güçleri

Bir fesat fermanı güç açan bir kutuya yerleşince, o turun Nöbetçi Vezir'i gücü kullanmak **zorundadır**. Hangi kutunun hangi gücü açacağı oyuncu sayısına göre değişir.

| Fesat fermanı | 5–6 oyuncu | 7–8 oyuncu | 9–10 oyuncu |
| --- | --- | --- | --- |
| 1. | — | — | Hafiye raporu |
| 2. | — | Hafiye raporu | Hafiye raporu |
| 3. | Hazine defteri | Padişah'ın tayini | Padişah'ın tayini |
| 4. | Kement | Kement | Kement |
| 5. | Kement + veto açılır | Kement + veto açılır | Kement + veto açılır |
| 6. | Fesatçılar kazanır | Fesatçılar kazanır | Fesatçılar kazanır |

| Güç | Etki |
| --- | --- |
| Hafiye raporu | Nöbetçi Vezir bir oyuncunun **hizip kartını** gizlice görür. Düzmece "Fesatçı" görünür. Aynı oyuncu iki kez incelenemez. Ne söyleyeceği ona kalmıştır. |
| Hazine defteri | Nöbetçi Vezir destenin en üstündeki 3 fermanı gizlice görür, sıralarını değiştirmez. |
| Padişah'ın tayini | Nöbetçi Vezir bir sonraki Nöbetçi Vezir'i kendisi seçer. Sonra sıra, tayini yapanın solundan normal şekilde devam eder. |
| Kement | Nöbetçi Vezir bir oyuncuyu infaz eder. İnfaz edilen oyundan çıkar, konuşamaz ve oy veremez. Rolü açıklanmaz, sadece Düzmece olup olmadığı açıklanır. |

## Kazanma koşulları

| Taraf | Kazanma yolu |
| --- | --- |
| Sadıklar | 5 adalet fermanı yürürlüğe girer |
| Sadıklar | Düzmece kementle infaz edilir |
| Fesatçılar | 6 fesat fermanı yürürlüğe girer |
| Fesatçılar | 3 fesat fermanından sonra Düzmece **Sadrazam** seçilir, yani gücü ele geçirir |

Oyun bittiğinde tüm roller ve atılan fermanların geçmişi açıklanır. Kimin yalan söylediğini görmek oyunun en keyifli anıdır.

## Lisans ve özgünlük

Secret Hitler, Creative Commons **BY-NC-SA 4.0** lisansıyla yayımlandı. Bu uyarlama şu koşullara uyar:

- **BY (kaynak gösterme):** Oyunun içinde ve sitede "Secret Hitler'den uyarlanmıştır" notu ve orijinal yaratıcıların adları bulunur.
- **NC (ticari olmayan):** Oyun ücretsizdir, reklam ya da ödeme içermez.
- **SA (aynı lisansla paylaşım):** Divan'ın kural metinleri ve oyun içeriği de BY-NC-SA 4.0 ile paylaşılır.
- **Ad ve görseller:** "Secret Hitler" adı, logosu ve orijinal çizimleri kullanılmaz. Tema, isimler ve görseller özgündür.

Ticari bir sürüm düşünülürse yaratıcılardan izin alınmalı ya da mekanikler belirgin şekilde değiştirilmelidir. Kesin bir değerlendirme için bir hukukçuya danışılmalıdır.

## Teknik gereksinimler

Divan, Gedik ile aynı altyapıyı paylaşır. Lobi, oda, bağlantı ve gizli bilgi filtreleme ortak bir **platform** katmanıdır. Her oyun bu katmana sadece kendi kural motorunu bağlar.

### Ortak platform (port ve adapter)

| Katman | Sorumluluk |
| --- | --- |
| `packages/platform` | Oda oluşturma, oda kodu, oyuncu listesi, yeniden bağlanma, sohbet, sunucu otoriter hamle döngüsü |
| `packages/game-divan` | Divan kuralları (saf TypeScript) |
| `packages/game-gedik` | Gedik kuralları (saf TypeScript) |
| `apps/server` | Node + Socket.IO, platform + oyun motorlarını birleştirir |
| `apps/web` | React + Vite, oyuna göre ekran seçer |

Her oyun motoru aynı portu uygular:

```ts
interface GameEngine<State, Move, View> {
  setup(players: PlayerId[], rng: Rng): State
  applyMove(state: State, player: PlayerId, move: Move): Result<State, RuleError>
  playerView(state: State, player: PlayerId): View
  isOver(state: State): Outcome | null
}
```

### Gizli bilgi

- Roller, hizip kartları, deste sırası, çekilen ve atılan fermanlar sadece sunucuda tutulur.
- Nöbetçi Vezir çektiği 3 fermanı, Sadrazam aldığı 2 fermanı görür. Kimse kimin neyi attığını göremez.
- Oylar herkes oy verene kadar gizli kalır, sonra birlikte açılır.
- Hafiye raporu ve Hazine defteri sonuçları sadece Nöbetçi Vezir'e gider.

### Divan'a özel ihtiyaçlar

- **Sohbet merkezde:** Sosyal çıkarım oyunu olduğu için oyun içi yazılı sohbet ilk sürümde zorunludur. Sesli sohbet harici (Discord vb.) bırakılabilir.
- **Yasama kilidi:** Yasama sırasında Nöbetçi Vezir ve Sadrazam'ın sohbeti kapatılır.
- **Zamanlayıcılar:** Aday gösterme, oy ve yasama adımları için süre sınırı. Süre dolarsa varsayılan hamle yapılır.
- **Oyun geçmişi:** Her hükümetin kimden oluştuğu, oylar ve çıkan ferman herkese açık bir günlükte tutulur.

## Geliştirme fazları

Divan, Gedik'ten önce geliştirilir: kuralları daha basittir, ızgara ve yol bağlantısı yoktur. Ortak platformu oturtmak için daha uygun bir ilk projedir.

1. **Faz 1, kural motoru:** `packages/game-divan` içinde roller, deste, seçim, yasama, veto, ayaklanma, Padişah güçleri ve kazanma koşulları. Önce testler, UI yok.
2. **Faz 2, ortak platform:** `packages/platform` içinde oda, oda kodu, yeniden bağlanma, sohbet ve `GameEngine` portu.
3. **Faz 3, oynanabilir web sürümü:** Lobi, gece aşaması ekranı, oy, yasama ve oyun geçmişi. Arkadaşlarla ilk test.
4. **Faz 4, tema:** Osmanlı görselleri, ferman ve mühür tasarımları, sesler.
5. **Faz 5, Gedik:** Aynı platform üzerine ikinci oyun.

### Açık sorular

- [ ] Kesin oyun adı: Divan, Fesat, Düzmece ya da Kubbealtı?
- [ ] Rol adları: "Sadık / Fesatçı / Düzmece" mi, başka bir üçlü mi?
- [ ] Adım süreleri kaç saniye olsun?
- [ ] Ayrılan oyuncu için kural: oyun bekler mi, bot mu devralır?
