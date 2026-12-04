// ========================================
// Portfolio JavaScript — calm, cinematic motion
// ========================================

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.addEventListener('DOMContentLoaded', () => {
    initFooterYear();
    initExperienceDuration();
    initHeroReveal();
    initGalaxy();
    initHeroScroll();
    initRoleRotator();
    initNavigation();
    initNavStars();
    initCursorSparkles();
    initMobileMenu();
    initScrollAnimations();
    initTimeline();
    initProjectFilters();
    initSmoothScroll();
    initStatsCounter();
});

// ========================================
// Dynamic Footer Year
// ========================================
function initFooterYear() {
    const el = document.getElementById('footerYear');
    if (el) el.textContent = new Date().getFullYear();
}

// ========================================
// Dynamic Experience Duration
// ========================================
function initExperienceDuration() {
    const experienceStat = document.querySelector('[data-experience-start]');
    const experienceText = document.querySelector('[data-experience-text]');
    if (!experienceStat) return;

    const startDate = new Date(`${experienceStat.dataset.experienceStart}T00:00:00`);
    const now = new Date();
    let months =
        (now.getFullYear() - startDate.getFullYear()) * 12 +
        (now.getMonth() - startDate.getMonth());
    if (now.getDate() < startDate.getDate()) months -= 1;
    months = Math.max(0, months);

    const experienceValue = `${(Math.floor((months / 12) * 10) / 10).toFixed(1)}+`;
    experienceStat.textContent = experienceValue;
    if (experienceText) experienceText.textContent = `${experienceValue} years`;
}

