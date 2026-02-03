"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const GRID_SIZE = 20;
const INITIAL_SPEED = 480;
const COLOR_TRANSITION_DURATION = 450; // ms
const RAINBOW_COLORS = [
  "#f8b4b4",
  "#f8cfb4",
  "#f8eab4",
  "#bdf8b4",
  "#b4e3f8",
  "#cbb4f8",
  "#f8b4e3",
];
const DEFAULT_SNAKE_COLOR = "#a0f4c5";

type Direction = "up" | "down" | "left" | "right";

interface Point {
  x: number;
  y: number;
}

interface Segment extends Point {
  color: string;
  prevColor?: string;
  transitionStart?: number;
}

const hexToRgb = (hex: string) => {
  const value = hex.replace("#", "");
  const r = parseInt(value.substring(0, 2), 16);
  const g = parseInt(value.substring(2, 4), 16);
  const b = parseInt(value.substring(4, 6), 16);
  return { r, g, b };
};

const lerpColor = (from: string, to: string, progress: number) => {
  const t = Math.max(0, Math.min(1, progress));
  const fromRgb = hexToRgb(from);
  const toRgb = hexToRgb(to);
  const r = Math.round(fromRgb.r + (toRgb.r - fromRgb.r) * t);
  const g = Math.round(fromRgb.g + (toRgb.g - fromRgb.g) * t);
  const b = Math.round(fromRgb.b + (toRgb.b - fromRgb.b) * t);
  return `rgb(${r}, ${g}, ${b})`;
};

