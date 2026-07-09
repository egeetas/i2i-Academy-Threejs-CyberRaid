import { Canvas } from '@react-three/fiber';
import { useEffect, useState } from 'react';
import GameWorld from './components/GameWorld';
import Hud from './components/Hud';
import { sounds } from './utils/sounds';

function defaultHud(playerName = 'NET_PILOT') {
  return {
    playerName,
    score: 0,
    hp: 100,
    heat: 0,
    wave: 1,
    time: 15, // 15 seconds per wave
    weapon: 'Ray Gun',
    bossHp: 0,
    status: 'SYS_READY',
    notice: 'SYS_INITIALIZED: Neural link connected.',
    combo: 0,
    comboMultiplier: 1,
    stage: 1,
    respawns: 0,
  };
}

function App() {
  const [playerName, setPlayerName] = useState('');
  const [activeName, setActiveName] = useState('NET_PILOT');
  const [phase, setPhase] = useState('menu');
  const [gameKey, setGameKey] = useState(0);
  const [hud, setHud] = useState(defaultHud());
  const [damageFlash, setDamageFlash] = useState(false);

  // Roguelite progression states
  const [stage, setStage] = useState(1);
  const [stageClears, setStageClears] = useState(0);
  const [upgrades, setUpgrades] = useState({
    speed: 0,
    guns: 0,
    respawn: 0,
  });
  
  // Difficulty spike flag when choosing/activating respawn
  const [respawnFluxActive, setRespawnFluxActive] = useState(false);

  // Settings popup state
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const startGame = () => {
    sounds.init();
    sounds.playAlarm();
    const name = playerName.trim() || 'NET_PILOT';
    setActiveName(name);
    setHud(defaultHud(name));
    setStage(1);
    setStageClears(0);
    setUpgrades({ speed: 0, guns: 0, respawn: 0 });
    setRespawnFluxActive(false);
    setIsSettingsOpen(false);
    setPhase('playing');
    setGameKey((value) => value + 1);
  };

  const triggerDamageFlash = () => {
    setDamageFlash(true);
    setTimeout(() => setDamageFlash(false), 150);
  };

  // Called when dreadnought boss is defeated
  const handleBossDefeated = () => {
    setPhase('upgrade');
  };

  // Select roguelike upgrade/perk
  const selectUpgrade = (type) => {
    sounds.init();
    sounds.playAlarm();

    setUpgrades((prev) => {
      const next = { ...prev };
      if (type === 'speed') next.speed += 1;
      if (type === 'guns') next.guns += 1;
      if (type === 'respawn') {
        next.respawn += 1;
        // Trigger 15s difficulty spike when choosing respawn
        setRespawnFluxActive(true);
      } else {
        setRespawnFluxActive(false);
      }
      return next;
    });

    setStageClears((prev) => prev + 1);
    setStage((prev) => prev + 1);
    setPhase('playing');
    setGameKey((value) => value + 1);
  };

  const handleAbort = () => {
    sounds.init();
    setPhase('menu');
    setIsSettingsOpen(false);
    setHud(defaultHud());
  };

  return (
    <main className={`game-shell ${damageFlash ? 'is-damaged' : ''}`}>
      <div className="visor-grid" />
      <div className="visor-scanlines" />
      
      <Canvas shadows camera={{ position: [0, 5.2, 18], fov: 44 }} dpr={[1, 1.5]}>
        <color attach="background" args={['#050508']} />
        <fog attach="fog" args={['#050508', 36, 118]} />
        <ambientLight intensity={0.5} />
        <hemisphereLight args={['#00f0ff', '#25103a', 0.8]} />
        <directionalLight
          castShadow
          position={[-6, 11, 8]}
          intensity={1.5}
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-18}
          shadow-camera-right={18}
          shadow-camera-top={18}
          shadow-camera-bottom={-18}
        />
        <GameWorld
          key={gameKey}
          phase={phase}
          playerName={activeName}
          setHud={setHud}
          onComplete={handleBossDefeated}
          onPlayerHit={triggerDamageFlash}
          upgrades={upgrades}
          stage={stage}
          stageClears={stageClears}
          initialFlux={respawnFluxActive}
          isSettingsOpen={isSettingsOpen}
        />
      </Canvas>

      <Hud
        hud={hud}
        phase={phase}
        playerName={playerName}
        setPlayerName={setPlayerName}
        onStart={startGame}
        onRestart={startGame}
        stageClears={stageClears}
        upgrades={upgrades}
        onSelectUpgrade={selectUpgrade}
        isSettingsOpen={isSettingsOpen}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onCloseSettings={() => setIsSettingsOpen(false)}
        onAbortMenu={handleAbort}
      />
    </main>
  );
}

export default App;
