export class HUD {
  constructor() {
    this.el = {
      lobby: document.getElementById('lobby'),
      hud: document.getElementById('hud'),
      pauseOverlay: document.getElementById('pause-overlay'),
      gameoverOverlay: document.getElementById('gameover-overlay'),
      victoryOverlay: document.getElementById('victory-overlay'),
      nameInput: document.getElementById('player-name'),
      btnPlay: document.getElementById('btn-play'),
      btnResume: document.getElementById('btn-resume'),
      btnRestart: document.getElementById('btn-restart'),
      btnVictoryRestart: document.getElementById('btn-victory-restart'),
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
  }

  showLobby() {
    this.el.lobby.classList.remove('hidden');
    this.el.hud.classList.add('hidden');
    this.el.pauseOverlay.classList.add('hidden');
    this.el.gameoverOverlay.classList.add('hidden');
    this.el.victoryOverlay.classList.add('hidden');
  }

  showGame() {
    this.el.lobby.classList.add('hidden');
    this.el.hud.classList.remove('hidden');
    this.el.pauseOverlay.classList.add('hidden');
    this.el.gameoverOverlay.classList.add('hidden');
    this.el.victoryOverlay.classList.add('hidden');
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
    if (!this.el.lanBadge) return;
    if (ips.length > 0) {
      this.el.lanBadge.textContent = `LAN: http://${ips[0]}:${port}`;
    } else {
      this.el.lanBadge.textContent = `YEREL: ${window.location.host}`;
    }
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
    this.radioTimer = setTimeout(() => {
      this.el.radioBox.classList.add('hidden');
    }, duration);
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
    this.el.micStatus.textContent = text;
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
    clearTimeout(this.hitTimer);
    this.hitTimer = setTimeout(() => {
      this.el.hitMarker.classList.add('hidden');
    }, 115);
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
