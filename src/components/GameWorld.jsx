import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { sounds } from '../utils/sounds';

const LANES = [-3.4, 0, 3.4];
const PLAYER_Z = 9;
const BOSS_SCORE_TRIGGER = 2200;
const ROCKET = {
  hull: '#1e1a24',    // Cyber charcoal body
  trim: '#ff0055',    // Hot neon pink trim
  glass: '#00f0ff',   // Neon cyan cockpit glass
  flame: '#00f0ff',   // Cyan engine fire
};

function createMeteors() {
  return Array.from({ length: 7 }, (_, index) => ({
    id: `meteor-${index}`,
    lane: index % LANES.length,
    z: -34 - index * 18,
    y: 0.35 + (index % 2) * 0.35,
    size: 0.45 + (index % 3) * 0.18,
    spin: 0.4 + index * 0.13,
  }));
}

function createLasers() {
  return Array.from({ length: 12 }, (_, index) => ({
    id: `laser-${index}`,
    active: false,
    x: 0,
    y: 0.78,
    z: 0,
    spread: 0,
  }));
}

function createBossShots() {
  return Array.from({ length: 9 }, (_, index) => ({
    id: `boss-shot-${index}`,
    active: false,
    x: 0,
    y: 0.9,
    z: -32,
    type: 'bullet',
  }));
}

