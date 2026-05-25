/* ==========================================================================
   SYNTHWAVE CYBER-FLAP GAME ENGINE
   ========================================================================== */

// 1. GAME CONSTANTS & CONFIGURATION
const CONFIG = {
    gravity: 0.38,
    jumpForce: -6.8,
    terminalVelocity: 8,
    baseScrollSpeed: 3.2,
    pipeSpacing: 220, // Horizontal distance between pipes
    pipeGap: 165,     // Vertical gap size (ramps smaller as score rises)
    minPipeHeight: 80,
    cellAttractSpeed: 0.15, // Speed at which cells fly to magnet
};

// Character Skins Definition
const SKINS = {
    neon_pulse: {
        id: 'neon_pulse',
        name: 'NEON PULSE',
        desc: 'Standard-issue cybernetic reconnaissance drone.',
        color: '#00f3ff',
        trailColor: 'rgba(0, 243, 255, 0.4)',
        price: 0,
        unlocked: true,
        style: 'cyan'
    },
    vapor_wave: {
        id: 'vapor_wave',
        name: 'VAPOR WAVE',
        desc: 'Channeled aesthetic with heavy aesthetic exhaust.',
        color: '#ff007f',
        trailColor: 'rgba(255, 0, 127, 0.4)',
        price: 150,
        unlocked: false,
        style: 'pink'
    },
    aero_dagger: {
        id: 'aero_dagger',
        name: 'AERO DAGGER',
        desc: 'Advanced aerodynamic wedge with high-heat flame trail.',
        color: '#9d00ff',
        trailColor: 'rgba(157, 0, 255, 0.4)',
        price: 300,
        unlocked: false,
        style: 'purple'
    },
    cyber_monarch: {
        id: 'cyber_monarch',
        name: 'CYBER MONARCH',
        desc: 'Prestige gold chassis reflecting peak system speed.',
        color: '#ffc800',
        trailColor: 'rgba(255, 200, 0, 0.4)',
        price: 600,
        unlocked: false,
        style: 'gold'
    }
};

// Power-up Upgrades Bay Definition
const UPGRADES = {
    shield: {
        id: 'shield',
        name: 'SHIELD CORE',
        desc: 'Extends protection field against collision impact.',
        maxLevel: 5,
        baseVal: 4000,   // Base active duration in ms (4.0s)
        scaleVal: 1000,  // Level modifier (+1.0s per level)
        baseCost: 50,    // Level 1 upgrade cost
        costScale: 1.8,  // Cost multiplier per level
        icon: 'fa-shield-halved',
        colorClass: 'shield-card',
        color: '#00f3ff'
    },
    magnet: {
        id: 'magnet',
        name: 'CELL MAGNET',
        desc: 'Expands the pull range for nearby energy cells.',
        maxLevel: 5,
        baseVal: 65,     // Base range radius in px
        scaleVal: 20,    // Range modifier (+20px per level)
        baseCost: 75,
        costScale: 1.8,
        icon: 'fa-magnet',
        colorClass: 'magnet-card',
        color: '#ff007f'
    },
    boost: {
        id: 'boost',
        name: 'HYPER ENGINE',
        desc: 'Increases speed burst duration and invulnerability.',
        maxLevel: 5,
        baseVal: 3000,   // Base active duration in ms (3.0s)
        scaleVal: 800,   // Duration modifier (+0.8s per level)
        baseCost: 100,
        costScale: 2.0,
        icon: 'fa-gauge-high',
        colorClass: 'boost-card',
        color: '#ffc800'
    }
};

// Game State Enum
const STATE = {
    MENU: 0,
    PLAYING: 1,
    GAMEOVER: 2
};

class GameEngine {
    constructor() {
        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');
        
        // Game States
        this.state = STATE.MENU;
        this.score = 0;
        this.scrollSpeed = CONFIG.baseScrollSpeed;
        this.difficulty = 'normal';
        this.controlScheme = 'space-click';
        
        // Progression data (loaded from localStorage)
        this.cells = 0;
        this.highScore = 0;
        this.equippedSkin = 'neon_pulse';
        this.unlockedSkins = ['neon_pulse'];
        this.upgradeLevels = { shield: 0, magnet: 0, boost: 0 };
        
        // Entities
        this.player = null;
        this.pipes = [];
        this.collectables = [];
        this.particles = [];
        
        // Background System
        this.parallaxBg = null;
        this.gridOffset = 0;
        
        // Run-specific Stats
        this.cellsCollectedThisRun = 0;
        this.scoreMilestone = 10;
        
        // Screen & Sizing
        this.resize();
        window.addEventListener('resize', () => this.resize());

        // Load Persistent Storage Data
        this.loadSaveData();
        
        // UI Navigation Setup
        this.setupUIEvents();
        
        // Flight Controls Binding
        this.setupControls();
        
        // Start the continuous animation loop
        this.lastTime = 0;
        requestAnimationFrame((t) => this.loop(t));
    }

    // ==========================================
    // PERSISTENCE & DATA MANAGEMENT
    // ==========================================
    loadSaveData() {
        try {
            this.highScore = parseInt(localStorage.getItem('cyber_highscore')) || 0;
            this.cells = parseInt(localStorage.getItem('cyber_cells')) || 0;
            this.equippedSkin = localStorage.getItem('cyber_equipped_skin') || 'neon_pulse';
            
            const savedSkins = localStorage.getItem('cyber_unlocked_skins');
            if (savedSkins) {
                this.unlockedSkins = JSON.parse(savedSkins);
            }
            
            const savedUpgrades = localStorage.getItem('cyber_upgrades');
            if (savedUpgrades) {
                this.upgradeLevels = JSON.parse(savedUpgrades);
            }

            // Sync static definition with save data
            for (let skinId in SKINS) {
                SKINS[skinId].unlocked = this.unlockedSkins.includes(skinId);
            }
        } catch (e) {
            console.error("Failed to load local storage save data:", e);
        }
        
        this.updateUIDisplays();
    }

    saveData() {
        try {
            localStorage.setItem('cyber_highscore', this.highScore.toString());
            localStorage.setItem('cyber_cells', this.cells.toString());
            localStorage.setItem('cyber_equipped_skin', this.equippedSkin);
            localStorage.setItem('cyber_unlocked_skins', JSON.stringify(this.unlockedSkins));
            localStorage.setItem('cyber_upgrades', JSON.stringify(this.upgradeLevels));
        } catch (e) {
            console.error("Failed to save local storage data:", e);
        }
        
        this.updateUIDisplays();
    }

