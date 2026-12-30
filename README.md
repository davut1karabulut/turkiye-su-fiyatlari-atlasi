# Türkiye 81 İl & 7 Bölge Su + Atıksu Fiyatları Atlası (2016–2026)

Resmî SKİ tarife PDF'leri ve belediye meclisi kararlarından doğrulanmış, sıfır tahmin içeren 11 yıllık konut 1. kademe (1 m³, KDV ve ÇTV hariç) su + atıksu fiyat atlası.

## Kapsam & Özellikler
- **81 İl İnteraktif Türkiye Haritası (`Harita`):** 6 duraklı kırmızı → yeşil renk ölçeği, deniz/göl katmanı, spotlight hover ve doğrudan PDF kanıt çekmecesi (`66/81` 2026/2027 Su+Atıksu, `30/30` Büyükşehir, `73/81` toplam verili il).
- **Sekmeli (Tab) Çalışma Alanı:** `Harita`, `Bölgeler`, `Grafikler`, `Sıralamalar` (İlk/Son 15), `81 İl Matrisi`, `İl Kıyasla`, `Kaynaklar`.
- **Metrik & Dönem Seçici:** `Su + Atıksu (KDV Hariç)` / `Sadece Saf Su` ve senkron `1 / 3 / 5 / 7 / 10 Yıl` (varsayılan `5 Yıl`) dönem geçişi.
- **Hızlı İl Arama (`⌘K`):** Anında 81 il içinde arama ve 11 yıllık resmî belge kanıt çekmecesine geçiş.
- **Performans & Güvenlik:** Yerel `vendor/chart.umd.min.js` (sıfır CDN beklemesi), lazy-load `data_evidence.json`, SOLID ES modülleri (`js/`), katı `script-src 'self'` CSP, `esc()` / `safeUrl()` / `safeColor()` korumaları.
- **Açık Veri Dışa Aktarımları:** Senkron `.json`, `.csv`, `.xlsx` (5 sayfa) ve `.md` rapor dosyaları.

## Yerel Çalıştırma
```bash
python3 -m http.server 8765 --bind 127.0.0.1
```
Tarayıcıda `http://localhost:8765/` adresini açın. (Statik olduğu için **GitHub Pages** üzerinde doğrudan çalışır.)

## Testler
```bash
node --test tests/suite.test.mjs
```