export default function GameWorld({
  phase,
  playerName,
  setHud,
  onComplete,
  onPlayerHit,
  upgrades,
  stage,
  stageClears,
  initialFlux,
  isSettingsOpen
}) {
  const keys = useRef(new Set());
  const lane = useRef(1);
  const playerX = useRef(0);
  const laneKick = useRef(0);
  const speed = useRef(28);
  const score = useRef(0);
  const hp = useRef(100);
  const heat = useRef(0);
  const overheat = useRef(false);
  const wave = useRef(1);
  
  // 15 seconds per wave
  const time = useRef(15);
  const notice = useRef('RAY GUN LINKED: READY.');
  const gameOver = useRef(false);
  const shotCooldown = useRef(0);

  // Sound triggers
  const lastOverheatSound = useRef(0);
  const lastBoostSound = useRef(0);

  // Combo system
  const comboCount = useRef(0);
  const comboTimer = useRef(0);

  // Camera Shake
  const shakeIntensity = useRef(0);

  // Player depth movement
  const playerZOffset = useRef(0);

  // Invincibility frame on respawn
  const invincibleTimer = useRef(0);

  // Track dynamic respawn count
  const respawnsRemaining = useRef(upgrades.respawn);

  // Track 15-second difficulty spike flux
  const fluxTimer = useRef(initialFlux ? 15.0 : 0);

  const meteors = useRef(createMeteors());
  const lasers = useRef(createLasers());
  const bossShots = useRef(createBossShots());
  const boss = useRef({
    active: false,
    defeated: false,
    hp: 0,
    x: 0,
    lane: 1,
    y: 2.5,
    z: -34,
    moveTimer: 1.1,
    shotTimer: 1.6,
  });

  const shipRef = useRef();
  const meteorRefs = useRef([]);
  const laserRefs = useRef([]);
  const bossRef = useRef();
  const bossShotRefs = useRef([]);
  const flameRefs = useRef([]);
  const starRefs = useRef([]);
  const explosionRefs = useRef([]);

  // Trigger flux on select respawn upgrade
  useEffect(() => {
    if (initialFlux) {
      fluxTimer.current = 15.0;
    }
  }, [initialFlux]);

  // Sync upgrades respawn
  useEffect(() => {
    respawnsRemaining.current = upgrades.respawn;
  }, [upgrades.respawn]);

  useEffect(() => {
    const changeLane = (direction) => {
      if (phase !== 'playing' || gameOver.current || isSettingsOpen) return;
      const next = THREE.MathUtils.clamp(lane.current + direction, 0, LANES.length - 1);
      if (next !== lane.current) {
        lane.current = next;
        laneKick.current = direction;

        // Speed Overdrive level 2+ triggers thruster shockwave clear in target lane!
        if (upgrades.speed >= 2) {
          meteors.current.forEach((meteor, idx) => {
            const shipZ = PLAYER_Z + playerZOffset.current;
            if (meteor.z > shipZ - 10 && meteor.z < shipZ + 2 && meteor.lane === next) {
              sounds.playExplosion();
              burst(explosionRefs.current, LANES[meteor.lane], meteor.y, meteor.z);
              resetMeteor(meteor, idx, wave.current);
              notice.current = 'THRUSTER SHOCKWAVE // OBSTACLE VAPORIZED';
            }
          });
        }
      }
    };

    const onKeyDown = (event) => {
      if (!event.repeat && ['ArrowLeft', 'KeyA'].includes(event.code)) changeLane(-1);
      if (!event.repeat && ['ArrowRight', 'KeyD'].includes(event.code)) changeLane(1);
      keys.current.add(event.code);
    };

    const onKeyUp = (event) => keys.current.delete(event.code);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [phase, isSettingsOpen, upgrades.speed]);

  useFrame((state, delta) => {
    const elapsed = state.clock.elapsedTime;
    const playing = phase === 'playing' && !gameOver.current && !isSettingsOpen;
    
    // Speed Upgrade scales ship max speed
    const baseSpeed = 28 + upgrades.speed * 8;
    const boosting = playing && (keys.current.has('ArrowUp') || keys.current.has('KeyW')) && heat.current < 95;
    
    // Weapon fire key: space only
    const firing = playing && keys.current.has('Space');
    
    // Guns upgrade weapon tier
    let weaponName = 'Ray Gun';
    if (upgrades.guns === 1) weaponName = 'Twin Ray';
    if (upgrades.guns >= 2) weaponName = 'Triple Ray';

    // Ship forward/backward depth controls
    let targetZOffset = 0;
    if (playing) {
      if (keys.current.has('ArrowUp') || keys.current.has('KeyW')) {
        targetZOffset = -2.5; 
      } else if (keys.current.has('ArrowDown') || keys.current.has('KeyS')) {
        targetZOffset = 1.8;
      }
    }
    playerZOffset.current = THREE.MathUtils.damp(playerZOffset.current, targetZOffset, 5.5, delta);

    // Decays respawn invincibility frame
    if (playing) {
      invincibleTimer.current = Math.max(0, invincibleTimer.current - delta);
    }

    if (playing) {
      shotCooldown.current = Math.max(0, shotCooldown.current - delta);
    }
    
    // Guns upgrade scales weapon cooling rate
    const coolingScale = 1.0 + upgrades.guns * 0.3;
    if (playing) {
      heat.current = Math.max(0, heat.current - (overheat.current ? 18 : 26) * coolingScale * delta);
    }
    if (heat.current <= 35) overheat.current = false;

    // Overheat beep sound
    if (playing && overheat.current && elapsed - lastOverheatSound.current > 0.4) {
      sounds.playOverheat();
      lastOverheatSound.current = elapsed;
    }

    // Boost sound
    if (playing && boosting && elapsed - lastBoostSound.current > 0.25) {
      sounds.playBoost();
      lastBoostSound.current = elapsed;
    }

    if (firing && !overheat.current && shotCooldown.current <= 0) {
      fireLaser(lasers.current, playerX.current, PLAYER_Z + playerZOffset.current, upgrades.guns);
      sounds.playLaser();
      
      heat.current += weaponName === 'Triple Ray' ? 24 : weaponName === 'Twin Ray' ? 15 : 11;
      shotCooldown.current = weaponName === 'Triple Ray' ? 0.28 : weaponName === 'Twin Ray' ? 0.22 : 0.18;
      
      if (heat.current >= 100) {
        heat.current = 100;
        overheat.current = true;
        notice.current = 'THERMAL OVERHEAT // RAY GUN OFFLINE';
      }
    }

    // Game over / settings pause: speed drops to 0 instantly
    const targetSpeed = playing 
      ? (boosting ? baseSpeed * 1.55 : baseSpeed) 
      : (gameOver.current || isSettingsOpen ? 0 : 18);
    speed.current = THREE.MathUtils.damp(speed.current, targetSpeed, 2.5, delta);
    
    // Speed upgrade scales lateral strafe dampening
    const strafeDamp = 9 + upgrades.speed * 2.5;
    playerX.current = THREE.MathUtils.damp(playerX.current, LANES[lane.current], strafeDamp, delta);
    laneKick.current = THREE.MathUtils.damp(laneKick.current, 0, 5, delta);

    if (playing) {
      // Decrement active 15s difficulty flux
      if (fluxTimer.current > 0) {
        fluxTimer.current = Math.max(0, fluxTimer.current - delta);
        if (fluxTimer.current > 0) {
          notice.current = `NANO-FLUX ACTIVE // ASTEROID VELOCITY +45% [${Math.ceil(fluxTimer.current)}s]`;
        }
      }

      // Wave loops logic
      if (wave.current < 3) {
        time.current = Math.max(0, time.current - delta);
        score.current += speed.current * delta;

        if (time.current <= 0) {
          if (wave.current === 1) {
            wave.current = 2;
            time.current = 15; // reset for Wave 2
            sounds.playAlarm();
            notice.current = 'SECTOR WARNING // METEOR WAVE 2 INBOUND';
          } else if (wave.current === 2) {
            wave.current = 3;
            time.current = 0; // stop timer during boss fight
            boss.current.active = true;
            boss.current.hp = stage === 1 ? 22 : stage === 2 ? 30 : stage === 3 ? 40 : 40 + (stage - 3) * 6;
            boss.current.x = LANES[1];
            sounds.playAlarm();
          }
        }
      } else {
        // Wave 3 (Boss fight): Must defeat boss to trigger stage completion
        if (boss.current.defeated) {
          onComplete();
        } else {
          // Objective logs
          if (Math.floor(elapsed * 2) % 2 === 0 && fluxTimer.current <= 0) {
            notice.current = `OBJECTIVE // DESTROY LEVEL ${stage} DREADNOUGHT`;
          }
        }
      }

      // Decay combo multiplier window
      comboTimer.current = Math.max(0, comboTimer.current - delta);
      if (comboTimer.current <= 0) {
        comboCount.current = 0;
      }
    }

    updateShip(shipRef.current, flameRefs.current, playerX, laneKick, elapsed, delta, boosting, heat.current, gameOver.current, playerZOffset.current);
    updateStars(starRefs.current, score.current, elapsed);
    updateLasers(lasers, laserRefs, delta);
    
    // Core game update triggers - pass isSettingsOpen to pause speed and bullets instantly!
    updateMeteors({
      meteors,
      meteorRefs,
      lasers,
      playerX,
      speed,
      score,
      hp,
      notice,
      gameOver: gameOver.current,
      setGameOver: (val) => {
        if (val && respawnsRemaining.current > 0) {
          respawnsRemaining.current -= 1;
          hp.current = 100;
          invincibleTimer.current = 2.5; 
          sounds.playAlarm();
          
          if (upgrades.respawn >= 2) {
            // Trigger Shockwave Nova: clear screen and zero heat!
            meteors.current.forEach((meteor, idx) => {
              burst(explosionRefs.current, LANES[meteor.lane], meteor.y, meteor.z);
              resetMeteor(meteor, idx, wave.current);
            });
            hideInactiveBossShots(bossShots, bossShotRefs);
            heat.current = 0; // zero heat immediately!
            notice.current = 'SHOCKWAVE NOVA // GRID CLEAR & HEAT RESET';
          } else {
            notice.current = 'NANO-RESPAWN ENGAGED // HULL RESTORED';
          }
          return;
        }
        gameOver.current = val;
      },
      wave: wave.current,
      stage,
      explosionRefs,
      comboCount,
      comboTimer,
      shakeIntensity,
      onPlayerHit,
      playing,
      delta,
      playerZOffset: playerZOffset.current,
      invincible: invincibleTimer.current > 0,
      fluxActive: fluxTimer.current > 0,
      bossActive: boss.current.active,
      isSettingsOpen,
      upgrades
    });
    
    updateBoss({
      boss,
      bossRef,
      bossShots,
      bossShotRefs,
      lasers,
      playerX,
      score,
      hp,
      notice,
      gameOver: gameOver.current,
      setGameOver: (val) => {
        if (val && respawnsRemaining.current > 0) {
          respawnsRemaining.current -= 1;
          hp.current = 100;
          invincibleTimer.current = 2.5;
          sounds.playAlarm();
          
          if (upgrades.respawn >= 2) {
            // Trigger Shockwave Nova: clear screen and zero heat!
            meteors.current.forEach((meteor, idx) => {
              burst(explosionRefs.current, LANES[meteor.lane], meteor.y, meteor.z);
              resetMeteor(meteor, idx, wave.current);
            });
            hideInactiveBossShots(bossShots, bossShotRefs);
            heat.current = 0; // zero heat immediately!
            notice.current = 'SHOCKWAVE NOVA // GRID CLEAR & HEAT RESET';
          } else {
            notice.current = 'NANO-RESPAWN ENGAGED // HULL RESTORED';
          }
          return;
        }
        gameOver.current = val;
      },
      explosionRefs,
      elapsed,
      delta,
      comboCount,
      comboTimer,
      shakeIntensity,
      onPlayerHit,
      playing,
      wave: wave.current,
      stage,
      playerZOffset: playerZOffset.current,
      invincible: invincibleTimer.current > 0,
      isSettingsOpen
    });
    
    updateExplosions(explosionRefs, delta);
    updateCamera(state.camera, playerX, laneKick, speed, boosting, phase, shakeIntensity, delta);

    setHud({
      playerName,
      score: Math.floor(score.current),
      hp: Math.max(0, Math.round(hp.current)),
      heat: Math.round(heat.current),
      wave: wave.current,
      time: Math.ceil(time.current),
      weapon: overheat.current ? 'COOLING' : weaponName,
      bossHp: boss.current.active ? Math.max(0, boss.current.hp) : 0,
      status: gameOver.current ? 'CONNECTION_LOST' : phase === 'complete' ? 'ACCESS_GRANTED' : phase === 'menu' ? 'STANDBY' : 'GRID_SURVIVAL',
      notice: gameOver.current ? 'CRITICAL SYSTEM FAILURE // Ship core destroyed.' : notice.current,
      combo: comboCount.current,
      comboMultiplier: Math.min(5, 1 + Math.floor(comboCount.current / 3)),
      stage,
      respawns: respawnsRemaining.current,
    });
  });

  return (
    <>
      <StaticSpace starRefs={starRefs} />
      <LaneField />
      <Rocket refObject={shipRef} flameRefs={flameRefs} />
      <BossSaucer refObject={bossRef} stage={stage} />
      {meteors.current.map((meteor, index) => (
        <Meteor
          key={meteor.id}
          refObject={(node) => {
            meteorRefs.current[index] = node;
          }}
          meteor={meteor}
        />
      ))}
      {lasers.current.map((laser, index) => (
        <Laser
          key={laser.id}
          refObject={(node) => {
            laserRefs.current[index] = node;
          }}
        />
      ))}
      {bossShots.current.map((shot, index) => (
        <BossShot
          key={shot.id}
          refObject={(node) => {
            bossShotRefs.current[index] = node;
          }}
        />
      ))}
      {Array.from({ length: 12 }, (_, index) => (
        <Explosion
          key={index}
          refObject={(node) => {
            explosionRefs.current[index] = node;
          }}
        />
      ))}
    </>
  );
}

function fireLaser(lasers, x, z, gunsLevel) {
  if (gunsLevel === 0) {
    const laser = lasers.find((item) => !item.active);
    if (!laser) return;
    laser.active = true;
    laser.x = x;
    laser.z = z - 2;
    laser.y = 0.78;
    laser.spread = 0;
  } else if (gunsLevel === 1) {
    const offsets = [-0.32, 0.32];
    offsets.forEach((offset) => {
      const laser = lasers.find((item) => !item.active);
      if (!laser) return;
      laser.active = true;
      laser.x = x + offset;
      laser.z = z - 2;
      laser.y = 0.78;
      laser.spread = 0;
    });
  } else {
    const spreads = [-0.22, 0, 0.22];
    spreads.forEach((spreadVal) => {
      const laser = lasers.find((item) => !item.active);
      if (!laser) return;
      laser.active = true;
      laser.x = x + spreadVal * 1.5;
      laser.z = z - 2;
      laser.y = 0.78;
      laser.spread = spreadVal; 
    });
  }
}

function updateShip(ship, flames, playerX, laneKick, elapsed, delta, boosting, heat, isGameOver, zOffset) {
  if (!ship) return;
  if (isGameOver) {
    ship.visible = false;
    flames.forEach((flame) => {
      if (flame) flame.scale.set(0, 0, 0);
    });
    return;
  }
  ship.visible = true;
  ship.position.x = playerX.current;
  ship.position.y = 0.5 + Math.sin(elapsed * 4) * 0.035;
  ship.position.z = PLAYER_Z + zOffset; 
  ship.rotation.z = THREE.MathUtils.damp(ship.rotation.z, laneKick.current * -0.18, 8, delta);
  ship.rotation.y = THREE.MathUtils.damp(ship.rotation.y, laneKick.current * 0.1, 8, delta);

  flames.forEach((flame, index) => {
    if (!flame) return;
    flame.scale.z = THREE.MathUtils.damp(flame.scale.z, boosting ? 1.85 : 1 + heat * 0.006, 8, delta);
    flame.material.opacity = 0.45 + Math.sin(elapsed * 22 + index) * 0.18 + (boosting ? 0.22 : 0);
  });
}

function updateStars(stars, score, elapsed) {
  stars.forEach((star, index) => {
    if (!star) return;
    star.material.opacity = 0.25 + Math.sin(elapsed * 1.7 + index) * 0.1;
    star.position.z = ((index * -10 + score * 0.035 + 140) % 260) - 125;
  });
}

function updateLasers(lasers, refs, delta) {
  lasers.current.forEach((laser, index) => {
    const mesh = refs.current[index];
    if (!laser.active) {
      if (mesh) mesh.visible = false;
      return;
    }

    laser.z -= 68 * delta;
    laser.x += laser.spread * 15 * delta; 
    if (laser.z < -84 || Math.abs(laser.x) > 16) laser.active = false;
    
    if (mesh) {
      mesh.visible = laser.active;
      mesh.position.set(laser.x, laser.y, laser.z);
      mesh.rotation.y = laser.spread * 0.4; 
    }
  });
}

function updateMeteors(config) {
  const {
    meteors,
    meteorRefs,
    lasers,
    playerX,
    speed,
    score,
    hp,
    notice,
    gameOver,
    setGameOver,
    wave,
    stage,
    explosionRefs,
    comboCount,
    comboTimer,
    shakeIntensity,
    onPlayerHit,
    playing,
    delta,
    playerZOffset,
    invincible,
    fluxActive,
    bossActive,
    isSettingsOpen,
    upgrades
  } = config;

  meteors.current.forEach((meteor, index) => {
    const mesh = meteorRefs.current[index];
    
    if (bossActive) {
      if (mesh) mesh.visible = false;
      return;
    }

    // Freeze speed instantly if game over or settings open!
    const baseMeteorSpeed = 16;
    const speedFactor = baseMeteorSpeed + (stage - 1) * 2.5 + (wave - 1) * 2.0;
    const fluxSpeedMultiplier = fluxActive ? 1.4 : 1.0;
    const finalMeteorSpeed = (gameOver || isSettingsOpen) ? 0 : speedFactor * (speed.current > 30 ? 1.45 : 1.0) * fluxSpeedMultiplier;
    
    meteor.z += finalMeteorSpeed * delta;
    if (meteor.z > 16) resetMeteor(meteor, index, wave);

    if (mesh) {
      mesh.visible = true;
      mesh.position.set(LANES[meteor.lane], meteor.y, meteor.z);
      mesh.rotation.x += 0.01 + meteor.spin * 0.008;
      mesh.rotation.y += 0.014 + meteor.spin * 0.007;
    }

    if (!playing || gameOver) return;

    const shipZ = PLAYER_Z + playerZOffset;

    lasers.current.forEach((laser) => {
      if (!laser.active) return;
      if (Math.abs(laser.x - LANES[meteor.lane]) < 1.05 && Math.abs(laser.z - meteor.z) < 1.55) {
        if (upgrades.guns < 4) {
          laser.active = false;
        }
        
        // Combo update
        comboCount.current += 1;
        comboTimer.current = 3.0;
        const currentMultiplier = Math.min(5, 1 + Math.floor(comboCount.current / 3));
        const pts = 180 * currentMultiplier;
        score.current += pts;
        
        if (comboCount.current >= 3 && comboCount.current % 3 === 0) {
          notice.current = `CRITICAL HIT // COMBO MULTIPLIER x${currentMultiplier} secured`;
        }
        
        sounds.playExplosion();
        burst(explosionRefs.current, LANES[meteor.lane], meteor.y, meteor.z);
        resetMeteor(meteor, index, wave);
      }
    });

    if (invincible) return;

    if (Math.abs(playerX.current - LANES[meteor.lane]) < 1.05 + meteor.size * 0.35 && Math.abs(meteor.z - shipZ) < 2) {
      shakeIntensity.current = 0.95;
      onPlayerHit();
      sounds.playHit();
      
      notice.current = hp.current <= 35 ? 'HULL STABILITY CRITICAL // SHIELD DEPLETED' : 'HULL CHASSIS COLLISION // DAMAGE -18 HP';
      resetMeteor(meteor, index, wave);
      setGameOver(true);
    }
  });
}

function updateBoss(config) {
  const {
    boss,
    bossRef,
    bossShots,
    bossShotRefs,
    lasers,
    playerX,
    score,
    hp,
    notice,
    gameOver,
    setGameOver,
    explosionRefs,
    elapsed,
    delta,
    comboCount,
    comboTimer,
    shakeIntensity,
    onPlayerHit,
    playing,
    wave,
    stage,
    playerZOffset,
    invincible,
    isSettingsOpen
  } = config;
  
  const state = boss.current;

  if (!playing) {
    if (bossRef.current) bossRef.current.visible = false;
    hideInactiveBossShots(bossShots, bossShotRefs);
    return;
  }

  if (!state.active && !state.defeated && wave === 3) {
    state.active = true;
    state.hp = stage === 1 ? 22 : stage === 2 ? 30 : stage === 3 ? 40 : 40 + (stage - 3) * 6;
    state.x = LANES[1];
    
    let bossName = 'Chronos-9';
    if (stage === 2) bossName = 'Helios-X';
    if (stage === 3) bossName = 'Nemesis-Prime';
    if (stage >= 4) bossName = 'Void-Omega';
    
    notice.current = `WARNING // ${bossName} SECTOR BOSS DETECTED`;
    sounds.playAlarm();
  }

  if (bossRef.current) {
    bossRef.current.visible = state.active;
    bossRef.current.position.x = THREE.MathUtils.damp(bossRef.current.position.x, state.x, 3, delta);
    bossRef.current.position.y = state.y + Math.sin(elapsed * 1.8) * 0.14;
    bossRef.current.position.z = state.z;
    bossRef.current.rotation.y += delta * 0.42;
  }

  if (!state.active || gameOver) {
    hideInactiveBossShots(bossShots, bossShotRefs);
    return;
  }

  // Stage 3+ Sector Bosses dodge player lasers dynamically!
  if ((stage === 3 || stage >= 4) && state.active) {
    lasers.current.forEach((laser) => {
      if (laser.active && Math.abs(laser.z - state.z) < 9 && Math.abs(laser.x - state.x) < 1.9) {
        // Evasion roll! Slide to another lane
        const alternativeLanes = [0, 1, 2].filter((l) => LANES[l] !== state.x);
        state.lane = alternativeLanes[Math.floor(Math.random() * alternativeLanes.length)];
        state.x = LANES[state.lane];
        state.moveTimer = 1.3; // brief delay after dodge roll
        notice.current = 'BOSS VISOR WARNING // TARGET EVADING SCAN';
      }
    });
  }

  state.moveTimer -= delta;
  state.shotTimer -= delta;

  if (state.moveTimer <= 0) {
    state.lane = Math.floor(Math.random() * LANES.length);
    state.x = LANES[state.lane];
    
    // Scale movement frequency per stage
    const baseMoveDelay = stage === 1 ? 1.7 : stage === 2 ? 1.2 : 0.8;
    state.moveTimer = baseMoveDelay + Math.random() * 0.7;
  }

  // BOSS ATTACKS OVERHAUL: Customize attack rates and pattern layouts based on stage!
  if (state.shotTimer <= 0) {
    const hasActiveBomb = bossShots.current.some((shot) => shot.active && shot.type === 'bomb');
    if (hasActiveBomb) {
      state.shotTimer = 0.5;
    } else {
      if (stage === 1) {
        // Chronos-9: simple single lane bullet
        fireBossShot(bossShots.current, state.x, 'bullet');
        notice.current = 'WARNING // TARGETING PLASMA DETECTED';
      } else if (stage === 2) {
        // Helios-X: bullet spread OR bomb
        const isBomb = Math.random() > 0.52;
        if (isBomb) {
          fireBossShot(bossShots.current, state.x, 'bomb');
          notice.current = 'WARNING // HEAVY GRAVITY BOMB DETECTED';
        } else {
          fireBossShot(bossShots.current, state.x, 'bullet');
          const adjacent = (state.lane + (Math.random() > 0.5 ? 1 : -1) + 3) % 3;
          fireBossShot(bossShots.current, LANES[adjacent], 'bullet');
          notice.current = 'WARNING // RAPID PLASMAS SPREAD DETECTED';
        }
      } else {
        // Nemesis-Prime / Void-Omega: dense tracking bomb OR full triple lane bullet spreads!
        const isBomb = Math.random() > 0.45;
        if (isBomb) {
          // Releases tracked gravity bomb down player's current lane!
          fireBossShot(bossShots.current, playerX.current, 'bomb');
          notice.current = 'WARNING // TRACKING GRAVITY ORB RELEASED';
        } else {
          // Fires bullets down ALL THREE LANES but offset in depth to allow threading!
          fireBossShot(bossShots.current, LANES[0], 'bullet');
          fireBossShot(bossShots.current, LANES[1], 'bullet');
          fireBossShot(bossShots.current, LANES[2], 'bullet');
          notice.current = 'WARNING // TRIPLE PLASMA FLUX ENGAGED';
        }
      }
      
      const baseRate = stage === 1 ? 1.6 : stage === 2 ? 1.25 : stage === 3 ? 0.95 : 0.75;
      state.shotTimer = Math.max(0.46, baseRate - (Math.random() * 0.22));
    }
  }

  lasers.current.forEach((laser) => {
    if (!laser.active) return;
    if (Math.abs(laser.x - state.x) < 2.8 && Math.abs(laser.z - state.z) < 2.1) {
      laser.active = false;
      state.hp -= 1;
      
      comboCount.current += 1;
      comboTimer.current = 3.0;
      const currentMultiplier = Math.min(5, 1 + Math.floor(comboCount.current / 3));
      
      score.current += 220 * currentMultiplier;
      sounds.playHit();
      burst(explosionRefs.current, state.x, state.y, state.z + 0.4);
    }
  });

  if (state.hp <= 0 && state.active) {
    state.active = false;
    state.defeated = true;
    score.current += 3000;
    notice.current = 'TARGET NEUTRALIZED // SECTOR GRID PURGED';
    sounds.playWin();
    
    for (let i = 0; i < 4; i++) {
      setTimeout(() => {
        burst(
          explosionRefs.current,
          state.x + (Math.random() - 0.5) * 2,
          state.y + (Math.random() - 0.5) * 1.2,
          state.z + (Math.random() - 0.5) * 1.5
        );
      }, i * 180);
    }
  }

  const shipZ = PLAYER_Z + playerZOffset;

  bossShots.current.forEach((shot, index) => {
    const mesh = bossShotRefs.current[index];
    if (!shot.active) {
      if (mesh) mesh.visible = false;
      return;
    }

    // Freeze speed instantly if game over or settings open!
    const baseSpeed = 17 + stage * 2.2;
    const speedMultiplier = shot.type === 'bomb' ? 0.6 : 1.18;
    const finalShotSpeed = (gameOver || isSettingsOpen) ? 0 : baseSpeed * speedMultiplier;
    shot.z += finalShotSpeed * delta;
    
    if (shot.z > 16) shot.active = false;
    
    if (mesh) {
      mesh.visible = shot.active;
      mesh.position.set(shot.x, shot.y, shot.z);
      
      if (shot.type === 'bomb') {
        mesh.scale.setScalar(2.2); 
        mesh.material.color.set('#ff5500'); 
        mesh.material.emissive.set('#ff5500');
      } else {
        mesh.scale.setScalar(0.95); 
        mesh.material.color.set('#ff0055'); 
        mesh.material.emissive.set('#ff0055');
      }
    }

    if (invincible) return;

    if (!gameOver && Math.abs(playerX.current - shot.x) < 1.1 && Math.abs(shot.z - shipZ) < 1.5) {
      shot.active = false;
      
      const damageAmount = shot.type === 'bomb' ? 24 : 8;
      hp.current -= damageAmount;
      
      comboCount.current = 0;
      comboTimer.current = 0;
      shakeIntensity.current = shot.type === 'bomb' ? 1.25 : 0.65;
      
      onPlayerHit();
      sounds.playHit();
      
      if (shot.type === 'bomb') {
        notice.current = `DIRECT BOMB IMPACT // CHASSIS DAMAGE -${damageAmount} HP`;
      } else {
        notice.current = `PLASMA BULLET CLIPPED // DAMAGE -${damageAmount} HP`;
      }
      
      setGameOver(true);
    }
  });
}

function hideInactiveBossShots(bossShots, bossShotRefs) {
  bossShots.current.forEach((shot, index) => {
    shot.active = false;
    const mesh = bossShotRefs.current[index];
    if (mesh) mesh.visible = false;
  });
}

function fireBossShot(shots, x, type = 'bullet') {
  const shot = shots.find((item) => !item.active);
  if (!shot) return;
  shot.active = true;
  shot.x = x;
  shot.y = 0.86;
  shot.z = -31;
  shot.type = type;
}

function resetMeteor(meteor, index, wave) {
  meteor.lane = Math.floor(Math.random() * LANES.length);
  meteor.z = -44 - Math.random() * 58 - index * 5 - wave * 2;
  meteor.y = 0.2 + Math.random() * 0.85;
  meteor.size = 0.42 + Math.random() * 0.36;
  meteor.spin = Math.random() * 1.1;
}

// Spark debris bursting
function burst(explosions, x, y, z) {
  explosions.forEach((spark, index) => {
    if (!spark || index > 5) return;
    spark.visible = true;
    spark.position.set(x, y, z);
    spark.userData.life = 0.35 + Math.random() * 0.18;
    spark.userData.velocity = new THREE.Vector3((Math.random() - 0.5) * 4, Math.random() * 2, (Math.random() - 0.5) * 4);
  });
}

function updateExplosions(explosionRefs, delta) {
  explosionRefs.current.forEach((spark) => {
    if (!spark || !spark.visible) return;
    spark.userData.life -= delta;
    spark.position.addScaledVector(spark.userData.velocity, delta);
    spark.scale.setScalar(Math.max(0.1, spark.userData.life * 2));
    spark.material.opacity = Math.max(0, spark.userData.life * 1.8);
    if (spark.userData.life <= 0) spark.visible = false;
  });
}

function updateCamera(camera, playerX, laneKick, speed, boosting, phase, shakeIntensity, delta) {
  const speedFactor = THREE.MathUtils.clamp((speed.current - 28) / 20, 0, 1);
  const targetX = phase === 'menu' ? 0 : playerX.current * 0.22 + laneKick.current * 0.35;
  const targetY = phase === 'menu' ? 5.4 : 5.15 - speedFactor * 0.25;
  const targetZ = phase === 'menu' ? 17 : 19.2 - speedFactor * 1.2;

  // Decay shake intensity
  if (shakeIntensity) {
    shakeIntensity.current = Math.max(0, shakeIntensity.current - delta * 2.8);
  }
  const currentShakeIntensity = (shakeIntensity ? shakeIntensity.current : 0) + (boosting ? 0.05 : 0);
  const shakeX = (Math.random() - 0.5) * currentShakeIntensity * 0.6;
  const shakeY = (Math.random() - 0.5) * currentShakeIntensity * 0.6;
  const shakeZ = (Math.random() - 0.5) * currentShakeIntensity * 0.3;

  camera.position.x = THREE.MathUtils.damp(camera.position.x, targetX + shakeX, 4, delta);
  camera.position.y = THREE.MathUtils.damp(camera.position.y, targetY + shakeY, 3.5, delta);
  camera.position.z = THREE.MathUtils.damp(camera.position.z, targetZ + shakeZ, 3.5, delta);
  camera.lookAt(playerX.current * 0.14 + shakeX * 0.2, 0.7 + shakeY * 0.2, PLAYER_Z - 8);
}

function StaticSpace({ starRefs }) {
  const stars = useMemo(
    () =>
      Array.from({ length: 70 }, (_, index) => ({
        id: index,
        x: -22 + Math.random() * 44,
        y: -1 + Math.random() * 16,
        z: -115 + Math.random() * 130,
        s: 0.018 + Math.random() * 0.045,
      })),
    [],
  );

  return (
    <group>
      <Planet position={[-14, 5, -72]} radius={4.4} color="#00f0ff" glow="#002b47" />
      <Planet position={[13, 7, -94]} radius={2.2} color="#ff0055" glow="#47001a" />
      <Planet position={[17, 2.8, -58]} radius={2.8} color="#fcee0a" glow="#3b3b00" ring />
      <Planet position={[-8, 8, -104]} radius={1.1} color="#00f0ff" glow="#001830" />
      {stars.map((star) => (
        <mesh
          key={star.id}
          ref={(node) => {
            starRefs.current[star.id] = node;
          }}
          position={[star.x, star.y, star.z]}
        >
          <sphereGeometry args={[star.s, 8, 8]} />
          <meshBasicMaterial color="#00f0ff" transparent opacity={0.4} />
        </mesh>
      ))}
    </group>
  );
}

function Planet({ position, radius, color, glow, ring = false }) {
  const meshRef = useRef();
  
  useFrame((state, delta) => {
    if (meshRef.current) {
      meshRef.current.rotation.y += delta * 0.12;
    }
  });

  return (
    <group position={position}>
      <mesh ref={meshRef}>
        <sphereGeometry args={[radius, 24, 12]} />
        <meshStandardMaterial color={color} emissive={glow} emissiveIntensity={0.8} roughness={0.82} />
      </mesh>
      {ring && (
        <mesh rotation={[Math.PI / 2.7, 0, 0.3]}>
          <torusGeometry args={[radius * 1.55, 0.045, 8, 48]} />
          <meshBasicMaterial color="#ff0055" transparent opacity={0.6} />
        </mesh>
      )}
    </group>
  );
}

function LaneField() {
  const groupRef = useRef();

  useFrame((state) => {
    const elapsed = state.clock.elapsedTime;
    if (groupRef.current) {
      groupRef.current.children.forEach((child, index) => {
        if (index > 0) { // skip background
          child.material.opacity = 0.5 + Math.sin(elapsed * 6 + index) * 0.18;
        }
      });
    }
  });

  return (
    <group ref={groupRef}>
      <mesh position={[0, -0.15, -42]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[11, 150]} />
        <meshBasicMaterial color="#0b0914" transparent opacity={0.65} />
      </mesh>
      {LANES.map((x, index) => {
        const isCenter = index === 1;
        const color = isCenter ? '#00f0ff' : '#ff0055';
        return (
          <mesh key={x} position={[x, 0.01, -42]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.07, 150]} />
            <meshBasicMaterial color={color} transparent opacity={0.7} />
          </mesh>
        );
      })}
    </group>
  );
}

