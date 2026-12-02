"use client";

import { X } from "lucide-react";
import { useRef } from "react";
import { Button } from "@/components/ui/button";

export function HomeFilterPanel({ id, title, trigger, children }: {
  id: string;
  title: string;
  trigger: React.ComponentProps<typeof Button>;
  children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <>
      <Button {...trigger} type="button" variant="outline" aria-controls={id}
        aria-haspopup="dialog" onClick={() => dialog.current?.showModal()} />
      <dialog ref={dialog} id={id} aria-labelledby={id + "-title"}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            event.currentTarget.close();
          }
        }}
        className="bidblitz-surface fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[min(32rem,calc(100%-2rem))] overflow-hidden rounded-2xl border p-0 text-foreground backdrop:bg-black/60">
        <header className="flex items-center justify-between gap-3 border-b px-4 py-2">
          <h2 id={id + "-title"} className="text-lg font-semibold">{title}</h2>
          <form method="dialog">
            <button type="submit" aria-label={`Close ${title.toLowerCase()}`} className="grid size-11 place-items-center rounded-lg text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">
              <X className="size-5" aria-hidden />
            </button>
          </form>
        </header>
        <div data-nosnippet="" className="max-h-[calc(100dvh-6rem)] overflow-y-auto overscroll-contain p-4">
          {children}
        </div>
      </dialog>
    </>
  );
}
