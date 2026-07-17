"use client";

// Last-resort error boundary: fires if the root layout itself throws.
// Must render its own <html>/<body> since it replaces the whole tree.
// Kept as plain inline styles (no Tailwind) since this may render when
// the rest of the app — including styles — has failed to load.
export default function GlobalError() {
  return (
    <html lang="en">
      <body
        style={{
          font: "15px/1.5 system-ui, -apple-system, sans-serif",
          background: "#fafafa",
          color: "#111",
          display: "grid",
          placeItems: "center",
          minHeight: "100vh",
          margin: 0,
          padding: "1.5rem",
        }}
      >
        <div style={{ maxWidth: "28rem", width: "100%", textAlign: "center", padding: "2rem" }}>
          <h1 style={{ fontSize: "1.25rem", margin: "0 0 0.5rem" }}>This page didn&apos;t load</h1>
          <p style={{ color: "#4b5563", margin: "0 0 1.5rem" }}>
            Something went wrong on our end. You can try refreshing or head back home.
          </p>
          <div style={{ display: "flex", gap: "0.5rem", justifyContent: "center", flexWrap: "wrap" }}>
            <button
              onClick={() => window.location.reload()}
              style={{
                padding: "0.5rem 1rem",
                borderRadius: "0.375rem",
                font: "inherit",
                cursor: "pointer",
                textDecoration: "none",
                border: "1px solid transparent",
                background: "#111",
                color: "#fff",
              }}
            >
              Try again
            </button>
            <a
              href="/"
              style={{
                padding: "0.5rem 1rem",
                borderRadius: "0.375rem",
                font: "inherit",
                cursor: "pointer",
                textDecoration: "none",
                border: "1px solid #d1d5db",
                background: "#fff",
                color: "#111",
              }}
            >
              Go home
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
