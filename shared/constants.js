export const GAME_CONFIG = {
  TITLE: 'KIZIL KARANTİNA',
  SUBTITLE: 'SEKTÖR 04 // BİYOLOJİK KİLİTLEME',
  VERSION: '2.0.0',
  PORT: 3000,
  HOST: '0.0.0.0',
  MAX_PLAYERS: 4,
  TICK_RATE: 20, // Server simulation ticks per second
  PLAYER_RADIUS: 0.45,
  PLAYER_HEIGHT: 1.72,
  PLAYER_CROUCH_HEIGHT: 1.12,
  PLAYER_SPEED: 5.2,
  PLAYER_CROUCH_SPEED: 2.8,
  PLAYER_SPRINT_SPEED: 8.4,
  PLAYER_MAX_HP: 100,
  PLAYER_MAX_STAMINA: 100,
  GRAVITY: 22,
  JUMP_SPEED: 7.0,
  FLARE_MAX: 4,
  FLARE_DURATION: 26,
  RESPAWN_DELAY: 14, // seconds if teammates alive (or instant revive with E!)
  REVIVE_TIME: 2.6, // hold E near downed teammate
  REVIVE_RANGE: 2.9,
  HEAL_TIME: 2.4, // hold H to wrap bandage/medkit
  HEAL_AMOUNT: 55,
  WAVE_BREAK_TIME: 7,
  EVAC_HOLD_TIME: 25, // seconds to survive evacuation lockdown
  MAX_FLARES_ACTIVE: 8
};

// Three richly-modeled, distinct tactical weapons (keys 1 / 2 / 3 or Mouse Wheel)
export const WEAPONS = {
  rifle: {
    id: 'rifle',
    slot: 1,
    name: 'M4-KR TAC',
    caliber: '5.56 NATO',
    auto: true,
    magSize: 30,
    reserveMax: 180,
    fireRate: 0.092,
    reloadTime: 1.85,
    damage: 34,
    headshotMult: 2.15,
    pellets: 1,
    range: 90,
    recoilPitch: 0.0155,
    recoilYaw: 0.0068,
    spreadBase: 0.007,
    spreadMove: 0.02,
    spreadAds: 0.0016,
    adsFov: 52,
    tracerColor: 0xffd178,
    silenced: false,
    soundType: 'rifle'
  },
  shotgun: {
    id: 'shotgun',
    slot: 2,
    name: 'KR-870 BREACHER',
    caliber: '12 GAUGE',
    auto: false,
    magSize: 8,
    reserveMax: 48,
    fireRate: 0.72,
    reloadTime: 2.35,
    damage: 22, // x 8 pellets = 176 close range devastation
    headshotMult: 1.65,
    pellets: 8,
    range: 34,
    recoilPitch: 0.052,
    recoilYaw: 0.018,
    spreadBase: 0.068,
    spreadMove: 0.088,
    spreadAds: 0.044,
    adsFov: 62,
    tracerColor: 0xffaa55,
    silenced: false,
    soundType: 'shotgun'
  },
  pistol: {
    id: 'pistol',
    slot: 3,
    name: 'P9-S GİZLİ',
    caliber: '9MM SUBSONİK',
    auto: false,
    magSize: 15,
    reserveMax: 120,
    fireRate: 0.16,
    reloadTime: 1.35,
    damage: 42,
    headshotMult: 2.6,
    pellets: 1,
    range: 68,
    recoilPitch: 0.012,
    recoilYaw: 0.004,
    spreadBase: 0.005,
    spreadMove: 0.012,
    spreadAds: 0.001,
    adsFov: 60,
    tracerColor: 0xffe8aa,
    silenced: true,
    soundType: 'pistol'
  }
};

// Backwards-compatible default alias
export const WEAPON_CONFIG = {
  NAME: WEAPONS.rifle.name,
  MAG_SIZE: WEAPONS.rifle.magSize,
  RESERVE_MAX: WEAPONS.rifle.reserveMax,
  FIRE_RATE: WEAPONS.rifle.fireRate,
  RELOAD_TIME: WEAPONS.rifle.reloadTime,
  DAMAGE: WEAPONS.rifle.damage,
  HEADSHOT_MULT: WEAPONS.rifle.headshotMult,
  RANGE: WEAPONS.rifle.range,
  RECOIL_PITCH: WEAPONS.rifle.recoilPitch,
  RECOIL_YAW: WEAPONS.rifle.recoilYaw,
  SPREAD_BASE: WEAPONS.rifle.spreadBase,
  SPREAD_MOVE: WEAPONS.rifle.spreadMove,
  SPREAD_ADS: WEAPONS.rifle.spreadAds
};

export const ENEMY_TYPES = {
  runner: {
    id: 'runner',
    label: 'ENFEKTE',
    hp: 85,
    speed: 2.05,
    damage: 8,
    attackRange: 1.5,
    attackCooldown: 1.55,
    radius: 0.44,
    height: 1.82,
    score: 100,
    color: 0x5c685e,
    eyeColor: 0xff281c
  },
  stalker: {
    id: 'stalker',
    label: 'GÖLGE',
    hp: 115,
    speed: 2.55,
    damage: 11,
    attackRange: 1.58,
    attackCooldown: 1.4,
    radius: 0.42,
    height: 1.72,
    score: 150,
    color: 0x3b4649,
    eyeColor: 0xff8820
  },
  brute: {
    id: 'brute',
    label: 'İNFAZCI',
    hp: 340,
    speed: 1.55,
    damage: 18,
    attackRange: 1.95,
    attackCooldown: 2.0,
    radius: 0.68,
    height: 2.28,
    score: 300,
    color: 0x452b2a,
    eyeColor: 0xff1111
  }
};