export default function SnakeGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const countdownIntervalRef = useRef<number | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const gameStateRef = useRef<{
    snake: Segment[];
    food: Point;
    foodColor: string;
    direction: Direction;
    nextDirection: Direction;
    gameLoopId: number;
    isGameOver: boolean;
  } | null>(null);

  const spawnFood = useCallback((snake: Segment[]): { food: Point; color: string } => {
    let food: Point;
    do {
      food = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE),
      };
    } while (snake.some((s) => s.x === food.x && s.y === food.y));
    const color =
      RAINBOW_COLORS[Math.floor(Math.random() * RAINBOW_COLORS.length)];
    return { food, color };
  }, []);

  const initGame = useCallback(() => {
    const centerX = Math.floor(GRID_SIZE / 2);
    const centerY = Math.floor(GRID_SIZE / 2);
    const snake: Segment[] = [
      { x: centerX, y: centerY, color: DEFAULT_SNAKE_COLOR },
      { x: centerX - 1, y: centerY, color: DEFAULT_SNAKE_COLOR },
      { x: centerX - 2, y: centerY, color: DEFAULT_SNAKE_COLOR },
    ];
    const { food, color: foodColor } = spawnFood(snake);
    return {
      snake,
      food,
      foodColor,
      direction: "right" as Direction,
      nextDirection: "right" as Direction,
    };
  }, [spawnFood]);

  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, snake: Segment[], food: Point, foodColor: string) => {
      const now = performance.now();
      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const cellWidth = width / GRID_SIZE;
      const cellHeight = height / GRID_SIZE;
      const pad = Math.max(1, Math.floor(Math.min(cellWidth, cellHeight) * 0.1));

      ctx.fillStyle = "#1a1a2e";
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = "#16213e";
      ctx.lineWidth = 1;
      for (let i = 0; i <= GRID_SIZE; i++) {
        ctx.beginPath();
        ctx.moveTo(i * cellWidth, 0);
        ctx.lineTo(i * cellWidth, height);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i * cellHeight);
        ctx.lineTo(width, i * cellHeight);
        ctx.stroke();
      }

      snake.forEach((segment, i) => {
        let visibleColor = segment.color;
        if (segment.prevColor && segment.transitionStart !== undefined) {
          const progress =
            (now - segment.transitionStart) / COLOR_TRANSITION_DURATION;
          visibleColor = lerpColor(segment.prevColor, segment.color, progress);
        }
        ctx.fillStyle = visibleColor;
        ctx.shadowColor = visibleColor;
        ctx.shadowBlur = i === 0 ? 8 : 0;
        ctx.fillRect(
          segment.x * cellWidth + pad,
          segment.y * cellHeight + pad,
          cellWidth - pad * 2,
          cellHeight - pad * 2
        );
      });
      ctx.shadowBlur = 0;

      ctx.fillStyle = foodColor;
      ctx.beginPath();
      ctx.arc(
        food.x * cellWidth + cellWidth / 2,
        food.y * cellHeight + cellHeight / 2,
        Math.max(2, Math.min(cellWidth, cellHeight) / 2 - pad),
        0,
        Math.PI * 2
      );
      ctx.fill();
    },
    []
  );

  const runGame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (gameStateRef.current?.gameLoopId) {
      clearInterval(gameStateRef.current.gameLoopId);
    }

    const container = containerRef.current;
    if (container) {
      const rect = container.getBoundingClientRect();
      const size = Math.max(1, Math.floor(Math.min(rect.width, rect.height)));
      if (canvas.width !== size || canvas.height !== size) {
        canvas.width = size;
        canvas.height = size;
        canvas.style.width = `${size}px`;
        canvas.style.height = `${size}px`;
      }
    }

    let state = initGame();
    gameStateRef.current = {
      ...state,
      gameLoopId: 0,
      isGameOver: false,
    };
    setScore(0);
    setGameOver(false);
    setGameStarted(true);
    setCountdown(3);
    draw(ctx, state.snake, state.food, state.foodColor);
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }

    const gameLoop = () => {
      const gs = gameStateRef.current;
      if (!gs || gs.isGameOver) return;

      state = { ...gs };
      state.direction = state.nextDirection;

      const head = state.snake[0];
      const inheritedColor = head?.color ?? DEFAULT_SNAKE_COLOR;
      let newHead: Segment;

      switch (state.direction) {
        case "up":
          newHead = { x: head.x, y: head.y - 1, color: inheritedColor };
          break;
        case "down":
          newHead = { x: head.x, y: head.y + 1, color: inheritedColor };
          break;
        case "left":
          newHead = { x: head.x - 1, y: head.y, color: inheritedColor };
          break;
        case "right":
          newHead = { x: head.x + 1, y: head.y, color: inheritedColor };
          break;
      }

      if (newHead.x < 0) newHead.x = GRID_SIZE - 1;
      if (newHead.x >= GRID_SIZE) newHead.x = 0;
      if (newHead.y < 0) newHead.y = GRID_SIZE - 1;
      if (newHead.y >= GRID_SIZE) newHead.y = 0;

      if (state.snake.some((s) => s.x === newHead.x && s.y === newHead.y)) {
        gs.isGameOver = true;
        clearInterval(gs.gameLoopId);
        setGameOver(true);
        return;
      }

      const newSnake = [newHead, ...state.snake];

      const ateFood = newHead.x === state.food.x && newHead.y === state.food.y;
      if (ateFood) {
        newSnake[0] = {
          ...newSnake[0],
          prevColor: newSnake[0].color,
          color: state.foodColor,
          transitionStart: performance.now(),
        };
        const { food: nextFood, color: nextFoodColor } = spawnFood(newSnake);
        state.food = nextFood;
        state.foodColor = nextFoodColor;
        setScore((prev) => prev + 10);
      } else {
        newSnake.pop();
      }

      gameStateRef.current = {
        ...state,
        snake: newSnake,
        food: state.food,
        foodColor: state.foodColor,
        gameLoopId: gs.gameLoopId,
        isGameOver: gs.isGameOver,
      };
      draw(ctx, newSnake, state.food, state.foodColor);
    };

    const startGameLoop = () => {
      const current = gameStateRef.current;
      if (!current) return;
      if (current.gameLoopId) {
        clearInterval(current.gameLoopId);
      }
      const id = window.setInterval(gameLoop, INITIAL_SPEED);
      if (gameStateRef.current) {
        gameStateRef.current.gameLoopId = id;
        gameStateRef.current.isGameOver = false;
      }
    };

    const countdownInterval = window.setInterval(() => {
      setCountdown((c) => {
        if (c === null || c <= 1) {
          clearInterval(countdownInterval);
          countdownIntervalRef.current = null;
          startGameLoop();
          return null;
        }
        return c - 1;
      });
    }, 1000);
    countdownIntervalRef.current = countdownInterval;
  }, [initGame, draw, spawnFood]);

  const changeDirection = useCallback((dir: Direction) => {
    const gs = gameStateRef.current;
    if (!gs) return;
    const opposite: Record<Direction, Direction> = {
      up: "down",
      down: "up",
      left: "right",
      right: "left",
    };
    if (dir !== opposite[gs.nextDirection]) {
      gs.nextDirection = dir;
    }
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const resizeCanvas = () => {
      const rect = container.getBoundingClientRect();
      const size = Math.max(1, Math.floor(Math.min(rect.width, rect.height)));
      if (canvas.width !== size || canvas.height !== size) {
        canvas.width = size;
        canvas.height = size;
        canvas.style.width = `${size}px`;
        canvas.style.height = `${size}px`;
      }
      const ctx = canvas.getContext("2d");
      const gs = gameStateRef.current;
      if (ctx && gs) {
        draw(ctx, gs.snake, gs.food, gs.foodColor);
      }
    };

    resizeCanvas();
    const observer = new ResizeObserver(resizeCanvas);
    observer.observe(container);
    window.addEventListener("orientationchange", resizeCanvas);

    return () => {
      observer.disconnect();
      window.removeEventListener("orientationchange", resizeCanvas);
    };
  }, [draw]);

  useEffect(() => {
    const render = () => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      const gs = gameStateRef.current;
      if (ctx && gs) {
        draw(ctx, gs.snake, gs.food, gs.foodColor);
      }
      animationFrameRef.current = requestAnimationFrame(render);
    };
    animationFrameRef.current = requestAnimationFrame(render);
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    };
  }, [draw]);

  useEffect(() => {
    return () => {
      if (gameStateRef.current?.gameLoopId) {
        clearInterval(gameStateRef.current.gameLoopId);
      }
      if (countdownIntervalRef.current) {
        clearInterval(countdownIntervalRef.current);
        countdownIntervalRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const keyToDir: Record<string, Direction> = {
        ArrowUp: "up",
        ArrowDown: "down",
        ArrowLeft: "left",
        ArrowRight: "right",
      };
      const dir = keyToDir[e.key];
      if (dir) {
        e.preventDefault();
        changeDirection(dir);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [changeDirection]);

  const handleTouch = (dir: Direction) => (e: React.TouchEvent) => {
    e.preventDefault();
    changeDirection(dir);
  };

  const handleClick = (dir: Direction) => (e: React.MouseEvent) => {
    e.preventDefault();
    changeDirection(dir);
  };

  return (
    <div
      className="flex flex-col h-[100dvh] w-full overflow-hidden touch-none select-none"
      style={{ height: "100dvh" }}
    >
      <div
        ref={containerRef}
        className="flex-[3] min-h-0 flex items-center justify-center bg-[#0f0f1a] relative"
      >
        <canvas
          ref={canvasRef}
          className="rounded-lg shadow-lg"
          style={{ touchAction: "none" }}
        />
        {countdown !== null && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#1a1a2e]/90 rounded-lg">
            <span className="text-8xl font-bold text-emerald-400 tabular-nums animate-pulse">
              {countdown}
            </span>
          </div>
        )}
        {!gameStarted && (
          <button
            onClick={runGame}
            className="absolute mt-2 px-8 py-3 bg-emerald-500 text-white font-bold rounded-full shadow-lg active:scale-95 transition-transform"
          >
            Start Game
          </button>
        )}
        {gameOver && (
          <div className="absolute flex flex-col items-center gap-3 bg-[#1a1a2e]/95 rounded-2xl p-6">
            <p className="text-xl font-bold text-white">Game Over!</p>
            <p className="text-emerald-400">Score: {score}</p>
            <button
              onClick={runGame}
              className="px-8 py-3 bg-emerald-500 text-white font-bold rounded-full active:scale-95 transition-transform"
            >
              Play Again
            </button>
          </div>
        )}
      </div>

      <div className="flex-[1] flex flex-col items-center justify-center gap-2 bg-[#1a1a2e] p-3 min-h-0">
        <p className="text-emerald-400 font-bold text-base">Score: {score}</p>
        <div className="grid grid-cols-3 gap-2 place-items-center max-w-[180px]">
          <div />
          <button
            onTouchStart={handleTouch("up")}
            onClick={handleClick("up")}
            className="w-14 h-14 min-w-[56px] min-h-[56px] rounded-full bg-emerald-600 active:bg-emerald-500 active:scale-95 shadow-lg flex items-center justify-center text-white text-xl"
            aria-label="Up"
          >
            ▲
          </button>
          <div />
          <button
            onTouchStart={handleTouch("left")}
            onClick={handleClick("left")}
            className="w-14 h-14 min-w-[56px] min-h-[56px] rounded-full bg-emerald-600 active:bg-emerald-500 active:scale-95 shadow-lg flex items-center justify-center text-white text-xl"
            aria-label="Left"
          >
            ◀
          </button>
          <div className="w-14 h-14" />
          <button
            onTouchStart={handleTouch("right")}
            onClick={handleClick("right")}
            className="w-14 h-14 min-w-[56px] min-h-[56px] rounded-full bg-emerald-600 active:bg-emerald-500 active:scale-95 shadow-lg flex items-center justify-center text-white text-xl"
            aria-label="Right"
          >
            ▶
          </button>
          <div />
          <button
            onTouchStart={handleTouch("down")}
            onClick={handleClick("down")}
            className="w-14 h-14 min-w-[56px] min-h-[56px] rounded-full bg-emerald-600 active:bg-emerald-500 active:scale-95 shadow-lg flex items-center justify-center text-white text-xl"
            aria-label="Down"
          >
            ▼
          </button>
          <div />
        </div>
      </div>
    </div>
  );
}
