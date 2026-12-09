import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Fusionne proprement des classes Tailwind conditionnelles. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