    resetAllData() {
        if (confirm("WARNING: This will completely wipe your High Score, unlocked Skins, Upgrades, and Currency! Are you sure?")) {
            localStorage.clear();
            this.highScore = 0;
            this.cells = 0;
            this.equippedSkin = 'neon_pulse';
            this.unlockedSkins = ['neon_pulse'];
            this.upgradeLevels = { shield: 0, magnet: 0, boost: 0 };
            
            for (let skinId in SKINS) {
                SKINS[skinId].unlocked = (skinId === 'neon_pulse');
            }
            
            this.saveData();
            this.renderSkinsShop();
            this.renderUpgradeBay();
            alert("System memory formatted successfully.");
            
            // Trigger sound confirmation
            synth.playCrash();
        }
    }

    updateUIDisplays() {
        // Update all text labels containing currency or score metrics
        document.getElementById('best-score-display').textContent = this.highScore;
        document.getElementById('hud-cells').textContent = this.cells;
        document.getElementById('quick-cells').textContent = this.cells;
        document.getElementById('shop-cells').textContent = this.cells;
        document.getElementById('upgrade-cells').textContent = this.cells;
    }

    // ==========================================
    // SCREEN SCALING & LAYOUT
    // ==========================================
    resize() {
        // Adjust Canvas bounds to match its client viewport sizing
        const dpr = window.devicePixelRatio || 1;
        const rect = this.canvas.getBoundingClientRect();
        
        this.canvas.width = rect.width * dpr;
        this.canvas.height = rect.height * dpr;
        this.ctx.scale(dpr, dpr);
        
        this.width = rect.width;
        this.height = rect.height;
        
        // Re-scale player layout if playing
        if (this.player) {
            this.player.x = this.width * 0.25;
        }

        // Initialize/update parallax backgrounds matching current screen size
        this.parallaxBg = new ParallaxBackground(this.width, this.height);
    }

    // ==========================================
    // CONTROLS & INTERACTION
    // ==========================================
    setupControls() {
        const triggerJump = () => {
            if (this.state === STATE.PLAYING) {
                this.player.jump();
            } else if (this.state === STATE.MENU && !document.getElementById('start-menu').classList.contains('hidden')) {
                // Clicking outside interactive menus triggers launch
                this.startGame();
            } else if (this.state === STATE.GAMEOVER && !document.getElementById('gameover-overlay').classList.contains('hidden')) {
                // Pressing action inputs on critical damage screen re-activates the drone!
                document.getElementById('gameover-overlay').classList.add('hidden');
                this.startGame();
            }
        };

        // Keyboard bindings
        window.addEventListener('keydown', (e) => {
            // Spacebar handler
            if (e.code === 'Space' && this.controlScheme === 'space-click') {
                e.preventDefault();
                triggerJump();
            }
            // W Key handler
            if (e.code === 'KeyW' && this.controlScheme === 'w-key') {
                triggerJump();
            }
            // Up Arrow handler
            if (e.code === 'ArrowUp' && this.controlScheme === 'up-arrow') {
                e.preventDefault();
                triggerJump();
            }
        });

        // Click / Touch bindings inside canvas element
        this.canvas.addEventListener('mousedown', (e) => {
            if (e.button === 0 && this.controlScheme === 'space-click') { // Left click
                triggerJump();
            }
        });

        this.canvas.addEventListener('touchstart', (e) => {
            e.preventDefault(); // Prevents double click-tap zoom zoom
            triggerJump();
        }, { passive: false });
    }

    // ==========================================
    // UI OVERLAYS & SHOP WORKFLOW
    // ==========================================
    setupUIEvents() {
        // Start Menu Navigation
        document.getElementById('btn-play').addEventListener('click', () => this.startGame());
        
        // Shop overlay
        const shopOverlay = document.getElementById('shop-overlay');
        document.getElementById('btn-shop').addEventListener('click', () => {
            this.renderSkinsShop();
            shopOverlay.classList.remove('hidden');
            synth.playJump();
        });
        document.getElementById('btn-close-shop').addEventListener('click', () => {
            shopOverlay.classList.add('hidden');
            synth.playJump();
        });

        // Upgrades overlay
        const upgradesOverlay = document.getElementById('upgrades-overlay');
        document.getElementById('btn-upgrades').addEventListener('click', () => {
            this.renderUpgradeBay();
            upgradesOverlay.classList.remove('hidden');
            synth.playJump();
        });
        document.getElementById('btn-close-upgrades').addEventListener('click', () => {
            upgradesOverlay.classList.add('hidden');
            synth.playJump();
        });

        // Settings modal
        const settingsOverlay = document.getElementById('settings-overlay');
        document.getElementById('btn-settings').addEventListener('click', () => {
            settingsOverlay.classList.remove('hidden');
            synth.playJump();
        });
        document.getElementById('btn-close-settings').addEventListener('click', () => {
            settingsOverlay.classList.add('hidden');
            this.saveData();
            synth.playJump();
        });

        // Controls update
        const ctrlSelect = document.getElementById('control-select');
        ctrlSelect.addEventListener('change', (e) => {
            this.controlScheme = e.target.value;
        });

        // Volume adjustments
        const volSFX = document.getElementById('volume-sfx');
        volSFX.addEventListener('input', (e) => {
            synth.setSFXVolume(e.target.value);
        });
        
        const volMusic = document.getElementById('volume-music');
        volMusic.addEventListener('input', (e) => {
            synth.setMusicVolume(e.target.value);
        });

        // Mute shortcut
        const muteBtn = document.getElementById('btn-quick-mute');
        const muteIcon = document.getElementById('quick-mute-icon');
        muteBtn.addEventListener('click', () => {
            const isMuted = synth.toggleMute();
            if (isMuted) {
                muteIcon.className = "fa-solid fa-volume-xmark neon-text-red";
            } else {
                muteIcon.className = "fa-solid fa-volume-high neon-text-cyan";
                synth.playJump();
            }
        });

        // Reset memory
        document.getElementById('btn-reset-data').addEventListener('click', () => this.resetAllData());

        // Restart buttons
        document.getElementById('btn-restart').addEventListener('click', () => {
            document.getElementById('gameover-overlay').classList.add('hidden');
            this.startGame();
        });
        document.getElementById('btn-menu').addEventListener('click', () => {
            document.getElementById('gameover-overlay').classList.add('hidden');
            document.getElementById('start-menu').classList.remove('hidden');
            this.state = STATE.MENU;
            
            // Switch music to low menu beat
            synth.stopMusic();
            synth.startMusic();
        });

        // Difficulty toggling
        const diffRadios = document.getElementsByName('difficulty');
        diffRadios.forEach(radio => {
            radio.addEventListener('change', (e) => {
                this.difficulty = e.target.value;
            });
        });
    }