// ========================================
// Starfield Background
// Slow drifting dots at different depths with a faint twinkle.
// ========================================
function initStarfield() {
    const canvas = document.getElementById('starfield');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let width, height, stars = [];

    function resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        canvas.style.width = width + 'px';
        canvas.style.height = height + 'px';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const count = Math.round(Math.min(280, (width * height) / 5500));
        stars = Array.from({ length: count }, () => ({
            x: Math.random() * width,
            y: Math.random() * height,
            z: Math.random() * 0.8 + 0.2,          // depth: 0.2 (far) – 1 (near)
            r: Math.random() * 1.1 + 0.25,
            twinkle: Math.random() * Math.PI * 2,
            twinkleSpeed: 0.004 + Math.random() * 0.018
        }));
        if (prefersReducedMotion) draw();
    }

    function draw() {
        ctx.clearRect(0, 0, width, height);
        const scroll = window.scrollY;

        for (const s of stars) {
            if (!prefersReducedMotion) {
                s.y -= 0.05 * s.z;                 // gentle upward drift
                s.twinkle += s.twinkleSpeed;
                if (s.y < -2) { s.y = height + 2; s.x = Math.random() * width; }
            }
            // Parallax: nearer stars move a little more with scroll
            const y = (((s.y - scroll * 0.06 * s.z) % height) + height) % height;
            const alpha = (0.18 + 0.6 * s.z) * (0.65 + 0.35 * Math.sin(s.twinkle));

            ctx.globalAlpha = alpha;
            ctx.fillStyle = s.z > 0.93 ? '#fdba74' : '#ffffff';  // a few warm stars
            ctx.beginPath();
            ctx.arc(s.x, y, s.r * s.z + 0.15, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
    }

    function loop() {
        draw();
        requestAnimationFrame(loop);
    }

    resize();
    window.addEventListener('resize', resize);
    if (prefersReducedMotion) draw();
    else loop();
}

// ========================================
// Star Name + Galaxy
// The name is drawn out of stars. On load the stars gather from a spiral
// galaxy into the name; scrolling spreads them back into the galaxy.
// Stars near the cursor (or a finger) are pushed aside and drift back.
// ========================================
function initGalaxy() {
    const canvas = document.getElementById('starfield');
    const nameEl = document.querySelector('.name-highlight');
    if (!canvas || !canvas.getContext) return;
    if (prefersReducedMotion || !nameEl) { initStarfield(); return; }

    const ctx = canvas.getContext('2d');
    const root = document.documentElement;
    const isTouch = window.matchMedia('(pointer: coarse)').matches;
    // Fewer stars on low-powered devices so the animation stays smooth
    const lowPower = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 3;
    const MAX_STARS = lowPower ? 1300 : (isTouch ? 2200 : 4200);
    const K = 0.045, DAMP = 0.86;                 // spring strength / damping
    const REPEL_R = isTouch ? 80 : 90, REPEL_F = 1.0;

    const WARM = ['#ffffff', '#fff3e8', '#fde0c5', '#f9c28f', '#f7a868', '#f59e5b'];
    const COOL = ['#eaf2ff', '#cfe3ff', '#a9cdff'];

    // Pre-rendered glow sprites, one per colour (much faster than shadowBlur)
    const sprites = {};
    function rgba(hex, a) {
        const n = parseInt(hex.slice(1), 16);
        return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
    }
    function sprite(color) {
        if (sprites[color]) return sprites[color];
        const s = document.createElement('canvas');
        s.width = s.height = 64;
        const g = s.getContext('2d');
        const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        gr.addColorStop(0, 'rgba(255,255,255,1)');
        gr.addColorStop(0.16, rgba(color, 1));
        gr.addColorStop(0.42, rgba(color, 0.22));
        gr.addColorStop(1, rgba(color, 0));
        g.fillStyle = gr;
        g.fillRect(0, 0, 64, 64);
        return (sprites[color] = s);
    }

    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    const easeOutCubic = t => 1 - Math.pow(1 - t, 3);
    const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

    let W = 0, H = 0, galaxyR = 0;
    let stars = [], field = [];
    const mouse = { x: -9999, y: -9999, active: false };
    const parallax = { x: 0, y: 0 };
    let start = 0, running = false;
    // 3D name: centre/size of the star letters and the drag rotation
    let nameFont = 80, nameCX = 0, nameCY = 0, nameW = 0, nameH = 0;
    const PERSP = 700;
    const rot = { x: 0, y: 0, vx: 0, vy: 0, dragging: false, px: 0, py: 0 };

    // Hide the DOM name (it stays in the page for screen readers / SEO).
    root.classList.add('stars-on');

    // Stop the word-reveal animation on the name so its layout is stable to measure.
    nameEl.querySelectorAll('.reveal-word').forEach(w => {
        w.style.transition = 'none';
        w.classList.add('in');
    });

    // Sample the glyph shapes of each word into star positions (document coords).
    function sampleName() {
        const hero = document.querySelector('.hero-content');
        const prevT = hero ? hero.style.transform : '';
        if (hero) hero.style.transform = '';

        const words = [...nameEl.querySelectorAll('.reveal-word')];
        const targets = words.length ? words : [nameEl];
        const cs = getComputedStyle(targets[0]);
        const fontSize = parseFloat(cs.fontSize);
        nameFont = fontSize;
        const font = `${cs.fontWeight} ${fontSize}px ${cs.fontFamily}`;
        const nameRect = nameEl.getBoundingClientRect();
        let step = clamp(fontSize / 34, 1.6, 3.2);

        const off = document.createElement('canvas');
        const o = off.getContext('2d', { willReadFrequently: true });
        const pts = [];

        targets.forEach(el => {
            const r = el.getBoundingClientRect();
            const text = el.textContent.trim();
            if (!text || !r.width) return;
            const pad = Math.ceil(fontSize * 0.3);
            off.width = Math.ceil(r.width + pad * 2);
            off.height = Math.ceil(r.height + pad * 2);
            o.clearRect(0, 0, off.width, off.height);
            o.font = font;
            if ('letterSpacing' in o) o.letterSpacing = cs.letterSpacing;
            o.textBaseline = 'alphabetic';
            o.fillStyle = '#fff';
            const m = o.measureText(text);
            const asc = m.fontBoundingBoxAscent || fontSize * 0.97;
            const desc = m.fontBoundingBoxDescent || fontSize * 0.24;
            const baseline = pad + (r.height - (asc + desc)) / 2 + asc;
            const sx = m.width > 0 ? r.width / m.width : 1;
            o.save();
            o.translate(pad, 0);
            o.scale(sx, 1);
            o.fillText(text, 0, baseline);
            o.restore();

            const data = o.getImageData(0, 0, off.width, off.height).data;
            for (let y = 0; y < off.height; y += step) {
                for (let x = 0; x < off.width; x += step) {
                    const xi = Math.min(off.width - 1, Math.floor(x + Math.random() * step * 0.35));
                    const yi = Math.min(off.height - 1, Math.floor(y + Math.random() * step * 0.35));
                    if (data[(yi * off.width + xi) * 4 + 3] > 140) {
                        const docX = r.left - pad + xi;
                        pts.push({
                            x: docX,
                            y: r.top - pad + yi + window.scrollY,
                            f: clamp((docX - nameRect.left) / (nameRect.width || 1), 0, 1)
                        });
                    }
                }
            }
        });

        if (hero) hero.style.transform = prevT;

        // Thin out evenly if there are too many stars
        if (pts.length > MAX_STARS) {
            for (let i = pts.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [pts[i], pts[j]] = [pts[j], pts[i]];
            }
            pts.length = MAX_STARS;
        }
        return pts;
    }

    // A spot in a loose, faint dust cloud (no arms, no core)
    function galaxySpot() {
        return {
            r: 0.3 + Math.sqrt(Math.random()) * 0.7,
            a: Math.random() * Math.PI * 2,
            j: (Math.random() - 0.5) * 0.08
        };
    }

    function galaxyXY(s, time) {
        const a = s.ga + time * 0.00003 * (1.3 - s.gr * 0.5);
        const rad = (s.gr + s.gj) * galaxyR;
        return {
            x: W / 2 + parallax.x + Math.cos(a) * rad,
            y: H / 2 + parallax.y + Math.sin(a) * rad * 0.78
        };
    }

    // A spot in the left or right band, denser toward the very edge
    function sideX() {
        const band = W < 700 ? 0.2 : 0.27;
        const off = Math.pow(Math.random(), 1.5) * W * band;
        return Math.random() < 0.5 ? off : W - off;
    }

    function build() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        W = window.innerWidth;
        H = window.innerHeight;
        canvas.width = W * dpr;
        canvas.height = H * dpr;
        canvas.style.width = W + 'px';
        canvas.style.height = H + 'px';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        galaxyR = 0.42 * Math.max(W, H);

        const pts = sampleName();
        if (pts.length < 40) {                       // couldn't draw the name: fall back
            root.classList.remove('stars-on');
            return false;
        }

        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const p of pts) {
            if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
            if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y;
        }
        nameCX = (minX + maxX) / 2; nameCY = (minY + maxY) / 2;
        nameW = maxX - minX; nameH = maxY - minY;
        const depthZ = nameFont * 0.3;           // thickness of the 3D letters

        const time = start ? performance.now() - start : 0;
        stars = pts.map(p => {
            const g = galaxySpot();
            const bright = Math.random() < 0.04;
            const color = Math.random() < 0.25
                ? COOL[Math.floor(Math.random() * COOL.length)]
                : WARM[Math.min(5, Math.floor(clamp(p.f + (Math.random() - 0.5) * 0.15, 0, 0.999) * 6))];
            const s = {
                hx: p.x, hy: p.y,
                lx: p.x - nameCX, ly: p.y - nameCY, lz: (Math.random() - 0.5) * depthZ,
                gr: g.r, ga: g.a, gj: g.j,
                vx: 0, vy: 0,
                size: bright ? 1.6 + Math.random() * 0.8 : 0.8 + Math.random() * 0.7,
                bright, color,
                tw: Math.random() * Math.PI * 2,
                ts: 0.01 + Math.random() * 0.03,
                sx: sideX(), sy: Math.random() * H, sp: Math.random() * Math.PI * 2,
                keep: Math.random() < 0.5         // only half settle at the edges
            };
            const gp = galaxyXY(s, time);
            s.x = gp.x; s.y = gp.y;                  // start in the galaxy
            return s;
        });

        const count = Math.round(Math.min(420, (W * H) / 3800));
        field = Array.from({ length: count }, () => ({
            x: Math.random() * W, y: Math.random() * H,
            z: Math.random() * 0.8 + 0.2, r: Math.random() * 0.9 + 0.2,
            tw: Math.random() * Math.PI * 2, ts: 0.004 + Math.random() * 0.015
        }));
        return true;
    }

    function frame(now) {
        const time = now - start;
        const intro = 1 - easeInOut(clamp((time - 200) / 2200, 0, 1));
        const scrolled = clamp(window.scrollY / (H * 0.9), 0, 1);
        const introE = easeInOut(intro);      // galaxy -> name on load
        const scrollE = easeInOut(scrolled);  // name -> side bands on scroll

        // Whole galaxy leans slightly toward the cursor
        const px = mouse.active ? (mouse.x - W / 2) * 0.015 : 0;
        const py = mouse.active ? (mouse.y - H / 2) * 0.015 : 0;
        parallax.x += (px - parallax.x) * 0.05;
        parallax.y += (py - parallax.y) * 0.05;

        ctx.globalCompositeOperation = 'source-over';
        ctx.clearRect(0, 0, W, H);

        // Distant background stars
        const scroll = window.scrollY;
        ctx.fillStyle = '#ffffff';
        for (const s of field) {
            s.y -= 0.05 * s.z;
            s.tw += s.ts;
            if (s.y < -2) { s.y = H + 2; s.x = Math.random() * W; }
            const y = (((s.y - scroll * 0.06 * s.z) % H) + H) % H;
            // Once scrolled, keep the middle clear so content sits on dark space
            const edge = clamp((Math.abs(s.x - W / 2) / (W / 2) - 0.3) / 0.35, 0, 1);
            ctx.globalAlpha = (0.16 + 0.46 * s.z) * (0.65 + 0.35 * Math.sin(s.tw)) * (1 - scrollE * (1 - edge) * 0.65);
            ctx.beginPath();
            ctx.arc(s.x, y, s.r * s.z + 0.15, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.globalCompositeOperation = 'lighter';

        const dim = 1 - 0.5 * introE - 0.35 * scrollE;
        const R2 = REPEL_R * REPEL_R;

        // 3D rotation: inertia after a drag, then ease back to a gentle sway
        const nameMode = (1 - introE) * (1 - scrollE);
        if (!rot.dragging) {
            rot.y += rot.vy; rot.x += rot.vx;
            rot.vy *= 0.94; rot.vx *= 0.94;
            rot.y = Math.atan2(Math.sin(rot.y), Math.cos(rot.y));
            const idleY = Math.sin(time * 0.0006) * 0.06;
            const idleX = Math.sin(time * 0.00045) * 0.03;
            rot.y += (idleY - rot.y) * 0.025;
            rot.x += (idleX - rot.x) * 0.025;
        }
        const cRY = Math.cos(rot.y), sRY = Math.sin(rot.y);
        const cRX = Math.cos(rot.x), sRX = Math.sin(rot.x);
        const Keff = K + 0.1 * nameMode;          // snappier while the name is formed

        for (const s of stars) {
            const gp = galaxyXY(s, time);
            // Rotate the star around the name's centre, then project with perspective
            const x1 = s.lx * cRY + s.lz * sRY;
            const z1 = -s.lx * sRY + s.lz * cRY;
            const y2 = s.ly * cRX - z1 * sRX;
            const z2 = s.ly * sRX + z1 * cRX;
            // Letter thickness only shows while rotated, so the name stays crisp facing front
            const zEff = z2 - s.lz * cRY * cRX;
            const pf = PERSP / Math.max(PERSP + zEff, 100);
            const hx = nameCX + x1 * pf, hy = nameCY - scroll + y2 * pf;
            // Name position, or galaxy during the intro
            const bx = hx + (gp.x - hx) * introE;
            const by = hy + (gp.y - hy) * introE;
            // Side-band position: left or right edge, gently bobbing
            const sx = s.sx + parallax.x * 0.6;
            const sy = s.sy + parallax.y * 0.6 + Math.sin(time * 0.0003 + s.sp) * 6;
            const tx = bx + (sx - bx) * scrollE;
            const ty = by + (sy - by) * scrollE;

            s.vx += (tx - s.x) * Keff;
            s.vy += (ty - s.y) * Keff;

            if (mouse.active && !rot.dragging) {
                const dx = s.x - mouse.x, dy = s.y - mouse.y;
                const d2 = dx * dx + dy * dy;
                if (d2 < R2) {
                    const d = Math.sqrt(d2) || 1;
                    const f = 1 - d / REPEL_R;
                    const force = f * f * REPEL_F * (Keff / K);
                    s.vx += (dx / d) * force;
                    s.vy += (dy / d) * force;
                }
            }

            s.vx *= DAMP; s.vy *= DAMP;
            s.x += s.vx; s.y += s.vy;
            if (s.y < -30 || s.y > H + 30 || s.x < -30 || s.x > W + 30) continue;

            s.tw += s.ts;
            const twinkle = (0.82 + 0.06 * nameMode) + (0.18 - 0.08 * nameMode) * Math.sin(s.tw);
            const fade = s.keep ? 1 : 1 - scrollE;
            if (fade < 0.02) continue;
            const shade = clamp(0.5 - z2 / (nameFont * 1.2), 0, 1);   // 1 = front, 0 = back
            const depthA = 1 - nameMode * 0.2 * (1 - shade);
            ctx.globalAlpha = (s.bright ? 0.9 + 0.1 * nameMode : 0.75 + 0.25 * nameMode) * twinkle * dim * fade * depthA;
            const glow = s.bright ? 5 - 2 * scrollE : 3.4 + 0.3 * nameMode;
            const d = s.size * (1 + 0.5 * introE) * (1 - 0.3 * scrollE) * glow * (1 + nameMode * (pf - 1));
            ctx.drawImage(sprite(s.color), s.x - d / 2, s.y - d / 2, d, d);
        }

        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        requestAnimationFrame(frame);
    }

    // Cursor / touch
    window.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.active = true; }, { passive: true });
    document.addEventListener('mouseleave', () => { mouse.active = false; });
    window.addEventListener('touchstart', e => { const t = e.touches[0]; mouse.x = t.clientX; mouse.y = t.clientY; mouse.active = true; }, { passive: true });
    window.addEventListener('touchmove', e => { const t = e.touches[0]; mouse.x = t.clientX; mouse.y = t.clientY; }, { passive: true });
    window.addEventListener('touchend', () => { mouse.active = false; }, { passive: true });

    // Drag the name to spin it in 3D (sideways swipe on touch screens)
    function overName(x, y) {
        const cy = nameCY - window.scrollY;
        return Math.abs(x - nameCX) < nameW / 2 + 40 && Math.abs(y - cy) < nameH / 2 + 40;
    }
    const nameVisible = () => running && window.scrollY < H * 0.3;
    window.addEventListener('pointerdown', e => {
        if (!nameVisible() || !overName(e.clientX, e.clientY)) return;
        rot.dragging = true;
        rot.px = e.clientX; rot.py = e.clientY;
        rot.vx = rot.vy = 0;
        root.classList.add('dragging-name');
        if (e.pointerType === 'mouse') e.preventDefault();
    });
    window.addEventListener('pointermove', e => {
        if (!rot.dragging) {
            if (e.pointerType === 'mouse') {
                root.classList.toggle('over-name', nameVisible() && overName(e.clientX, e.clientY));
            }
            return;
        }
        const dx = e.clientX - rot.px, dy = e.clientY - rot.py;
        rot.px = e.clientX; rot.py = e.clientY;
        rot.vy = -dx * 0.01;
        rot.vx = dy * 0.008;
        rot.y += rot.vy;
        rot.x = clamp(rot.x + rot.vx, -1.1, 1.1);
    }, { passive: true });
    const endDrag = () => {
        if (!rot.dragging) return;
        rot.dragging = false;
        root.classList.remove('dragging-name');
    };
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    let resizeTimer;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => { if (running) build(); }, 200);
    });

    // Wait for the web font so the star letters match the real text
    const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    Promise.race([fontsReady, new Promise(r => setTimeout(r, 2500))]).then(() => {
        if (!build()) { initStarfield(); return; }
        running = true;
        start = performance.now();
        requestAnimationFrame(frame);
    });
}

