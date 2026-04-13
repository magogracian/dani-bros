(() => {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const VIEW_W = canvas.width;
  const VIEW_H = canvas.height;

  const GRAVITY = 1500;
  const MOVE_SPEED = 260;
  const JUMP_VELOCITY = -620;
  const STOMP_BOUNCE = -420;
  const LEVEL_W = 2400;
  const GROUND_Y = 480;

  const keys = {};
  addEventListener("keydown", (e) => {
    keys[e.code] = true;
    if (["ArrowUp", "ArrowDown", "Space"].includes(e.code)) e.preventDefault();
    if (e.code === "KeyR" && state.mode !== "play") resetGame();
  });
  addEventListener("keyup", (e) => {
    keys[e.code] = false;
  });

  const platforms = [
    { x: 0,    y: GROUND_Y, w: 700,  h: 60 },
    { x: 780,  y: GROUND_Y, w: 420,  h: 60 },
    { x: 1280, y: GROUND_Y, w: 380,  h: 60 },
    { x: 1740, y: GROUND_Y, w: 660,  h: 60 },
    { x: 360,  y: 380, w: 140, h: 20 },
    { x: 560,  y: 300, w: 140, h: 20 },
    { x: 900,  y: 340, w: 160, h: 20 },
    { x: 1160, y: 260, w: 120, h: 20 },
    { x: 1400, y: 340, w: 160, h: 20 },
    { x: 1620, y: 260, w: 140, h: 20 },
    { x: 1880, y: 360, w: 140, h: 20 },
    { x: 2080, y: 280, w: 160, h: 20 },
  ];

  const enemySpawns = [
    { x: 420,  y: GROUND_Y - 36, minX: 300,  maxX: 680 },
    { x: 920,  y: GROUND_Y - 36, minX: 800,  maxX: 1180 },
    { x: 1420, y: GROUND_Y - 36, minX: 1290, maxX: 1640 },
    { x: 1920, y: GROUND_Y - 36, minX: 1760, maxX: 2340 },
    { x: 920,  y: 340 - 36, minX: 905,  maxX: 1050 },
    { x: 1640, y: 260 - 36, minX: 1625, maxX: 1750 },
  ];

  const cardSpawns = [
    { x: 200, y: 420 }, { x: 420, y: 340 }, { x: 620, y: 260 },
    { x: 820, y: 420 }, { x: 960, y: 300 }, { x: 1200, y: 220 },
    { x: 1460, y: 300 }, { x: 1680, y: 220 }, { x: 1920, y: 320 },
    { x: 2140, y: 240 }, { x: 2280, y: 420 },
  ];

  const flag = { x: 2320, y: GROUND_Y - 110, w: 10, h: 110 };

  const state = {
    mode: "play",
    score: 0,
    lives: 3,
    camX: 0,
    player: null,
    enemies: [],
    cards: [],
    time: 0,
  };

  function makePlayer() {
    return {
      x: 40, y: GROUND_Y - 52,
      w: 30, h: 52,
      vx: 0, vy: 0,
      onGround: false,
      facing: 1,
    };
  }

  function resetGame() {
    state.mode = "play";
    state.score = 0;
    state.lives = 3;
    state.player = makePlayer();
    state.enemies = enemySpawns.map((s) => ({
      x: s.x, y: s.y, w: 36, h: 36,
      vx: -60, minX: s.minX, maxX: s.maxX, alive: true,
    }));
    state.cards = cardSpawns.map((c) => ({ x: c.x, y: c.y, w: 24, h: 32, taken: false }));
  }

  function respawnPlayer() {
    state.player = makePlayer();
  }

  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function moveAndCollide(entity, dt) {
    entity.x += entity.vx * dt;
    for (const p of platforms) {
      if (rectsOverlap(entity, p)) {
        if (entity.vx > 0) entity.x = p.x - entity.w;
        else if (entity.vx < 0) entity.x = p.x + p.w;
        entity.vx = 0;
        entity.hitWall = true;
      }
    }

    entity.vy += GRAVITY * dt;
    entity.y += entity.vy * dt;
    entity.onGround = false;
    for (const p of platforms) {
      if (rectsOverlap(entity, p)) {
        if (entity.vy > 0) {
          entity.y = p.y - entity.h;
          entity.onGround = true;
        } else if (entity.vy < 0) {
          entity.y = p.y + p.h;
        }
        entity.vy = 0;
      }
    }
  }

  function updatePlayer(dt) {
    const p = state.player;
    const left = keys["ArrowLeft"] || keys["KeyA"];
    const right = keys["ArrowRight"] || keys["KeyD"];
    const jump = keys["Space"] || keys["ArrowUp"] || keys["KeyW"];

    p.vx = 0;
    if (left) { p.vx = -MOVE_SPEED; p.facing = -1; }
    if (right) { p.vx = MOVE_SPEED; p.facing = 1; }
    if (jump && p.onGround) p.vy = JUMP_VELOCITY;

    moveAndCollide(p, dt);

    if (p.x < 0) p.x = 0;
    if (p.x + p.w > LEVEL_W) p.x = LEVEL_W - p.w;

    if (p.y > VIEW_H + 200) {
      loseLife();
    }
  }

  function updateEnemies(dt) {
    for (const e of state.enemies) {
      if (!e.alive) continue;
      e.hitWall = false;
      const prevVx = e.vx;
      moveAndCollide(e, dt);
      const atEdge = e.x <= e.minX || e.x + e.w >= e.maxX;
      if (e.hitWall || atEdge) {
        e.vx = -prevVx;
        e.x = Math.max(e.minX, Math.min(e.x, e.maxX - e.w));
      } else {
        e.vx = prevVx;
      }
    }
  }

  function handleInteractions() {
    const p = state.player;

    for (const c of state.cards) {
      if (!c.taken && rectsOverlap(p, c)) {
        c.taken = true;
        state.score += 1;
      }
    }

    for (const e of state.enemies) {
      if (!e.alive) continue;
      if (!rectsOverlap(p, e)) continue;
      const playerFeet = p.y + p.h;
      const enemyTop = e.y;
      const landingFromAbove = p.vy > 0 && playerFeet - e.vy * 0 < enemyTop + 18;
      if (landingFromAbove) {
        e.alive = false;
        p.vy = STOMP_BOUNCE;
      } else {
        loseLife();
        return;
      }
    }

    if (rectsOverlap(p, flag)) {
      state.mode = "win";
    }
  }

  function loseLife() {
    state.lives -= 1;
    if (state.lives <= 0) {
      state.mode = "gameover";
    } else {
      respawnPlayer();
    }
  }

  function updateCamera() {
    const p = state.player;
    let cam = p.x + p.w / 2 - VIEW_W / 2;
    cam = Math.max(0, Math.min(cam, LEVEL_W - VIEW_W));
    state.camX = cam;
  }

  function update(dt) {
    if (state.mode !== "play") return;
    state.time += dt;
    updatePlayer(dt);
    updateEnemies(dt);
    handleInteractions();
    updateCamera();
  }

  // ---------- rendering ----------

  function drawBackground() {
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    grad.addColorStop(0, "#1a1520");
    grad.addColorStop(1, "#2a1d18");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // curtain folds
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    for (let i = 0; i < 16; i++) {
      const x = (i * 70 - (state.camX * 0.2) % 70);
      ctx.fillRect(x, 0, 30, VIEW_H);
    }

    // Utopia sign parallax
    const signX = 280 - state.camX * 0.4;
    const signY = 70;
    ctx.fillStyle = "#f4e3b2";
    ctx.fillRect(signX, signY, 360, 150);
    ctx.strokeStyle = "#3a2c1a";
    ctx.lineWidth = 4;
    ctx.strokeRect(signX, signY, 360, 150);
    ctx.fillStyle = "#1a1a1a";
    ctx.font = "bold 42px -apple-system, Helvetica, Arial";
    ctx.textAlign = "center";
    ctx.fillText("dani daortiz", signX + 180, signY + 80);
    ctx.font = "18px -apple-system, Helvetica, Arial";
    ctx.fillText("— UTOPIA —", signX + 180, signY + 115);
    ctx.textAlign = "left";
  }

  function drawPlatform(p) {
    const x = p.x - state.camX;
    ctx.fillStyle = "#6b3f1d";
    ctx.fillRect(x, p.y, p.w, p.h);
    ctx.fillStyle = "#3fa34d";
    ctx.fillRect(x, p.y, p.w, 6);
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    for (let i = 0; i < p.w; i += 32) {
      ctx.fillRect(x + i, p.y + 8, 1, p.h - 8);
    }
  }

  function drawPlayer(p) {
    const x = Math.round(p.x - state.camX);
    const y = Math.round(p.y);
    const f = p.facing;

    // torso
    ctx.fillStyle = "#121217";
    ctx.fillRect(x + 3, y + 22, p.w - 6, 26);

    // card suit glyphs on shirt
    ctx.fillStyle = "#d9d9e0";
    ctx.font = "10px serif";
    ctx.textAlign = "center";
    ctx.fillText("♣♠♦♥", x + p.w / 2, y + 40);
    ctx.textAlign = "left";

    // arms
    ctx.fillStyle = "#f2c6a8";
    ctx.fillRect(x - 4, y + 26, 6, 14);
    ctx.fillRect(x + p.w - 2, y + 26, 6, 14);

    // legs
    ctx.fillStyle = "#1e1e26";
    ctx.fillRect(x + 5, y + 46, 8, 8);
    ctx.fillRect(x + p.w - 13, y + 46, 8, 8);

    // head (round)
    const cx = x + p.w / 2;
    const cy = y + 12;
    ctx.fillStyle = "#f7d4bb";
    ctx.beginPath();
    ctx.arc(cx, cy, 12, 0, Math.PI * 2);
    ctx.fill();

    // hair behind
    ctx.fillStyle = "#241a14";
    ctx.beginPath();
    ctx.arc(cx - 9 * f, cy + 2, 6, 0, Math.PI * 2);
    ctx.arc(cx + 9 * f, cy + 2, 5, 0, Math.PI * 2);
    ctx.fill();

    // beanie
    ctx.fillStyle = "#2a2a32";
    ctx.beginPath();
    ctx.arc(cx, cy - 4, 12, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(cx - 12, cy - 5, 24, 4);

    // glasses
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 1.5;
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(cx - 4, cy + 1, 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + 4, cy + 1, 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 1, cy + 1); ctx.lineTo(cx + 1, cy + 1); ctx.stroke();

    // beard
    ctx.fillStyle = "#1a120c";
    ctx.beginPath();
    ctx.moveTo(cx - 5, cy + 6);
    ctx.lineTo(cx + 5, cy + 6);
    ctx.lineTo(cx, cy + 14);
    ctx.closePath();
    ctx.fill();

    // mouth
    ctx.fillStyle = "#7a2a28";
    ctx.fillRect(cx - 2, cy + 5, 4, 1);
  }

  function drawEnemy(e) {
    if (!e.alive) return;
    const x = Math.round(e.x - state.camX);
    const y = Math.round(e.y);
    // brim
    ctx.fillStyle = "#111";
    ctx.fillRect(x - 3, y + 26, e.w + 6, 6);
    // hat body
    ctx.fillRect(x + 4, y + 6, e.w - 8, 22);
    // band
    ctx.fillStyle = "#a11";
    ctx.fillRect(x + 4, y + 22, e.w - 8, 4);
    // eyes
    ctx.fillStyle = "#fff";
    ctx.fillRect(x + 10, y + 14, 4, 4);
    ctx.fillRect(x + e.w - 14, y + 14, 4, 4);
    ctx.fillStyle = "#000";
    ctx.fillRect(x + 11, y + 15, 2, 2);
    ctx.fillRect(x + e.w - 13, y + 15, 2, 2);
    // little feet
    ctx.fillStyle = "#000";
    ctx.fillRect(x + 6, y + 32, 6, 4);
    ctx.fillRect(x + e.w - 12, y + 32, 6, 4);
  }

  function drawCard(c) {
    if (c.taken) return;
    const x = Math.round(c.x - state.camX);
    const y = Math.round(c.y + Math.sin(state.time * 4 + c.x) * 2);
    ctx.fillStyle = "#fff";
    ctx.strokeStyle = "#222";
    ctx.lineWidth = 1.5;
    roundRect(x, y, c.w, c.h, 3, true, true);
    ctx.fillStyle = "#c0252b";
    ctx.font = "bold 16px serif";
    ctx.textAlign = "center";
    ctx.fillText("♥", x + c.w / 2, y + c.h / 2 + 6);
    ctx.textAlign = "left";
  }

  function roundRect(x, y, w, h, r, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    if (fill) ctx.fill();
    if (stroke) ctx.stroke();
  }

  function drawFlag() {
    const x = flag.x - state.camX;
    ctx.fillStyle = "#888";
    ctx.fillRect(x, flag.y, 3, flag.h);
    ctx.fillStyle = "#e5b84a";
    ctx.beginPath();
    ctx.moveTo(x + 3, flag.y + 4);
    ctx.lineTo(x + 50, flag.y + 18);
    ctx.lineTo(x + 3, flag.y + 32);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#111";
    ctx.font = "bold 12px -apple-system, Helvetica";
    ctx.textAlign = "center";
    ctx.fillText("D", x + 20, flag.y + 22);
    ctx.textAlign = "left";
  }

  function drawHUD() {
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.fillRect(12, 12, 190, 44);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 16px -apple-system, Helvetica";
    ctx.fillText(`♥ ${state.lives}`, 24, 34);
    ctx.fillText(`🂠 ${state.score}`, 90, 34);
    ctx.font = "11px -apple-system, Helvetica";
    ctx.fillStyle = "#bbb";
    ctx.fillText("DANI BROS — prototype", 24, 50);
  }

  function drawOverlay(text, sub) {
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 56px -apple-system, Helvetica";
    ctx.textAlign = "center";
    ctx.fillText(text, VIEW_W / 2, VIEW_H / 2);
    if (sub) {
      ctx.font = "18px -apple-system, Helvetica";
      ctx.fillText(sub, VIEW_W / 2, VIEW_H / 2 + 36);
    }
    ctx.textAlign = "left";
  }

  function render() {
    drawBackground();
    for (const p of platforms) drawPlatform(p);
    drawFlag();
    for (const c of state.cards) drawCard(c);
    for (const e of state.enemies) drawEnemy(e);
    drawPlayer(state.player);
    drawHUD();

    if (state.mode === "win") drawOverlay("You Win!", "Press R to play again");
    if (state.mode === "gameover") drawOverlay("Game Over", "Press R to restart");
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min((now - last) / 1000, 1 / 30);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(frame);
  }

  resetGame();
  requestAnimationFrame(frame);
})();