    renderSkinsShop() {
        const container = document.getElementById('skin-container');
        container.innerHTML = ''; // Clear layout
        
        for (let id in SKINS) {
            const skin = SKINS[id];
            const isEquipped = (this.equippedSkin === id);
            
            const card = document.createElement('div');
            card.className = `skin-card ${isEquipped ? 'equipped' : ''}`;
            
            let actionBtnHTML = '';
            if (skin.unlocked) {
                if (isEquipped) {
                    actionBtnHTML = `<span class="btn-equip equipped-label">EQUIPPED</span>`;
                } else {
                    actionBtnHTML = `<button class="btn-equip btn-select-skin" data-id="${id}">EQUIP</button>`;
                }
            } else {
                actionBtnHTML = `<button class="btn-equip locked btn-buy-skin" data-id="${id}">
                    <i class="fa-solid fa-lock"></i> UNLOCK
                </button>`;
            }

            card.innerHTML = `
                <div class="skin-preview-box" style="box-shadow: 0 0 10px ${skin.trailColor}">
                    <div class="skin-visual" style="background: ${skin.color}; box-shadow: 0 0 15px ${skin.color}"></div>
                </div>
                <div class="skin-name">${skin.name}</div>
                <div class="skin-desc">${skin.desc}</div>
                ${!skin.unlocked ? `
                    <div class="skin-price">
                        <i class="fa-solid fa-bolt"></i> ${skin.price}
                    </div>
                ` : ''}
                ${actionBtnHTML}
            `;
            
            container.appendChild(card);
        }

        // Add action handlers inside shop
        const buyButtons = container.querySelectorAll('.btn-buy-skin');
        buyButtons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.buySkin(btn.getAttribute('data-id'));
            });
        });

        const selectButtons = container.querySelectorAll('.btn-select-skin');
        selectButtons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.equipSkin(btn.getAttribute('data-id'));
            });
        });
    }

    buySkin(id) {
        const skin = SKINS[id];
        if (this.cells >= skin.price) {
            this.cells -= skin.price;
            this.unlockedSkins.push(id);
            skin.unlocked = true;
            this.equippedSkin = id;
            this.saveData();
            this.renderSkinsShop();
            synth.playPurchase();
        } else {
            alert("INSUFFICIENT ENERGY CELLS! Fly more and collect cells from the neon grid.");
            synth.playCrash();
        }
    }

    equipSkin(id) {
        this.equippedSkin = id;
        this.saveData();
        this.renderSkinsShop();
        synth.playPoint();
    }

    renderUpgradeBay() {
        const container = document.getElementById('upgrades-container');
        container.innerHTML = '';

        for (let id in UPGRADES) {
            const up = UPGRADES[id];
            const currentLvl = this.upgradeLevels[id];
            const isMax = (currentLvl >= up.maxLevel);
            
            // Calculate purchase cost: cost = baseCost * (costScale ^ level)
            const upgradeCost = Math.round(up.baseCost * Math.pow(up.costScale, currentLvl));
            
            // Render Level Pips indicator
            let pipsHTML = '';
            for (let i = 1; i <= up.maxLevel; i++) {
                pipsHTML += `<div class="level-pip ${i <= currentLvl ? 'active' : ''}"></div>`;
            }

            const card = document.createElement('div');
            card.className = `upgrade-card ${up.colorClass}`;
            
            card.innerHTML = `
                <div class="upgrade-icon-box">
                    <i class="fa-solid ${up.icon}"></i>
                </div>
                <div class="upgrade-details">
                    <div class="upgrade-name">${up.name}</div>
                    <div class="upgrade-desc">${up.desc}</div>
                    <div class="upgrade-level-indicator">
                        ${pipsHTML}
                    </div>
                </div>
                <div class="upgrade-action">
                    ${isMax ? `
                        <span class="btn-upgrade maxed">MAX</span>
                    ` : `
                        <button class="btn-upgrade btn-buy-upgrade" data-id="${id}">UPGRADE</button>
                        <div class="upgrade-price">
                            <i class="fa-solid fa-bolt"></i> ${upgradeCost}
                        </div>
                    `}
                </div>
            `;

            container.appendChild(card);
        }

        const upgradeButtons = container.querySelectorAll('.btn-buy-upgrade');
        upgradeButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                this.buyUpgrade(btn.getAttribute('data-id'));
            });
        });
    }

    buyUpgrade(id) {
        const up = UPGRADES[id];
        const currentLvl = this.upgradeLevels[id];
        const cost = Math.round(up.baseCost * Math.pow(up.costScale, currentLvl));

        if (this.cells >= cost) {
            this.cells -= cost;
            this.upgradeLevels[id]++;
            this.saveData();
            this.renderUpgradeBay();
            synth.playPurchase();
        } else {
            alert("INSUFFICIENT ENERGY CELLS! Boost your currency inside the system grid.");
            synth.playCrash();
        }
    }

    // ==========================================
    // GAMEPLAY LIFE-CYCLE ENGINE
    // ==========================================
    startGame() {
        document.getElementById('start-menu').classList.add('hidden');
        document.getElementById('hud').classList.remove('hidden');
        
        // Reset states
        this.score = 0;
        this.cellsCollectedThisRun = 0;
        this.scrollSpeed = (this.difficulty === 'turbo' ? CONFIG.baseScrollSpeed * 1.5 : CONFIG.baseScrollSpeed);
        this.pipes = [];
        this.collectables = [];
        this.particles = [];
        this.scoreMilestone = 10;
        
        // Construct the player
        const activeSkin = SKINS[this.equippedSkin];
        this.player = new Player(this.width * 0.25, this.height * 0.45, activeSkin);
        
        // Trigger visual grid launch
        for (let i = 0; i < 15; i++) {
            this.particles.push(new Particle(
                this.player.x, 
                this.player.y, 
                activeSkin.color, 
                Math.random() * 4 + 2, 
                (Math.random() - 0.5) * 6 - 2, 
                (Math.random() - 0.5) * 6
            ));
        }

        this.state = STATE.PLAYING;
        
        // Reset and trigger procedural audio
        synth.stopMusic();
        synth.init();
        synth.startMusic();
        synth.playBoost();
    }

    gameOver() {
        this.state = STATE.GAMEOVER;
        
        // Play critical explosion sequence
        synth.playCrash();
        
        // Trigger major explosion particle burst
        const activeSkin = SKINS[this.equippedSkin];
        for (let i = 0; i < 40; i++) {
            this.particles.push(new Particle(
                this.player.x, 
                this.player.y, 
                i % 2 === 0 ? activeSkin.color : '#ff007f', 
                Math.random() * 5 + 3, 
                (Math.random() - 0.5) * 12, 
                (Math.random() - 0.5) * 12
            ));
        }

        // Persistent stats tracking
        this.cells += this.cellsCollectedThisRun;
        
        const newHighScore = (this.score > this.highScore);
        if (newHighScore) {
            this.highScore = this.score;
            document.getElementById('new-high-score-tag').classList.remove('hidden');
        } else {
            document.getElementById('new-high-score-tag').classList.add('hidden');
        }
        
        this.saveData();

        // Feed metrics to overlay
        document.getElementById('gameover-score').textContent = this.score;
        document.getElementById('gameover-cells').textContent = `+${this.cellsCollectedThisRun}`;
        document.getElementById('gameover-speed').textContent = `${(this.scrollSpeed / CONFIG.baseScrollSpeed).toFixed(1)}x`;

        // Switch visible screens
        document.getElementById('hud').classList.add('hidden');
        
        setTimeout(() => {
            document.getElementById('gameover-overlay').classList.remove('hidden');
        }, 800);
    }

    // ==========================================
    // RECURRING ANIMATION LOOP & UPDATES
    // ==========================================
    loop(timestamp) {
        if (!this.lastTime) this.lastTime = timestamp;
        const dt = (timestamp - this.lastTime) / 16.666; // Normalize to standard ~60fps step
        this.lastTime = timestamp;
        
        this.update(dt);
        this.draw();
        
        requestAnimationFrame((t) => this.loop(t));
    }

    update(dt) {
        // Slow scrolling parallax grid stars/floor always scrolling
        const currentSpeed = (this.state === STATE.PLAYING) ? this.scrollSpeed : CONFIG.baseScrollSpeed * 0.3;
        this.gridOffset = (this.gridOffset + currentSpeed * dt) % 100;
        
        if (this.parallaxBg) {
            this.parallaxBg.update(currentSpeed * 0.15 * dt);
        }

        // Active particle rendering updates
        for (let i = this.particles.length - 1; i >= 0; i--) {
            this.particles[i].update(dt);
            if (this.particles[i].alpha <= 0) {
                this.particles.splice(i, 1);
            }
        }

        if (this.state === STATE.PLAYING) {
            this.player.update(dt, this.upgradeLevels);
            
            // Dynamic difficulty ramp: increase horizontal scroll speed slowly!
            if (this.difficulty === 'turbo') {
                this.scrollSpeed = CONFIG.baseScrollSpeed * 1.5 + (this.score * 0.08);
            } else {
                this.scrollSpeed = CONFIG.baseScrollSpeed + (this.score * 0.05);
            }
            this.scrollSpeed = Math.min(this.scrollSpeed, 7.5); // Cap terminal horizontal velocity

            // Generate Obstacle Columns (Pipes)
            this.managePipes(dt);
            
            // Verify all collisions
            this.checkCollisions();
            
            // HUD text dynamic update
            document.getElementById('current-score').textContent = this.score;
        }
    }

    managePipes(dt) {
        // Spawn first pipe
        if (this.pipes.length === 0) {
            this.spawnPipe(this.width + 100);
        }

        // Move active pipes
        for (let i = this.pipes.length - 1; i >= 0; i--) {
            const p = this.pipes[i];
            p.update(this.scrollSpeed * dt, this.height);
            
            // Score trigger (Passing the pipe midpoint)
            if (!p.passed && p.x + p.width < this.player.x) {
                p.passed = true;
                this.score++;
                synth.playPoint();

                // Congratulatory score sparkler burst!
                for (let k = 0; k < 12; k++) {
                    this.particles.push(new Particle(
                        this.player.x + 20, 
                        this.player.y, 
                        '#00f3ff', 
                        Math.random() * 3 + 1.5, 
                        Math.random() * 3 + 1, 
                        (Math.random() - 0.5) * 4
                    ));
                }

                // Collectable reward milestone triggers (Bonus drops)
                if (this.score % 5 === 0) {
                    this.spawnPowerUp(this.width + 150);
                }
            }
            
            // Garbage collection for offscreen pipes
            if (p.x + p.width < -100) {
                this.pipes.splice(i, 1);
            }
        }

        // Check if we need to spawn next column
        const lastPipe = this.pipes[this.pipes.length - 1];
        if (lastPipe && lastPipe.x < this.width - CONFIG.pipeSpacing) {
            this.spawnPipe(this.width + 50);
        }

        // Collectibles Management
        for (let i = this.collectables.length - 1; i >= 0; i--) {
            const c = this.collectables[i];
            c.update(this.scrollSpeed * dt, this.player, this.upgradeLevels);
            
            // Collectible pickup collision
            const dist = Math.hypot(c.x - this.player.x, c.y - this.player.y);
            if (dist < this.player.radius + c.radius) {
                this.pickupCollectable(c);
                this.collectables.splice(i, 1);
                continue;
            }

            // Recycle offscreen items
            if (c.x < -50) {
                this.collectables.splice(i, 1);
            }
        }
    }

    spawnPipe(startX) {
        // Calculate random vertical gap position
        // Tighter gap sizing at extreme score limits
        const tightGap = Math.max(CONFIG.pipeGap - (this.score * 1.5), 115);
        const topPipeLimit = this.height - tightGap - CONFIG.minPipeHeight - 120; // 120 is ground buffer
        const topHeight = Math.floor(Math.random() * (topPipeLimit - CONFIG.minPipeHeight)) + CONFIG.minPipeHeight;
        
        // Moving obstacle columns at high scores
        const isMoving = (this.score >= 12 && Math.random() < 0.45);
        
        this.pipes.push(new Pipe(startX, topHeight, tightGap, isMoving));

        // Inject energy cells in the pathway gap (roughly 75% chance)
        if (Math.random() < 0.75) {
            const cellCount = Math.floor(Math.random() * 3) + 1;
            const midY = topHeight + tightGap / 2;
            
            for (let i = 0; i < cellCount; i++) {
                this.collectables.push(new Collectable(
                    startX + 40 + (i * 32), 
                    midY + Math.sin(i * 0.8) * 20, 
                    'cell'
                ));
            }
        }
    }

    spawnPowerUp(startX) {
        // Roll random power up: Shield, Magnet, or Boost
        const rolls = ['shield', 'magnet', 'boost'];
        const itemType = rolls[Math.floor(Math.random() * rolls.length)];
        
        const safeY = Math.floor(Math.random() * (this.height - 300)) + 150;
        this.collectables.push(new Collectable(startX, safeY, itemType));
    }

    pickupCollectable(item) {
        if (item.type === 'cell') {
            this.cellsCollectedThisRun++;
            document.getElementById('hud-cells').textContent = this.cells + this.cellsCollectedThisRun;
            
            // Chime chime
            synth.playJump();
            
            // Visual gold plucks
            for (let i = 0; i < 6; i++) {
                this.particles.push(new Particle(
                    item.x, item.y, '#ffc800', Math.random() * 2 + 1, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4
                ));
            }
        } else {
            // Apply Power Up boost state
            this.player.applyPowerUp(item.type, this.upgradeLevels);
            
            // Sound and custom flare
            if (item.type === 'boost') {
                synth.playBoost();
            } else if (item.type === 'shield') {
                synth.playShieldActive();
            } else {
                synth.playPoint();
            }

            // Big themed sparks
            let sparkleColor = '#ff007f';
            if (item.type === 'shield') sparkleColor = '#00f3ff';
            if (item.type === 'boost') sparkleColor = '#ffc800';

            for (let i = 0; i < 20; i++) {
                this.particles.push(new Particle(
                    item.x, item.y, sparkleColor, Math.random() * 4 + 2, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8
                ));
            }
        }
    }

    checkCollisions() {
        // Player height bounding limits (Ground or Sky boundaries)
        const groundY = this.height - 100; // Floor grid line boundary
        
        // Critical floor collision
        if (this.player.y + this.player.radius >= groundY) {
            this.gameOver();
            return;
        }

        // Sky boundary ceiling limits
        if (this.player.y - this.player.radius < -10) {
            this.player.y = this.player.radius;
            this.player.vy = 0.5;
        }

        // If player is currently invulnerable under Hyper Boost, ignore pipes!
        if (this.player.activePowerups.boost > 0) {
            return;
        }

        // Pipe collisions
        for (let p of this.pipes) {
            const playerLeft = this.player.x - this.player.radius + 4;
            const playerRight = this.player.x + this.player.radius - 4;
            
            // Horizontal alignment check
            if (playerRight > p.x && playerLeft < p.x + p.width) {
                // Vertical bounding intersection check
                const topPipeCollision = (this.player.y - this.player.radius + 4 < p.topHeight);
                const bottomPipeCollision = (this.player.y + this.player.radius - 4 > p.topHeight + p.gap);
                
                if (topPipeCollision || bottomPipeCollision) {
                    // Check if Shield is active to absorb impact!
                    if (this.player.activePowerups.shield > 0) {
                        this.player.activePowerups.shield = 0; // Break shield!
                        document.getElementById('powerup-shield-bar').classList.add('hidden');
                        
                        synth.playShieldBreak();
                        
                        // Push player forward briefly and delete conflicting pipe
                        p.x = -200; // Knock out pipe
                        
                        // Shield collapse splash effect
                        for (let k = 0; k < 25; k++) {
                            this.particles.push(new Particle(
                                this.player.x + 10, 
                                this.player.y, 
                                '#00f3ff', 
                                Math.random() * 4 + 2, 
                                (Math.random() - 0.5) * 10 - 2, 
                                (Math.random() - 0.5) * 10
                            ));
                        }
                    } else {
                        // Dead!
                        this.gameOver();
                        return;
                    }
                }
            }
        }
    }

    // ==========================================
    // RENDERING SYSTEM
    // ==========================================
    draw() {
        this.ctx.clearRect(0, 0, this.width, this.height);
        
        // 1. Draw parallax stars & retrowave grids
        if (this.parallaxBg) {
            this.parallaxBg.draw(this.ctx);
        }

        // 2. Draw procedural glowing mountain grids & wires
        this.drawSynthwaveFloor();

        // 3. Draw game entities
        for (let p of this.pipes) {
            p.draw(this.ctx);
        }

        for (let c of this.collectables) {
            c.draw(this.ctx);
        }

        // 4. Draw player engine particles & active trails
        for (let particle of this.particles) {
            particle.draw(this.ctx);
        }

        // 5. Draw the player craft (Drone)
        if (this.state === STATE.PLAYING && this.player) {
            this.player.draw(this.ctx, this.particles);
        }
    }

    drawSynthwaveFloor() {
        const floorY = this.height - 100;
        
        // Horizontal scroll grid floor lines
        this.ctx.fillStyle = '#06020f';
        this.ctx.fillRect(0, floorY, this.width, 100);

        // Pink horizontal grid horizon outline
        this.ctx.strokeStyle = '#ff007f';
        this.ctx.lineWidth = 3;
        this.ctx.beginPath();
        this.ctx.moveTo(0, floorY);
        this.ctx.lineTo(this.width, floorY);
        this.ctx.stroke();

        // Floor glow shadow
        this.ctx.shadowBlur = 15;
        this.ctx.shadowColor = '#ff007f';
        this.ctx.strokeStyle = 'rgba(255, 0, 127, 0.4)';
        this.ctx.lineWidth = 1.5;

        // Scrolling prospective floor lines
        const lineSpacing = 35;
        const lineOffset = this.gridOffset % lineSpacing;
        
        for (let y = floorY; y < this.height; y += 12) {
            const ratio = (y - floorY) / 100;
            const scrollShift = (lineOffset * ratio);
            
            this.ctx.beginPath();
            this.ctx.moveTo(0, y + scrollShift);
            this.ctx.lineTo(this.width, y + scrollShift);
            this.ctx.stroke();
        }

        // Perspective diagonal perspective lines
        this.ctx.beginPath();
        for (let x = -100; x < this.width + 100; x += 40) {
            this.ctx.moveTo(this.width / 2, floorY);
            this.ctx.lineTo(x * 1.5 - (this.width * 0.25), this.height);
        }
        this.ctx.stroke();
        
        // Reset canvas shadow states to maintain high-performance
        this.ctx.shadowBlur = 0;
    }
}

