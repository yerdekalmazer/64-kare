# 64 Kare

Satranç tahtasının kendisinin arayüz olduğu bir deney.

Tahtada taş yok — altmış dört karede altmış dört bilgi saklı. Ama hiçbirine yürüyerek
gidemezsin: buradaki tek gezinme biçimi **at hamlesidir**. Ziyaret ettiğin kareye geri
dönüş de yok. Yani ziyaretçi, farkında olmadan **At Turu** problemini oynar — Euler'in
1759'da resmen ele aldığı, atı altmış dört karenin hepsine birer kez uğratma problemi.

Gezilen kareler tahtada numaralanır ve iz olarak birikir. Sonuçta ekran görüntüsü almaya
değer bir kompozisyon kalır; PNG olarak indirilebilir.

## Mekanik

- İlk kare serbest — sonrasını atın geometrisi seçer
- Olası hamleler vurguyla ve `1`–`8` kısayollarıyla işaretlenir
- Çıkış kalmazsa **Zugzwang** ekranı gelir; tur orada biter
- `R` yeniden başlatır
- Ses WebAudio ile üretilir, dosya yoktur

## Süre ve sıralama

Saat ilk kareyle başlar, tur bittiğinde durur. Biten her tur sıralamaya yazılır:

- **Sıralama ölçütü:** önce gezilen kare sayısı, eşitlikte kısa süre
- Sonuç ekranında kare / süre / kare başına ortalama gösterilir
- İsim opsiyoneldir ve yazıldıkça sıralama satırına canlı işlenir
- Kayıtlar `localStorage`'da tutulur (en iyi 30 saklanır, 10'u listelenir);
  sunucu ya da hesap yoktur
- Serbest gezinti turları sıralamaya girmez — at kuralı bırakılmıştır
- Sıralama tabloya HUD'daki **SIRALAMA** düğmesinden her an açılır

## İçerik

Altmış dört kare tahtanın kendi mantığına göre katmanlıdır:

| Sıra | Katman |
|---|---|
| 1–2 | Açılışlar |
| 3–4 | Taktik ve strateji |
| 5–6 | Ustalar, okullar, makineler |
| 7–8 | Kurallar, efsanevi partiler, sayılar |

## Çalıştırma

`file://` üzerinden değil, bir HTTP sunucusuyla açılmalı:

```bash
python3 -m http.server 8842
open http://localhost:8842
```

## Teknik

Vanilla HTML + CSS + JS. Framework yok, build adımı yok, bağımlılık yok.
Tipografi Archivo + JetBrains Mono. `prefers-reduced-motion` desteklenir.

```
index.html
css/style.css
js/data.js     64 karenin içeriği
js/main.js     at mantığı, iz, ses, PNG çıktısı
```