// ========================================
// Nav Stars — twinkling stars inside the nav bar, sparkles on hover,
// a faint trail under the cursor, and the odd shooting star along the edge
// ========================================
function initNavStars() {
    const nav = document.getElementById('nav');
    if (!nav) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'nav-stars';
    canvas.setAttribute('aria-hidden', 'true');
    nav.insertBefore(canvas, nav.firstChild);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const COLORS = ['#ffffff', '#ffffff', '#fde0c5', '#f9c28f', '#cfe3ff'];
    const pick = () => COLORS[Math.floor(Math.random() * COLORS.length)];
    let W = 0, H = 0, stars = [], sparks = [], shooter = null;
    let nextShot = performance.now() + 2500, lastTrail = 0;

    function resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const r = nav.getBoundingClientRect();
        W = r.width; H = r.height;
        canvas.width = W * dpr; canvas.height = H * dpr;
        canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        stars = Array.from({ length: Math.round(W / 16) }, () => ({
            x: Math.random() * W, y: 2 + Math.random() * (H - 4),
            r: 0.3 + Math.random() * 0.8, c: pick(),
            tw: Math.random() * Math.PI * 2, ts: 0.01 + Math.random() * 0.035,
            v: 0.02 + Math.random() * 0.05
        }));
        if (prefersReducedMotion) draw(performance.now());
    }

    function spark(x, y, burst) {
        const a = Math.random() * Math.PI * 2;
        const sp = burst ? 0.4 + Math.random() * 1.2 : 0.1 + Math.random() * 0.3;
        sparks.push({
            x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
            life: 0, max: burst ? 40 + Math.random() * 25 : 30 + Math.random() * 30,
            r: 0.6 + Math.random() * 1.1, c: pick()
        });
        if (sparks.length > 160) sparks.shift();
    }

    function draw(now) {
        ctx.clearRect(0, 0, W, H);

        for (const s of stars) {
            if (!prefersReducedMotion) {
                s.x -= s.v; s.tw += s.ts;
                if (s.x < -2) { s.x = W + 2; s.y = 2 + Math.random() * (H - 4); }
            }
            ctx.globalAlpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(s.tw));
            ctx.fillStyle = s.c;
            ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
        }

        for (let i = sparks.length - 1; i >= 0; i--) {
            const p = sparks[i];
            p.life++; p.x += p.vx; p.y += p.vy; p.vx *= 0.96; p.vy *= 0.96;
            const t = p.life / p.max;
            if (t >= 1) { sparks.splice(i, 1); continue; }
            const a = Math.sin(t * Math.PI);
            ctx.globalAlpha = a; ctx.fillStyle = p.c;
            ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 - t * 0.4), 0, Math.PI * 2); ctx.fill();
            if (p.r > 1.3) {                     // little cross glint on the bigger ones
                ctx.globalAlpha = a * 0.5;
                ctx.fillRect(p.x - p.r * 2.5, p.y - 0.25, p.r * 5, 0.5);
                ctx.fillRect(p.x - 0.25, p.y - p.r * 2.5, 0.5, p.r * 5);
            }
        }

        if (!prefersReducedMotion) {
            if (!shooter && now > nextShot) shooter = { x: -140, y: H - 1.5, v: 7 + Math.random() * 4 };
            if (shooter) {
                shooter.x += shooter.v;
                const len = 140;
                const g = ctx.createLinearGradient(shooter.x - len, 0, shooter.x, 0);
                g.addColorStop(0, 'rgba(245,158,91,0)');
                g.addColorStop(0.7, 'rgba(253,224,197,0.55)');
                g.addColorStop(1, 'rgba(255,255,255,0.95)');
                ctx.globalAlpha = 1; ctx.fillStyle = g;
                ctx.fillRect(shooter.x - len, shooter.y - 0.75, len, 1.5);
                ctx.fillStyle = 'rgba(255,255,255,0.9)';
                ctx.beginPath(); ctx.arc(shooter.x, shooter.y, 1.6, 0, Math.PI * 2); ctx.fill();
                if (shooter.x - len > W) { shooter = null; nextShot = now + 6000 + Math.random() * 6000; }
            }
        }
        ctx.globalAlpha = 1;
    }

    resize();
    window.addEventListener('resize', resize);
    if (prefersReducedMotion) return;

    (function loop(now) { draw(now); requestAnimationFrame(loop); })(performance.now());
}