// ==========================================================================
// GAME ENTITIES CLASSES
// ==========================================================================

// 1. PLAYER DRONE
class Player {
    constructor(x, y, skin) {
        this.x = x;
        this.y = y;
        this.radius = 16;
        this.vy = 0;
        this.angle = 0;
        
        this.skin = skin;
        this.wingTimer = 0;
        
        // Active Power-up timer counters (milliseconds remaining)
        this.activePowerups = {
            shield: 0,
            magnet: 0,
            boost: 0
        };

        // Active limits for maximum duration (for progress UI)
        this.maxPowerupDurations = { shield: 1, magnet: 1, boost: 1 };
    }

    jump() {
        if (this.activePowerups.boost > 0) return; // Hyper-boost autoflies, jumps ignored
        
        this.vy = CONFIG.jumpForce;
        synth.playJump();
    }

    applyPowerUp(type, upgrades) {
        const up = UPGRADES[type];
        const currentLvl = upgrades[type];
        
        // Compute active duration / range from level scale formulas
        const finalVal = up.baseVal + (currentLvl * up.scaleVal);
        
        this.activePowerups[type] = finalVal;
        this.maxPowerupDurations[type] = finalVal;

        // Show progress bars in HUD
        const bar = document.getElementById(`powerup-${type}-bar`);
        if (bar) bar.classList.remove('hidden');
    }

