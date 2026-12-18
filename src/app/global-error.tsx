"use client";

/** Last-resort boundary (replaces the root layout when the layout itself fails). Static and bilingual on purpose. */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  void error;
  return (
    <html lang="tr" translate="no">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#F8F8F5", color: "#202722" }}>
        <main style={{ minHeight: "100svh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, padding: 24, textAlign: "center" }}>
          <h1 style={{ fontSize: 20, margin: 0, color: "#123C32" }}>Bir sorun oluştu / Something went wrong</h1>
          <p style={{ margin: 0, fontSize: 14, color: "#737D76", maxWidth: 340 }}>Sayfayı yenileyin. / Please reload the page.</p>
          <button type="button" onClick={() => window.location.reload()} style={{ height: 48, padding: "0 24px", borderRadius: 12, border: 0, background: "#168B62", color: "#fff", fontSize: 16, fontWeight: 500 }}>
            <span>Sayfayı yenile / Reload</span>
          </button>
        </main>
      </body>
    </html>
  );
}
