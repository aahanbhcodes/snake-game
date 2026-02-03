import SnakeGame from "./components/SnakeGame";

export default function Home() {
  return (
    <main className="min-h-[100dvh] w-full bg-[#0f0f1a] flex items-center justify-center overflow-hidden">
      <SnakeGame />
    </main>
  );
}
