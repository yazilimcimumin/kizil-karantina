export class HUD {
  constructor() {
    this.el = {
      lobby: document.getElementById('lobby'),
      hud: document.getElementById('hud'),
      pauseOverlay: document.getElementById('pause-overlay'),
      gameoverOverlay: document.getElementById('gameover-overlay'),
      nameInput: document.getElementById('player-name'),
      btnPlay: document.getElementById('btn-play'),
      btnResume: document.getElementById('btn-resume'),
      btnRestart: document.getElementById('btn-restart'),
      btnMute: document.getElementById('btn-mute'),
      lanBadge: document.getElementById('lan-info'),
      waveNum: document.getElementById('wave-num'),
      enemiesLeft: document.getElementById('enemies-left'),
      hpVal: document.getElementById('hp-val'),
      hpFill: document.getElementById('hp-fill'),
      staminaFill: document.getElementById('stamina-fill'),
      ammoMag: document.getElementById('ammo-mag'),
      ammoReserve: document.getElementById('ammo-reserve'),
      reloadBar: document.getElementById('reload-bar'),
      reloadFill: document.getElementById('reload-fill'),
      flareCount: document.getElementById('flare-count'),
      flashlightState: document.getElementById('flashlight-state'),
      crosshair: document.getElementById('crosshair'),
      hitMarker: document.getElementById('hit-marker'),
      squadList: document.getElementById('squad-list'),
      killFeed: document.getElementById('kill-feed'),
      waveBanner: document.getElementById('wave-banner'),
      waveBannerTitle: document.getElementById('wave-banner-title'),
      waveBannerSub: document.getElementById('wave-banner-sub'),
      gameoverWave: document.getElementById('gameover-wave'),
      downedMsg: document.getElementById('downed-msg')
    };

    this.hitTimer = null;
    this.bannerTimer = null;
  }

  showLobby() {
    this.el.lobby.classList.remove('hidden');
    this.el.hud.classList.add('hidden');
    this.el.pauseOverlay.classList.add('hidden');
    this.el.gameoverOverlay.classList.add('hidden');
  }

  showGame() {
    this.el.lobby.classList.add('hidden');
    this.el.hud.classList.remove('hidden');
    this.el.pauseOverlay.classList.add('hidden');
    this.el.gameoverOverlay.classList.add('hidden');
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
  }

  setLanInfo(ips = [], port = 3000) {
    if (!this.el.lanBadge) return;
    if (ips.length > 0) {
      this.el.lanBadge.textContent = `LAN: http://${ips[0]}:${port}`;
    } else {
      this.el.lanBadge.textContent = `YEREL: ${window.location.host}`;
    }
  }

  updateVitals(hp, maxHp, stamina, maxStamina, alive = true) {
    const hpPct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
    this.el.hpVal.textContent = Math.max(0, Math.round(hp));
    this.el.hpFill.style.width = `${hpPct}%`;
    this.el.hpFill.classList.toggle('critical', hpPct < 35);
    this.el.staminaFill.style.width = `${Math.max(0, Math.min(100, (stamina / maxStamina) * 100))}%`;
    this.el.downedMsg.classList.toggle('hidden', alive);
  }

  updateWeapon(ammo, reserve, flares, flashlightOn, isReloading, reloadProgress) {
    this.el.ammoMag.textContent = String(ammo).padStart(2, '0');
    this.el.ammoMag.classList.toggle('low', ammo <= 8);
    this.el.ammoReserve.textContent = String(reserve).padStart(3, '0');
    this.el.flareCount.textContent = flares;
    this.el.flashlightState.textContent = flashlightOn ? 'AÇIK' : 'KAPALI';
    this.el.flashlightState.classList.toggle('off', !flashlightOn);
    this.el.reloadBar.classList.toggle('hidden', !isReloading);
    if (isReloading) {
      this.el.reloadFill.style.width = `${Math.min(100, reloadProgress * 100)}%`;
    }
  }

  updateWave(wave, remaining) {
    this.el.waveNum.textContent = String(wave).padStart(2, '0');
    this.el.enemiesLeft.textContent = String(Math.max(0, remaining)).padStart(2, '0');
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
    }, 110);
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
        return `
          <div class="squad-row ${p.alive ? '' : 'downed'} ${isSelf ? 'self' : ''}">
            <span class="sq-dot" style="background:${p.color}"></span>
            <span class="sq-name">${p.name}</span>
            <span class="sq-kills">${p.kills}K</span>
            <div class="sq-bar"><div class="sq-fill" style="width:${hpPct}%;background:${hpPct < 35 ? '#e03e2d' : p.color}"></div></div>
          </div>
        `;
      })
      .join('');
  }
}