    update(dt, upgrades) {
        // Apply engine acceleration/gravity states
        if (this.activePowerups.boost > 0) {
            // Hyper boost keeps you flying flat in center perfectly!
            const targetY = 220;
            this.y += (targetY - this.y) * 0.15 * dt;
            this.vy = 0;
            this.angle = 0.05 * Math.sin(this.wingTimer * 0.5);
        } else {
            this.vy += CONFIG.gravity * dt;
            this.vy = Math.min(this.vy, CONFIG.terminalVelocity);
            this.y += this.vy * dt;
            
            // Dynamic pitch angle tilting based on vertical speed
            const targetAngle = Math.max(-0.4, Math.min(0.6, this.vy * 0.08));
            this.angle += (targetAngle - this.angle) * 0.2 * dt;
        }

        // Flapping motion wings speed
        this.wingTimer += (this.activePowerups.boost > 0 ? 0.6 : 0.2) * dt;

        // Count down power-up tickers
        const tickMS = 16.666 * dt;
        for (let type in this.activePowerups) {
            if (this.activePowerups[type] > 0) {
                this.activePowerups[type] = Math.max(0, this.activePowerups[type] - tickMS);
                
                // Update HUD visual progress track widths
                const progressFill = document.getElementById(`${type}-progress`);
                if (progressFill) {
                    const ratio = (this.activePowerups[type] / this.maxPowerupDurations[type]) * 100;
                    progressFill.style.width = `${ratio}%`;
                }

                // Hide complete progress containers
                if (this.activePowerups[type] === 0) {
                    const bar = document.getElementById(`powerup-${type}-bar`);
                    if (bar) bar.classList.add('hidden');
                    
                    if (type === 'boost') {
                        // Add sudden speed drag transition on exit
                        synth.playShieldBreak();
                    }
                }
            }
        }
    }