// ========================================
// Cursor Sparkles — a soft sparkle trail everywhere, small bursts on
// hovering links/buttons/tags, and a bigger burst on click or tap
// ========================================
function initCursorSparkles() {
    if (prefersReducedMotion) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'cursor-sparkles';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const COLORS = ['#ffffff', '#ffffff', '#fde0c5', '#f9c28f', '#f59e5b', '#cfe3ff'];
    const pick = () => COLORS[Math.floor(Math.random() * COLORS.length)];
    const HOVER_TARGETS = 'a, button, .skill-tag, .contact-card, .project-tech span';
    let W = 0, H = 0, sparks = [], running = false;
    let lastX = -999, lastY = -999, lastT = 0, lastHover = null;

    function resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        W = window.innerWidth; H = window.innerHeight;
        canvas.width = W * dpr; canvas.height = H * dpr;
        canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function spawn(x, y, speed, life, size) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.3 + Math.random() * 0.7);
        sparks.push({
            x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
            life: 0, max: life * (0.7 + Math.random() * 0.6),
            r: size * (0.6 + Math.random() * 0.8), c: pick()
        });
        if (sparks.length > 280) sparks.shift();
        if (!running) { running = true; requestAnimationFrame(loop); }
    }

    function burst(x, y, count, speed) {
        for (let i = 0; i < count; i++) spawn(x, y, speed, 50, 1.3);
    }

    function loop() {
        ctx.clearRect(0, 0, W, H);
        for (let i = sparks.length - 1; i >= 0; i--) {
            const p = sparks[i];
            p.life++;
            p.vy += 0.015;                       // drift down like falling glitter
            p.vx *= 0.96; p.vy *= 0.96;
            p.x += p.vx; p.y += p.vy;
            const t = p.life / p.max;
            if (t >= 1) { sparks.splice(i, 1); continue; }
            const a = Math.sin(t * Math.PI);
            const r = p.r * (1 - t * 0.5);
            ctx.globalAlpha = a;
            ctx.fillStyle = p.c;
            ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
            if (p.r > 1.4) {                     // cross glint on the bigger ones
                ctx.globalAlpha = a * 0.55;
                ctx.fillRect(p.x - r * 3, p.y - 0.3, r * 6, 0.6);
                ctx.fillRect(p.x - 0.3, p.y - r * 3, 0.6, r * 6);
            }
        }
        ctx.globalAlpha = 1;
        if (sparks.length) requestAnimationFrame(loop);
        else { running = false; ctx.clearRect(0, 0, W, H); }
    }

    resize();
    window.addEventListener('resize', resize);

    // Trail: a sparkle every ~10px of movement
    window.addEventListener('mousemove', e => {
        const now = performance.now();
        const dx = e.clientX - lastX, dy = e.clientY - lastY;
        if (dx * dx + dy * dy < 100 && now - lastT < 60) return;
        lastX = e.clientX; lastY = e.clientY; lastT = now;
        spawn(e.clientX + (Math.random() - 0.5) * 6, e.clientY + (Math.random() - 0.5) * 6, 0.5, 38, 1.0);
    }, { passive: true });

    // Hover burst on interactive things
    document.addEventListener('mouseover', e => {
        const el = e.target.closest && e.target.closest(HOVER_TARGETS);
        if (!el || el === lastHover) return;
        lastHover = el;
        const r = el.getBoundingClientRect();
        for (let i = 0; i < 9; i++) {
            spawn(r.left + Math.random() * r.width, r.top + Math.random() * r.height, 1.2, 45, 1.3);
        }
    });
    document.addEventListener('mouseout', e => {
        if (lastHover && !lastHover.contains(e.relatedTarget)) lastHover = null;
    });

    // Click / tap burst
    window.addEventListener('pointerdown', e => burst(e.clientX, e.clientY, 16, 2.4), { passive: true });
}

