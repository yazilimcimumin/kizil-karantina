# KIZIL KARANTİNA v2.0

Steam kalitesinde **3D çok oyunculu (LAN) hikaye & hayatta kalma taktiksel aksiyon-korku FPS** oyunu.  
**Sıfır dış dosya:** Tüm PBR dokular, PMREM yansıma haritası, 3D silahlar, takım arkadaşı modeli, odalar, dinamik müzik ve ses efektleri çalışma zamanında prosedürel olarak üretilir.

## v2.0 Yenilikleri

- **3 Profesyonel Prosedürel Silah (`1` / `2` / `3` / Fare Tekerleği):**
  - **M4-KR TAC (5.56 NATO):** EOTech holografik nişangah (`Sağ Tık` ADS ile tam merkez hizalı), pirinç fişek penceresi, PEQ lazer, fener, kurma kolu ve silah üstü canlı mermi ekranı.
  - **KR-870 BREACHER (12 Gauge):** Her atışta hareket eden pompalı mekanizma, gövdede 5 kırmızı fişeklik, fiber-optik ghost-ring nişangah ve 8 saçmalı yakın mesafe gücü.
  - **P9-S GİZLİ (9MM Subsonik):** Susturucu, geri tepen üst kızak (blowback), parlayan yeşil tritium gece nişangahları ve yüksek kafa vuruşu çarpanı.
- **Sektör-04 Detaylı Bölüm & Çevre Modellemesi:**
  - **Merkez Karantina Atriumu:** Yükseltilmiş çelik ızgara platform, dönen kırmızı sirenler, tavan vinci ve çift ekranlı konsol.
  - **Jeneratör Odası (Batı):** Dönen bakır rotorlu dev türbin jeneratörler, egzoz boruları ve LED'li şalter panosu.
  - **LAB-A Biyoloji (Doğu):** Paslanmaz çelik ameliyat/deney masaları, şişeler, baloncuklu cam biyo-kapsüller ve ECG veri terminali.
  - **Depo & Silah Odası (Güney):** Çelik raflar, askeri sandıklar ve tehlike varilleri.
  - **Tahliye Asansörü (Kuzey):** Ağır çelik kapı ve tahliye anında yeşile dönen ışıklı sütunlar.
  - Prosedürel **PMREM ortam yansıma haritası**, animasyonlu **su damlaları ve su birikintisi halkaları**, dönen tavan pervaneleri ve havada süzülen toz zerrecikleri.
- **The Last of Us Mekanikleri & Hikaye Modu:**
  - **Dinleme Modu (`Q` basılı tut):** Ekranı desatüre eder, duvar arkasındaki yaratıkları sonar siluetiyle gösterir.
  - **Sargı Sarma (`H` basılı tut)** ve **Üretim (`C`):** `1 Alkol + 1 Bez → +1 Sargı Bezi`.
  - **Eğilme (`CTRL`)**, **Takım Arkadaşını Kaldırma (`E` basılı tut)** ve **4 Bölümlük Co-op Hikaye + Ses/Metin Kayıtları**.
- **Detaylı Takım Arkadaşı Modeli:** Zırhlı yelek, sırt çantası, omuzluklar, NVG kask, parlayan vizör, tüfek, hacimsel fener konisi, düşme/SOS pozu ve konuşan mikrofon göstergesi.
- **WebRTC Sesli Sohbet (Mikrofon):** Socket.io sinyalleşmeli **Bas-Konuş (`V`)** ve **Açık Mikrofon** modu. *(Tarayıcı mikrofon izni için `localhost` veya HTTPS gerekir.)*
- **Adaptif Dinamik Müzik & Zengin Ses Motoru:** Sakin/gerilim ve çatışma katmanları düşman yakınlığına ve tahliyeye göre otomatik geçiş yapar (`N` ile müziği kapat/aç).

## Tek Seferde Çalıştırma

```bash
npm install && npm start
```
- **Linux / macOS:** `./start.sh`
- **Windows:** `start.bat` dosyasına çift tıklayın.

Aynı Wi-Fi/LAN ağındaki 2–4 oyuncu konsolda yazan `http://<LAN-IP>:3000` adresinden doğrudan katılabilir.

## Kontroller

| Tuş | İşlev |
|-----|-------|
| `W A S D` | Hareket |
| `Shift` / `Ctrl` | Koşma / Eğilme |
| `1` `2` `3` / Tekerlek | Silah Değiştir (M4-KR / KR-870 / P9-S) |
| `Sol Tık` / `Sağ Tık` | Ateş Etme / Gerçek ADS Nişan |
| `R` / `F` / `G` | Şarjör / Fener+Lazer / İşaret Fişeği |
| `Q` (basılı) | TLOU Dinleme Modu |
| `E` | Etkileşim / Malzeme Al / Arkadaşı Kaldır |
| `H` (basılı) / `C` | Sargı Sar / Sargı Üret |
| `V` (basılı) | Bas-Konuş Mikrofon |
| `M` / `N` | Tüm Ses / Müzik Aç-Kapat |