    draw(ctx, particles) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);

        // Power-up Ring Aurors
        ctx.shadowBlur = 10;
        
        // Magnet circle pulses
        if (this.activePowerups.magnet > 0) {
            ctx.strokeStyle = 'rgba(255, 0, 127, 0.25)';
            ctx.shadowColor = '#ff007f';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(0, 0, this.radius + 15 + Math.sin(this.wingTimer * 0.4) * 6, 0, Math.PI * 2);
            ctx.stroke();
        }

        // Shield glowing bubble outer shell
        if (this.activePowerups.shield > 0) {
            ctx.strokeStyle = '#00f3ff';
            ctx.shadowColor = '#00f3ff';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(0, 0, this.radius + 12, 0, Math.PI * 2);
            ctx.stroke();
            
            // Faint inner translucent background fill
            ctx.fillStyle = 'rgba(0, 243, 255, 0.08)';
            ctx.fill();
        }

        // Hyper-Boost fire shields
        if (this.activePowerups.boost > 0) {
            ctx.strokeStyle = '#ffc800';
            ctx.shadowColor = '#ffc800';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, 0, this.radius + 8, 0, Math.PI * 2);
            ctx.stroke();
        }

        // Draw dynamic skin chevron shape vector
        ctx.shadowBlur = 15;
        ctx.shadowColor = this.skin.color;
        ctx.fillStyle = this.skin.color;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;

        // 1. Sleek Cyber Chevron Hull
        ctx.beginPath();
        ctx.moveTo(14, 0);       // Nose cone apex point
        ctx.lineTo(-12, -11);    // Top port fin wing tip
        ctx.lineTo(-6, -4);      // Port exhaust notch
        ctx.lineTo(-6, 4);       // Starboard exhaust notch
        ctx.lineTo(-12, 11);     // Bottom starboard fin wing tip
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 2. Neon Cockpit Lens Center
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(3, 0, 4, 0, Math.PI * 2);
        ctx.fill();

        // 3. Dynamic Animated Wing Panels
        ctx.fillStyle = this.skin.color;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        const flap = Math.sin(this.wingTimer) * 7;

        // Top Wing panel
        ctx.beginPath();
        ctx.moveTo(-4, -8);
        ctx.lineTo(-18, -16 + flap);
        ctx.lineTo(-10, -5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Bottom Wing panel
        ctx.beginPath();
        ctx.moveTo(-4, 8);
        ctx.lineTo(-18, 16 - flap);
        ctx.lineTo(-10, 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 4. Booster Engine Exhaust Fire Glow
        const exhaustSize = 10 + Math.random() * 8 + (this.activePowerups.boost > 0 ? 14 : 0);
        const exhaustGradient = ctx.createLinearGradient(-6, 0, -6 - exhaustSize, 0);
        exhaustGradient.addColorStop(0, '#ffffff');
        exhaustGradient.addColorStop(0.3, this.skin.color);
        exhaustGradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
        
        ctx.fillStyle = exhaustGradient;
        ctx.beginPath();
        ctx.moveTo(-6, -3);
        ctx.lineTo(-8 - exhaustSize, 0);
        ctx.lineTo(-6, 3);
        ctx.closePath();
        ctx.fill();

        ctx.restore();

        // Emit continuous exhaust sparks to particle pools
        if (Math.random() < 0.35 || this.activePowerups.boost > 0) {
            particles.push(new Particle(
                this.x - 12, 
                this.y + (Math.random() - 0.5) * 6, 
                this.skin.color, 
                Math.random() * 2.5 + 1, 
                -CONFIG.baseScrollSpeed * (this.activePowerups.boost > 0 ? 1.8 : 0.8), 
                (Math.random() - 0.5) * 2
            ));
        }
    }
}