// ========================================
// Project Filters — pill tabs with a sliding highlight
// ========================================
function initProjectFilters() {
    const bar = document.querySelector('.project-filters');
    const grid = document.querySelector('.projects-grid');
    if (!bar || !grid) return;
    const buttons = [...bar.querySelectorAll('.filter-btn')];
    const indicator = bar.querySelector('.filter-indicator');
    const cards = [...grid.querySelectorAll('.project-card')];

    function moveIndicator(btn) {
        if (!indicator || !btn) return;
        indicator.style.width = btn.offsetWidth + 'px';
        indicator.style.height = btn.offsetHeight + 'px';
        indicator.style.top = btn.offsetTop + 'px';
        indicator.style.transform = `translateX(${btn.offsetLeft - 4}px)`;
    }

    function apply(filter) {
        grid.classList.toggle('filtered', filter !== 'all');
        cards.forEach(card => {
            const show = filter === 'all' || card.dataset.cat === filter;
            if (show) {
                if (card.classList.contains('filter-hidden')) {
                    card.classList.remove('filter-hidden');
                    card.classList.add('filter-out');
                    requestAnimationFrame(() => requestAnimationFrame(() => card.classList.remove('filter-out')));
                }
            } else if (!card.classList.contains('filter-hidden')) {
                if (prefersReducedMotion) { card.classList.add('filter-hidden'); return; }
                card.classList.add('filter-out');
                setTimeout(() => {
                    card.classList.add('filter-hidden');
                    card.classList.remove('filter-out');
                }, 220);
            }
        });
    }

    buttons.forEach(btn => {
        btn.addEventListener('click', () => {
            buttons.forEach(b => {
                const on = b === btn;
                b.classList.toggle('active', on);
                b.setAttribute('aria-selected', on ? 'true' : 'false');
            });
            moveIndicator(btn);
            apply(btn.dataset.filter);
        });
    });

    const place = () => moveIndicator(bar.querySelector('.filter-btn.active'));
    window.addEventListener('resize', place);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
    place();
}

