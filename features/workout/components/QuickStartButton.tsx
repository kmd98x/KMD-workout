"use client";

export function QuickStartButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center justify-center rounded-[6px] bg-beige px-4 py-4.5 text-bg"
    >
      <span className="text-[13.5px] font-bold tracking-[0.12em]">Quick start</span>
    </button>
  );
}