// 2. NEON PIPE OBSTACLE
class Pipe {
    constructor(x, topHeight, gap, isMoving) {
        this.x = x;
        this.topHeight = topHeight;
        this.gap = gap;
        this.width = 65;
        this.passed = false;
        
        // Moving parameters
        this.isMoving = isMoving;
        this.moveDir = Math.random() < 0.5 ? 1 : -1;
        this.moveSpeed = 1.0;
        this.initialTopHeight = topHeight;
        this.maxTravel = 60; // Max oscillation distance
    }

    update(scrollAmt, canvasHeight) {
        this.x -= scrollAmt;

        // Handle dynamic slider pipe animation if moving column
        if (this.isMoving) {
            this.topHeight += this.moveDir * this.moveSpeed;
            
            // Ping pong bound bounds
            if (Math.abs(this.topHeight - this.initialTopHeight) > this.maxTravel) {
                this.moveDir *= -1; // Reverse glide
            }
        }
    }

    draw(ctx) {
        ctx.save();
        
        // Setup Neon glowing visual shadow
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#9d00ff';
        ctx.strokeStyle = '#9d00ff';
        ctx.lineWidth = 3;

        // Top Obstacle Column
        this.drawGlowingCyberColumn(ctx, this.x, 0, this.width, this.topHeight, true);

        // Bottom Obstacle Column
        const groundLimit = ctx.canvas.height - 100;
        const bottomY = this.topHeight + this.gap;
        const bottomHeight = groundLimit - bottomY;
        this.drawGlowingCyberColumn(ctx, this.x, bottomY, this.width, bottomHeight, false);

        ctx.restore();
    }

    drawGlowingCyberColumn(ctx, x, y, width, height, isTop) {
        // Base dark solid fill to block stars/horizon
        ctx.fillStyle = '#06030c';
        ctx.shadowBlur = 0; // Temporarily disable shadow to prevent interior fill drag
        ctx.fillRect(x, y, width, height);

        // Re-enable glowing outer borders
        ctx.shadowBlur = 12;
        ctx.strokeStyle = '#9d00ff';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x, y, width, height);

        // Neon core visual energy capsule line
        ctx.strokeStyle = '#00f3ff';
        ctx.shadowColor = '#00f3ff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x + width / 2, y + (isTop ? 0 : 20));
        ctx.lineTo(x + width / 2, y + height - (isTop ? 20 : 0));
        ctx.stroke();

        // Custom neon joint caps (lips on retro pipes)
        const capHeight = 22;
        const capY = isTop ? y + height - capHeight : y;
        
        ctx.fillStyle = '#0f071f';
        ctx.fillRect(x - 4, capY, width + 8, capHeight);
        
        ctx.strokeStyle = '#ff007f';
        ctx.shadowColor = '#ff007f';
        ctx.lineWidth = 2;
        ctx.strokeRect(x - 4, capY, width + 8, capHeight);
    }
}

// 3. COLLECTIBLE ITEMS
class Collectable {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.type = type; // 'cell', 'shield', 'magnet', 'boost'
        this.radius = type === 'cell' ? 8 : 12;
        
        this.pulse = 0;
        this.pulseSpeed = 0.08;
    }

    update(scrollAmt, player, upgrades) {
        this.pulse += this.pulseSpeed;

        // Magnet attraction check
        if (player.activePowerups.magnet > 0 && this.type === 'cell') {
            const currentMagnetLvl = upgrades.magnet;
            // Compute range radius matching level scales
            const pullRadius = UPGRADES.magnet.baseVal + (currentMagnetLvl * UPGRADES.magnet.scaleVal);
            
            const dx = player.x - this.x;
            const dy = player.y - this.y;
            const dist = Math.hypot(dx, dy);
            
            if (dist < pullRadius) {
                // Accelerate fly towards player center
                this.x += (dx / dist) * 7.5;
                this.y += (dy / dist) * 7.5;
                return; // Override horizontal pipe grid scroll speed
            }
        }

        this.x -= scrollAmt;
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);

        const floatOffset = Math.sin(this.pulse) * 4;
        ctx.translate(0, floatOffset);

        ctx.shadowBlur = 12;

        if (this.type === 'cell') {
            // Energy Cell: Spinning gold rhombus
            ctx.shadowColor = '#ffc800';
            ctx.fillStyle = '#ffc800';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.5;
            
            ctx.beginPath();
            ctx.moveTo(0, -9);
            ctx.lineTo(6, 0);
            ctx.lineTo(0, 9);
            ctx.lineTo(-6, 0);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Bright core glow
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
            ctx.fill();
        } else {
            // Power Up Pill capsules: Rounded color badges
            let col = '#00f3ff';
            let icon = 'fa-shield-halved';
            
            if (this.type === 'magnet') { col = '#ff007f'; icon = 'fa-magnet'; }
            if (this.type === 'boost') { col = '#ffc800'; icon = 'fa-gauge-high'; }

            ctx.shadowColor = col;
            ctx.fillStyle = 'rgba(15, 6, 32, 0.85)';
            ctx.strokeStyle = col;
            ctx.lineWidth = 2.5;

            // Rounded capsule frame
            ctx.beginPath();
            ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Render miniature graphic representation
            ctx.fillStyle = col;
            ctx.font = '10px "Font Awesome 6 Free"';
            ctx.fontWeight = '900';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            
            // Map character font glyphs manually for canvas render support
            let glyph = '\uf3ed'; // shield icon unicode
            if (this.type === 'magnet') glyph = '\uf076'; // magnet unicode
            if (this.type === 'boost') glyph = '\uf624';  // gauge unicode
            
            ctx.fillText(glyph, 0, 0);
        }

        ctx.restore();
    }
}

