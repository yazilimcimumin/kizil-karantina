export class HUD {
  constructor() {
    this.el = {
      lobby: document.getElementById('lobby'),
      hud: document.getElementById('hud'),
      pauseOverlay: document.getElementById('pause-overlay'),
      waitingOverlay: document.getElementById('waiting-overlay'),
      waitingLanUrl: document.getElementById('waiting-lan-url'),
      btnWaitingCopy: document.getElementById('btn-waiting-copy'),
      waitingCount: document.getElementById('waiting-count'),
      waitingPlayers: document.getElementById('waiting-players'),
      waitingHostArea: document.getElementById('waiting-host-area'),
      waitingGuestArea: document.getElementById('waiting-guest-area'),
      btnStartMatch: document.getElementById('btn-start-match'),
      btnWaitingSettings: document.getElementById('btn-waiting-settings'),
      btnWaitingMic: document.getElementById('btn-waiting-mic'),
      minimapCanvas: document.getElementById('minimap-canvas'),
      settingsOverlay: document.getElementById('settings-overlay'),
      gameoverOverlay: document.getElementById('gameover-overlay'),
      victoryOverlay: document.getElementById('victory-overlay'),
      nameInput: document.getElementById('player-name'),
      btnPlay: document.getElementById('btn-play'),
      btnLanToggle: document.getElementById('btn-lan-toggle'),
      btnLanClose: document.getElementById('btn-lan-close'),
      lanDrawer: document.getElementById('lan-drawer'),
      btnCopyLan: document.getElementById('btn-copy-lan'),
      lanServerUrl: document.getElementById('lan-server-url'),
      btnLanJoin: document.getElementById('btn-lan-join'),
      menuLanStatus: document.getElementById('menu-lan-status'),
      btnSettingsOpen: document.getElementById('btn-settings-open'),
      btnPauseSettings: document.getElementById('btn-pause-settings'),
      btnSettingsClose: document.getElementById('btn-settings-close'),
      btnSettingsDone: document.getElementById('btn-settings-done'),
      btnSettingsReset: document.getElementById('btn-settings-reset'),
      optSens: document.getElementById('opt-sens'),
      valSens: document.getElementById('val-sens'),
      optMaster: document.getElementById('opt-master'),
      valMaster: document.getElementById('val-master'),
      optMusic: document.getElementById('opt-music'),
      valMusic: document.getElementById('val-music'),
      optSfx: document.getElementById('opt-sfx'),
      valSfx: document.getElementById('val-sfx'),
      optVoice: document.getElementById('opt-voice'),
      valVoice: document.getElementById('val-voice'),
      btnSetMicToggle: document.getElementById('btn-set-mic-toggle'),
      btnSetMicMode: document.getElementById('btn-set-mic-mode'),
      setMicVu: document.getElementById('set-mic-vu'),
      pauseMicVu: document.getElementById('pause-mic-vu'),
      qualityBtns: Array.from(document.querySelectorAll('.q-btn')),
      btnResume: document.getElementById('btn-resume'),
      btnRestart: document.getElementById('btn-restart'),
      btnVictoryRestart: document.getElementById('btn-victory-restart'),
      btnContinueEndless: document.getElementById('btn-continue-endless'),
      clockChip: document.getElementById('clock-chip'),
      scrapCount: document.getElementById('scrap-count'),
      woodCount: document.getElementById('wood-count'),
      hudBandagesTop: document.getElementById('hud-bandages-top'),
      buildBar: document.getElementById('build-bar'),
      buildPieceName: document.getElementById('build-piece-name'),
      inventoryOverlay: document.getElementById('inventory-overlay'),
      btnInvClose: document.getElementById('btn-inv-close'),
      invBandages: document.getElementById('inv-bandages'),
      invAlcohol: document.getElementById('inv-alcohol'),
      invRag: document.getElementById('inv-rag'),
      invWood: document.getElementById('inv-wood'),
      invScrap: document.getElementById('inv-scrap'),
      invFlares: document.getElementById('inv-flares'),
      btnMute: document.getElementById('btn-mute'),
      btnMusic: document.getElementById('btn-music'),
      btnMic: document.getElementById('btn-mic'),
      btnOpenMic: document.getElementById('btn-open-mic'),
      micStatus: document.getElementById('mic-status'),
      lanBadge: document.getElementById('lan-info'),
      waveNum: document.getElementById('wave-num'),
      enemiesLeft: document.getElementById('enemies-left'),
      evacChip: document.getElementById('evac-chip'),
      evacTimer: document.getElementById('evac-timer'),
      sectorName: document.getElementById('sector-name'),
      storyCode: document.getElementById('story-code'),
      storyObj: document.getElementById('story-objective'),
      radioBox: document.getElementById('radio-box'),
      radioSpeaker: document.getElementById('radio-speaker'),
      radioText: document.getElementById('radio-text'),
      interactPrompt: document.getElementById('interact-prompt'),
      interactText: document.getElementById('interact-text'),
      actionBar: document.getElementById('action-bar'),
      actionLabel: document.getElementById('action-label'),
      actionFill: document.getElementById('action-fill'),
      hpVal: document.getElementById('hp-val'),
      hpArc: document.getElementById('hp-arc'),
      hpFill: document.getElementById('hp-fill'),
      staminaFill: document.getElementById('stamina-fill'),
      bandageCount: document.getElementById('bandage-count'),
      alcoholCount: document.getElementById('alcohol-count'),
      ragCount: document.getElementById('rag-count'),
      flareCount: document.getElementById('flare-count'),
      flashlightState: document.getElementById('flashlight-state'),
      weaponName: document.getElementById('weapon-name'),
      weaponCaliber: document.getElementById('weapon-caliber'),
      ammoMag: document.getElementById('ammo-mag'),
      ammoReserve: document.getElementById('ammo-reserve'),
      slotRifle: document.getElementById('slot-rifle'),
      slotShotgun: document.getElementById('slot-shotgun'),
      slotPistol: document.getElementById('slot-pistol'),
      reloadBar: document.getElementById('reload-bar'),
      reloadFill: document.getElementById('reload-fill'),
      crosshair: document.getElementById('crosshair'),
      hitMarker: document.getElementById('hit-marker'),
      listenBadge: document.getElementById('listen-badge'),
      micHudBadge: document.getElementById('mic-hud-badge'),
      squadList: document.getElementById('squad-list'),
      killFeed: document.getElementById('kill-feed'),
      waveBanner: document.getElementById('wave-banner'),
      waveBannerTitle: document.getElementById('wave-banner-title'),
      waveBannerSub: document.getElementById('wave-banner-sub'),
      gameoverWave: document.getElementById('gameover-wave'),
      victoryStats: document.getElementById('victory-stats'),
      downedMsg: document.getElementById('downed-msg')
    };

    this.hitTimer = null;
    this.bannerTimer = null;
    this.radioTimer = null;
    this.lobbyFadeTimer = null;
    this.detectedLanUrl = '';
  }

  showLobby() {
    clearTimeout(this.lobbyFadeTimer);
    this.el.lobby.classList.remove('hidden', 'is-leaving');
    this.el.hud.classList.add('hidden');
    this.el.pauseOverlay.classList.add('hidden');
    this.el.waitingOverlay?.classList.add('hidden');
    this.el.settingsOverlay?.classList.add('hidden');
    this.el.gameoverOverlay.classList.add('hidden');
    this.el.victoryOverlay.classList.add('hidden');
  }

  showWaitingRoom() {
    this.el.lobby.classList.add('is-leaving');
    clearTimeout(this.lobbyFadeTimer);
    this.lobbyFadeTimer = setTimeout(() => {
      this.el.lobby.classList.add('hidden');
    }, 520);
    this.el.waitingOverlay?.classList.remove('hidden');
    this.el.hud.classList.add('hidden');
    this.el.pauseOverlay.classList.add('hidden');
    this.el.settingsOverlay?.classList.add('hidden');
  }

  updateWaitingRoom(players, hostId, selfId) {
    if (!this.el.waitingPlayers) return;
    if (this.el.waitingCount) this.el.waitingCount.textContent = String(players.length);
    const isHost = !hostId || hostId === selfId;
    this.el.waitingHostArea?.classList.toggle('hidden', !isHost);
    this.el.waitingGuestArea?.classList.toggle('hidden', isHost);

    this.el.waitingPlayers.innerHTML = players
      .map((p) => {
        const isLeader = p.id === hostId;
        const badge = isLeader ? '<span class="wp-badge">LİDER</span>' : '<span class="wp-badge ready">HAZIR</span>';
        const meTag = p.id === selfId ? ' (SEN)' : '';
        return `
          <div class="wp-row" style="border-left-color:${p.color}">
            <div class="wp-left">
              <span class="sq-dot" style="background:${p.color}"></span>
              <span>${p.name}${meTag}</span>
            </div>
            ${badge}
          </div>
        `;
      })
      .join('');
  }

  showGame() {
    this.el.lobby.classList.add('is-leaving');
    clearTimeout(this.lobbyFadeTimer);
    this.lobbyFadeTimer = setTimeout(() => {
      this.el.lobby.classList.add('hidden');
    }, 520);
    this.el.waitingOverlay?.classList.add('hidden');
    this.el.hud.classList.remove('hidden');
    this.el.pauseOverlay.classList.add('hidden');
    this.el.settingsOverlay?.classList.add('hidden');
    this.el.gameoverOverlay.classList.add('hidden');
    this.el.victoryOverlay.classList.add('hidden');
  }

  setSettingsOpen(open) {
    this.el.settingsOverlay?.classList.toggle('hidden', !open);
  }

  updateMicVu(level) {
    const pct = `${Math.round(Math.max(0, Math.min(1, level)) * 100)}%`;
    if (this.el.setMicVu) this.el.setMicVu.style.width = pct;
    if (this.el.pauseMicVu) this.el.pauseMicVu.style.width = pct;
  }

  setPaused(paused) {
    this.el.pauseOverlay.classList.toggle('hidden', !paused);
  }

  showGameOver(wave) {
    this.el.gameoverWave.textContent = `DALGA ${wave}`;
    this.el.gameoverOverlay.classList.remove('hidden');
  }

  hideGameOver() {
    this.el.gameoverOverlay.classList.add('hidden');
    this.el.victoryOverlay.classList.add('hidden');
  }

  showVictory(data) {
    const rows = (data.players || [])
      .map(
        (p) => `<div class="vic-row"><span style="color:${p.color}">${p.name}</span><span>${p.kills} ÖLDÜRME</span><span>${p.score} PUAN</span></div>`
      )
      .join('');
    this.el.victoryStats.innerHTML = rows || '<p>Sektör-04 tahliye edildi!</p>';
    this.el.victoryOverlay.classList.remove('hidden');
  }

  setLanInfo(ips = [], port = 3000) {
    const url = ips.length > 0 ? `http://${ips[0]}:${port}` : window.location.origin;
    this.detectedLanUrl = url;
    if (this.el.lanBadge) {
      this.el.lanBadge.textContent = ips.length > 0 ? `LAN: ${url}` : `YEREL: ${window.location.host}`;
    }
    if (this.el.menuLanStatus) {
      this.el.menuLanStatus.textContent = ips.length > 0 ? `LAN HAZIR // ${ips[0]}:${port}` : `YEREL SUNUCU HAZIR`;
    }
    if (this.el.waitingLanUrl) {
      this.el.waitingLanUrl.textContent = `LAN: ${url}`;
    }
  }

  updateClock(dayCount = 1, dayTime = 0.28) {
    if (!this.el.clockChip) return;
    const totalMins = Math.floor(((dayTime % 1) + 1) % 1 * 24 * 60);
    const hh = String(Math.floor(totalMins / 60)).padStart(2, '0');
    const mm = String(Math.floor(totalMins % 60)).padStart(2, '0');
    const dStr = String(dayCount).padStart(2, '0');
    this.el.clockChip.textContent = `GÜN ${dStr} // ${hh}:${mm}`;
  }

  updateScrap(scrap = 0, wood = 0, bandages = 0) {
    if (this.el.scrapCount) this.el.scrapCount.textContent = String(scrap);
    if (this.el.woodCount) this.el.woodCount.textContent = String(wood);
    if (this.el.hudBandagesTop) this.el.hudBandagesTop.textContent = String(bandages);
  }

  setInventoryOpen(open, supplies = {}, flares = 0) {
    this.el.inventoryOverlay?.classList.toggle('hidden', !open);
    if (open) {
      if (this.el.invBandages) this.el.invBandages.textContent = String(supplies.bandages ?? 0);
      if (this.el.invAlcohol) this.el.invAlcohol.textContent = String(supplies.alcohol ?? 0);
      if (this.el.invRag) this.el.invRag.textContent = String(supplies.rag ?? 0);
      if (this.el.invWood) this.el.invWood.textContent = String(supplies.wood ?? 0);
      if (this.el.invScrap) this.el.invScrap.textContent = String(supplies.scrap ?? 0);
      if (this.el.invFlares) this.el.invFlares.textContent = String(flares ?? 0);
    }
  }

  setBuildBar(active, text = '') {
    this.el.buildBar?.classList.toggle('hidden', !active);
    if (this.el.buildPieceName && text) this.el.buildPieceName.textContent = text;
  }

  setSector(name) {
    this.el.sectorName.textContent = name;
  }

  setStory(code, objective) {
    this.el.storyCode.textContent = code;
    this.el.storyObj.textContent = objective;
  }

  showRadio(speaker, text, duration = 6800) {
    this.el.radioSpeaker.textContent = speaker;
    this.el.radioText.textContent = text;
    this.el.radioBox.classList.remove('hidden');
    clearTimeout(this.radioTimer);
    if (duration > 0) {
      this.radioTimer = setTimeout(() => {
        this.el.radioBox.classList.add('hidden');
      }, duration);
    }
  }

  hideRadio() {
    clearTimeout(this.radioTimer);
    this.el.radioBox.classList.add('hidden');
  }

  setInteractPrompt(text) {
    if (!text) {
      this.el.interactPrompt.classList.add('hidden');
      return;
    }
    this.el.interactText.textContent = text;
    this.el.interactPrompt.classList.remove('hidden');
  }

  setActionProgress(label, ratio) {
    if (ratio <= 0 || !label) {
      this.el.actionBar.classList.add('hidden');
      return;
    }
    this.el.actionLabel.textContent = label;
    this.el.actionFill.style.width = `${Math.min(100, ratio * 100)}%`;
    this.el.actionBar.classList.remove('hidden');
  }

  setListenMode(active) {
    this.el.listenBadge.classList.toggle('hidden', !active);
  }

  setMicStatus(text, speaking = false, enabled = false) {
    if (this.el.micStatus) this.el.micStatus.textContent = text;
    if (this.el.btnSetMicToggle) {
      this.el.btnSetMicToggle.textContent = enabled ? 'MİKROFON: AÇIK' : 'MİKROFON: KAPALI';
      this.el.btnSetMicToggle.classList.toggle('active', enabled);
    }
    if (this.el.btnWaitingMic) {
      this.el.btnWaitingMic.textContent = enabled ? 'MİKROFON: AÇIK' : 'MİKROFON: KAPALI';
      this.el.btnWaitingMic.classList.toggle('active', enabled);
    }
    this.el.micHudBadge.textContent = enabled ? (speaking ? 'MİKROFON: KONUŞUYOR' : `MİK: ${text}`) : 'MİK: KAPALI [V]';
    this.el.micHudBadge.classList.toggle('speaking', speaking);
    this.el.micHudBadge.classList.toggle('active', enabled);
  }

  updateVitals(hp, maxHp, stamina, maxStamina, alive = true, supplies = {}) {
    const ratio = Math.max(0, Math.min(1, hp / maxHp));
    this.el.hpVal.textContent = Math.max(0, Math.round(hp));
    this.el.hpFill.style.width = `${ratio * 100}%`;
    this.el.hpFill.classList.toggle('critical', ratio < 0.35);

    // TLOU circular SVG health ring (circumference ≈ 163.36)
    if (this.el.hpArc) {
      const circ = 163.36;
      this.el.hpArc.style.strokeDashoffset = `${circ * (1 - ratio)}`;
      this.el.hpArc.style.stroke = ratio < 0.35 ? '#e03526' : ratio < 0.65 ? '#f0b429' : '#f2f5f7';
    }

    this.el.staminaFill.style.width = `${Math.max(0, Math.min(100, (stamina / maxStamina) * 100))}%`;
    this.el.bandageCount.textContent = supplies.bandages ?? 0;
    this.el.alcoholCount.textContent = supplies.alcohol ?? 0;
    this.el.ragCount.textContent = supplies.rag ?? 0;
    this.el.downedMsg.classList.toggle('hidden', alive);
  }

  updateWeapon(weaponCfg, ammo, reserve, flares, flashlightOn, isReloading, reloadProgress, isADS) {
    this.el.weaponName.textContent = weaponCfg.name;
    this.el.weaponCaliber.textContent = weaponCfg.caliber;
    this.el.ammoMag.textContent = String(ammo).padStart(2, '0');
    this.el.ammoMag.classList.toggle('low', ammo <= Math.ceil(weaponCfg.magSize * 0.25));
    this.el.ammoReserve.textContent = String(reserve).padStart(3, '0');
    this.el.flareCount.textContent = flares;
    this.el.flashlightState.textContent = flashlightOn ? 'AÇIK' : 'KAPALI';
    this.el.flashlightState.classList.toggle('off', !flashlightOn);
    this.el.reloadBar.classList.toggle('hidden', !isReloading);
    if (isReloading) {
      this.el.reloadFill.style.width = `${Math.min(100, reloadProgress * 100)}%`;
    }
    this.el.slotRifle.classList.toggle('selected', weaponCfg.id === 'rifle');
    this.el.slotShotgun.classList.toggle('selected', weaponCfg.id === 'shotgun');
    this.el.slotPistol.classList.toggle('selected', weaponCfg.id === 'pistol');
    // Hide 2D crosshair in ADS so the real 3D holo/night sight reticle takes over cleanly!
    this.el.crosshair.classList.toggle('ads-hidden', !!isADS);
  }

  updateWave(wave, remaining, evacTimer = 0) {
    this.el.waveNum.textContent = String(wave).padStart(2, '0');
    this.el.enemiesLeft.textContent = String(Math.max(0, remaining)).padStart(2, '0');
    const evacActive = evacTimer > 0;
    this.el.evacChip.classList.toggle('hidden', !evacActive);
    if (evacActive) this.el.evacTimer.textContent = `${evacTimer}s`;
  }

  updateCrosshairSpread(px) {
    this.el.crosshair.style.setProperty('--spread', `${px}px`);
  }

  triggerHitMarker(headshot = false) {
    this.el.hitMarker.classList.remove('hidden', 'headshot');
    if (headshot) this.el.hitMarker.classList.add('headshot');
    this.el.crosshair.classList.add('hit');
    clearTimeout(this.hitTimer);
    this.hitTimer = setTimeout(() => {
      this.el.hitMarker.classList.add('hidden');
      this.el.crosshair.classList.remove('hit');
    }, 130);
  }

  showBanner(title, subtitle = '', duration = 2800) {
    this.el.waveBannerTitle.textContent = title;
    this.el.waveBannerSub.textContent = subtitle;
    this.el.waveBanner.classList.remove('hidden');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => {
      this.el.waveBanner.classList.add('hidden');
    }, duration);
  }

  addKillFeed(text, accent = false) {
    const item = document.createElement('div');
    item.className = `kill-item${accent ? ' accent' : ''}`;
    item.textContent = text;
    this.el.killFeed.prepend(item);
    while (this.el.killFeed.children.length > 5) {
      this.el.killFeed.lastElementChild.remove();
    }
    setTimeout(() => {
      item.style.opacity = '0';
      setTimeout(() => item.remove(), 400);
    }, 3600);
  }

  updateSquad(players, selfId) {
    const key = players.map((p) => `${p.id}:${Math.round(p.hp)}:${p.kills}:${p.alive ? 1 : 0}:${p.speaking ? 1 : 0}`).join('|');
    if (this._lastSquadKey === key) return;
    this._lastSquadKey = key;
    this.el.squadList.innerHTML = players
      .map((p) => {
        const isSelf = p.id === selfId;
        const hpPct = Math.max(0, Math.min(100, p.hp));
        const micIcon = p.speaking ? '<span class="sq-mic">◉</span>' : '';
        return `
          <div class="squad-row ${p.alive ? '' : 'downed'} ${isSelf ? 'self' : ''}">
            <span class="sq-dot" style="background:${p.color}"></span>
            <span class="sq-name">${p.name} ${micIcon}</span>
            <span class="sq-kills">${p.alive ? `${p.kills}K` : 'SOS'}</span>
            <div class="sq-bar"><div class="sq-fill" style="width:${hpPct}%;background:${hpPct < 35 ? '#e03526' : p.color}"></div></div>
          </div>
        `;
      })
      .join('');
  }
}