// ========================================
// Hero Reveal — words fade in from blur, one after another
// ========================================
function initHeroReveal() {
    const name = document.querySelector('.hero-name');
    if (!name) return;

    const words = [];
    (function split(node) {
        [...node.childNodes].forEach(child => {
            if (child.nodeType === Node.TEXT_NODE) {
                const frag = document.createDocumentFragment();
                child.textContent.split(/(\s+)/).forEach(part => {
                    if (!part) return;
                    if (/^\s+$/.test(part)) {
                        frag.appendChild(document.createTextNode(' '));
                    } else {
                        const span = document.createElement('span');
                        span.className = 'reveal-word';
                        span.textContent = part;
                        frag.appendChild(span);
                        words.push(span);
                    }
                });
                node.replaceChild(frag, child);
            } else if (child.nodeType === Node.ELEMENT_NODE) {
                split(child);
            }
        });
    })(name);

    const badge = document.querySelector('.hero-badge');
    const after = [...document.querySelectorAll('.hero-title, .hero-description, .hero-stats, .hero-actions')];
    [badge, ...after].forEach(el => el && el.classList.add('reveal-block'));

    const sequence = [badge, ...words, ...after].filter(Boolean);

    if (prefersReducedMotion) {
        sequence.forEach(el => el.classList.add('in'));
        return;
    }

    requestAnimationFrame(() => {
        let t = 150;
        sequence.forEach((el, i) => {
            const isWord = el.classList.contains('reveal-word');
            setTimeout(() => el.classList.add('in'), t);
            t += isWord ? 120 : (i === 0 ? 250 : 160);
        });
    });
}

