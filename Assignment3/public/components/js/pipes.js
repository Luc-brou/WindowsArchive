const canvas = document.getElementById("pipes-canvas");
const ctx = canvas.getContext("2d");

const CELL = 32;
const PIPE_RADIUS = 10;

const DIRS = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1]
];

const PALETTE = [
    ["#ff595e", "#9e1924"],
    ["#ffca3a", "#9c6f00"],
    ["#8ac926", "#3d6606"],
    ["#1982c4", "#0b3d63"],
    ["#6a4c93", "#2d1b47"]
];

let cols;
let rows;
let occupied;
let pipes;
let frame = 0;

function key(x, y) {
    return `${x},${y}`;
}

function makePipe() {
    if (occupied.size >= cols * rows) {
        return null;
    }

    let x;
    let y;
    let attempts = 0;

    do {
        x = Math.floor(Math.random() * cols);
        y = Math.floor(Math.random() * rows);
        attempts++;
    } while (occupied.has(key(x, y)) && attempts < 100);

    if (occupied.has(key(x, y))) {
        return null;
    }

    const [light, dark] =
        PALETTE[Math.floor(Math.random() * PALETTE.length)];

    const dir = DIRS[Math.floor(Math.random() * DIRS.length)];

    occupied.add(key(x, y));

    return {
        x,
        y,
        dir,
        px: x * CELL + CELL / 2,
        py: y * CELL + CELL / 2,
        progress: 0,
        steps: 0,
        maxSteps: 18 + Math.floor(Math.random() * 35),
        light,
        dark
    };
}

function reset() {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    occupied = new Set();
    pipes = [];

    for (let i = 0; i < 3; i++) {
        const pipe = makePipe();

        if (pipe) {
            pipes.push(pipe);
            drawJoint(pipe.px, pipe.py, pipe);
        }
    }

    frame = 0;
}

function drawJoint(cx, cy, pipe) {
    const gradient = ctx.createRadialGradient(
        cx - PIPE_RADIUS * 0.35,
        cy - PIPE_RADIUS * 0.35,
        1,
        cx,
        cy,
        PIPE_RADIUS
    );

    gradient.addColorStop(0, "#ffffff");
    gradient.addColorStop(0.25, pipe.light);
    gradient.addColorStop(1, pipe.dark);

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(cx, cy, PIPE_RADIUS, 0, Math.PI * 2);
    ctx.fill();
}

function drawSegment(x1, y1, x2, y2, pipe) {
    const horizontal = Math.abs(x2 - x1) >= Math.abs(y2 - y1);

    const gradient = horizontal
        ? ctx.createLinearGradient(
            0, y1 - PIPE_RADIUS,
            0, y1 + PIPE_RADIUS
        )
        : ctx.createLinearGradient(
            x1 - PIPE_RADIUS, 0,
            x1 + PIPE_RADIUS, 0
        );

    gradient.addColorStop(0, pipe.dark);
    gradient.addColorStop(0.35, pipe.light);
    gradient.addColorStop(0.55, "#ffffff");
    gradient.addColorStop(0.75, pipe.light);
    gradient.addColorStop(1, pipe.dark);

    ctx.strokeStyle = gradient;
    ctx.lineWidth = PIPE_RADIUS * 2;
    ctx.lineCap = "round";

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
}

function pickNextDir(pipe) {
    const candidates = DIRS.filter(([dx, dy]) => {
        const nx = pipe.x + dx;
        const ny = pipe.y + dy;

        return (
            nx >= 0 &&
            nx < cols &&
            ny >= 0 &&
            ny < rows &&
            !occupied.has(key(nx, ny))
        );
    });

    if (candidates.length === 0) {
        return null;
    }

    const straight = candidates.find(
        ([dx, dy]) =>
            dx === pipe.dir[0] &&
            dy === pipe.dir[1]
    );

    if (straight && Math.random() < 0.55) {
        return straight;
    }

    return candidates[
        Math.floor(Math.random() * candidates.length)
    ];
}

function tick() {
    frame++;

    if (occupied.size > cols * rows * 0.65 || frame > 2400) {
        reset();
        requestAnimationFrame(tick);
        return;
    }

    for (let i = 0; i < pipes.length; i++) {
        const pipe = pipes[i];

        const previousX = pipe.px;
        const previousY = pipe.py;

        const speed = 0.16;
        pipe.progress += speed;

        const startX = pipe.x * CELL + CELL / 2;
        const startY = pipe.y * CELL + CELL / 2;

        const targetX =
            (pipe.x + pipe.dir[0]) * CELL + CELL / 2;

        const targetY =
            (pipe.y + pipe.dir[1]) * CELL + CELL / 2;

        pipe.px = startX +
            (targetX - startX) * Math.min(1, pipe.progress);

        pipe.py = startY +
            (targetY - startY) * Math.min(1, pipe.progress);

        drawSegment(
            previousX,
            previousY,
            pipe.px,
            pipe.py,
            pipe
        );

        if (pipe.progress >= 1) {
            pipe.x += pipe.dir[0];
            pipe.y += pipe.dir[1];

            pipe.px = pipe.x * CELL + CELL / 2;
            pipe.py = pipe.y * CELL + CELL / 2;

            pipe.progress = 0;
            pipe.steps++;

            occupied.add(key(pipe.x, pipe.y));

            drawJoint(pipe.px, pipe.py, pipe);

            const nextDir =
                pipe.steps < pipe.maxSteps
                    ? pickNextDir(pipe)
                    : null;

            if (nextDir) {
                pipe.dir = nextDir;
            } else {
                const newPipe = makePipe();

                if (newPipe) {
                    pipes[i] = newPipe;
                    drawJoint(newPipe.px, newPipe.py, newPipe);
                } else {
                    pipes.splice(i, 1);
                    i--;
                }
            }
        }
    }

    if (pipes.length === 0) {
        reset();
    }

    requestAnimationFrame(tick);
}

function resize() {
    const rect = canvas.getBoundingClientRect();

    canvas.width = rect.width;
    canvas.height = rect.height;

    cols = Math.max(4, Math.floor(canvas.width / CELL));
    rows = Math.max(4, Math.floor(canvas.height / CELL));

    reset();
}

window.addEventListener("resize", resize);

resize();
requestAnimationFrame(tick);
