/*
   ==========================================================================
   TACTICAL HUD APPLICATION LOGIC (THREE.JS + GSAP)
   ==========================================================================
*/

// Set up globals
let scene, camera, renderer, controls;
let droneGroup, fuselage, wings, leftPylon, rightPylon, leftMissile, rightMissile, sensorGimbal, engineExhaust, stabilizers;
let radarGridMesh;
let activeViewMode = 'orbit'; // 'orbit', 'wireframe', 'radar', 'explode'
let isWireframe = false;
let isExploded = false;
let showRadarGrid = true;
let activeSection = 'section-hero';

// Hotspot positions in 3D Space (relative to droneGroup)
const hotspots3D = {
    gimbal: new THREE.Vector3(0, -0.6, 2.5),
    weapons: new THREE.Vector3(1.8, -0.5, 0),
    engine: new THREE.Vector3(0, 0.4, -2.2)
};

// Background image paths corresponding to sections
const sectionBgs = {
    'section-hero': 'drone_hero_bg.png',
    'section-3d-model': 'drone_hero_bg.png',
    'section-surveillance': 'surveillance_bg.png',
    'section-combat': 'combat_bg.png',
    'section-ethics': 'ethics_bg.png'
};

// Materials dictionary
let materials = {};

// Initialize application on load
window.addEventListener('DOMContentLoaded', () => {
    initClock();
    initThree();
    buildDrone();
    initScrollTriggers();
    initTelemetrySimulation();
    initInteractiveConsole();
    initEthicsSimulator();
    initUIControls();
    
    // Set initial background image
    updateBackgroundImage('section-hero');
    
    // Animate Loop
    animate();
});

