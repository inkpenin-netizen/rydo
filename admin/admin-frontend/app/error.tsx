"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="page-error card stack">
      <h1>Something went wrong</h1>
      <p className="muted">The page could not be loaded. Please try again.</p>
      <button className="btn" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
