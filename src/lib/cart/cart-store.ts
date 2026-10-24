"use client";

import { useSyncExternalStore } from "react";
import { emptyCart, type Cart } from "./cart-logic";

/**
 * Guest cart kept in localStorage so it survives reloads and sign-in.
 * A tiny external store: components subscribe with useCart(); writes go through setCart().
 */
const STORAGE_KEY = "sekka-cart-v1";
const listeners = new Set<() => void>();
let current: Cart | null = null;

function read(): Cart {
  if (current) return current;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    current = raw ? (JSON.parse(raw) as Cart) : emptyCart;
  } catch {
    current = emptyCart;
  }
  return current;
}

export function setCart(next: Cart) {
  current = next;
  try {
    if (next.lines.length) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // storage can be unavailable (private mode); the in-memory cart still works
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY) return;
    current = null;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useCart(): Cart {
  return useSyncExternalStore(subscribe, read, () => emptyCart);
}