// 4. EXHAUST & EXPLOSION PARTICLES
class Particle {
    constructor(x, y, color, size, vx, vy) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.size = size;
        this.initialSize = size;
        this.vx = vx;
        this.vy = vy;
        this.alpha = 1.0;
        this.life = 1.0;
        this.decay = Math.random() * 0.05 + 0.02; // Speed of fading
    }

    update(dt) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.life -= this.decay * dt;
        this.alpha = Math.max(0, this.life);
        this.size = this.initialSize * this.alpha;
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.shadowBlur = 8;
        ctx.shadowColor = this.color;
        ctx.fillStyle = this.color;
        
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.restore();
    }
}

// ==========================================================================
// PARALLAX RETROWAVE HORIZON SCENE
// ==========================================================================
class ParallaxBackground {
    constructor(width, height) {
        this.width = width;
        this.height = height;
        
        // Stars array generator
        this.stars = [];
        for (let i = 0; i < 45; i++) {
            this.stars.push({
                x: Math.random() * width,
                y: Math.random() * (height - 180),
                size: Math.random() * 1.5 + 0.5,
                twinkleSpeed: Math.random() * 0.04 + 0.01,
                phase: Math.random() * Math.PI * 2
            });
        }

        // Horizon mountain peaks
        this.mountains = [];
        this.generateMountains();
    }

    generateMountains() {
        const floorY = this.height - 100;
        
        // Generate Layer 1: Distant low peaks
        this.mountains.push(this.createPeakLine(6, floorY, 45, 90));
        
        // Generate Layer 2: Closer larger peaks
        this.mountains.push(this.createPeakLine(4, floorY, 70, 140));
    }

    createPeakLine(pointCount, floorY, minHeight, maxHeight) {
        const points = [];
        const segmentWidth = this.width / (pointCount - 1);
        
        for (let i = 0; i < pointCount; i++) {
            points.push({
                x: i * segmentWidth,
                y: floorY - (Math.random() * (maxHeight - minHeight) + minHeight)
            });
        }
        return points;
    }

    update(scrollOffset) {
        // Star sparkle rotation phases
        for (let star of this.stars) {
            star.phase += star.twinkleSpeed;
        }
        
        // Drift mountain layer offset coordinates slowly
        this.scrollOffset = scrollOffset;
    }

    draw(ctx) {
        const floorY = this.height - 100;
        
        // 1. Deep space backdrop gradient (Dark purple to glowing indigo)
        const skyGrad = ctx.createLinearGradient(0, 0, 0, floorY);
        skyGrad.addColorStop(0, '#04020a');
        skyGrad.addColorStop(0.5, '#0e051c');
        skyGrad.addColorStop(1, '#27083a');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, this.width, floorY);

        // 2. Draw stars with shimmering alphas
        ctx.fillStyle = '#ffffff';
        for (let star of this.stars) {
            const alpha = 0.35 + Math.sin(star.phase) * 0.55;
            ctx.globalAlpha = Math.max(0.1, alpha);
            ctx.beginPath();
            ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1.0; // Reset canvas alpha

        // 3. Synthwave sunset glowing grid sphere (Sun)
        this.drawSunsetSun(ctx, floorY);

        // 4. Parallax Mountain Ridge Profiles
        this.drawMountains(ctx, this.mountains[0], '#18072c', 'rgba(157, 0, 255, 0.15)', floorY);
        this.drawMountains(ctx, this.mountains[1], '#110321', 'rgba(255, 0, 127, 0.15)', floorY);
    }

    drawSunsetSun(ctx, floorY) {
        const sunRadius = 90;
        const sunX = this.width / 2;
        const sunY = floorY - 30;

        ctx.save();
        ctx.shadowBlur = 40;
        ctx.shadowColor = '#ff007f';

        const sunGrad = ctx.createLinearGradient(0, sunY - sunRadius, 0, sunY + sunRadius);
        sunGrad.addColorStop(0, '#ffc800');
        sunGrad.addColorStop(0.5, '#ff007f');
        sunGrad.addColorStop(1, '#27083a');

        ctx.fillStyle = sunGrad;
        ctx.beginPath();
        ctx.arc(sunX, sunY, sunRadius, Math.PI, 0); // Upper half circle
        ctx.closePath();
        ctx.fill();

        ctx.restore();

        // Retro visual horizontal cuts (Sunset blinds)
        ctx.fillStyle = '#27083a';
        for (let cutY = sunY - sunRadius; cutY < sunY; cutY += 12) {
            const ratio = (sunY - cutY) / sunRadius; // Narrower cut sizes towards top
            const cutHeight = 3.5 * (1.2 - ratio);
            
            if (cutY > sunY - sunRadius + 5) {
                ctx.fillRect(sunX - sunRadius - 10, cutY, sunRadius * 2 + 20, cutHeight);
            }
        }
    }

    drawMountains(ctx, points, fillColor, strokeColor, floorY) {
        ctx.save();
        
        ctx.shadowBlur = 10;
        ctx.shadowColor = strokeColor;
        ctx.fillStyle = fillColor;
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 1.5;

        ctx.beginPath();
        ctx.moveTo(0, floorY);
        
        for (let pt of points) {
            ctx.lineTo(pt.x, pt.y);
        }
        
        ctx.lineTo(this.width, floorY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.restore();
    }
}

// ==========================================================================
// BOOTSTRAP INITIALIZATION
// ==========================================================================
window.addEventListener('load', () => {
    // Launch the game engine!
    window.game = new GameEngine();
});
