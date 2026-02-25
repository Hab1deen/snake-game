/* ================================================
   🐍 Snake Game — Core Engine
   ================================================ */

(() => {
    'use strict';

    // ─── Configuration ───────────────────────────
    const GRID_SIZE   = 20;   // 20x20 grid
    const CELL_SIZE   = 24;   // pixels per cell
    const CANVAS_SIZE = GRID_SIZE * CELL_SIZE; // 480px
    const INITIAL_SPEED = 150; // ms per tick
    const MIN_SPEED     = 60;  // fastest tick
    const SPEED_STEP    = 3;   // ms faster per food eaten

    // ─── DOM Elements ────────────────────────────
    const canvas          = document.getElementById('gameCanvas');
    const ctx             = canvas.getContext('2d');
    const scoreEl         = document.getElementById('score');
    const highScoreEl     = document.getElementById('highScore');
    const finalScoreEl    = document.getElementById('finalScore');
    const startOverlay    = document.getElementById('startOverlay');
    const gameOverOverlay = document.getElementById('gameOverOverlay');
    const newBestBadge    = document.getElementById('newBestBadge');
    const btnStart        = document.getElementById('btnStart');
    const btnRestart      = document.getElementById('btnRestart');
    const particlesEl     = document.getElementById('particles');

    // ─── Canvas Setup ────────────────────────────
    canvas.width  = CANVAS_SIZE;
    canvas.height = CANVAS_SIZE;

    // ─── Game State ──────────────────────────────
    let snake     = [];
    let direction = { x: 1, y: 0 };
    let nextDir   = { x: 1, y: 0 };
    let food      = { x: 0, y: 0 };
    let score     = 0;
    let highScore = parseInt(localStorage.getItem('snakeHighScore')) || 0;
    let speed     = INITIAL_SPEED;
    let gameLoop  = null;
    let isRunning = false;
    let animFrame = null;
    let foodPulse = 0; // animation counter

    highScoreEl.textContent = highScore;

    // ─── Direction Map ───────────────────────────
    const KEY_MAP = {
        ArrowUp:    { x:  0, y: -1 },
        ArrowDown:  { x:  0, y:  1 },
        ArrowLeft:  { x: -1, y:  0 },
        ArrowRight: { x:  1, y:  0 },
        w: { x:  0, y: -1 },
        s: { x:  0, y:  1 },
        a: { x: -1, y:  0 },
        d: { x:  1, y:  0 },
        W: { x:  0, y: -1 },
        S: { x:  0, y:  1 },
        A: { x: -1, y:  0 },
        D: { x:  1, y:  0 },
    };

    // ─── Helpers ─────────────────────────────────
    function randomInt(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }

    function isOnSnake(x, y) {
        return snake.some(seg => seg.x === x && seg.y === y);
    }

    function spawnFood() {
        let fx, fy;
        do {
            fx = randomInt(0, GRID_SIZE - 1);
            fy = randomInt(0, GRID_SIZE - 1);
        } while (isOnSnake(fx, fy));
        food = { x: fx, y: fy };
    }

    // ─── Particles ───────────────────────────────
    function emitParticles(cx, cy) {
        const rect = canvas.getBoundingClientRect();
        const px = rect.left + cx * CELL_SIZE + CELL_SIZE / 2;
        const py = rect.top + cy * CELL_SIZE + CELL_SIZE / 2;
        const colors = ['#39ff14', '#00f0ff', '#ffe600', '#ff3366', '#a855f7'];

        for (let i = 0; i < 12; i++) {
            const el = document.createElement('div');
            el.className = 'particle';
            const angle = (Math.PI * 2 * i) / 12;
            const dist = randomInt(30, 70);
            const dx = Math.cos(angle) * dist;
            const dy = Math.sin(angle) * dist;
            el.style.left = px + 'px';
            el.style.top  = py + 'px';
            el.style.setProperty('--dx', dx + 'px');
            el.style.setProperty('--dy', dy + 'px');
            el.style.background = colors[i % colors.length];
            el.style.boxShadow  = `0 0 6px ${colors[i % colors.length]}`;
            particlesEl.appendChild(el);
            el.addEventListener('animationend', () => el.remove());
        }
    }

    function popScore() {
        scoreEl.classList.add('pop');
        setTimeout(() => scoreEl.classList.remove('pop'), 150);
    }

    // ─── Drawing ─────────────────────────────────
    function draw() {
        ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

        // Grid
        drawGrid();

        // Food
        drawFood();

        // Snake
        drawSnake();
    }

    function drawGrid() {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
        ctx.lineWidth = 0.5;
        for (let i = 0; i <= GRID_SIZE; i++) {
            const pos = i * CELL_SIZE;
            ctx.beginPath();
            ctx.moveTo(pos, 0);
            ctx.lineTo(pos, CANVAS_SIZE);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, pos);
            ctx.lineTo(CANVAS_SIZE, pos);
            ctx.stroke();
        }
    }

    function drawFood() {
        const x = food.x * CELL_SIZE;
        const y = food.y * CELL_SIZE;
        const cx = x + CELL_SIZE / 2;
        const cy = y + CELL_SIZE / 2;
        const pulseScale = 1 + Math.sin(foodPulse) * 0.12;
        const r = (CELL_SIZE / 2 - 2) * pulseScale;

        // Glow
        ctx.save();
        ctx.shadowColor = '#ff3366';
        ctx.shadowBlur = 15 + Math.sin(foodPulse) * 5;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        const foodGrad = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
        foodGrad.addColorStop(0, '#ff6b8a');
        foodGrad.addColorStop(0.6, '#ff3366');
        foodGrad.addColorStop(1, '#cc1144');
        ctx.fillStyle = foodGrad;
        ctx.fill();
        ctx.restore();

        // Shine dot
        ctx.beginPath();
        ctx.arc(cx - r * 0.25, cy - r * 0.25, r * 0.22, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.fill();
    }

    function drawSnake() {
        const len = snake.length;

        snake.forEach((seg, i) => {
            const x = seg.x * CELL_SIZE;
            const y = seg.y * CELL_SIZE;
            const pad = i === 0 ? 0 : 1;
            const size = CELL_SIZE - pad * 2;
            const radius = i === 0 ? 6 : 4;

            // Color gradient along the body
            const t = len > 1 ? i / (len - 1) : 0;
            const r = Math.round(57  + t * (0   - 57));
            const g = Math.round(255 + t * (200  - 255));
            const b = Math.round(20  + t * (100  - 20));
            const color = `rgb(${r},${g},${b})`;

            ctx.save();

            if (i === 0) {
                // Head glow
                ctx.shadowColor = '#39ff14';
                ctx.shadowBlur = 12;
            }

            ctx.fillStyle = color;
            roundRect(ctx, x + pad, y + pad, size, size, radius);
            ctx.fill();
            ctx.restore();

            // Head eyes
            if (i === 0) {
                drawEyes(x, y);
            }
        });
    }

    function drawEyes(hx, hy) {
        const eyeSize = 3;
        const cx = hx + CELL_SIZE / 2;
        const cy = hy + CELL_SIZE / 2;

        let offsets;
        if (direction.x === 1)       offsets = [{ dx: 5, dy: -4 }, { dx: 5, dy: 4 }];
        else if (direction.x === -1) offsets = [{ dx: -5, dy: -4 }, { dx: -5, dy: 4 }];
        else if (direction.y === -1) offsets = [{ dx: -4, dy: -5 }, { dx: 4, dy: -5 }];
        else                         offsets = [{ dx: -4, dy: 5 }, { dx: 4, dy: 5 }];

        offsets.forEach(off => {
            ctx.beginPath();
            ctx.arc(cx + off.dx, cy + off.dy, eyeSize, 0, Math.PI * 2);
            ctx.fillStyle = '#fff';
            ctx.fill();
            ctx.beginPath();
            ctx.arc(cx + off.dx + direction.x * 1, cy + off.dy + direction.y * 1, 1.5, 0, Math.PI * 2);
            ctx.fillStyle = '#111';
            ctx.fill();
        });
    }

    function roundRect(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
    }

    // ─── Game Logic ──────────────────────────────
    function tick() {
        // Apply queued direction
        direction = { ...nextDir };

        // Calculate new head
        const head = snake[0];
        const newHead = {
            x: head.x + direction.x,
            y: head.y + direction.y
        };

        // ─── Collision Check ─────────────────────
        // Wall
        if (newHead.x < 0 || newHead.x >= GRID_SIZE ||
            newHead.y < 0 || newHead.y >= GRID_SIZE) {
            return gameOver();
        }
        // Self
        if (isOnSnake(newHead.x, newHead.y)) {
            return gameOver();
        }

        // Move snake
        snake.unshift(newHead);

        // ─── Food Check ─────────────────────────
        if (newHead.x === food.x && newHead.y === food.y) {
            score += 10;
            scoreEl.textContent = score;
            popScore();
            emitParticles(food.x, food.y);
            spawnFood();

            // Speed up
            speed = Math.max(MIN_SPEED, speed - SPEED_STEP);
            clearInterval(gameLoop);
            gameLoop = setInterval(tick, speed);
        } else {
            snake.pop(); // remove tail
        }
    }

    function renderLoop() {
        foodPulse += 0.08;
        draw();
        animFrame = requestAnimationFrame(renderLoop);
    }

    // ─── Game States ─────────────────────────────
    function startGame() {
        // Reset state
        snake = [
            { x: 10, y: 10 },
            { x: 9,  y: 10 },
            { x: 8,  y: 10 },
        ];
        direction = { x: 1, y: 0 };
        nextDir   = { x: 1, y: 0 };
        score     = 0;
        speed     = INITIAL_SPEED;
        scoreEl.textContent = '0';

        spawnFood();

        // Hide overlays
        startOverlay.classList.add('hidden');
        gameOverOverlay.classList.add('hidden');

        // Start loops
        isRunning = true;
        gameLoop  = setInterval(tick, speed);
        animFrame = requestAnimationFrame(renderLoop);
    }

    function gameOver() {
        isRunning = false;
        clearInterval(gameLoop);
        cancelAnimationFrame(animFrame);

        // Shake canvas
        canvas.closest('.canvas-container').classList.add('shake');
        setTimeout(() => {
            canvas.closest('.canvas-container').classList.remove('shake');
        }, 400);

        // Update high score
        let isNewBest = false;
        if (score > highScore) {
            highScore = score;
            localStorage.setItem('snakeHighScore', highScore);
            highScoreEl.textContent = highScore;
            isNewBest = true;
        }

        // Show game over
        finalScoreEl.textContent = score;
        newBestBadge.classList.toggle('hidden', !isNewBest);
        gameOverOverlay.classList.remove('hidden');
    }

    // ─── Input Handling ──────────────────────────
    document.addEventListener('keydown', (e) => {
        // Start / Restart
        if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            if (!isRunning) {
                if (!startOverlay.classList.contains('hidden') ||
                    !gameOverOverlay.classList.contains('hidden')) {
                    startGame();
                }
            }
            return;
        }

        // Direction
        const newDir = KEY_MAP[e.key];
        if (!newDir || !isRunning) return;
        e.preventDefault();

        // Prevent reverse
        if (newDir.x + direction.x === 0 && newDir.y + direction.y === 0) return;

        nextDir = { ...newDir };
    });

    // Buttons
    btnStart.addEventListener('click',   startGame);
    btnRestart.addEventListener('click', startGame);

    // ─── Initial Draw (start screen) ─────────────
    // Draw empty grid on load
    draw();

})();
