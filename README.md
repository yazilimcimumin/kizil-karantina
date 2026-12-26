# KIZIL KARANTİNA

Steam kalitesinde **3D çok oyunculu (LAN) taktiksel aksiyon-korku FPS** oyunu.  
**Sıfır dış dosya:** Hiçbir harici model (`.glb`), doku (`.png/.jpg`) veya ses (`.mp3/.wav`) dosyası içermez. Tüm PBR dokular, 3D modeller ve ses efektleri çalışma zamanında prosedürel olarak üretilir.

## Özellikler

- **Prosedürel PBR Dokular (`CanvasTexture`):** Islak ve yansımalı beton zemin (düşük roughness su birikintileri), paslı metal, beton duvarlar, uyarı şeritleri, kan lekeleri, askeri sandıklar, tavan panelleri (`map`, `bumpMap`, `roughnessMap`).
- **Prosedürel Web Audio API Ses Motoru:** Katmanlı silah patlaması, yere düşen mermi kovanı sesi, şarjör değiştirme mekaniği, fener tıklama, adım sesleri, yaratık çığlıkları, dönen kırmızı karantina sireni, işaret fişeği ıslığı ve düşük canda kalp atışı.
- **Sinematik Post-Processing (WebGL2):** `ACESFilmicToneMapping`, `PCFSoftShadowMap`, `FogExp2`, `EffectComposer` + `UnrealBloomPass` (namlu alevi, kırmızı sirenler, işaret fişekleri, holografik nişangah, yaratık gözleri), Film Grain, Vignette ve ateş/hasar anında Chromatic Aberration.
- **Taktiksel FPS Mekanikleri:** `PointerLock`, `WASD`, `Shift` koşma, `Sağ Tık` ADS nişan, `R` şarjör değiştirme, `F` taktiksel silah feneri, `Sol Tık` ateş (geri tepme, dinamik `PointLight` namlu aydınlatması, pirinç kovan fırlatma, hit marker, kafa vuruşu bonusu), `G` yere fırlatılabilir kırmızı işaret fişeği.
- **Çok Oyunculu LAN (2–4 Oyuncu):** Node.js + Socket.io `0.0.0.0:3000` üzerinden yayın yapar. Oyuncular birbirlerinin pozisyonlarını, silah yönlerini, fener ışıklarını ve namlu ateşlerini gerçek zamanlı görür. Tek başına da hemen oynanabilir.
- **Dalga (Wave) & Düşman Yapay Zekası:** Karanlık koridorlardan çıkan 3 farklı yaratık tipi (`KOŞUCU`, `GÖLGE`, `İNFAZCI`). Vurulduğunda geri tepme, kan sıçraması, kalıcı kan izi ve parçalama efektleri.

## Tek Seferde Çalıştırma

### Seçenek 1 — Tek Komut (Linux / macOS / Windows)
```bash
npm install && npm start
```

### Seçenek 2 — Tek Tık Başlatıcı
- **Linux / macOS:** `./start.sh`
- **Windows:** `start.bat` dosyasına çift tıklayın.

Sunucu açıldığında konsolda yerel ağ (LAN) adresini gösterir:
```text
Yerel (Bu PC):    http://localhost:3000
LAN (Arkadaşlar): http://192.168.1.XX:3000
```
Aynı Wi-Fi/LAN ağındaki 2–4 oyuncu bu adrese tarayıcıdan girip doğrudan maça katılabilir.

## Kontroller

| Tuş | İşlev |
|-----|-------|
| `W A S D` | Hareket |
| `Shift` | Koşma |
| `Space` | Zıplama |
| `Sol Tık` | Ateş Etme |
| `Sağ Tık` | Nişan Alma (ADS) |
| `R` | Şarjör Değiştirme |
| `F` | Taktiksel Silah Feneri |
| `G` | Kırmızı İşaret Fişeği Fırlat |
| `M` | Ses Aç / Kapat |
| `ESC` | Fare Kilidini Aç / Duraklat |