export const PLAYER_COLORS = [
  '#e04030', // Kırmızı Lider
  '#38a8f5', // Mavi Taktik
  '#f0b429', // Kehribar Gözcü
  '#42e695'  // Yeşil Sıhhiye
];

export const PICKUP_TYPES = {
  ammo: { id: 'ammo', label: 'MÜHİMMAT KUTUSU', color: 0xf0b429 },
  bandage: { id: 'bandage', label: 'SARGI BEZİ', color: 0x42e695 },
  alcohol: { id: 'alcohol', label: 'ALKOL (ÜRETİM)', color: 0x38c9f5 },
  rag: { id: 'rag', label: 'TEMİZ BEZ (ÜRETİM)', color: 0xe2e8f0 },
  flare: { id: 'flare', label: 'İŞARET FİŞEĞİ', color: 0xff3b2a }
};

export const STORY_STAGES = [
  {
    id: 0,
    zone: 'bunker',
    code: 'BÖLÜM 01',
    title: 'UYANMA VE GÜÇ',
    objective: 'Jeneratör Odasındaki (BATI) ana şalteri devreye al [E].',
    radioSpeaker: 'KOMUTA // ALFA',
    radioText: 'Sektör-04 ile temas kesildi. Acil aydınlatma çöküyor. Batıdaki Jeneratör Odasına ilerleyip ana şalteri açın.'
  },
  {
    id: 1,
    zone: 'bunker',
    code: 'BÖLÜM 02',
    title: 'VERİ KURTARMA',
    objective: 'LAB-A (DOĞU) terminalinden Dr. Yılmaz\'ın karantina verilerini indir [E].',
    radioSpeaker: 'DR. YILMAZ // KAYIT',
    radioText: 'Güç geri geldi! Eğer bunu duyuyorsanız, doğu kanadındaki LAB-A terminaline gidin. Kırmızı Spor salgınının şifresi hâlâ orada.'
  },
  {
    id: 2,
    zone: 'bunker',
    code: 'BÖLÜM 03',
    title: 'BİYOLOJİK ÖRNEK',
    objective: 'LAB-A kapsülündeki Kırmızı Serumu al ve Merkez Platforma getir [E].',
    radioSpeaker: 'DR. YILMAZ // KAYIT',
    radioText: 'Veriler alındı. Şimdi kapsüldeki aktif serum örneğini Merkez Dezenfeksiyon Konsoluna kilitleyin.'
  },
  {
    id: 3,
    zone: 'bunker',
    code: 'BÖLÜM 04',
    title: 'TAHLİYE PROTOKOLÜ',
    objective: 'Siren aktif! Kuzeydeki Tahliye Asansörü açılana kadar hayatta kal.',
    radioSpeaker: 'SİSTEM // UYARI',
    radioText: 'Dikkat! Tahliye asansörü yüzeye indiriliyor. Bütün karantina kapıları açıldı. Tüm birimler savunma düzenine geçsin!'
  },
  {
    id: 4,
    zone: 'bunker',
    code: 'BÖLÜM 05',
    title: 'YÜZEYE ÇIKIŞ',
    objective: 'Kuzeydeki Tahliye Asansörüne bin [E] ve Kızıl Köy\'e çık.',
    radioSpeaker: 'KOMUTA // ALFA',
    radioText: 'Asansör hazır! Kuzeydeki yeşil ışıklı kapıdan yüzeye çıkın. Ama dikkatli olun, Kızıl Köy de enfekte olmuş durumda.'
  },
  {
    id: 5,
    zone: 'surface',
    code: 'BÖLÜM 06',
    title: 'KIZIL KÖY // YAĞMA',
    objective: 'Sağlık Kliniğinden batarya [E] ve Köy Marketinden yakıt [E] topla.',
    radioSpeaker: 'KOMUTA // ALFA',
    radioText: 'Yüzeye ulaştınız. Askeri radyo kulesinin enerjisi bitmiş. Batıdaki Sağlık Kliniğinden batarya ve doğudaki Köy Marketinden yakıt alın.'
  },
  {
    id: 6,
    zone: 'surface',
    code: 'BÖLÜM 07',
    title: 'SİNYAL KULESİ',
    objective: 'Kuzeydeki Askeri Radyo Kulesini aktifleştir [E] ve helikopteri çağır.',
    radioSpeaker: 'SİSTEM // UYARI',
    radioText: 'Batarya ve yakıt tamamlandı. Şimdi meydanın kuzeyindeki askeri radyo kulesine gidin ve tahliye sinyalini yayınlayın!'
  },
  {
    id: 7,
    zone: 'surface',
    code: 'BÖLÜM 08',
    title: 'SON SAVUNMA',
    objective: 'Helikopter yaklaşırken kule çevresinde hayatta kal!',
    radioSpeaker: 'SİSTEM // UYARI',
    radioText: 'Sinyal alındı! Kurtarma helikopteri bölgeye doğru yolda. İniş pisti açılana kadar mevzilerinizi koruyun!'
  },
  {
    id: 8,
    zone: 'surface',
    code: 'GÖREV TAMAMLANDI',
    title: 'HELİKOPTER HAZIR',
    objective: 'En kuzeydeki Tahliye Helipadine ulaş ve kurtul [E].',
    radioSpeaker: 'KOMUTA // ALFA',
    radioText: 'Helikopter iniş yaptı! En kuzeydeki yeşil ışıklı piste koşun ve bu kabustan çıkın!'
  }
];