function Rocket({ refObject, flameRefs }) {
  return (
    <group ref={refObject} position={[0, 0.52, PLAYER_Z]}>
      {/* Ship Hull */}
      <mesh castShadow position={[0, 0.08, -0.3]} rotation={[Math.PI / 2, 0, 0]}>
        <capsuleGeometry args={[0.45, 2.4, 8, 12]} />
        <meshStandardMaterial color={ROCKET.hull} roughness={0.15} metalness={0.85} emissive="#0b0914" />
      </mesh>
      {/* Glowing Canopy */}
      <mesh castShadow position={[0, 0.44, -0.18]} scale={[0.55, 0.32, 0.55]}>
        <sphereGeometry args={[0.64, 18, 10]} />
        <meshStandardMaterial color={ROCKET.glass} emissive={ROCKET.glass} emissiveIntensity={0.8} roughness={0.1} metalness={0.9} />
      </mesh>
      {/* Fin/Wings */}
      {[-1.05, 1.05].map((x) => (
        <mesh key={x} castShadow position={[x, 0, 0.55]} rotation={[0, 0, x > 0 ? -0.25 : 0.25]}>
          <boxGeometry args={[1.18, 0.12, 1]} />
          <meshStandardMaterial color={ROCKET.trim} roughness={0.2} metalness={0.8} emissive={ROCKET.trim} emissiveIntensity={0.2} />
        </mesh>
      ))}
      {/* Exhaust Thrusters & Point Lights */}
      {[-0.42, 0.42].map((x, index) => (
        <group key={x} position={[x, -0.02, 1.58]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.2, 0.28, 0.58, 16]} />
            <meshStandardMaterial color="#08080f" roughness={0.3} metalness={0.9} />
          </mesh>
          <mesh
            ref={(node) => {
              flameRefs.current[index] = node;
            }}
            position={[0, 0, 0.55]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <coneGeometry args={[0.18, 1.18, 16]} />
            <meshBasicMaterial color={ROCKET.flame} transparent opacity={0.8} />
          </mesh>
          <pointLight color={ROCKET.flame} intensity={2.5} distance={6} />
        </group>
      ))}
    </group>
  );
}