// ========================================
// Hero Scroll — headline gently shrinks and fades as you scroll away
// ========================================
function initHeroScroll() {
    const content = document.querySelector('.hero-content');
    if (!content || prefersReducedMotion) return;

    let ticking = false;
    function update() {
        const p = Math.min(1, Math.max(0, window.scrollY / (window.innerHeight * 0.85)));
        content.style.transform = `translateY(${-p * 60}px) scale(${1 - p * 0.06})`;
        content.style.opacity = String(1 - p * 0.9);
        ticking = false;
    }
    window.addEventListener('scroll', () => {
        if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
}

// ========================================
// Role Rotator — soft crossfade between titles
// ========================================
function initRoleRotator() {
    const el = document.getElementById('roleRotator');
    if (!el) return;

    const roles = [
        'AI Engineer',
        'LLM Infrastructure Engineer',
        'RL Environments & Benchmarks',
        'Backend Developer',
        'Team Lead (60+ Engineers)'
    ];
    let index = 0;
    el.textContent = roles[0];
    if (prefersReducedMotion) return;

    setInterval(() => {
        el.classList.add('out');
        setTimeout(() => {
            index = (index + 1) % roles.length;
            el.textContent = roles[index];
            el.classList.remove('out');
            el.classList.add('pre');
            void el.offsetWidth;            // restart the transition
            el.classList.remove('pre');
        }, 450);
    }, 3000);
}

// ========================================
// Navigation
// ========================================
function initNavigation() {
    const nav = document.getElementById('nav');
    if (!nav) return;

    function update() {
        if (window.scrollY > 50) {
            nav.style.background = 'rgba(5, 5, 7, 0.85)';
            nav.style.boxShadow = '0 1px 0 rgba(255, 255, 255, 0.04)';
        } else {
            nav.style.background = 'rgba(5, 5, 7, 0.45)';
            nav.style.boxShadow = 'none';
        }
        updateActiveNavLink();
    }
    window.addEventListener('scroll', update, { passive: true });
    update();
}

function updateActiveNavLink() {
    const sections = document.querySelectorAll('section[id]');
    const navLinks = document.querySelectorAll('.nav-link');
    let current = '';

    sections.forEach(section => {
        const top = section.offsetTop - 100;
        if (window.scrollY >= top && window.scrollY < top + section.offsetHeight) {
            current = section.getAttribute('id');
        }
    });

    navLinks.forEach(link => {
        link.style.color = link.getAttribute('href') === `#${current}` ? '#f59e5b' : '';
    });
}

// ========================================
// Mobile Menu
// ========================================
function initMobileMenu() {
    const navToggle = document.getElementById('navToggle');
    const mobileMenu = document.getElementById('mobileMenu');
    if (!navToggle || !mobileMenu) return;

    navToggle.addEventListener('click', () => {
        navToggle.classList.toggle('active');
        mobileMenu.classList.toggle('active');
        document.body.style.overflow = mobileMenu.classList.contains('active') ? 'hidden' : '';
    });

    mobileMenu.querySelectorAll('.mobile-nav-link').forEach(link => {
        link.addEventListener('click', () => {
            navToggle.classList.remove('active');
            mobileMenu.classList.remove('active');
            document.body.style.overflow = '';
        });
    });
}

// ========================================
// Scroll Reveals — slow fade-up from blur, staggered
// ========================================
function initScrollAnimations() {
    const selectors = [
        '.section-header', '.about-text', '.about-skills', '.experience-card',
        '.project-card', '.publication-card', '.achievement-card',
        '.education-card', '.contact-card', '.contact-cta'
    ];
    const elements = document.querySelectorAll(selectors.join(','));
    elements.forEach(el => el.classList.add('fade-in'));

    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
        elements.forEach(el => el.classList.add('visible', 'settled'));
        return;
    }

    const observer = new IntersectionObserver(entries => {
        entries
            .filter(entry => entry.isIntersecting)
            .forEach((entry, i) => {
                const el = entry.target;
                const delay = i * 90;
                el.style.transitionDelay = `${delay}ms`;
                el.classList.add('visible');
                observer.unobserve(el);
                // After the reveal, hand back fast transitions for hover effects
                setTimeout(() => {
                    el.style.transitionDelay = '';
                    el.classList.add('settled');
                }, 1000 + delay);
            });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

    elements.forEach(el => observer.observe(el));
}

// ========================================
// Timeline — the line draws as you scroll and each role lights up
// ========================================
function initTimeline() {
    const timeline = document.querySelector('.timeline');
    if (!timeline) return;
    const bar = timeline.querySelector('.timeline-progress');
    const items = [...timeline.querySelectorAll('.timeline-item')];

    if (prefersReducedMotion) {
        if (bar) bar.style.height = '100%';
        items.forEach(item => item.classList.add('lit'));
        return;
    }

    let ticking = false;
    function update() {
        const rect = timeline.getBoundingClientRect();
        const start = window.innerHeight * 0.9;
        const p = Math.min(1, Math.max(0, (start - rect.top) / rect.height));
        if (bar) bar.style.height = `${p * 100}%`;

        const lineY = rect.top + p * rect.height;
        items.forEach(item => {
            const top = item.getBoundingClientRect().top;
            item.classList.toggle('lit', p >= 1 || top + 12 <= lineY);
        });
        ticking = false;
    }
    window.addEventListener('scroll', () => {
        if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    window.addEventListener('resize', update);
    update();
}

// ========================================
// Smooth Scroll
// ========================================
function initSmoothScroll() {
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            const href = this.getAttribute('href');
            if (href === '#') return;
            const target = document.querySelector(href);
            if (!target) return;
            e.preventDefault();
            window.scrollTo({
                top: target.getBoundingClientRect().top + window.scrollY - 80,
                behavior: prefersReducedMotion ? 'auto' : 'smooth'
            });
        });
    });
}

// ========================================
// Stats Counter
// ========================================
function initStatsCounter() {
    const heroStats = document.querySelector('.hero-stats');
    if (!heroStats) return;

    function animateStats() {
        document.querySelectorAll('.stat-number').forEach(stat => {
            const finalValue = stat.textContent;
            const numericValue = parseFloat(finalValue);
            if (isNaN(numericValue)) return;
            const hasPlus = finalValue.includes('+');
            const decimals = finalValue.includes('.')
                ? (finalValue.split('.')[1] || '').replace('+', '').length : 0;

            const steps = 40;
            let current = 0;
            stat.textContent = '0';
            const counter = setInterval(() => {
                current += numericValue / steps;
                const plus = hasPlus ? '<span class="stat-plus">+</span>' : '';
                if (current >= numericValue) {
                    stat.innerHTML = finalValue.replace('+', '') + plus;
                    clearInterval(counter);
                } else {
                    stat.innerHTML = (decimals ? current.toFixed(decimals) : Math.floor(current)) + plus;
                }
            }, 1500 / steps);
        });
    }

    if (prefersReducedMotion) return;

    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                setTimeout(animateStats, 900);
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.5 });
    observer.observe(heroStats);
}

// ========================================
// Console Message
// ========================================
console.log('%c👋 Hello, fellow developer!', 'font-size: 20px; font-weight: bold; color: #f97316;');
console.log('%cLooking to hire? Reach out at iamriju01@gmail.com', 'font-size: 14px; color: #9898a8;');
console.log('%cOr connect on LinkedIn: linkedin.com/in/riju-saha-102705254', 'font-size: 14px; color: #9898a8;');
