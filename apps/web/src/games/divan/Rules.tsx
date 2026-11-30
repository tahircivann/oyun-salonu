import { ROLE_TABLE } from '@salon/game-divan';

/** Hangi oyuncu sayısı sütunu vurgulansın (oyun içinde açılınca o oyunun sayısı). */
function band(n?: number) {
  if (!n) return null;
  return n <= 6 ? 0 : n <= 8 ? 1 : 2;
}

/** Divan kuralları: giriş ekranında ve oyun içinde (📜) aynı metin. Kural motoruyla birebir uyumlu. */
export function DivanRules({ playerCount, open = false }: { playerCount?: number; open?: boolean }) {
  const b = band(playerCount);
  const col = (i: number) => (b === i ? 'on' : '');
  return (
    <div className="rules-full">
      <details open={open}>
        <summary>🎭 Roller ve amaç</summary>
        <p>
          Herkes gizlice bir rol alır. Rolünü sadece sen görürsün; başkasına göstermek yok, ama ne istersen
          söyleyebilirsin (doğru ya da yalan).
        </p>
        <ul>
          <li>
            <b className="t-loyal">Sadık</b>: çoğunluktadır ama kimin kim olduğunu bilmez.
          </li>
          <li>
            <b className="t-traitor">Fesatçı</b>: birbirini ve Düzmece&apos;yi tanır. Amaç Sadıkları yanıltmak.
          </li>
          <li>
            <b className="t-pretender">Düzmece</b>: fesat hizbinin gizli lideri, taht iddiacısı. 5–6 kişide fesatçıyı
            tanır; 7 ve üstünde kendi takımını bilmez (onlar onu tanır).
          </li>
        </ul>
        <table className="rules-table">
          <thead>
            <tr>
              <th>Oyuncu</th>
              {[5, 6, 7, 8, 9, 10].map((n) => (
                <th key={n} className={playerCount === n ? 'on' : ''}>
                  {n}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Sadık</td>
              {[5, 6, 7, 8, 9, 10].map((n) => (
                <td key={n} className={playerCount === n ? 'on' : ''}>
                  {ROLE_TABLE[n].loyal}
                </td>
              ))}
            </tr>
            <tr>
              <td>Fesatçı</td>
              {[5, 6, 7, 8, 9, 10].map((n) => (
                <td key={n} className={playerCount === n ? 'on' : ''}>
                  {ROLE_TABLE[n].traitor}
                </td>
              ))}
            </tr>
            <tr>
              <td>Düzmece</td>
              {[5, 6, 7, 8, 9, 10].map((n) => (
                <td key={n} className={playerCount === n ? 'on' : ''}>
                  1
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </details>

      <details open={open}>
        <summary>🏆 Kim nasıl kazanır?</summary>
        <ul>
          <li>
            <b className="t-loyal">Sadıklar</b>: <b>5 adalet fermanı</b> yürürlüğe girerse, ya da <b>Düzmece kementle infaz
            edilirse</b>.
          </li>
          <li>
            <b className="t-traitor">Fesatçılar</b> (Düzmece dahil): <b>6 fesat fermanı</b> yürürlüğe girerse, ya da{' '}
            <b>tahtada en az 3 fesat fermanı varken Düzmece Sadrazam seçilirse</b>.
          </li>
        </ul>
        <div className="rules-callout">
          <b>Düzmece Sadrazam olunca ne olur?</b>
          <ul>
            <li>
              Tahtada <b>3 ya da daha fazla</b> fesat fermanı varken Düzmece&apos;nin Sadrazam olduğu hükümet oylamada{' '}
              <b>kabul edildiği anda</b> oyun biter, Fesatçılar kazanır. Yasamaya geçilmez.
            </li>
            <li>3 fesattan önce Düzmece Sadrazam olabilir; o zaman hiçbir şey olmaz, oyun devam eder.</li>
            <li>
              Sadece <b>Düzmece</b> için geçerlidir: sıradan bir Fesatçı&apos;nın Sadrazam olması oyunu bitirmez.
              Düzmece&apos;nin <b>Nöbetçi Vezir</b> olması da bitirmez.
            </li>
            <li>
              Tahtadaki mor çerçeveli 3. fesat kutusu bu tehlikeyi hatırlatır. 3. fesattan sonra Sadıklar, kime Kabul
              oyu verdiklerine çok dikkat etmeli.
            </li>
          </ul>
        </div>
      </details>

      <details open={open}>
        <summary>🔁 Bir tur nasıl geçer?</summary>
        <ol>
          <li>
            <b>Nöbetçi Vezir</b> sırayla döner (oturma sırasına göre, infaz edilenler atlanır).
          </li>
          <li>
            Nöbetçi Vezir bir <b>Sadrazam adayı</b> gösterir. <b>Son seçilen Sadrazam</b> ve <b>son seçilen Nöbetçi
            Vezir</b> aday olamaz. Hayatta 5 ya da daha az kişi kaldığında son Nöbetçi Vezir aday olabilir, son Sadrazam
            yine olamaz. Nöbetçi Vezir kendini aday gösteremez.
          </li>
          <li>
            Hayatta olan herkes aynı anda gizlice <b>Kabul</b> ya da <b>Red</b> oyu verir. Oylar herkes verince birlikte
            açılır. <b>Çoğunluk Kabul</b> derse hükümet kurulur; <b>beraberlik ret</b> sayılır.
          </li>
          <li>
            <b>Reddedilirse</b> ayaklanma sayacı 1 ilerler ve Nöbetçi Vezirlik sıradakine geçer.
          </li>
          <li>
            <b>Kurulursa yasama</b>: Nöbetçi Vezir desteden 3 ferman çeker, <b>birini gizlice atar</b>, kalan 2&apos;sini
            Sadrazam&apos;a verir. Sadrazam <b>birini gizlice atar</b>, diğerini yürürlüğe koyar.
          </li>
        </ol>
        <p className="muted">
          Kimin neyi attığını kimse görmez; ikisi de istediğini söyleyebilir: &quot;Bana 3 fesat geldi, yemin ederim!&quot;
          Yasama sırasında Nöbetçi Vezir ile Sadrazam sohbete yazamaz. Deste 6 adalet + 11 fesat fermanından oluşur; 3&apos;ten
          az ferman kalınca atılanlarla karıştırılır. Ferman yürürlüğe girince ayaklanma sayacı sıfırlanır.
        </p>
      </details>

      <details open={open}>
        <summary>👑 Padişah güçleri: ne zaman, kim kullanır?</summary>
        <ul>
          <li>
            Güçler <b>sadece fesat fermanıyla</b> açılır: bir fesat fermanı, üstünde güç simgesi olan kutuya yerleşince
            güç tetiklenir. Adalet fermanı güç açmaz.
          </li>
          <li>
            Gücü o turun <b>Nöbetçi Vezir&apos;i</b> kullanır ve <b>kullanmak zorundadır</b>; pas geçemez. Sadrazam
            kullanmaz.
          </li>
          <li>
            Ferman <b>halk ayaklanmasıyla</b> (3 başarısız seçim) geldiyse, kutusundaki güç <b>kullanılmaz</b>.
          </li>
          <li>Hangi kutunun hangi gücü açtığı oyuncu sayısına göre değişir:</li>
        </ul>
        <table className="rules-table powers">
          <thead>
            <tr>
              <th>Fesat</th>
              <th className={col(0)}>5–6 kişi</th>
              <th className={col(1)}>7–8 kişi</th>
              <th className={col(2)}>9–10 kişi</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>1.</td>
              <td className={col(0)}>—</td>
              <td className={col(1)}>—</td>
              <td className={col(2)}>🕵️ Hafiye</td>
            </tr>
            <tr>
              <td>2.</td>
              <td className={col(0)}>—</td>
              <td className={col(1)}>🕵️ Hafiye</td>
              <td className={col(2)}>🕵️ Hafiye</td>
            </tr>
            <tr>
              <td>3.</td>
              <td className={col(0)}>📜 Hazine</td>
              <td className={col(1)}>👑 Tayin</td>
              <td className={col(2)}>👑 Tayin</td>
            </tr>
            <tr>
              <td>4.</td>
              <td className={col(0)}>🪢 Kement</td>
              <td className={col(1)}>🪢 Kement</td>
              <td className={col(2)}>🪢 Kement</td>
            </tr>
            <tr>
              <td>5.</td>
              <td className={col(0)}>🪢 Kement + veto</td>
              <td className={col(1)}>🪢 Kement + veto</td>
              <td className={col(2)}>🪢 Kement + veto</td>
            </tr>
            <tr>
              <td>6.</td>
              <td colSpan={3} className="t-traitor">
                Fesatçılar kazanır
              </td>
            </tr>
          </tbody>
        </table>
        <dl className="powers-list">
          <dt>🕵️ Hafiye raporu</dt>
          <dd>
            Nöbetçi Vezir bir oyuncunun <b>hizip kartına</b> gizlice bakar: Sadık mı, Fesatçı mı. Düzmece de
            &quot;Fesatçı&quot; görünür, yani Düzmece olduğu anlaşılmaz. Aynı oyuncu iki kez incelenemez. Ne söyleyeceği
            Nöbetçi Vezir&apos;e kalmıştır.
          </dd>
          <dt>📜 Hazine defteri</dt>
          <dd>Nöbetçi Vezir destenin üstündeki 3 fermana gizlice bakar. Sıraları değişmez.</dd>
          <dt>👑 Padişah&apos;ın tayini</dt>
          <dd>
            Nöbetçi Vezir <b>bir sonraki Nöbetçi Vezir&apos;i</b> kendisi seçer (kendisi hariç hayatta olan herkes
            olabilir, son hükümettekiler dahil). O tur bitince sıra, tayini yapanın solundan normal şekilde devam eder.
          </dd>
          <dt>🪢 Kement</dt>
          <dd>
            Nöbetçi Vezir kendisi dışında bir oyuncuyu infaz eder. İnfaz edilen oyundan çıkar: oy veremez, aday olamaz, konuşamaz.
            Rolü açıklanmaz; sadece Düzmece olup olmadığı söylenir. <b>Düzmece infaz edilirse Sadıklar hemen kazanır.</b>
          </dd>
        </dl>
      </details>

      <details open={open}>
        <summary>✋ Padişah&apos;ın reddi (veto)</summary>
        <ul>
          <li>
            <b>5. fesat fermanı</b> yürürlüğe girdikten sonra açılır.
          </li>
          <li>Sadrazam eline gelen iki fermanı da reddetmeyi önerebilir.</li>
          <li>
            Nöbetçi Vezir <b>kabul ederse</b> iki ferman da atılır, hiçbiri yürürlüğe girmez ve ayaklanma sayacı 1 ilerler.
          </li>
          <li>
            Nöbetçi Vezir <b>kabul etmezse</b> Sadrazam birini yürürlüğe koymak zorundadır ve o yasamada tekrar
            öneremez.
          </li>
        </ul>
      </details>

      <details open={open}>
        <summary>🔥 Halk ayaklanması</summary>
        <ul>
          <li>
            Üst üste <b>3 başarısız seçim</b> olursa (reddedilen hükümetler ve kabul edilen vetolar sayılır) halk
            ayaklanır.
          </li>
          <li>Destenin en üstündeki ferman, kimse seçmeden doğrudan yürürlüğe girer.</li>
          <li>
            Bu fermanın kutusunda güç olsa bile <b>kullanılmaz</b>. Ayaklanma sayacı sıfırlanır ve aday kısıtlamaları
            kalkar.
          </li>
        </ul>
      </details>

      <details open={open}>
        <summary>💡 İpuçları</summary>
        <ul>
          <li>Adalet fermanı 6, fesat fermanı 11 tane: Sadık bir hükümet bile bazen fesat çıkarmak zorunda kalır.</li>
          <li>Oylar herkese açılır. Kimin hangi hükümete Kabul dediğini Geçmiş sekmesinden takip et.</li>
          <li>Hafiye raporu ve hazine defteri sonucunu sadece Nöbetçi Vezir görür; doğru söylediğinden emin olamazsın.</li>
          <li>Oyun bitince herkesin rolü ve her yasamada kimin neyi attığı açılır.</li>
        </ul>
      </details>
    </div>
  );
}
