import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// True in the public read-only demo. Set at build time, so keep the literal name for Next to inline it.
export const DEMO = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

// Where the "start" buttons on the marketing pages point.
export const START = DEMO ? { href: "/login", label: "Try the demo" } : { href: "/signup", label: "Start free" };
