"use client";

import { useEffect, useRef } from "react";
import styles from "./global-error.module.css";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <html lang="en">
      <body className={styles.page}>
        <h1 ref={heading} tabIndex={-1} className={styles.heading}>
          Something went wrong
        </h1>
        <p className={styles.message}>
          An unexpected error prevented this page from loading.
        </p>
        <div className={styles.actions}>
          <button
            type="button"
            onClick={reset}
            className={`${styles.button} ${styles.primary}`}
          >
            Try again
          </button>
          <a href="/" className={styles.button}>
            All markets
          </a>
        </div>
      </body>
    </html>
  );
}