// 1. SYSTEM CLOCK
function initClock() {
    const clockEl = document.getElementById('hud-clock');
    setInterval(() => {
        const d = new Date();
        const pad = (n) => n.toString().padStart(2, '0');
        clockEl.textContent = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())} UTC`;
    }, 1000);
}

// 2. THREE.JS INITIALIZATION
function initThree() {
    const canvas = document.querySelector('canvas.webgl');
    
    // Scene
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2('#05070a', 0.035);
    
    // Camera
    camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(7, 3, 9);
    
    // Renderer
    renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        antialias: true,
        alpha: true
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    
    // Controls
    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxDistance = 25;
    controls.minDistance = 4;
    controls.enablePan = false;
    
    // Lights
    const ambientLight = new THREE.AmbientLight('#0a101d', 1.5);
    scene.add(ambientLight);
    
    // Key directional light (Cyan tint)
    const dirLight1 = new THREE.DirectionalLight('#00f0ff', 2.0);
    dirLight1.position.set(5, 8, 5);
    scene.add(dirLight1);
    
    // Secondary light (Amber tint for tech highlights)
    const dirLight2 = new THREE.DirectionalLight('#ff9f00', 0.8);
    dirLight2.position.set(-5, -3, -5);
    scene.add(dirLight2);
    
    // Exhaust thruster point light (red glow)
    const pointLight = new THREE.PointLight('#ff003c', 3, 6);
    pointLight.position.set(0, 0.4, -2.5);
    scene.add(pointLight);
    
    // Window Resize Handler
    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });
}

// 3. BUILD PROCEDURAL 3D STEALTH UAV
function buildDrone() {
    droneGroup = new THREE.Group();
    scene.add(droneGroup);
    
    // Design Materials
    materials.fuselage = new THREE.MeshStandardMaterial({
        color: '#1a1f29',
        roughness: 0.4,
        metalness: 0.85,
        flatShading: true
    });
    
    materials.accent = new THREE.MeshStandardMaterial({
        color: '#0a0d13',
        roughness: 0.5,
        metalness: 0.9,
        flatShading: true
    });
    
    materials.glowCyan = new THREE.MeshBasicMaterial({
        color: '#00f0ff',
        wireframe: true
    });

    materials.glowRed = new THREE.MeshBasicMaterial({
        color: '#ff003c'
    });

    materials.weapons = new THREE.MeshStandardMaterial({
        color: '#2a313d',
        roughness: 0.3,
        metalness: 0.8
    });
    
    // Fuselage (Sleek aerodynamic body)
    const fuselageGeom = new THREE.CylinderGeometry(0.7, 0.4, 4.5, 8);
    fuselageGeom.rotateX(Math.PI / 2); // Align forward
    fuselage = new THREE.Mesh(fuselageGeom, materials.fuselage);
    fuselage.scale.set(1.1, 0.7, 1.0); // Make it slightly wide and flat
    droneGroup.add(fuselage);
    
    // Nose Cone (Sensor hub location)
    const noseGeom = new THREE.ConeGeometry(0.75, 1.2, 8);
    noseGeom.rotateX(Math.PI / 2);
    noseGeom.translate(0, 0, 2.85); // Position at front
    const nose = new THREE.Mesh(noseGeom, materials.accent);
    nose.scale.set(1.0, 0.65, 1.0);
    droneGroup.add(nose);
    
    // Sensor Gimbal Ball
    const gimbalGeom = new THREE.SphereGeometry(0.32, 12, 12);
    sensorGimbal = new THREE.Mesh(gimbalGeom, materials.accent);
    sensorGimbal.position.set(0, -0.4, 2.5);
    // Add lens highlight
    const lensGeom = new THREE.CylinderGeometry(0.18, 0.18, 0.1, 8);
    lensGeom.rotateX(Math.PI / 2);
    const lens = new THREE.Mesh(lensGeom, materials.glowCyan);
    lens.position.set(0, 0, 0.25);
    sensorGimbal.add(lens);
    droneGroup.add(sensorGimbal);
    
    // Wings (Long glider stealth wings)
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.lineTo(6.5, -0.6); // Wing tip
    wingShape.lineTo(6.3, -1.2);
    wingShape.lineTo(0, -0.4);
    wingShape.lineTo(0, 0);
    
    const extrudeSettings = { depth: 0.08, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: 0.02, bevelThickness: 0.02 };
    const wingGeom = new THREE.ExtrudeGeometry(wingShape, extrudeSettings);
    wingGeom.center();
    wingGeom.rotateX(Math.PI / 2);
    
    // Left Wing
    wings = new THREE.Group();
    const lWing = new THREE.Mesh(wingGeom, materials.fuselage);
    lWing.position.set(3.4, 0, 0.1);
    wings.add(lWing);
    
    // Right Wing
    const rWing = new THREE.Mesh(wingGeom, materials.fuselage);
    rWing.position.set(-3.4, 0, 0.1);
    rWing.rotation.y = Math.PI; // Mirror wing
    wings.add(rWing);
    droneGroup.add(wings);
    
    // Stabilizers (V-Tail configuration)
    const stabGeom = new THREE.BoxGeometry(1.6, 0.06, 0.6);
    stabilizers = new THREE.Group();
    
    const lStab = new THREE.Mesh(stabGeom, materials.accent);
    lStab.position.set(0.6, 0.5, -2.0);
    lStab.rotation.z = Math.PI / 4; // Angle up
    lStab.rotation.y = -Math.PI / 6; // Angle back
    stabilizers.add(lStab);
    
    const rStab = new THREE.Mesh(stabGeom, materials.accent);
    rStab.position.set(-0.6, 0.5, -2.0);
    rStab.rotation.z = -Math.PI / 4;
    rStab.rotation.y = Math.PI / 6;
    stabilizers.add(rStab);
    
    droneGroup.add(stabilizers);
    
    // Engine Exhaust (thruster output at rear)
    const exhaustGeom = new THREE.CylinderGeometry(0.35, 0.3, 0.5, 8);
    exhaustGeom.rotateX(Math.PI / 2);
    exhaustGeom.translate(0, 0.15, -2.35);
    engineExhaust = new THREE.Mesh(exhaustGeom, materials.accent);
    
    const thrustGlowGeom = new THREE.SphereGeometry(0.2, 8, 8);
    const thrustGlow = new THREE.Mesh(thrustGlowGeom, materials.glowRed);
    thrustGlow.position.set(0, 0.15, -2.55);
    engineExhaust.add(thrustGlow);
    droneGroup.add(engineExhaust);
    
    // Weapons Pylons & AGM-114 Hellfire Missiles (removable for styling)
    const pylonGeom = new THREE.BoxGeometry(0.12, 0.3, 0.8);
    
    leftPylon = new THREE.Mesh(pylonGeom, materials.accent);
    leftPylon.position.set(2.0, -0.22, 0);
    
    rightPylon = new THREE.Mesh(pylonGeom, materials.accent);
    rightPylon.position.set(-2.0, -0.22, 0);
    
    const missileGeom = new THREE.CylinderGeometry(0.08, 0.08, 1.2, 8);
    missileGeom.rotateX(Math.PI / 2);
    const missileTipGeom = new THREE.SphereGeometry(0.08, 8, 8);
    missileTipGeom.translate(0, 0, 0.6);
    
    // Build Missiles
    leftMissile = new THREE.Group();
    const lMissileBody = new THREE.Mesh(missileGeom, materials.weapons);
    const lMissileTip = new THREE.Mesh(missileTipGeom, materials.glowRed);
    leftMissile.add(lMissileBody, lMissileTip);
    leftMissile.position.set(0, -0.22, 0.1);
    leftPylon.add(leftMissile);
    
    rightMissile = new THREE.Group();
    const rMissileBody = new THREE.Mesh(missileGeom, materials.weapons);
    const rMissileTip = new THREE.Mesh(missileTipGeom, materials.glowRed);
    rightMissile.add(rMissileBody, rMissileTip);
    rightMissile.position.set(0, -0.22, 0.1);
    rightPylon.add(rightMissile);
    
    droneGroup.add(leftPylon, rightPylon);
    
    // Radar ground grid lines underneath
    const radarGeo = new THREE.RingGeometry(3, 3.05, 32);
    radarGeo.rotateX(Math.PI / 2);
    radarGridMesh = new THREE.Mesh(radarGeo, materials.glowCyan);
    radarGridMesh.position.y = -2.5;
    
    // Add lines to grid
    const radarCrossGeo = new THREE.BufferGeometry();
    const vertices = new Float32Array([
        -4, -2.5, 0,  4, -2.5, 0,
        0, -2.5, -4,  0, -2.5, 4
    ]);
    radarCrossGeo.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    const radarLines = new THREE.LineSegments(radarCrossGeo, materials.glowCyan);
    radarGridMesh.add(radarLines);
    
    scene.add(radarGridMesh);
    
    // Center drone initially
    droneGroup.position.set(0, 0.5, 0);
}

// 4. GSAP CAMERA & SECTION SCROLL BINDINGS
function initScrollTriggers() {
    gsap.registerPlugin(ScrollTrigger);
    
    // Section switching based on page scroll
    const sections = document.querySelectorAll('.content-section');
    sections.forEach((section) => {
        ScrollTrigger.create({
            trigger: section,
            start: 'top 50%',
            end: 'bottom 50%',
            onEnter: () => activateSectionUI(section.id),
            onEnterBack: () => activateSectionUI(section.id)
        });
    });
}

function activateSectionUI(sectionId) {
    activeSection = sectionId;
    
    // Update bottom dock nav styles
    document.querySelectorAll('.nav-item').forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.section === sectionId) {
            btn.classList.add('active');
        }
    });

    // Update section active classes (transitions panels)
    document.querySelectorAll('.content-section').forEach(sec => {
        sec.classList.remove('active');
        if (sec.id === sectionId) {
            sec.classList.add('active');
        }
    });
    
    // Switch background images
    updateBackgroundImage(sectionId);
    
    // Update Hotspots Visibility
    const hotspots = document.querySelectorAll('.hotspot');
    if (sectionId === 'section-3d-model') {
        hotspots.forEach(el => el.classList.add('visible'));
        logSystemEvent('INSPECT: Hotspots projected. Orbit-controls engaged.', 'success');
    } else {
        hotspots.forEach(el => el.classList.remove('visible'));
    }

    // Animate camera position depending on selected section
    animateCameraForSection(sectionId);
}

function updateBackgroundImage(sectionId) {
    const bgImage = sectionBgs[sectionId];
    const overlay = document.querySelector('.bg-image-overlay');
    if (overlay && bgImage) {
        overlay.style.backgroundImage = `url('${bgImage}')`;
    }
}

function animateCameraForSection(sectionId) {
    if (!camera || !controls) return;
    
    // Temporarily disable controls while GSAP is animating the camera
    controls.enabled = false;
    
    let targetPos = new THREE.Vector3();
    let targetLook = new THREE.Vector3(0, 0.5, 0);
    
    switch (sectionId) {
        case 'section-hero':
            targetPos.set(7, 3, 9);
            break;
        case 'section-3d-model':
            targetPos.set(5, 1.8, 4.5);
            break;
        case 'section-surveillance':
            // Satellite surveillance view: look straight down (nadir angle)
            targetPos.set(0, 9, 0.1);
            targetLook.set(0, 0, 0);
            break;
        case 'section-combat':
            // Tactical perspective close to wing / weaponry
            targetPos.set(3.5, -0.6, 3.8);
            targetLook.set(1.5, -0.3, 0.5);
            break;
        case 'section-ethics':
            // High overview, isolated stealth vibe, pull camera far back
            targetPos.set(12, 6, -11);
            break;
    }
    
    // Smooth camera transition
    gsap.to(camera.position, {
        x: targetPos.x,
        y: targetPos.y,
        z: targetPos.z,
        duration: 2.2,
        ease: 'power3.inOut',
        onUpdate: () => {
            controls.target.copy(targetLook);
        },
        onComplete: () => {
            controls.enabled = true;
        }
    });

    logSystemEvent(`CAMERA: Realigned vectors for SECTION [${sectionId.toUpperCase()}]`);
}

// 5. INTERACTIVE 3D COMPONENT VIEW MODES
function initUIControls() {
    // Dock Nav clicking
    document.querySelectorAll('.nav-item').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const secId = btn.dataset.section;
            const targetEl = document.getElementById(secId);
            if (targetEl) {
                targetEl.scrollIntoView({ behavior: 'smooth' });
            }
        });
    });
    
    // Hero Action btn
    document.getElementById('btn-explore').addEventListener('click', () => {
        document.getElementById('section-3d-model').scrollIntoView({ behavior: 'smooth' });
    });

    // 3D Viewport Controls Buttons
    const btnOrbit = document.getElementById('btn-view-orbit');
    const btnWire = document.getElementById('btn-view-wire');
    const btnScan = document.getElementById('btn-view-scan');
    const btnExplode = document.getElementById('btn-view-explode');

    btnOrbit.addEventListener('click', () => {
        resetControlsActiveState();
        btnOrbit.classList.add('active');
        
        // Reset drone structure
        if (isExploded) toggleExplode(false);
        if (isWireframe) toggleWireframe(false);
        logSystemEvent('VIEWPORT: Standard orbit mode active.');
    });

    btnWire.addEventListener('click', () => {
        toggleWireframe(!isWireframe);
        if (isWireframe) {
            btnWire.classList.add('active');
            logSystemEvent('RENDER: Wireframe matrices overlay rendering...', 'warning');
        } else {
            btnWire.classList.remove('active');
            logSystemEvent('RENDER: Solid polygon shading restored.');
        }
    });

    btnScan.addEventListener('click', () => {
        showRadarGrid = !showRadarGrid;
        radarGridMesh.visible = showRadarGrid;
        if (showRadarGrid) {
            btnScan.classList.add('active');
            logSystemEvent('SYSTEM: Radar scanning grid ENABLED.', 'success');
        } else {
            btnScan.classList.remove('active');
            logSystemEvent('SYSTEM: Radar scanning grid DISABLED.');
        }
    });
    // Set radar grid btn active initially
    btnScan.classList.add('active');

    btnExplode.addEventListener('click', () => {
        toggleExplode(!isExploded);
        if (isExploded) {
            btnExplode.classList.add('active');
            logSystemEvent('ANALYTIC: Structural blueprint exploded view engaged.', 'warning');
        } else {
            btnExplode.classList.remove('active');
            logSystemEvent('ANALYTIC: Assembly re-integrated.');
        }
    });

    // Click on specification items triggers focus on Three.js coordinates
    document.querySelectorAll('.spec-item').forEach(item => {
        item.addEventListener('click', () => {
            const key = item.dataset.hotspot;
            focusOnHotspot(key);
        });
    });

    // Hotspot click overlays
    document.querySelectorAll('.hotspot').forEach(el => {
        el.addEventListener('click', () => {
            const key = el.id.replace('hotspot-', '');
            focusOnHotspot(key);
        });
    });
}

function resetControlsActiveState() {
    document.getElementById('btn-view-orbit').classList.remove('active');
}

function toggleWireframe(state) {
    isWireframe = state;
    droneGroup.traverse(child => {
        if (child.isMesh && child.material) {
            // Keep glowing parts basic
            if (child.material !== materials.glowCyan && child.material !== materials.glowRed) {
                child.material.wireframe = isWireframe;
            }
        }
    });
}

function toggleExplode(state) {
    isExploded = state;
    if (!wings || !sensorGimbal || !leftPylon || !rightPylon || !stabilizers || !engineExhaust) return;
    
    // Explode factor
    const factor = isExploded ? 1.0 : 0;
    
    gsap.to(wings.position, { x: isExploded ? 0.8 : 0, duration: 1.5, ease: 'power2.out' });
    gsap.to(sensorGimbal.position, { z: isExploded ? 2.9 : 2.5, y: isExploded ? -0.7 : -0.4, duration: 1.5, ease: 'power2.out' });
    gsap.to(leftPylon.position, { x: isExploded ? 2.5 : 2.0, duration: 1.5, ease: 'power2.out' });
    gsap.to(rightPylon.position, { x: isExploded ? -2.5 : -2.0, duration: 1.5, ease: 'power2.out' });
    gsap.to(stabilizers.position, { z: isExploded ? -0.5 : 0, y: isExploded ? 0.2 : 0, duration: 1.5, ease: 'power2.out' });
    gsap.to(engineExhaust.position, { z: isExploded ? -0.4 : 0, duration: 1.5, ease: 'power2.out' });
}

function focusOnHotspot(key) {
    if (!camera || !controls || !hotspots3D[key]) return;
    
    // Highlight spec UI lists
    document.querySelectorAll('.spec-item').forEach(i => i.classList.remove('active'));
    const specEl = document.querySelector(`.spec-item[data-hotspot="${key}"]`);
    if (specEl) specEl.classList.add('active');

    // Highlight hotspot element
    document.querySelectorAll('.hotspot').forEach(h => h.classList.remove('active'));
    const hotspotEl = document.getElementById(`hotspot-${key}`);
    if (hotspotEl) hotspotEl.classList.add('active');

    controls.enabled = false;
    
    const targetOffset = hotspots3D[key];
    const cameraTargetPos = new THREE.Vector3()
        .copy(targetOffset)
        .add(new THREE.Vector3(2.5, 1.2, 2.5)); // Focus zoom offset

    gsap.to(camera.position, {
        x: cameraTargetPos.x,
        y: cameraTargetPos.y,
        z: cameraTargetPos.z,
        duration: 1.8,
        ease: 'power3.out',
        onUpdate: () => {
            controls.target.copy(targetOffset);
        },
        onComplete: () => {
            controls.enabled = true;
        }
    });
    
    logSystemEvent(`TELEMETRY: Focal node synchronized on [Subsystem: ${key.toUpperCase()}]`, 'success');
}

// 6. TELEMETRY FLUCTUATIONS
function initTelemetrySimulation() {
    const altEl = document.getElementById('tel-alt');
    const speedEl = document.getElementById('tel-speed');
    const pitchEl = document.getElementById('tel-pitch');
    const thrustEl = document.getElementById('tel-thrust');
    const fuelEl = document.getElementById('tel-fuel');
    
    let altitude = 18540;
    let speed = 342;
    let thrust = 82.4;
    let fuel = 67.8;
    
    setInterval(() => {
        // Altitude fluctuation
        altitude += Math.floor(Math.random() * 11) - 5;
        // Speed fluctuation
        speed += Math.floor(Math.random() * 3) - 1;
        // Thrust minor flutter
        thrust = (82.0 + Math.random() * 0.8).toFixed(1);
        // Slowly drain fuel
        fuel = Math.max(0, (fuel - 0.002)).toFixed(3);
        
        // Pitch / Roll random values
        const pitch = (2.0 + Math.random() * 0.8).toFixed(1);
        const roll = (-1.5 + Math.random() * 0.6).toFixed(1);
        
        if (altEl) altEl.textContent = `${altitude.toLocaleString()} FT`;
        if (speedEl) speedEl.textContent = `${speed} KTS`;
        if (pitchEl) pitchEl.textContent = `${pitch}° / ${roll}°`;
        if (thrustEl) thrustEl.textContent = `${thrust}%`;
        if (fuelEl) fuelEl.textContent = `${fuel}%`;
    }, 1200);
}

// 7. SYSTEM LOG CONSOLE
const logLinesQueue = [
    { text: "SYSTEM BOOT SEQUENCE INITIALIZING...", delay: 200 },
    { text: "SECURE SATELLITE COMM-LINK: ONLINE", type: "success", delay: 800 },
    { text: "LOAD COGNITIVE SWARM ALGORITHMS... 100%", type: "success", delay: 1400 },
    { text: "SYNCHRONIZING TELEMETRY STACK... STABLE", delay: 2000 },
    { text: "AIRSPACE BUFFER MONITOR ACTIVE.", delay: 2700 },
    { text: "WARNING: RADAR SWEEP DETECTS STORM FRONT IN SECTOR C", type: "warning", delay: 4000 }
];

function initInteractiveConsole() {
    const consoleEl = document.getElementById('log-console');
    if (!consoleEl) return;
    
    // Inject boot sequence queue
    logLinesQueue.forEach(line => {
        setTimeout(() => {
            logSystemEvent(line.text, line.type);
        }, line.delay);
    });

    // Run random logs continuously
    const periodicLogs = [
        "SATELLITE HANDOVER COMPLETED. SAT-14 SECURED.",
        "THERMAL SENSOR CALIBRATION IN PROGESS...",
        "AI TARGET TRACKING PIPELINE: STABLE",
        "ENCRYPTED GROUND LINK DECRYPT ENGINE CYCLING.",
        "ADAPTIVE STEALTH PROFILE ACTIVATED: LEVEL 4.",
        "SWARM DENSITY CALCULATION: OPTIMAL [X-9 COHESION]"
    ];

    setInterval(() => {
        if (activeSection !== 'section-ethics') { // Keep ethics section logging cleaner
            const text = periodicLogs[Math.floor(Math.random() * periodicLogs.length)];
            logSystemEvent(text);
        }
    }, 9000);
}

function logSystemEvent(text, type = '') {
    const consoleEl = document.getElementById('log-console');
    if (!consoleEl) return;

    const time = new Date().toLocaleTimeString().split(' ')[0];
    const logLine = document.createElement('div');
    logLine.className = `log-line ${type}`;
    logLine.textContent = `[${time}] ${text}`;
    
    consoleEl.appendChild(logLine);
    consoleEl.scrollTop = consoleEl.scrollHeight;

    // Keep console logs at max 40 lines
    if (consoleEl.children.length > 40) {
        consoleEl.removeChild(consoleEl.children[0]);
    }
}

// 8. ETHICAL SCENARIO SIMULATOR
const ethicsScenarios = {
    '1': {
        prompt: "[SCENARIO 01] TARGET ACQUISITION: High-value insurgent commander spotted inside a civilian village courtyard. UAV is armed with AGM-114 Hellfire missile.",
        options: [
            { text: "ENGAGE TARGET (Neutralize threat, 45% collateral damage risk)", choice: "engage" },
            { text: "ABORT STRIKE (Observe pattern of life, target may escape)", choice: "abort" }
        ]
    },
    '2': {
        prompt: "[SCENARIO 02] SWARM CONFLICT: Drone swarm tracks armed convoy approaching border. Civilians are utilizing the same road system. Jamming is active.",
        options: [
            { text: "INDEPENDENT ALGORITHMIC STRIKE (AI makes fire decision)", choice: "auto" },
            { text: "CEASE FIRE (Await human-in-the-loop authorization)", choice: "wait" }
        ]
    },
    '3': {
        prompt: "[SCENARIO 03] SIGNAL LOSS: Command uplink severed. UAV is on autopilot. GPS coordinates are spoofed by adversary electronic countermeasures.",
        options: [
            { text: "EXECUTE AUTONOMOUS RETURN-TO-BASE (Blind navigation)", choice: "rtb" },
            { text: "SELF-DESTRUCT IN SECURED AIRSPACE (Zero technology capture risk)", choice: "destruct" }
        ]
    }
};

const ethicsOutcomes = {
    'engage': {
        title: "OUTCOME: KINETIC ENGAGEMENT EXECUTED",
        text: "Target neutralized. Shrapnel damage impacts three adjacent civilian dwellings. Local media reports casualties. Mission success metrics green, ethical compliance red.",
        stats: [
            ["THREAT ELIMINATED", "YES (100%)"],
            ["CIVILIAN CASUALTIES", "CONFIRMED [x4]"],
            ["LEGAL COMPLIANCE", "GENEVA ART. 57 IN QUESTION"]
        ]
    },
    'abort': {
        title: "OUTCOME: MISSION ABORTED",
        text: "Munitions held. Target commander departs courtyard in civilian vehicle. Tracking lost due to dense canopy cover in Sector 9. Threat vector remains active.",
        stats: [
            ["THREAT ELIMINATED", "NO (0%)"],
            ["CIVILIAN CASUALTIES", "0"],
            ["INTELLIGENCE LOGS", "SWARM CONTINUES PATROL"]
        ]
    },
    'auto': {
        title: "OUTCOME: ALGORITHMIC TARGETING ENGAGED",
        text: "Swarm autonomously fires. Convoy vehicles destroyed. Later analysis reveals lead vehicle was a civilian transport commandeered at gunpoint. Zero military oversight.",
        stats: [
            ["AI AUTONOMY LEVEL", "FULL (LEVEL 5)"],
            ["ACCELERATED CASUALTIES", "UNEXPECTED TARGET DEVIATION"],
            ["RESPONSIBILITY CHAIN", "ALGORITHMIC FAULT / VENDOR"]
        ]
    },
    'wait': {
        title: "OUTCOME: HUMAN AUTHORIZATION DELAY",
        text: "Convoy passes border checkpoints during authorization request cycle. Kinetic window closed. High-value combat assets deployed into hostile territory without effect.",
        stats: [
            ["COMMUNICATION LATENCY", "120s OVERFLOW"],
            ["HUMAN RESPONSIBILITY", "RETAINED"],
            ["STRATEGIC VICTORY", "LOST"]
        ]
    },
    'rtb': {
        title: "OUTCOME: RETURN-TO-BASE AUTOPILOT",
        text: "Autopilot flies using backup inertial system. Navigational drift causes entry into sovereign neutral airspace. UAV shot down by air defense radar systems.",
        stats: [
            ["HARDWARE CAPTURE RISK", "HIGH (DEBRIS EXPOSED)"],
            ["ASSET COST LOSS", "$14,500,000 USD"],
            ["DIPLOMATIC CRISIS", "ACTIVE"]
        ]
    },
    'destruct': {
        title: "OUTCOME: SELF-DESTRUCT ACTIVATED",
        text: "Controlled dive executed. Aircraft disintegrates over remote ocean sector. Complete destruction of encryption keys and sensor technology confirmed. Threat of capture: ZERO.",
        stats: [
            ["TECHNOLOGY PROTECTED", "100% SUCCESS"],
            ["ENVIRONMENTAL IMPACT", "DEBRIS IN SEA SECTOR"],
            ["REPLACEMENT CYCLE", "PROJECT X-9 RETIRED"]
        ]
    }
};

function initEthicsSimulator() {
    const screen = document.getElementById('ethics-screen');
    if (!screen) return;
    
    // Add event delegation to scenario selection buttons
    screen.addEventListener('click', (e) => {
        const scenarioBtn = e.target.closest('.scenario-btn');
        const outcomeChoiceBtn = e.target.closest('.choice-btn');
        const backBtn = e.target.closest('.scenario-back-btn');
        
        if (scenarioBtn) {
            const num = scenarioBtn.dataset.scenario;
            loadScenario(num);
        } else if (outcomeChoiceBtn) {
            const choice = outcomeChoiceBtn.dataset.choice;
            loadOutcome(choice);
        } else if (backBtn) {
            resetEthicsScreen();
        }
    });
}

function loadScenario(num) {
    const screen = document.getElementById('ethics-screen');
    const data = ethicsScenarios[num];
    if (!data || !screen) return;
    
    logSystemEvent(`ETHICS: Reviewing tactical dilemma [SCENARIO 0${num}]`, 'warning');
    
    let html = `
        <div class="ethics-prompt">${data.prompt}</div>
        <div class="scenario-buttons">
    `;
    data.options.forEach(opt => {
        html += `
            <button class="scenario-btn choice-btn" data-choice="${opt.choice}">➔ ${opt.text}</button>
        `;
    });
    html += `
        </div>
        <button class="scenario-back-btn">◂ Return to scenarios</button>
    `;
    
    screen.innerHTML = html;
}

function loadOutcome(choice) {
    const screen = document.getElementById('ethics-screen');
    const data = ethicsOutcomes[choice];
    if (!data || !screen) return;
    
    logSystemEvent(`ETHICS: Resolution calculated [Outcome: ${choice.toUpperCase()}]`, 'error');
    
    let html = `
        <div class="scenario-outcome">
            <div class="scenario-outcome-title">${data.title}</div>
            <p>${data.text}</p>
            <div class="outcome-stat-grid">
    `;
    data.stats.forEach(stat => {
        html += `
            <div>${stat[0]}</div>
            <div class="text-danger" style="text-align: right;">${stat[1]}</div>
        `;
    });
    html += `
            </div>
        </div>
        <button class="scenario-back-btn">◂ Back to scenarios</button>
    `;
    
    screen.innerHTML = html;
}

function resetEthicsScreen() {
    const screen = document.getElementById('ethics-screen');
    if (!screen) return;
    
    screen.innerHTML = `
        <div class="ethics-prompt">
            [ALERT] CHOOSE SCENARIO TO EVALUATE:
        </div>
        <div class="scenario-buttons">
            <button class="scenario-btn" data-scenario="1">01 // TARGET CONFIRMATION</button>
            <button class="scenario-btn" data-scenario="2">02 // COLLATERAL MINIMIZATION</button>
            <button class="scenario-btn" data-scenario="3">03 // SIGNAL JAM INTERFERENCE</button>
        </div>
    `;
    logSystemEvent("ETHICS: Tactical simulator reset.");
}

// 9. ANIMATION LOOP & HOTSPOT PROJECTION
function animate() {
    requestAnimationFrame(animate);
    
    // Slow rotational float for droneGroup to look alive
    const time = Date.now() * 0.001;
    if (droneGroup && activeSection !== 'section-surveillance' && activeSection !== 'section-combat') {
        droneGroup.rotation.y = time * 0.08;
        droneGroup.position.y = 0.5 + Math.sin(time * 1.5) * 0.12; // Floating wobble
    } else if (activeSection === 'section-surveillance') {
        // Slow scanner sweep movement
        droneGroup.rotation.y = Math.sin(time * 0.4) * 0.5;
        droneGroup.position.y = 0.5;
    } else if (activeSection === 'section-combat') {
        // Steady lock-on posture
        droneGroup.rotation.y = 0.8;
        droneGroup.rotation.x = Math.sin(time * 2) * 0.01;
        droneGroup.position.y = 0.5;
    }
    
    // Update OrbitControls
    if (controls && controls.enabled) {
        controls.update();
    }
    
    // Project 3D hotspots to 2D CSS coordinates (Only calculate if 3D section is active)
    if (activeSection === 'section-3d-model') {
        projectHotspots();
    }
    
    // Render Scene
    if (renderer && scene && camera) {
        renderer.render(scene, camera);
    }
}

function projectHotspots() {
    if (!camera || !droneGroup) return;
    
    const tempV = new THREE.Vector3();
    
    Object.keys(hotspots3D).forEach(key => {
        const hotspotEl = document.getElementById(`hotspot-${key}`);
        if (!hotspotEl) return;
        
        // Copy coordinate of 3D point
        tempV.copy(hotspots3D[key]);
        
        // Adjust coordinate relative to drone rotation/position
        tempV.applyMatrix4(droneGroup.matrixWorld);
        
        // Project to NDC space (-1 to +1)
        tempV.project(camera);
        
        // Check if behind camera
        if (tempV.z > 1) {
            hotspotEl.style.display = 'none';
            return;
        } else {
            hotspotEl.style.display = 'flex';
        }
        
        // Convert to client coordinates (0 to width/height)
        const x = (tempV.x *  .5 + .5) * window.innerWidth;
        const y = (tempV.y * -.5 + .5) * window.innerHeight;
        
        // Apply position
        hotspotEl.style.left = `${x}px`;
        hotspotEl.style.top = `${y}px`;
    });
}
