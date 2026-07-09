import { useEffect, useState } from 'react';

export default function Hud({
  hud,
  phase,
  playerName,
  setPlayerName,
  onStart,
  onRestart,
  stageClears,
  upgrades,
  onSelectUpgrade,
  isSettingsOpen,
  onOpenSettings,
  onCloseSettings,
  onAbortMenu
}) {
  const isMenu = phase === 'menu';
  const isUpgrade = phase === 'upgrade';
  const [activeAlert, setActiveAlert] = useState(null);
  const [alertKey, setAlertKey] = useState(0);

  // Trigger floating alert banner
  useEffect(() => {
    if (hud.notice && phase === 'playing') {
      setActiveAlert(hud.notice);
      setAlertKey((prev) => prev + 1);

      const timer = setTimeout(() => {
        setActiveAlert(null);
      }, 1600);
      return () => clearTimeout(timer);
    }
  }, [hud.notice, phase]);

  // Stage name mappings
  let stageName = 'Sector Delta-9';
  if (hud.stage === 2) stageName = 'Neon Nebula Grid';
  if (hud.stage === 3) stageName = 'Singularity Core';
  if (hud.stage >= 4) stageName = 'Infinite Void';

  // Weapon details with fütüristik text
  let weaponLabel = 'Standard Laser';
  if (hud.weapon === 'Twin Ray') weaponLabel = 'Twin Laser';
  if (hud.weapon === 'Triple Ray') weaponLabel = 'Triple Laser';
  if (hud.weapon === 'COOLING') weaponLabel = 'SYSTEM COOLING';

  const respawnUnlocked = stageClears >= 2;

  return (
    <section className="hud" aria-label="HUD Monitor">
      {/* Brand & Top Status with custom spacecraft emblem */}
      <div className="hud__top-bar">
        <div className="hud__brand">
          <div className="hud__logo-container">
            <svg className="hud__logo-svg" viewBox="0 0 100 100" width="32" height="32" aria-hidden="true">
              <polygon points="50,15 90,85 50,70 10,85" fill="none" stroke="var(--neon-cyan)" strokeWidth="8" strokeLinejoin="round" />
              <polygon points="50,35 75,80 50,70 25,80" fill="var(--neon-pink)" opacity="0.85" />
            </svg>
            <div className="hud__title-text">
              <span className="cyber-glitch-text">CYBER-RAID</span>
              <strong>STAGE {hud.stage} | {stageName}</strong>
            </div>
          </div>
        </div>

        {/* Big Alert or Boss HP Bar in center */}
        {!isMenu && !isUpgrade && hud.bossHp > 0 && (
          <div className="hud__boss-hp-wrapper">
            <span className="boss-warning-label">DREADNOUGHT DETECTED</span>
            <div className="boss-hp-bar">
              <div
                className="boss-hp-bar-fill"
                style={{ width: `${(hud.bossHp / (hud.stage === 1 ? 22 : hud.stage === 2 ? 30 : hud.stage === 3 ? 40 : 40 + (hud.stage - 3) * 6)) * 100}%` }}
              />
            </div>
            <strong className="boss-hp-val">{hud.bossHp} HP / DESTROY TARGET</strong>
          </div>
        )}

        {/* Top Right: Settings trigger */}
        {!isMenu && !isUpgrade ? (
          <button className="hud__settings-btn" onClick={onOpenSettings} aria-label="Open settings">
            [ SETTINGS CONFIG ]
          </button>
        ) : (
          <div style={{ width: '220px' }} />
        )}
      </div>

      {/* Floating COD-style badges */}
      {!isMenu && !isUpgrade && !isSettingsOpen && activeAlert && (
        <div className="hud__center-alert-container">
          <div key={alertKey} className="hud__center-alert">
            <div className="hud__center-alert-glow">{activeAlert}</div>
            <div className="hud__center-alert-label">ALERT MONITOR</div>
          </div>
        </div>
      )}

      {/* Sleek Cockpit sidebars docked left & right (Clean text, no brackets or emojis) */}
      {!isMenu && !isUpgrade && !isSettingsOpen && (
        <div className="hud__side-panels">
          {/* Left side: PILOT, COMBO, WEAPON, OVERHEAT */}
          <div className="hud__side-panel hud__side-panel--left">
            <div className="metric-panel">
              <span className="metric-lbl">PILOT</span>
              <strong className="metric-val text-cyan">{hud.playerName}</strong>
            </div>

            <div className="metric-panel combo-pop">
              <span className="metric-lbl">COMBO</span>
              <strong className="metric-val text-yellow">
                {hud.combo > 1 ? `x${hud.comboMultiplier} (${hud.combo})` : 'x1 (0)'}
              </strong>
            </div>

            <div className="metric-panel">
              <span className="metric-lbl">WEAPON</span>
              <strong className={`metric-val ${hud.weapon === 'COOLING' ? 'text-pink pulse-fast' : 'text-cyan'}`}>
                {weaponLabel}
              </strong>
            </div>

            <div className="metric-panel">
              <span className="metric-lbl">OVERHEAT</span>
              <div className="metric-bar-container">
                <div
                  className="metric-bar-fill bg-cyan"
                  style={{ width: `${hud.heat}%` }}
                />
              </div>
              <strong className="metric-val-small text-cyan">{hud.heat}%</strong>
            </div>
          </div>

          {/* Right side: SCORE, EXTRA LIVES, WAVE, HEALTH */}
          <div className="hud__side-panel hud__side-panel--right">
            <div className="metric-panel">
              <span className="metric-lbl">SCORE</span>
              <strong className="metric-val text-yellow">{hud.score}</strong>
            </div>

            <div className="metric-panel">
              <span className="metric-lbl">EXTRA LIVES</span>
              <strong className="metric-val text-cyan">
                {hud.respawns > 0 ? `${hud.respawns} CORES` : 'NONE'}
              </strong>
            </div>

            <div className="metric-panel">
              <span className="metric-lbl">WAVE</span>
              <strong className="metric-val text-cyan">
                {hud.wave === 3 ? 'BOSS WAVE' : `WAVE ${hud.wave}/3 (${hud.time}s)`}
              </strong>
            </div>

            <div className="metric-panel">
              <span className="metric-lbl">HEALTH</span>
              <div className="metric-bar-container">
                <div
                  className="metric-bar-fill bg-pink"
                  style={{ width: `${hud.hp}%` }}
                />
              </div>
              <strong className="metric-val-small text-pink">{hud.hp}%</strong>
            </div>
          </div>
        </div>
      )}

      {/* Control Manual Banner - ONLY display in main start screen (isMenu is true), hides when playing */}
      {!isUpgrade && !isSettingsOpen && isMenu && (
        <div className="hud__controls">
          <span>MANUAL OVERRIDE:</span> [A/D] or [L/R ARROWS] STRATEGIZE LANE · [W/S] or [UP/DOWN ARROWS] THROTTLE FORWARD (BOOST) / BACKWARD · [SPACE] FIRE RAY GUN
        </div>
      )}

      {/* Start Panel Screen */}
      {isMenu && (
        <StartPanel
          playerName={playerName}
          setPlayerName={setPlayerName}
          onStart={onStart}
        />
      )}

      {/* Interactive Settings Overlay Panel */}
      {isSettingsOpen && (
        <div className="cyber-modal cyber-modal--settings" role="dialog" aria-modal="true">
          <span className="modal-category">SYSTEM CONFIGURATION</span>
          <h2 className="cyber-glitch-text text-cyan">COCKPIT SETTINGS</h2>
          
          <div className="settings-controls-list">
            <div className="control-key-row">
              <div className="keycaps-wrapper">
                <span className="keycap">A</span>
                <span className="keycap">D</span>
                <span>/</span>
                <span className="keycap">←</span>
                <span className="keycap">→</span>
              </div>
              <span className="control-desc">STRAFE LEFT/RIGHT</span>
            </div>

            <div className="control-key-row">
              <div className="keycaps-wrapper">
                <span className="keycap">W</span>
                <span className="keycap">S</span>
                <span>/</span>
                <span className="keycap">↑</span>
                <span className="keycap">↓</span>
              </div>
              <span className="control-desc">THROTTLE FORWARD (BOOST) / BACKWARD</span>
            </div>

            <div className="control-key-row">
              <div className="keycaps-wrapper">
                <span className="keycap">SPACE</span>
              </div>
              <span className="control-desc">ENGAGE RAY GUNS</span>
            </div>
          </div>

          <div className="settings-actions">
            <button className="cyber-btn cyber-btn--cyan" onClick={onCloseSettings}>
              RESUME FLIGHT
            </button>
            <button className="cyber-btn cyber-btn--pink" onClick={onAbortMenu}>
              ABORT FLIGHT & EXIT
            </button>
          </div>
        </div>
      )}

      {/* Roguelite Upgrade Selection Modal */}
      {isUpgrade && (
        <div className="upgrade-panel" role="dialog" aria-modal="true">
          <span className="upgrade-header-tag">STAGE SECURED | UPGRADE GRANTED</span>
          <h1 className="upgrade-title">SELECT SYSTEM UPGRADE</h1>
          <p className="upgrade-subtitle-desc">
            Dreadnought sector boss neutralized. Install one balanced subsystem upgrade to proceed to Stage {hud.stage + 1}:
          </p>

          <div className="upgrade-cards">
            {/* Card 1: Speed Upgrade */}
            <div className="upgrade-card upgrade-card--cyan" onClick={() => onSelectUpgrade('speed')}>
              <span className="card-index">01 // SHIP AGILITY</span>
              <h3>[ ENGINE OVERDRIVE ]</h3>
              <p>Increases ship strafe speed (+25%). At Level 2+, lane shifts trigger a Thruster Shockwave that vaporizes nearby meteors instantly.</p>
              <div className="card-current-status">CURRENT LEVEL: {upgrades.speed}</div>
              <button className="select-badge-btn select-badge-btn--cyan">INSTALL UPGRADE</button>
            </div>

            {/* Card 2: Guns Upgrade */}
            <div className="upgrade-card upgrade-card--pink" onClick={() => onSelectUpgrade('guns')}>
              <span className="card-index">02 // THERMAL SYSTEM</span>
              <h3>[ VOLTAGE CHIP ]</h3>
              <p>Upgrades weapon link (Twin at Lv.1, Triple at Lv.3, cooling +25%). At Level 4+, lasers gain Piercing power to bypass obstacles.</p>
              <div className="card-current-status">CURRENT LEVEL: {upgrades.guns}</div>
              <button className="select-badge-btn select-badge-btn--pink">INSTALL UPGRADE</button>
            </div>

            {/* Card 3: Respawn Upgrade */}
            {respawnUnlocked ? (
              <div className="upgrade-card upgrade-card--yellow" onClick={() => onSelectUpgrade('respawn')}>
                <span className="card-index text-yellow">03 // EMERGENCY</span>
                <h3 className="text-yellow">[ RESPAWN MATRIX ]</h3>
                <p>Grants +1 Extra Life. At Level 2+, revives trigger a screen-wide Shockwave Nova that purges grid obstacles and resets heat to 0%.</p>
                <div className="card-current-status text-yellow">CURRENT STOCK: {upgrades.respawn}</div>
                <button className="select-badge-btn select-badge-btn--yellow">ACTIVATE CORE</button>
              </div>
            ) : (
              <div className="upgrade-card upgrade-card--locked">
                <span className="card-index">03 // LOCKED</span>
                <h3>[ RESPAWN MATRIX ]</h3>
                <p>Emergency restoration core. Grants +1 Extra Life. At Level 2+, revives clear the screen. Unlocks after clearing Stage 2.</p>
                <div className="card-lock-tag">[ STAGE {stageClears}/2 SECURED ]</div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Failure Game Over Screen */}
      {hud.status === 'CONNECTION_LOST' && phase === 'playing' && (
        <div className="cyber-modal cyber-modal--failed" role="dialog" aria-modal="true">
          <span className="modal-category">GRID INTEGRITY SHUTDOWN</span>
          <h1 className="cyber-glitch-text text-pink">CONNECTION LOST</h1>
          <p>Core reactor integrity collapsed. Telemetry link lost. Ship destroyed in outer sector.</p>
          <div className="score-summary">
            <span>FINAL SCORE:</span>
            <strong>{hud.score}</strong>
          </div>
          <button className="cyber-btn cyber-btn--pink" onClick={onRestart}>RE-ESTABLISH FEED</button>
        </div>
      )}
    </section>
  );
}

function StartPanel({ playerName, setPlayerName, onStart }) {
  return (
    <form
      className="start-panel cyber-start-card"
      onSubmit={(event) => {
        event.preventDefault();
        onStart();
      }}
    >
      <span className="terminal-tag">SYSTEMS ACTIVE | NEURAL LINK SECURED</span>
      <h1 className="cyber-title">CYBER-RAID</h1>
      <span className="cyber-subtitle">COSMIC STORM RUN</span>
      
      <p className="start-desc">
        Command an experimental cyber-jet through asteroid grids. Evade volcanic meteor blocks, manage weapon heat thresholds, and bypass the Chronos-9 Hostile Saucer.
      </p>

      {/* Startup manual guide (Arrow keys included, Shift removed) */}
      <div className="start-controls-panel">
        <span className="panel-sub-tag">COCKPIT MANUAL GUIDE:</span>
        
        <div className="control-guide-grid">
          <div className="guide-row">
            <div className="keycaps">
              <span className="keycap">A</span><span className="keycap">D</span>
              <span>/</span>
              <span className="keycap">←</span><span className="keycap">→</span>
            </div>
            <span className="guide-desc">STRAFE MOVEMENT</span>
          </div>

          <div className="guide-row">
            <div className="keycaps">
              <span className="keycap">W</span><span className="keycap">S</span>
              <span>/</span>
              <span className="keycap">↑</span><span className="keycap">↓</span>
            </div>
            <span className="guide-desc">THROTTLE (BOOST) / BACKWARD</span>
          </div>

          <div className="guide-row">
            <div className="keycaps">
              <span className="keycap">SPACE</span>
            </div>
            <span className="guide-desc">FIRE RAY GUNS</span>
          </div>
        </div>
      </div>

      <div className="input-group">
        <label htmlFor="pilot-name">PILOT SIGNATURE KEY</label>
        <input
          id="pilot-name"
          value={playerName}
          onChange={(event) => setPlayerName(event.target.value)}
          maxLength={18}
          placeholder="e.g. CYBER PUNK 9"
          autoComplete="off"
        />
      </div>

      <button className="cyber-btn cyber-btn--yellow" type="submit">
        INITIATE NEURAL UPLINK
      </button>
    </form>
  );
}
