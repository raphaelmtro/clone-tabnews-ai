"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";

const Confetti = dynamic(() => import("react-confetti"), { ssr: false });

export default function Celebration() {
  const [size, setSize] = useState(null);

  useEffect(() => {
    function start() {
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        setSize({ width: window.innerWidth, height: window.innerHeight });
      }
    }

    if (document.readyState === "complete") {
      start();
    } else {
      window.addEventListener("load", start, { once: true });
    }

    return () => window.removeEventListener("load", start);
  }, []);

  if (!size) return null;

  return (
    <Confetti
      {...size}
      aria-hidden="true"
      recycle={false}
      style={{ position: "fixed", pointerEvents: "none" }}
      onConfettiComplete={() => setSize(null)}
    />
  );
}
