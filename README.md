# Türkiye 81 İl & 7 Bölge Su + Atıksu Fiyatları Atlası (2016–2026)

Resmî SKİ tarife PDF'leri ve belediye meclisi kararlarından doğrulanmış, sıfır tahmin içeren 11 yıllık konut 1. kademe (1 m³, KDV ve ÇTV hariç) su + atıksu fiyat atlası.

## Özellikler
- **Sekmeli (Tab) Dashboard:** `Özet`, `Bölgeler`, `Grafikler`, `Sıralamalar`, `81 İl Matrisi`, `İl Kıyasla`, `Kaynaklar`
- **Metrik & Dönem Seçici:** `Su + Atıksu` / `Sadece Saf Su` ve senkron `1 / 3 / 5 / 7 / 10 Yıl` dönem geçişi
- **Hızlı İl Arama (`⌘K`):** Anında 81 il içinde arama ve 11 yıllık PDF Kanıt Drawer'ına geçiş
- **Performans & Güvenlik:** Lazy-load `data_evidence.json`, SOLID ES modülleri (`js/`), CSP + Chart.js SHA-384 SRI, `esc()` / `safeUrl()` / `safeColor()` korumaları

## Yerel Çalıştırma
```bash
python3 -m http.server 8765 --bind 127.0.0.1
```
Tarayıcıda `http://localhost:8765/` adresini açın. (Statik olduğu için **GitHub Pages** üzerinde doğrudan çalışır.)

## Testler
```bash
node --test tests/suite.test.mjs
```
