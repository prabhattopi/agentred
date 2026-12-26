import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Merges conditional Tailwind class names cleanly without conflicting utilities.
 * Example: cn("px-4 py-2", isActive && "bg-red-500", "px-6") => "py-2 bg-red-500 px-6"
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
