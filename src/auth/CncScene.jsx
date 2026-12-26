import { useEffect, useRef, useState } from "react";
import styles from "./CncScene.module.css";

// Decorative 3D milling scene. The still image shows first and stays in place
// when WebGL is not available.
export default function CncScene({ panelRef }) {
  const canvasRef = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let stop = null;
    let cancelled = false;

    import("./cncStage")
      .then(({ startCncStage }) => {
        if (cancelled) return;
        stop = startCncStage(canvasRef.current, {
          still: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          getInset: () => {
            const panel = panelRef.current?.getBoundingClientRect();
            const beside = panel && panel.left > window.innerWidth * 0.3;
            return beside ? window.innerWidth - panel.left : 0;
          },
          onReady: () => setReady(true),
        });
      })
      .catch((error) => {
        console.warn("3D scene unavailable, showing the still image:", error);
      });

    return () => {
      cancelled = true;
      stop?.();
    };
  }, [panelRef]);

  return (
    <div className={styles.scene} aria-hidden="true">
      <canvas
        ref={canvasRef}
        className={`${styles.canvas} ${ready ? styles.ready : ""}`}
      />
    </div>
  );
}