function Meteor({ refObject, meteor }) {
  return (
    <group ref={refObject} position={[LANES[meteor.lane], meteor.y, meteor.z]}>
      <mesh castShadow>
        <dodecahedronGeometry args={[meteor.size, 0]} />
        {/* Burning magma skin */}
        <meshStandardMaterial color="#1a121f" emissive="#ff3300" emissiveIntensity={0.65} roughness={0.95} />
      </mesh>
    </group>
  );
}

function BossSaucer({ refObject, stage }) {
  // Color palette per stage
  let hullColor = "#0a080f"; // Obsidian
  let domeColor = "#fcee0a"; // Yellow
  let ringColor = "#ff0055"; // Pink
  
  if (stage === 2) {
    // Helios-X (Orange core, warm theme)
    hullColor = "#120a05";
    domeColor = "#ff5500";
    ringColor = "#ffaa00";
  } else if (stage === 3) {
    // Nemesis-Prime (Purple dark core, cyan trim)
    hullColor = "#080312";
    domeColor = "#a300ff";
    ringColor = "#00f0ff";
  } else if (stage >= 4) {
    // Void-Omega (Neon green acid theme)
    hullColor = "#031205";
    domeColor = "#00ff55";
    ringColor = "#ff0055";
  }

  return (
    <group ref={refObject} visible={false} position={[0, 2.5, -34]}>
      {/* Dark Obsidian Disk */}
      <mesh castShadow>
        <cylinderGeometry args={[2.75, 1.55, 0.52, 24]} />
        <meshStandardMaterial color={hullColor} emissive={ringColor} emissiveIntensity={0.85} roughness={0.2} metalness={0.9} />
      </mesh>
      {/* Glowing dome */}
      <mesh castShadow position={[0, 0.34, 0]} scale={[1.25, 0.42, 1.25]}>
        <sphereGeometry args={[1, 20, 10]} />
        <meshStandardMaterial color={domeColor} emissive={domeColor} emissiveIntensity={1.2} roughness={0.1} />
      </mesh>
      {/* Light ring */}
      <mesh position={[0, -0.34, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[2.1, 0.07, 8, 32]} />
        <meshBasicMaterial color={ringColor} transparent opacity={0.85} />
      </mesh>
    </group>
  );
}

function Laser({ refObject }) {
  return (
    <group ref={refObject} visible={false}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.045, 0.045, 2, 10]} />
        <meshBasicMaterial color="#00f0ff" />
      </mesh>
    </group>
  );
}

function BossShot({ refObject }) {
  return (
    <mesh ref={refObject} visible={false} castShadow>
      <sphereGeometry args={[0.32, 12, 8]} />
      <meshStandardMaterial color="#ff0055" emissive="#ff0055" emissiveIntensity={2.0} roughness={0.1} />
    </mesh>
  );
}

function Explosion({ refObject }) {
  return (
    <mesh ref={refObject} visible={false}>
      <sphereGeometry args={[0.13, 8, 8]} />
      <meshBasicMaterial color="#ff0055" transparent opacity={0} />
    </mesh>
  );
}
