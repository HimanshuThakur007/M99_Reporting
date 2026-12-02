import { useState, useEffect, useRef } from "react";

export default function ProgressBar() {
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);
  const intervalRef = useRef<any>(null);

  useEffect(() => {
    const handleLoadingState = (e: Event) => {
      const isLoading = (e as CustomEvent).detail;
      
      if (isLoading) {
        setVisible(true);
        setProgress(15);
        
        if (intervalRef.current) clearInterval(intervalRef.current);
        
        let current = 15;
        intervalRef.current = setInterval(() => {
          // Progressively slower increment
          const diff = Math.random() * 8;
          current = Math.min(88, current + diff);
          setProgress(current);
          if (current >= 88 && intervalRef.current) {
            clearInterval(intervalRef.current);
          }
        }, 180);
      } else {
        if (intervalRef.current) clearInterval(intervalRef.current);
        setProgress(100);
      }
    };

    window.addEventListener("api-loading-state", handleLoadingState);
    return () => {
      window.removeEventListener("api-loading-state", handleLoadingState);
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  useEffect(() => {
    if (progress === 100) {
      const timer = setTimeout(() => {
        setVisible(false);
        setProgress(0);
      }, 350); // Wait for transition out animation to finish
      return () => clearTimeout(timer);
    }
  }, [progress]);

  if (!visible) return null;

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        height: "3px",
        background: "linear-gradient(to right, var(--color-primary), var(--color-primary-hover), #10b981)",
        width: `${progress}%`,
        transition: progress === 100 
          ? "width 0.2s ease-out, opacity 0.3s ease-out" 
          : "width 0.35s cubic-bezier(0.1, 0.85, 0.25, 1)",
        zIndex: 99999,
        opacity: progress === 100 ? 0 : 1,
        boxShadow: "0 0 10px rgba(99, 102, 241, 0.6)",
      }}
    />
  );
}
