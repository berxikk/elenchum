'use client';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          backgroundColor: '#d5d1c6',
          color: '#111110',
          fontFamily: 'Georgia, serif',
          margin: 0,
          padding: '64px 24px',
        }}
      >
        <div style={{ maxWidth: 460, margin: '0 auto' }}>
          <p
            style={{
              fontFamily: 'monospace',
              fontSize: 12,
              textTransform: 'uppercase',
              letterSpacing: '0.12em',
              color: '#525048',
            }}
          >
            elenchum
          </p>
          <h1 style={{ fontSize: 32, fontWeight: 400, marginTop: 12 }}>
            Unexpected application error
          </h1>
          <p style={{ fontSize: 14, lineHeight: 1.6, color: '#525048' }}>
            {error?.message || 'Please reload the page to continue.'}
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: 20,
              padding: '10px 18px',
              border: '1px solid #111110',
              backgroundColor: '#111110',
              color: '#d5d1c6',
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            Reload
          </button>
        </div>
      </body>
    </html>
  );
}
