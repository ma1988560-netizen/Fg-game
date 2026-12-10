import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { World } from './world';
import { createEnemy, createSailHelper, createWeapon, part } from './models';
import { GameAudio } from './audio';
import { CREWS, WEAPONS, MISSIONS, EMPTY_HUD } from './data';
import { clamp, damp, terrainHeight, disposeObject, seededRandom } from './math';
import type { EngineCallbacks, HUDState, EngineerClass, EngineerSpec, WeaponId, WeaponSpec, ModeId, Settings } from './types';

interface Enemy {
  id: number; mesh: THREE.Group; hp: number; maxHp: number; boss: boolean; speed: number;
  attackTimer: number; flash: number; phase: number; spawnTime: number;
}
interface Projectile { mesh: THREE.Mesh; velocity: THREE.Vector3; life: number; damage: number; enemy: boolean; grenade: boolean; }
interface Particle { mesh: THREE.Mesh; velocity: THREE.Vector3; life: number; maxLife: number; }
interface RingEffect { mesh: THREE.Mesh; life: number; maxLife: number; size: number; }
interface Loot { mesh: THREE.Group; position: THREE.Vector3; age: number; }

export class GameEngine {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(58, 1, 0.055, 800);
  readonly world: World;
  readonly audio = new GameAudio();
  readonly canvas: HTMLCanvasElement;
  readonly composer: EffectComposer;
  hud: HUDState = structuredClone(EMPTY_HUD);
  settings: Settings;
  mode: ModeId = 'story';
  engineer: EngineerSpec = CREWS[0];
  weapon: WeaponSpec = WEAPONS[0];
  private callbacks: EngineCallbacks;
  private weaponGroup = new THREE.Group();
  private gun: THREE.Group;
  private muzzle: THREE.Mesh;
  private muzzleLight: THREE.PointLight;
  private enemies: Enemy[] = [];
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private effects: RingEffect[] = [];
  private loot: Loot[] = [];
  private allies: THREE.Group[] = [];
  private keys = new Set<string>();
  private firing = false;
  private aiming = false;
  private dragging = false;
  private verticalVelocity = 0;
  private onGround = true;
  private velocity = new THREE.Vector3();
  private yaw = 0;
  private pitch = 0;
  private recoil = 0;
  private fireTimer = 0;
  private reloadTimer = 0;
  private sinceDamage = 0;
  private invincible = 0;
  private waveDelay = 0;
  private waveScheduled = false;
  private elapsed = 0;
  private worldTime = 0;
  private accumulator = 0;
  private previousTime = 0;
  private frame = 0;
  private disposed = false;
  private softwareGPU = false;
  private renderFrame = 0;
  private lastPaint = 0;
  private previewsMade = false;
  private gpuFence: WebGLSync | null = null;
  private loopTimer: ReturnType<typeof setTimeout> | null = null;
  private sceneDirty = true;
  private cleanup: (() => void)[] = [];
  private resizeObserver: ResizeObserver;
  private random = seededRandom(381);
  private id = 0;
  private raycaster = new THREE.Raycaster();
  private direction = new THREE.Vector3();
  private tmp = new THREE.Vector3();
  private mouseLook = { x: 0, y: 0 };
  private walkingTime = 0;
  private baseFov = 78;
  private superTime = 0;
  private allyTimer = 0;
  private reviveTimer = 0;
  private touchMove = { x: 0, y: 0 };
  private menuView: 'landscape' | 'engineer' = 'landscape';
  private particleGeometry = new THREE.IcosahedronGeometry(0.06, 0);
  private enemyProjectileGeometry = new THREE.SphereGeometry(0.13, 6, 6);
  private enemyProjectileMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff8154').multiplyScalar(2.5) });
  private grenadeGeometry = new THREE.OctahedronGeometry(0.18);
  private grenadeMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color('#a7b1cb').multiplyScalar(2) });
  private traceMaterial = new THREE.LineBasicMaterial({ color: '#c5ccdd', transparent: true, opacity: 0.7 });
  private lines: { line: THREE.Line; life: number }[] = [];

  constructor(container: HTMLElement, settings: Settings, callbacks: EngineCallbacks) {
    this.callbacks = callbacks; this.settings = { ...settings };
    this.renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    const gl = this.renderer.getContext(), debug = gl.getExtension('WEBGL_debug_renderer_info');
    this.softwareGPU = !!debug && /swiftshader|llvmpipe|software/i.test(String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)));
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.softwareGPU ? 0.65 : settings.quality === 'high' ? 1.5 : 1));
    container.classList.toggle('software-graphics', this.softwareGPU);
    document.documentElement.classList.toggle('software-graphics', this.softwareGPU);
    this.renderer.shadowMap.enabled = !this.softwareGPU; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false; this.renderer.shadowMap.needsUpdate = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.canvas = this.renderer.domElement; this.canvas.tabIndex = -1; this.canvas.setAttribute('aria-label', 'Interactive 3D world — Beryl Sink, Cirrus Reach');
    container.appendChild(this.canvas);
    this.camera.rotation.order = 'YXZ'; this.camera.position.set(30, 11.2, 49); this.camera.lookAt(0, 9, -30); this.scene.add(this.camera);
    this.world = new World(this.scene, this.softwareGPU ? 'low' : settings.quality);
    if (this.softwareGPU) this.world.skyMaterial.defines = { LOW_DETAIL: 1 };
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(640, 360), 0.24, 0.45, 1.4); this.composer.addPass(bloom);
    this.composer.addPass(new OutputPass());
    this.gun = createWeapon('auto'); this.weaponGroup.add(this.gun);
    this.weaponGroup.position.set(0.35, -0.33, -0.92); this.weaponGroup.scale.setScalar(.72); this.weaponGroup.visible = false; this.camera.add(this.weaponGroup);
    const glove = new THREE.MeshStandardMaterial({ color: '#293738', roughness: 0.75 });
    const sleeve = new THREE.MeshStandardMaterial({ color: '#737a8c', metalness: 0.22, roughness: 0.7 });
    part(this.weaponGroup, glove, [0.15, 0.17, 0.2], [0.06, -0.19, 0.37], [-0.5, -0.1, 0], 0.04);
    part(this.weaponGroup, sleeve, [0.18, 0.24, 0.47], [0.1, -0.32, 0.6], [-0.65, -0.13, 0], 0.05);
    part(this.weaponGroup, glove, [0.18, 0.12, 0.23], [-0.08, -0.16, -0.25], [0, 0, -0.4], 0.04);
    part(this.weaponGroup, sleeve, [0.18, 0.24, 0.57], [-0.28, -0.31, -0.015], [0.5, 0.45, -0.6], 0.05);
    this.muzzle = new THREE.Mesh(new THREE.OctahedronGeometry(0.17), new THREE.MeshBasicMaterial({ color: new THREE.Color('#c6ccdd').multiplyScalar(3.5), transparent: true }));
    this.muzzle.position.set(0, 0.03, -1.05); this.muzzle.scale.set(0.7, 0.65, 2.4); this.muzzle.visible = false; this.weaponGroup.add(this.muzzle);
    this.muzzleLight = new THREE.PointLight('#bac2d7', 0, 4); this.muzzleLight.position.set(0, 0.1, -1); this.weaponGroup.add(this.muzzleLight);
    this.audio.setVolume(settings.volume);
    this.bindInput();
    this.resizeObserver = new ResizeObserver(() => this.resize(container)); this.resizeObserver.observe(container); this.resize(container);
    void this.world.assetsReady.then(() => { if (!this.disposed) { this.sceneDirty = true; this.makePreviews(); } });
    this.scheduleFrame();
  }

  private resize(container: HTMLElement) {
    this.sceneDirty = true;
    const width = Math.max(1, container.clientWidth), height = Math.max(1, container.clientHeight);
    this.renderer.setSize(width, height, false); this.composer.setSize(width, height); this.camera.aspect = width / height; this.camera.updateProjectionMatrix();
    // Narrow portrait screens get a wider base field of view and a smaller viewmodel,
    // so the weapon does not block half of the phone display.
    this.baseFov = this.camera.aspect < 0.75 ? 94 : 78;
    this.weaponGroup.scale.setScalar(this.camera.aspect < 0.75 ? 0.5 : 0.72);
  }

  private makePreviews() {
    if (this.previewsMade) return;
    this.previewsMade = true;
    try {
      const size = this.renderer.getSize(new THREE.Vector2()), pos = this.camera.position.clone(), rot = this.camera.quaternion.clone(), aspect = this.camera.aspect;
      const previews = {} as Record<ModeId, string>;
      const shots = [
        { id: 'story' as const, from: [17, 7, 30], to: [0, 10, -38] },
        { id: 'strike' as const, from: [-26, 8, 0], to: [3, 11, -41] },
        { id: 'windtrials' as const, from: [26, 10, -12], to: [-15, 9, -14] },
      ];
      this.renderer.setSize(560, 280, false); this.composer.setSize(560, 280); this.camera.aspect = 2; this.camera.updateProjectionMatrix();
      for (const shot of shots) {
        this.camera.position.fromArray(shot.from); this.camera.lookAt(new THREE.Vector3().fromArray(shot.to)); this.render(); previews[shot.id] = this.canvas.toDataURL('image/jpeg', 0.82);
      }
      this.camera.position.copy(pos); this.camera.quaternion.copy(rot); this.camera.aspect = aspect; this.camera.updateProjectionMatrix();
      this.renderer.setSize(size.x, size.y, false); this.composer.setSize(size.x, size.y); this.render();
      this.callbacks.onReady(previews);
    } catch { this.callbacks.onReady({ story: '', strike: '', windtrials: '' }); }
  }

  private listen(target: EventTarget, event: string, fn: EventListener) {
    target.addEventListener(event, fn); this.cleanup.push(() => target.removeEventListener(event, fn));
  }

  private bindInput() {
    this.listen(window, 'keydown', ((event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement) return;
      if (this.hud.phase !== 'playing') return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(event.code)) event.preventDefault();
      this.keys.add(event.code);
      if (event.repeat) return;
      if (event.code === 'KeyR') this.reload();
      if (event.code === 'KeyQ') this.ability();
      if (event.code === 'KeyE') this.grenade();
      if (event.code === 'KeyF') this.superAbility();
      if (event.code === 'Space') this.jump();
      if (event.code === 'Escape' || event.code === 'KeyP') this.pause();
      if (event.code === 'Digit1') this.setWeapon('auto');
      if (event.code === 'Digit2') this.setWeapon('handcannon');
      if (event.code === 'Digit3') this.setWeapon('scout');
    }) as EventListener);
    this.listen(window, 'keyup', ((event: KeyboardEvent) => { this.keys.delete(event.code); }) as EventListener);
    this.listen(document, 'mousemove', ((event: MouseEvent) => {
      if (this.hud.phase !== 'playing') { this.mouseLook.x = (event.clientX / window.innerWidth - 0.5) * 0.7; this.mouseLook.y = (event.clientY / window.innerHeight - 0.5) * 0.3; return; }
      if (document.pointerLockElement !== this.canvas && !this.dragging) return;
      this.look(event.movementX, event.movementY);
    }) as EventListener);
    this.listen(this.canvas, 'pointerdown', ((event: PointerEvent) => {
      if (this.hud.phase !== 'playing' || event.pointerType === 'touch') return;
      this.audio.start();
      if (event.button === 0) { this.firing = true; this.dragging = true; this.requestPointerLock(); }
      if (event.button === 2) this.aiming = true;
    }) as EventListener);
    this.listen(window, 'pointerup', ((event: PointerEvent) => { if (event.button === 0) { this.firing = false; this.dragging = false; } if (event.button === 2) this.aiming = false; }) as EventListener);
    this.listen(this.canvas, 'contextmenu', ((event: Event) => event.preventDefault()) as EventListener);
    this.listen(document, 'pointerlockchange', (() => {
      const wasLocked = this.hud.pointerLocked;
      this.hud.pointerLocked = document.pointerLockElement === this.canvas;
      if (wasLocked && !this.hud.pointerLocked && this.hud.phase === 'playing') this.pause();
    }) as EventListener);
    this.listen(document, 'pointerlockerror', (() => { this.hud.pointerLocked = false; }) as EventListener);
    this.listen(window, 'blur', (() => { this.keys.clear(); this.firing = false; this.aiming = false; if (this.hud.phase === 'playing') this.pause(); }) as EventListener);
    this.listen(document, 'visibilitychange', (() => { if (document.hidden && this.hud.phase === 'playing') this.pause(); }) as EventListener);
    this.listen(this.canvas, 'webglcontextlost', ((event: Event) => { event.preventDefault(); this.pause(); this.callbacks.onError('The graphics connection was interrupted. Reload to reconnect to the world. Your Engineer progress is saved.'); }) as EventListener);
  }

  requestPointerLock() {
    if (this.hud.phase !== 'playing' || document.pointerLockElement === this.canvas || matchMedia('(pointer: coarse)').matches) return;
    try { const result = this.canvas.requestPointerLock?.(); if (result && typeof result.catch === 'function') void result.catch(() => {}); } catch { /* Drag-to-look and keyboard look remain available. */ }
  }

  look(x: number, y: number) {
    if (this.hud.phase !== 'playing' || this.reviveTimer > 0) return;
    const sensitivity = 0.0021 * this.settings.sensitivity * (this.aiming ? 0.63 : 1);
    this.yaw -= x * sensitivity; this.pitch = clamp(this.pitch - y * sensitivity * (this.settings.invertY ? -1 : 1), -1.4, 1.4);
  }

  setTouchMove(x: number, y: number) { this.touchMove = { x, y }; }
  setFiring(firing: boolean) { this.firing = firing; }
  setAiming(aiming: boolean) { this.aiming = aiming; }
  setMenuView(view: 'landscape' | 'engineer') {
    this.menuView = view;
    this.world.engineer.rotation.y = view === 'engineer' ? .65 : Math.PI - .12;
    this.sceneDirty = true;
    if (this.softwareGPU && this.hud.phase === 'menu') {
      this.camera.position.copy(view === 'engineer' ? new THREE.Vector3(17.9, 3.2, 32.7) : new THREE.Vector3(30, 11.2, 49));
      this.camera.lookAt(view === 'engineer' ? new THREE.Vector3(11.9, 2.25, 25) : new THREE.Vector3(0, 9, -30));
      this.camera.fov = view === 'engineer' ? 43 : 58; this.camera.updateProjectionMatrix();
    }
  }

  configure(settings: Settings) {
    if (settings.volume === this.settings.volume && settings.quality === this.settings.quality && settings.sensitivity === this.settings.sensitivity && settings.reducedMotion === this.settings.reducedMotion && settings.invertY === this.settings.invertY) return;
    this.settings = { ...settings }; this.audio.setVolume(settings.volume);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.softwareGPU ? 0.65 : settings.quality === 'high' ? 1.5 : 1));
    this.renderer.shadowMap.enabled = settings.quality === 'high' && !this.softwareGPU;
    this.renderer.shadowMap.needsUpdate = true;
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.world.grass.count = settings.quality === 'high' ? this.world.grass.instanceMatrix.count : Math.min(10000, this.world.grass.instanceMatrix.count);
    const size = this.renderer.getSize(new THREE.Vector2()); this.composer.setSize(size.x, size.y);
    this.sceneDirty = true;
  }

  setEngineer(id: EngineerClass) {
    this.engineer = CREWS.find(g => g.id === id)!; this.world.setEngineer(id); this.sceneDirty = true;
  }

  setWeapon(id: WeaponId) {
    if (this.weapon.id === id) return;
    this.weapon = WEAPONS.find(w => w.id === id)!;
    this.weaponGroup.remove(this.gun); disposeObject(this.gun); this.gun = createWeapon(id); this.weaponGroup.add(this.gun);
    this.hud.ammo = this.weapon.magazine; this.hud.magazine = this.weapon.magazine; this.hud.reserve = this.weapon.magazine * 10;
    this.hud.reloading = false; this.reloadTimer = 0; this.fireTimer = 0.2;
    this.muzzle.position.z = id === 'handcannon' ? -0.58 : id === 'scout' ? -1.27 : -1.05;
  }

  start(mode: ModeId, engineer: EngineerClass, weapon: WeaponId) {
    this.clearCombat(); this.mode = mode; this.setEngineer(engineer); this.setWeapon(weapon);
    this.hud = structuredClone(EMPTY_HUD); this.hud.phase = 'playing';
    this.hud.health = this.hud.maxHealth = this.engineer.health; this.hud.shield = 75;
    this.hud.ammo = this.hud.magazine = this.weapon.magazine; this.hud.reserve = this.weapon.magazine * 10;
    this.hud.totalWaves = mode === 'strike' ? 4 : mode === 'windtrials' ? 1 : 3;
    this.hud.superCharge = 30;
    this.camera.position.set(0, terrainHeight(0, 27) + 1.8, 27); this.yaw = 0; this.pitch = -0.015;
    this.camera.rotation.set(this.pitch, this.yaw, 0); this.camera.fov = this.baseFov; this.camera.updateProjectionMatrix();
    this.world.engineer.visible = false; this.world.sailfin.visible = false; this.weaponGroup.visible = true;
    this.renderer.shadowMap.needsUpdate = true;
    this.elapsed = 0; this.fireTimer = 0; this.reloadTimer = 0; this.sinceDamage = 10; this.verticalVelocity = 0; this.invincible = 3;
    this.velocity.set(0, 0, 0); this.waveDelay = 2.5; this.waveScheduled = true; this.superTime = 0; this.reviveTimer = 0;
    this.keys.clear(); this.firing = false; this.aiming = false; this.touchMove = { x: 0, y: 0 };
    this.audio.start(); this.audio.ui();
    this.announce(mode === 'windtrials' ? 'TRIAL BY LIFT' : 'THE BERYL SIGNAL', mode === 'windtrials' ? 'Eliminate 12 combatants. Make every shot count.' : 'Sailfin: “That signal is coming from the gate. Let’s take a look.”', 5);
    if (mode === 'strike') this.spawnAllies();
    this.callbacks.onHUD({ ...this.hud }); this.requestPointerLock();
  }

  pause() {
    if (this.hud.phase !== 'playing') return;
    this.hud.phase = 'paused'; this.firing = false; this.aiming = false; this.dragging = false; this.keys.clear(); this.touchMove = { x: 0, y: 0 };
    this.sceneDirty = true;
    if (document.pointerLockElement === this.canvas) document.exitPointerLock(); this.callbacks.onHUD({ ...this.hud });
  }

  resume() {
    if (this.hud.phase !== 'paused') return;
    this.hud.phase = 'playing'; this.previousTime = performance.now(); this.audio.start(); this.requestPointerLock(); this.callbacks.onHUD({ ...this.hud });
  }

  returnToYard() {
    this.clearCombat(); this.hud = structuredClone(EMPTY_HUD); this.weaponGroup.visible = false; this.world.engineer.visible = true; this.world.sailfin.visible = true;
    this.camera.position.set(30, 11.2, 49); this.camera.lookAt(0, 9, -30); this.camera.fov = 58; this.camera.updateProjectionMatrix();
    this.setMenuView(this.menuView); this.sceneDirty = true;
    this.firing = false; this.aiming = false; this.keys.clear(); this.touchMove = { x: 0, y: 0 };
    if (document.pointerLockElement === this.canvas) document.exitPointerLock(); this.callbacks.onHUD({ ...this.hud });
  }

  private announce(message: string, subtitle: string, duration = 3.2) {
    this.hud.message = message; this.hud.subtitle = subtitle; this.hud.messageTime = duration;
  }

  private spawnWave() {
    this.hud.wave++; this.waveScheduled = false;
    const final = this.hud.wave === this.hud.totalWaves && this.mode !== 'windtrials';
    const count = this.mode === 'windtrials' ? 4 : this.mode === 'strike' ? 4 + this.hud.wave : 3 + this.hud.wave;
    const positions = [[-9, -13], [10, -19], [-19, -25], [20, -30], [-6, -33], [7, -8], [-26, 3], [25, -4]];
    for (let i = 0; i < count; i++) { const p = positions[(i + this.hud.wave - 1) % positions.length]; this.spawnEnemy(p[0] + (this.random() - 0.5) * 3, p[1] + this.random() * 4, false); }
    if (final) this.spawnEnemy(0, -31, true);
    this.announce(final ? 'THE ROTOR MARSHAL' : this.mode === 'windtrials' ? 'PROVE YOUR LIFT' : `WAVE ${this.hud.wave} OF ${this.hud.totalWaves}`, final ? 'Defeat the Rotor Marshal and recover the First Ascent relic.' : this.mode === 'windtrials' ? 'First to 12 eliminations. Four minutes on the clock.' : 'Clear the Turbine from the Beryl ruins.', 3.5);
  }

  private spawnEnemy(x: number, z: number, boss: boolean) {
    const mesh = createEnemy(boss, this.mode === 'windtrials');
    mesh.position.set(x, terrainHeight(x, z), z); this.scene.add(mesh);
    const hp = boss ? (this.mode === 'strike' ? 1800 : 1300) : this.mode === 'windtrials' ? 135 : 105 + this.hud.wave * 10;
    this.enemies.push({ id: ++this.id, mesh, hp, maxHp: hp, boss, speed: boss ? 1.75 : this.mode === 'windtrials' ? 4.1 : 2.1 + this.random() * 0.9, attackTimer: 2 + this.random() * 3, flash: 0, phase: this.random() * Math.PI * 2, spawnTime: this.elapsed });
    this.ring(mesh.position.clone().add(new THREE.Vector3(0, 0.12, 0)), '#a6b0ca', 2.2, 0.75);
  }

  private spawnAllies() {
    for (let i = 0; i < 2; i++) {
      const ally = createSailHelper(i ? '#a1acc8' : '#99cfe9'); ally.scale.setScalar(1.4); ally.position.set(i ? -6 : 6, 3, 21); this.scene.add(ally); this.allies.push(ally);
    }
  }

  private tick = (now: number) => {
    if (this.disposed) return;
    const dt = this.previousTime ? Math.min((now - this.previousTime) / 1000, 0.1) : 0.016; this.previousTime = now; this.worldTime += dt;
    this.world.update(this.worldTime, this.settings.reducedMotion);
    if (this.hud.phase === 'menu') this.updateMenu(dt);
    if (this.hud.phase === 'playing') {
      const steps = Math.ceil(dt / .025);
      for (let i = 0; i < steps && this.hud.phase === 'playing'; i++) this.updateGame(dt / steps);
    }
    if (this.hud.phase === 'playing' && ++this.renderFrame % 3 === 0) this.renderer.shadowMap.needsUpdate = true;
    const interval = this.softwareGPU ? (this.hud.phase === 'playing' ? 80 : 350) : (this.hud.phase === 'menu' ? 28 : 0);
    const wantsFrame = !this.softwareGPU || this.hud.phase === 'playing' || this.sceneDirty;
    if (wantsFrame && now - this.lastPaint >= interval && this.canRender()) { this.render(); this.lastPaint = now; this.sceneDirty = false; this.markRender(); }
    this.accumulator += dt;
    if (this.hud.phase !== 'menu' && this.accumulator >= 0.055) { this.accumulator = 0; this.publishHUD(); }
    this.scheduleFrame();
  };

  private scheduleFrame() {
    if (this.disposed) return;
    if (this.softwareGPU) this.loopTimer = setTimeout(() => this.tick(performance.now()), 25);
    else this.frame = requestAnimationFrame(this.tick);
  }

  private render() {
    if (this.softwareGPU || this.settings.quality === 'low') this.renderer.render(this.scene, this.camera);
    else this.composer.render();
  }

  private canRender() {
    if (!this.gpuFence) return true;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const status = gl.clientWaitSync(this.gpuFence, 0, 0);
    if (status === gl.TIMEOUT_EXPIRED) return false;
    gl.deleteSync(this.gpuFence); this.gpuFence = null; return true;
  }

  private markRender() {
    if (!this.softwareGPU) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext; this.gpuFence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
  }

  private updateMenu(dt: number) {
    const t = this.settings.reducedMotion ? 0 : this.worldTime;
    const engineerView = this.menuView === 'engineer';
    const target = engineerView ? new THREE.Vector3(17.9, 3.2, 32.7) : new THREE.Vector3(30 + Math.sin(t * 0.075) * 0.8, 11.2 + Math.sin(t * 0.09) * 0.22, 49);
    if (!this.settings.reducedMotion) { target.x += this.mouseLook.x; target.y += this.mouseLook.y; }
    this.camera.position.lerp(target, 1 - Math.exp(-dt * 2.3));
    const looking = engineerView ? new THREE.Vector3(11.9, 2.25, 25) : new THREE.Vector3(0, 9, -30);
    const m = new THREE.Matrix4().lookAt(this.camera.position, looking, new THREE.Vector3(0, 1, 0));
    this.camera.quaternion.slerp(new THREE.Quaternion().setFromRotationMatrix(m), 1 - Math.exp(-dt * 3));
    this.camera.fov = damp(this.camera.fov, engineerView ? 43 : 58, 3, dt); this.camera.updateProjectionMatrix();
  }

  private updateGame(dt: number) {
    this.elapsed += dt; this.hud.time = this.elapsed; this.fireTimer = Math.max(0, this.fireTimer - dt); this.invincible = Math.max(0, this.invincible - dt);
    this.hud.hit = Math.max(0, this.hud.hit - dt * 5); this.hud.damaged = Math.max(0, this.hud.damaged - dt * 1.8); this.hud.messageTime = Math.max(0, this.hud.messageTime - dt);
    this.hud.abilityCooldown = Math.max(0, this.hud.abilityCooldown - dt); this.hud.grenadeCooldown = Math.max(0, this.hud.grenadeCooldown - dt);
    this.hud.superCharge = Math.min(100, this.hud.superCharge + dt * 0.65); this.superTime = Math.max(0, this.superTime - dt);
    this.sinceDamage += dt;
    if (this.sinceDamage > 4) this.hud.shield = Math.min(75, this.hud.shield + dt * 18);
    if (this.sinceDamage > 9) this.hud.health = Math.min(this.hud.maxHealth, this.hud.health + dt * 4);
    if (this.reloadTimer > 0) { this.reloadTimer -= dt; this.hud.reloadProgress = 1 - Math.max(0, this.reloadTimer) / this.weapon.reload; if (this.reloadTimer <= 0) this.finishReload(); }
    if (this.reviveTimer > 0) { this.reviveTimer -= dt; this.hud.reviveTime = this.reviveTimer; if (this.reviveTimer <= 0) this.respawn(); }
    else {
      this.movePlayer(dt);
      if (this.firing && this.fireTimer <= 0 && !this.hud.reloading) this.shoot();
    }
    this.updateEnemies(dt); this.updateProjectiles(dt); this.updateEffects(dt); this.updateLoot(dt); this.updateAllies(dt); this.updateWeapon(dt);
    if (this.waveScheduled) { this.waveDelay -= dt; if (this.waveDelay <= 0) this.spawnWave(); }
    else if (this.enemies.length === 0 && this.hud.wave > 0 && this.hud.phase === 'playing') {
      if (this.mode === 'windtrials') {
        if (this.hud.kills >= 12) this.finish(true); else for (let i = 0; i < 4; i++) this.spawnEnemy((this.random() - 0.5) * 42, -15 - this.random() * 23, false);
      } else if (this.hud.wave >= this.hud.totalWaves) this.finish(true);
      else {
        this.waveScheduled = true; this.waveDelay = 4.5;
        this.hud.health = Math.min(this.hud.maxHealth, this.hud.health + 30); this.hud.shield = 75; this.hud.reserve += this.weapon.magazine * 3;
        this.announce('AREA CLEARED', 'Shield restored. Reinforcements incoming — collect your Spool tokens.', 3.5);
      }
    }
    if (this.mode === 'windtrials' && this.hud.phase === 'playing') { if (this.hud.kills >= 12) this.finish(true); else if (this.elapsed >= 240) this.finish(false); }
    this.hud.enemies = this.enemies.length; this.hud.aim = this.aiming; this.hud.yaw = this.yaw; this.hud.position = { x: this.camera.position.x, z: this.camera.position.z };
    this.hud.damageNumbers = this.hud.damageNumbers.filter(n => this.elapsed - n.born < 0.72);
  }

  private movePlayer(dt: number) {
    const forward = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) - this.touchMove.y;
    const strafe = (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0) + this.touchMove.x;
    if (this.keys.has('ArrowLeft')) this.yaw += dt * 1.6;
    if (this.keys.has('ArrowRight')) this.yaw -= dt * 1.6;
    const moving = Math.abs(forward) + Math.abs(strafe) > 0.1;
    // Touch sprint: pushing the joystick to full forward deflection sprints, replacing the missing Shift key.
    this.hud.sprinting = ((this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) || this.touchMove.y < -0.92) && forward > 0 && !this.aiming;
    const speed = this.engineer.speed * (this.hud.sprinting ? 1.65 : this.aiming ? 0.58 : 1);
    const length = Math.max(1, Math.hypot(forward, strafe));
    const x = (-Math.sin(this.yaw) * forward + Math.cos(this.yaw) * strafe) / length * speed;
    const z = (-Math.cos(this.yaw) * forward - Math.sin(this.yaw) * strafe) / length * speed;
    this.velocity.x = damp(this.velocity.x, x, 12, dt); this.velocity.z = damp(this.velocity.z, z, 12, dt);
    this.camera.position.x = clamp(this.camera.position.x + this.velocity.x * dt, -40, 40); this.camera.position.z = clamp(this.camera.position.z + this.velocity.z * dt, -52, 37);
    this.resolveCollision(this.camera.position, 0.48, true);
    this.verticalVelocity -= 21 * dt; this.camera.position.y += this.verticalVelocity * dt;
    const ground = terrainHeight(this.camera.position.x, this.camera.position.z) + 1.8;
    if (this.camera.position.y <= ground) { this.camera.position.y = ground; this.verticalVelocity = 0; this.onGround = true; }
    this.walkingTime += moving ? dt * (this.hud.sprinting ? 13 : 9) : 0;
    const bob = this.settings.reducedMotion || !moving || !this.onGround ? 0 : Math.sin(this.walkingTime) * 0.014;
    this.camera.rotation.set(this.pitch + bob + this.recoil * 0.055, this.yaw, this.settings.reducedMotion ? 0 : -this.velocity.x * Math.cos(this.yaw) * 0.0007);
    this.camera.fov = damp(this.camera.fov, this.aiming ? this.baseFov - 27 : this.hud.sprinting ? this.baseFov + 7 : this.baseFov, 10, dt); this.camera.updateProjectionMatrix();
  }

  private resolveCollision(position: THREE.Vector3, radius: number, player = false) {
    for (const c of this.world.colliders) {
      if (player && position.y - 1.5 > terrainHeight(c.x, c.z) + c.height) continue;
      const dx = position.x - c.x, dz = position.z - c.z, distance = Math.hypot(dx, dz), min = c.radius + radius;
      if (distance < min && distance > 0.001) { position.x = c.x + dx / distance * min; position.z = c.z + dz / distance * min; }
    }
  }

  jump() { if (this.hud.phase === 'playing' && this.onGround && this.reviveTimer <= 0) { this.verticalVelocity = this.engineer.id === 'rigger' ? 8.7 : 7.6; this.onGround = false; this.audio.tone(90, 0.12, 'sine', 0.08, 160); } }

  private updateWeapon(dt: number) {
    this.recoil = damp(this.recoil, 0, 13, dt);
    const reload = this.hud.reloading ? Math.sin(this.hud.reloadProgress * Math.PI) : 0;
    const moving = this.velocity.lengthSq() > 0.5;
    const bob = !this.settings.reducedMotion && moving ? Math.sin(this.walkingTime) * 0.016 : 0;
    this.weaponGroup.position.x = damp(this.weaponGroup.position.x, this.aiming ? 0.012 : 0.35, 13, dt);
    this.weaponGroup.position.y = damp(this.weaponGroup.position.y, (this.aiming ? -0.255 : -0.33) + bob - reload * 0.33 - (this.hud.sprinting ? 0.15 : 0), 14, dt);
    this.weaponGroup.position.z = -0.92 + this.recoil * 0.095;
    this.weaponGroup.rotation.set(this.recoil * 0.08 - reload * 0.4, reload * -0.65, reload * -0.55 + (this.hud.sprinting ? 0.3 : 0));
    this.muzzle.visible = this.fireTimer > this.weapon.rate - 0.042; this.muzzle.rotation.z += dt * 22;
    this.muzzleLight.intensity = this.muzzle.visible ? 7 : 0;
  }

  cycleWeapon() {
    if (this.hud.phase !== 'playing') return;
    const order: WeaponId[] = ['auto', 'handcannon', 'scout'];
    this.setWeapon(order[(order.indexOf(this.weapon.id) + 1) % order.length]);
    this.audio.ui();
  }

  reload() {
    if (this.hud.phase !== 'playing' || this.hud.reloading || this.hud.ammo === this.weapon.magazine || this.reviveTimer > 0) return;
    if (this.hud.reserve <= 0) { this.hud.reserve = this.weapon.magazine * 2; this.announce('FIELD RESUPPLY', 'Your Sailfin has synthesized an emergency ammo reserve.', 2); }
    this.hud.reloading = true; this.hud.reloadProgress = 0; this.reloadTimer = this.weapon.reload; this.audio.reload();
  }

  private finishReload() {
    const amount = Math.min(this.weapon.magazine - this.hud.ammo, this.hud.reserve); this.hud.ammo += amount; this.hud.reserve -= amount;
    this.hud.reloading = false; this.hud.reloadProgress = 0; this.reloadTimer = 0; this.audio.tone(400, 0.1, 'square', 0.04, 600);
  }

  private shoot() {
    if (this.hud.ammo <= 0) { this.reload(); return; }
    this.hud.ammo--; this.hud.shots++; this.fireTimer = this.weapon.rate; this.recoil = this.weapon.id === 'handcannon' ? 1.5 : 0.75;
    this.audio.shoot(this.weapon.id === 'handcannon'); this.camera.getWorldDirection(this.direction);
    this.raycaster.set(this.camera.position, this.direction);
    let selected: Enemy | undefined, nearest = 160, critical = false;
    for (const enemy of this.enemies) {
      const scale = enemy.boss ? 2.35 : 1;
      const body = enemy.mesh.position.clone().add(new THREE.Vector3(0, 1.15 * scale, 0));
      const head = enemy.mesh.position.clone().add(new THREE.Vector3(0, 2.06 * scale, 0));
      const headDist = this.raycaster.ray.distanceToPoint(head), bodyDist = this.raycaster.ray.distanceToPoint(body);
      const along = body.clone().sub(this.camera.position).dot(this.direction);
      if (along <= 0 || along > nearest) continue;
      if (headDist < 0.46 * scale || bodyDist < 0.67 * scale) { selected = enemy; nearest = along; critical = headDist < 0.46 * scale; }
    }
    const wallDistance = this.coverDistance(this.camera.position, this.direction, nearest);
    const from = this.muzzle.getWorldPosition(new THREE.Vector3());
    const to = this.camera.position.clone().addScaledVector(this.direction, Math.min(nearest, wallDistance, 130));
    this.trace(from, to, false);
    if (selected && wallDistance >= nearest - 0.1) {
      this.hud.hits++; const damage = Math.round(this.weapon.damage * (critical ? 1.8 : 1) * (this.superTime > 0 ? 3.2 : 1));
      this.damageEnemy(selected, damage, critical); this.hud.hit = 1; this.audio.hit(critical);
      this.burst(to, critical ? '#c7cdde' : '#a9b3cc', 5);
    } else this.burst(to, '#a3acc4', 3);
  }

  private coverDistance(origin: THREE.Vector3, direction: THREE.Vector3, max: number) {
    let nearest = max;
    for (const c of this.world.colliders) {
      const toX = c.x - origin.x, toZ = c.z - origin.z, horiz = direction.x * direction.x + direction.z * direction.z;
      if (horiz < 0.001) continue;
      const t = (toX * direction.x + toZ * direction.z) / horiz;
      if (t <= 0 || t >= nearest) continue;
      const dx = origin.x + direction.x * t - c.x, dz = origin.z + direction.z * t - c.z;
      const y = origin.y + direction.y * t;
      if (dx * dx + dz * dz < c.radius * c.radius && y < terrainHeight(c.x, c.z) + c.height && y > terrainHeight(c.x, c.z)) nearest = t;
    }
    return nearest;
  }

  private damageEnemy(enemy: Enemy, damage: number, critical = false) {
    if (!this.enemies.includes(enemy)) return;
    enemy.hp -= damage; enemy.flash = 0.14; this.hud.superCharge = Math.min(100, this.hud.superCharge + damage * 0.012);
    const point = enemy.mesh.position.clone().add(new THREE.Vector3(0, enemy.boss ? 5 : 2.5, 0)).project(this.camera);
    if (point.z < 1 && Math.abs(point.x) < 1.2) this.hud.damageNumbers.push({ id: ++this.id, x: (point.x * 0.5 + 0.5) * 100, y: (-point.y * 0.5 + 0.5) * 100, value: damage, critical, born: this.elapsed });
    if (enemy.hp > 0) return;
    this.hud.kills++; this.hud.score += enemy.boss ? 2500 : critical ? 175 : 100; this.hud.spoolTokens += enemy.boss ? 500 : 35;
    this.hud.superCharge = Math.min(100, this.hud.superCharge + (enemy.boss ? 15 : 7)); this.audio.kill();
    this.burst(enemy.mesh.position.clone().add(new THREE.Vector3(0, 1, 0)), '#a3aec9', enemy.boss ? 36 : 13);
    this.dropLoot(enemy.mesh.position.clone(), enemy.boss);
    this.scene.remove(enemy.mesh); disposeObject(enemy.mesh); this.enemies = this.enemies.filter(e => e !== enemy);
    if (enemy.boss) { this.audio.explosion(); this.ring(enemy.mesh.position, '#a9b3cd', 14, 1.4); }
    if (this.mode === 'windtrials' && this.hud.kills < 12 && this.enemies.length < 4) this.spawnEnemy((this.random() - 0.5) * 50, -17 - this.random() * 23, false);
  }

  private updateEnemies(dt: number) {
    for (const enemy of [...this.enemies]) {
      const toPlayer = this.camera.position.clone().sub(enemy.mesh.position); toPlayer.y = 0; const distance = toPlayer.length();
      const targetDistance = enemy.boss ? 15 : 8 + (enemy.id % 4) * 2.3;
      if (distance > targetDistance || this.mode === 'windtrials') {
        toPlayer.normalize();
        const strafe = Math.sin(this.elapsed * 0.8 + enemy.phase) * (this.mode === 'windtrials' ? 1.25 : 0.33);
        const forward = distance < 6 ? -0.3 : distance > targetDistance ? 1 : 0.1;
        enemy.mesh.position.x += (toPlayer.x * forward + toPlayer.z * strafe) * enemy.speed * dt;
        enemy.mesh.position.z += (toPlayer.z * forward - toPlayer.x * strafe) * enemy.speed * dt;
        this.resolveCollision(enemy.mesh.position, enemy.boss ? 1.2 : 0.5);
      }
      enemy.mesh.position.x = clamp(enemy.mesh.position.x, -38, 38); enemy.mesh.position.z = clamp(enemy.mesh.position.z, -47, 32);
      enemy.mesh.position.y = terrainHeight(enemy.mesh.position.x, enemy.mesh.position.z);
      enemy.mesh.rotation.y = Math.atan2(this.camera.position.x - enemy.mesh.position.x, this.camera.position.z - enemy.mesh.position.z);
      const walk = Math.sin(this.elapsed * enemy.speed * 3.5 + enemy.phase) * (distance > targetDistance ? 0.28 : 0.045);
      enemy.mesh.userData.leftLeg.rotation.x = walk; enemy.mesh.userData.rightLeg.rotation.x = -walk;
      enemy.flash = Math.max(0, enemy.flash - dt);
      enemy.mesh.traverse(obj => { if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial && obj.material.emissiveIntensity < 1) { obj.material.emissive.set(enemy.flash > 0 ? '#5a70aa' : '#000000'); obj.material.emissiveIntensity = enemy.flash > 0 ? 0.55 : 0; } });
      enemy.attackTimer -= dt;
      if (enemy.attackTimer <= 0 && distance < 70 && this.reviveTimer <= 0) {
        enemy.attackTimer = enemy.boss ? 1.3 : this.mode === 'windtrials' ? 1.65 + this.random() : 2.2 + this.random() * 1.5;
        this.enemyShoot(enemy);
      }
      if (distance < 2.4 && this.reviveTimer <= 0) { this.damagePlayer(dt * (enemy.boss ? 27 : 12)); }
    }
  }

  private enemyShoot(enemy: Enemy) {
    const from = enemy.mesh.position.clone().add(new THREE.Vector3(0, enemy.boss ? 3.6 : 1.5, 0));
    const target = this.camera.position.clone();
    target.x += (this.random() - 0.5) * (enemy.boss ? 1.6 : 2.2); target.y += (this.random() - 0.5) * 0.7;
    const velocity = target.sub(from).normalize().multiplyScalar(enemy.boss ? 21 : 17);
    if (this.coverDistance(from, velocity.clone().normalize(), from.distanceTo(this.camera.position)) < from.distanceTo(this.camera.position) - 1) return;
    const mesh = new THREE.Mesh(this.enemyProjectileGeometry, this.enemyProjectileMaterial); mesh.position.copy(from); if (enemy.boss) mesh.scale.setScalar(1.8);
    this.scene.add(mesh); this.projectiles.push({ mesh, velocity, life: 5, damage: enemy.boss ? 24 : this.mode === 'windtrials' ? 16 : 13, enemy: true, grenade: false });
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i]; p.life -= dt;
      const old = p.mesh.position.clone(); p.mesh.position.addScaledVector(p.velocity, dt);
      if (p.grenade) { p.velocity.y -= 12 * dt; p.mesh.rotation.x += dt * 8; p.mesh.rotation.z += dt * 6; }
      let hit = false;
      if (p.enemy) {
        const segment = new THREE.Line3(old, p.mesh.position); const close = segment.closestPointToPoint(this.camera.position.clone().add(new THREE.Vector3(0, -0.35, 0)), true, this.tmp);
        if (close.distanceTo(this.camera.position.clone().add(new THREE.Vector3(0, -0.35, 0))) < 0.68 && this.reviveTimer <= 0) { this.damagePlayer(p.damage); hit = true; }
      }
      if (p.mesh.position.y < terrainHeight(p.mesh.position.x, p.mesh.position.z) + 0.1) hit = true;
      if (this.world.colliders.some(c => Math.hypot(p.mesh.position.x - c.x, p.mesh.position.z - c.z) < c.radius && p.mesh.position.y < terrainHeight(c.x, c.z) + c.height)) hit = true;
      if (p.life <= 0 || hit) {
        if (p.grenade) this.explodeGrenade(p.mesh.position);
        this.scene.remove(p.mesh); this.projectiles.splice(i, 1);
      }
    }
  }

  private damagePlayer(damage: number) {
    if (this.hud.phase !== 'playing' || this.invincible > 0 || this.reviveTimer > 0) return;
    this.sinceDamage = 0; this.hud.damaged = Math.min(1, this.hud.damaged + 0.45);
    const absorbed = Math.min(this.hud.shield, damage); this.hud.shield -= absorbed; this.hud.health = Math.max(0, this.hud.health - (damage - absorbed));
    if (damage > 2) this.audio.damage();
    if (this.hud.health <= 0) {
      if (this.mode === 'windtrials') { this.reviveTimer = 3; this.hud.reviveTime = 3; this.firing = false; this.hud.score = Math.max(0, this.hud.score - 100); this.announce('ENGINEER DOWN', 'Your Sailfin is bringing you back. Keep fighting.', 3); }
      else this.finish(false);
    }
  }

  private respawn() {
    this.camera.position.set(0, terrainHeight(0, 29) + 1.8, 29); this.hud.health = this.hud.maxHealth; this.hud.shield = 75;
    this.hud.ammo = this.weapon.magazine; this.hud.reserve += this.weapon.magazine * 3; this.invincible = 3; this.hud.reviveTime = 0;
    this.velocity.set(0, 0, 0); this.verticalVelocity = 0; this.keys.clear(); this.touchMove = { x: 0, y: 0 };
  }

  ability() {
    if (this.hud.phase !== 'playing' || this.hud.abilityCooldown > 0 || this.reviveTimer > 0) return;
    this.hud.abilityCooldown = this.engineer.cooldown; this.audio.ability(); this.invincible = this.engineer.id === 'rigger' ? 2.1 : 1.2;
    const pos = this.camera.position.clone(); pos.y -= 1.55;
    this.ring(pos, this.engineer.color, this.engineer.id === 'aerostat' ? 13 : 10, 1.2);
    if (this.engineer.id === 'rigger') { this.hud.ammo = this.weapon.magazine; this.hud.reloading = false; this.reloadTimer = 0; this.hud.shield = Math.min(75, this.hud.shield + 30); }
    if (this.engineer.id === 'aerostat') this.hud.shield = 75;
    if (this.engineer.id === 'mistwright') { this.hud.health = this.hud.maxHealth; this.hud.shield = Math.min(75, this.hud.shield + 25); }
    for (const enemy of [...this.enemies]) if (enemy.mesh.position.distanceTo(pos) < (this.engineer.id === 'aerostat' ? 15 : 11)) this.damageEnemy(enemy, this.engineer.id === 'aerostat' ? 220 : this.engineer.id === 'mistwright' ? 130 : 95);
    this.announce(this.engineer.ability.toUpperCase(), this.engineer.id === 'rigger' ? 'Weapon reloaded. Briefly immune to damage.' : this.engineer.id === 'aerostat' ? 'Pressure shockwave released. Shield restored.' : 'The Condensate answers. Health restored.', 2.3);
  }

  grenade() {
    if (this.hud.phase !== 'playing' || this.hud.grenadeCooldown > 0 || this.reviveTimer > 0) return;
    this.hud.grenadeCooldown = 9; this.camera.getWorldDirection(this.direction);
    const mesh = new THREE.Mesh(this.grenadeGeometry, this.grenadeMaterial); mesh.position.copy(this.camera.position).addScaledVector(this.direction, 0.8); this.scene.add(mesh);
    const velocity = this.direction.clone().multiplyScalar(24); velocity.y += 5;
    this.projectiles.push({ mesh, velocity, life: 1.8, damage: 280, enemy: false, grenade: true }); this.audio.tone(350, 0.15, 'sine', 0.12, 800);
  }

  private explodeGrenade(position: THREE.Vector3) {
    this.audio.explosion(); this.burst(position, this.engineer.color, 28); this.ring(position, this.engineer.color, 11, 0.85);
    for (const enemy of [...this.enemies]) { const d = enemy.mesh.position.distanceTo(position); if (d < 12) this.damageEnemy(enemy, Math.round(320 * (1 - d / 19))); }
  }

  superAbility() {
    if (this.hud.phase !== 'playing' || this.hud.superCharge < 100 || this.reviveTimer > 0) return;
    this.hud.superCharge = 0; this.invincible = 3; this.audio.explosion(); this.audio.ability();
    this.ring(this.camera.position.clone().add(new THREE.Vector3(0, -1.5, 0)), this.engineer.color, 43, 2);
    if (this.engineer.id === 'rigger') { this.superTime = 10; this.hud.ammo = this.weapon.magazine; this.announce('SUNCOIL', 'Thermal rounds empowered for 10 seconds. Make them count.', 3.5); }
    else { const radius = this.engineer.id === 'aerostat' ? 32 : 65; for (const enemy of [...this.enemies]) if (enemy.mesh.position.distanceTo(this.camera.position) < radius) this.damageEnemy(enemy, this.engineer.id === 'aerostat' ? 700 : 950); this.announce(this.engineer.super.toUpperCase(), 'The Lift remembers its strength.', 3); }
  }

  private updateAllies(dt: number) {
    this.allyTimer -= dt;
    this.allies.forEach((ally, i) => {
      const target = this.camera.position.clone().add(new THREE.Vector3(i ? -5 : 5, 1.4, -3)); ally.position.lerp(target, 1 - Math.exp(-dt * 1.5)); ally.position.y += Math.sin(this.elapsed * 2 + i * 2) * dt * 0.2;
      if (this.enemies.length) ally.lookAt(this.enemies[0].mesh.position.clone().add(new THREE.Vector3(0, 1.5, 0)));
    });
    if (this.allyTimer <= 0 && this.allies.length && this.enemies.length) {
      this.allyTimer = 1.1;
      this.allies.forEach((ally, i) => { const enemy = this.enemies[i % this.enemies.length]; if (!enemy) return; this.trace(ally.position, enemy.mesh.position.clone().add(new THREE.Vector3(0, 1.5, 0)), true); this.damageEnemy(enemy, 15); });
    }
  }

  private trace(from: THREE.Vector3, to: THREE.Vector3, friendly: boolean) {
    const geometry = new THREE.BufferGeometry().setFromPoints([from, to]);
    const line = new THREE.Line(geometry, friendly ? new THREE.LineBasicMaterial({ color: '#b7edf2', transparent: true, opacity: 0.8 }) : this.traceMaterial);
    this.scene.add(line); this.lines.push({ line, life: 0.06 });
  }

  private burst(position: THREE.Vector3, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 200) break;
      const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(this.particleGeometry, material); mesh.position.copy(position); mesh.scale.setScalar(0.6 + this.random() * 2); this.scene.add(mesh);
      const life = 0.3 + this.random() * 0.5;
      this.particles.push({ mesh, velocity: new THREE.Vector3((this.random() - 0.5) * 9, this.random() * 7, (this.random() - 0.5) * 9), life, maxLife: life });
    }
  }

  private ring(position: THREE.Vector3, color: string, size: number, life: number) {
    const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 60), material); mesh.position.copy(position); mesh.rotation.x = -Math.PI / 2; this.scene.add(mesh); this.effects.push({ mesh, life, maxLife: life, size });
  }

  private updateEffects(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) { const p = this.particles[i]; p.life -= dt; p.velocity.y -= dt * 8; p.mesh.position.addScaledVector(p.velocity, dt); (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, p.life / p.maxLife); if (p.life <= 0) { this.scene.remove(p.mesh); (p.mesh.material as THREE.Material).dispose(); this.particles.splice(i, 1); } }
    for (let i = this.effects.length - 1; i >= 0; i--) { const p = this.effects[i]; p.life -= dt; p.mesh.scale.setScalar(0.1 + (1 - p.life / p.maxLife) * p.size); (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, p.life / p.maxLife * 0.65); if (p.life <= 0) { this.scene.remove(p.mesh); disposeObject(p.mesh); this.effects.splice(i, 1); } }
    for (let i = this.lines.length - 1; i >= 0; i--) { const line = this.lines[i]; line.life -= dt; if (line.life <= 0) { this.scene.remove(line.line); line.line.geometry.dispose(); if (line.line.material !== this.traceMaterial) (line.line.material as THREE.Material).dispose(); this.lines.splice(i, 1); } }
  }

  private dropLoot(position: THREE.Vector3, boss: boolean) {
    if (this.loot.length >= 30) return;
    const mesh = new THREE.Group();
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(boss ? 0.45 : 0.2), new THREE.MeshStandardMaterial({ color: boss ? '#9faac6' : '#82cabc', emissive: boss ? '#6378af' : '#439b90', emissiveIntensity: 1.3, metalness: 0.5, roughness: 0.15 })); mesh.add(crystal); mesh.position.copy(position); mesh.position.y += 0.6;
    this.scene.add(mesh); this.loot.push({ mesh, position: position.clone(), age: 0 });
  }

  private updateLoot(dt: number) {
    for (let i = this.loot.length - 1; i >= 0; i--) {
      const loot = this.loot[i]; loot.age += dt; loot.mesh.rotation.y += dt * 1.2; loot.mesh.position.y = loot.position.y + 0.65 + Math.sin(loot.age * 2) * 0.12;
      const distance = Math.hypot(loot.mesh.position.x - this.camera.position.x, loot.mesh.position.z - this.camera.position.z);
      if (distance < 5 && loot.age > 0.6) loot.mesh.position.lerp(this.camera.position, dt * 5);
      if (distance < 1.8 || loot.age > 45) { if (distance < 1.8) { this.hud.spoolTokens += 15; this.hud.reserve += 8; this.hud.superCharge = Math.min(100, this.hud.superCharge + 2); this.audio.tone(1200, 0.12, 'sine', 0.08, 1600); } this.scene.remove(loot.mesh); disposeObject(loot.mesh); this.loot.splice(i, 1); }
    }
  }

  private publishHUD() {
    this.camera.updateMatrixWorld();
    this.hud.markers = this.enemies.flatMap(enemy => {
      const p = enemy.mesh.position.clone().add(new THREE.Vector3(0, enemy.boss ? 6.2 : 2.8, 0)).project(this.camera);
      if (p.z > 1 || Math.abs(p.x) > 1.2 || Math.abs(p.y) > 1.1) return [];
      return [{ id: enemy.id, x: (p.x * 0.5 + 0.5) * 100, y: (-p.y * 0.5 + 0.5) * 100, hp: Math.max(0, enemy.hp), maxHp: enemy.maxHp, name: enemy.boss ? 'THE ROTOR MARSHAL' : this.mode === 'windtrials' ? 'COMBAT FRAME' : 'VANE WALKER', distance: enemy.mesh.position.distanceTo(this.camera.position), boss: enemy.boss }];
    });
    this.hud.radar = this.enemies.map(e => ({ x: e.mesh.position.x, z: e.mesh.position.z, boss: e.boss }));
    const boss = this.enemies.find(e => e.boss); this.hud.bossHealth = boss?.hp ?? 0; this.hud.bossMaxHealth = boss?.maxHp ?? 0;
    this.callbacks.onHUD({ ...this.hud, markers: [...this.hud.markers], damageNumbers: [...this.hud.damageNumbers] });
  }

  private finish(victory: boolean) {
    if (this.hud.phase !== 'playing') return;
    this.hud.phase = victory ? 'won' : 'lost'; this.firing = false; this.aiming = false; this.keys.clear(); this.weaponGroup.visible = false;
    this.hud.reward = MISSIONS.find(m => m.id === this.mode)!.reward;
    if (victory) { this.hud.score += Math.max(0, Math.round(1200 - this.elapsed * 2)); this.hud.spoolTokens += 750; this.audio.win(); this.world.portalMaterial.uniforms.uActive.value = 1; }
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    this.callbacks.onHUD({ ...this.hud }); this.callbacks.onComplete({ mode: this.mode, victory, score: this.hud.score, kills: this.hud.kills, time: this.elapsed, shots: this.hud.shots, hits: this.hud.hits, reward: this.hud.reward, spoolTokens: this.hud.spoolTokens });
  }

  private clearCombat() {
    this.enemies.forEach(e => { this.scene.remove(e.mesh); disposeObject(e.mesh); }); this.enemies = [];
    this.projectiles.forEach(p => this.scene.remove(p.mesh)); this.projectiles = [];
    this.particles.forEach(p => { this.scene.remove(p.mesh); (p.mesh.material as THREE.Material).dispose(); }); this.particles = [];
    this.effects.forEach(e => { this.scene.remove(e.mesh); disposeObject(e.mesh); }); this.effects = [];
    this.loot.forEach(l => { this.scene.remove(l.mesh); disposeObject(l.mesh); }); this.loot = [];
    this.allies.forEach(a => { this.scene.remove(a); disposeObject(a); }); this.allies = [];
    this.lines.forEach(l => { this.scene.remove(l.line); l.line.geometry.dispose(); if (l.line.material !== this.traceMaterial) (l.line.material as THREE.Material).dispose(); }); this.lines = [];
    this.world.portalMaterial.uniforms.uActive.value = 0.58;
  }

  dispose() {
    this.disposed = true; cancelAnimationFrame(this.frame); if (this.loopTimer) clearTimeout(this.loopTimer); this.cleanup.forEach(fn => fn()); this.resizeObserver.disconnect();
    if (this.gpuFence) { (this.renderer.getContext() as WebGL2RenderingContext).deleteSync(this.gpuFence); this.gpuFence = null; }
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    this.clearCombat(); disposeObject(this.scene);
    this.particleGeometry.dispose(); this.enemyProjectileGeometry.dispose(); this.enemyProjectileMaterial.dispose(); this.grenadeGeometry.dispose(); this.grenadeMaterial.dispose(); this.traceMaterial.dispose();
    this.composer.passes.forEach(pass => pass.dispose()); this.composer.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss(); this.audio.dispose(); this.canvas.remove();
  }
}
