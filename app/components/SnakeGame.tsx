"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const GRID_SIZE = 20;
const INITIAL_SPEED = 480;
const COLOR_TRANSITION_DURATION = 450; // ms
const RAINBOW_COLORS = [
  "#FF6B9D", // Bright pink
  "#FFA94D", // Bright orange
  "#FFD93D", // Bright yellow
  "#6BCB77", // Bright green
  "#4D96FF", // Bright blue
  "#A78BFA", // Bright purple
  "#FF5757", // Bright red
];
const DEFAULT_SNAKE_COLOR = "#6BCB77";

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

      ctx.fillStyle = "#E3F4FF";
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = "#B8E0FF";
      ctx.lineWidth = 2;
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
        ctx.shadowBlur = i === 0 ? 12 : 4;
        ctx.fillRect(
          segment.x * cellWidth + pad,
          segment.y * cellHeight + pad,
          cellWidth - pad * 2,
          cellHeight - pad * 2
        );
      });
      ctx.shadowBlur = 0;

      ctx.fillStyle = foodColor;
      ctx.shadowColor = foodColor;
      ctx.shadowBlur = 15;
      ctx.beginPath();
      ctx.arc(
        food.x * cellWidth + cellWidth / 2,
        food.y * cellHeight + cellHeight / 2,
        Math.max(2, Math.min(cellWidth, cellHeight) / 2 - pad),
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.shadowBlur = 0;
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
        className="flex-1 min-h-0 flex items-center justify-center bg-[#A8E6FF] relative"
      >
        <canvas
          ref={canvasRef}
          className="rounded-lg shadow-lg"
          style={{ touchAction: "none" }}
        />
        {countdown !== null && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/95 rounded-lg">
            <span className="text-8xl font-bold text-[#FF6B9D] tabular-nums animate-pulse drop-shadow-lg">
              {countdown}
            </span>
          </div>
        )}
        {!gameStarted && (
          <button
            onClick={runGame}
            className="absolute mt-2 px-8 py-3 bg-[#FFD93D] text-[#2D3748] font-bold rounded-full shadow-lg active:scale-95 transition-transform text-lg"
          >
            Start Game
          </button>
        )}
        {gameOver && (
          <div className="absolute flex flex-col items-center gap-3 bg-white/95 rounded-2xl p-6 shadow-2xl">
            <p className="text-2xl font-bold text-[#FF6B9D]">Game Over!</p>
            <p className="text-[#4D96FF] font-bold text-xl">Score: {score}</p>
            <button
              onClick={runGame}
              className="px-8 py-3 bg-[#6BCB77] text-white font-bold rounded-full active:scale-95 transition-transform text-lg shadow-lg"
            >
              Play Again
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-col items-center justify-center gap-2 bg-[#FFE5B4] p-2 pb-4">
        <p className="text-[#FF6B9D] font-bold text-lg drop-shadow">Score: {score}</p>
        <div className="grid grid-cols-3 gap-2 place-items-center max-w-[180px]">
          <div />
          <button
            onTouchStart={handleTouch("up")}
            onClick={handleClick("up")}
            className="w-14 h-14 min-w-[56px] min-h-[56px] rounded-full bg-[#4D96FF] active:bg-[#3A7BD5] active:scale-95 shadow-lg flex items-center justify-center text-white text-xl font-bold"
            aria-label="Up"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 6L6 12L8.5 12L12 8.5L15.5 12L18 12L12 6Z" fill="white" />
              <path d="M8.5 12L12 15.5L15.5 12L12 12L8.5 12Z" fill="white" fillOpacity="0.6" />
            </svg>
          </button>
          <div />
          <button
            onTouchStart={handleTouch("left")}
            onClick={handleClick("left")}
            className="w-14 h-14 min-w-[56px] min-h-[56px] rounded-full bg-[#FF6B9D] active:bg-[#E55A8A] active:scale-95 shadow-lg flex items-center justify-center text-white text-xl font-bold"
            aria-label="Left"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M6 12L12 6L12 8.5L8.5 12L12 15.5L12 18L6 12Z" fill="white" />
              <path d="M12 8.5L15.5 12L12 15.5L12 12L12 8.5Z" fill="white" fillOpacity="0.6" />
            </svg>
          </button>
          <div className="w-14 h-14" />
          <button
            onTouchStart={handleTouch("right")}
            onClick={handleClick("right")}
            className="w-14 h-14 min-w-[56px] min-h-[56px] rounded-full bg-[#6BCB77] active:bg-[#5AB368] active:scale-95 shadow-lg flex items-center justify-center text-white text-xl font-bold"
            aria-label="Right"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M18 12L12 18L12 15.5L15.5 12L12 8.5L12 6L18 12Z" fill="white" />
              <path d="M12 15.5L8.5 12L12 8.5L12 12L12 15.5Z" fill="white" fillOpacity="0.6" />
            </svg>
          </button>
          <div />
          <button
            onTouchStart={handleTouch("down")}
            onClick={handleClick("down")}
            className="w-14 h-14 min-w-[56px] min-h-[56px] rounded-full bg-[#FFD93D] active:bg-[#E6C236] active:scale-95 shadow-lg flex items-center justify-center text-white text-xl font-bold"
            aria-label="Down"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 18L18 12L15.5 12L12 15.5L8.5 12L6 12L12 18Z" fill="white" />
              <path d="M15.5 12L12 8.5L8.5 12L12 12L15.5 12Z" fill="white" fillOpacity="0.6" />
            </svg>
          </button>
          <div />
        </div>
      </div>
    </div>
  );
}
