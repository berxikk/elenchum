import { ImageResponse } from 'next/og';

export const alt = 'elenchum — structured human debate';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#d5d1c6',
          color: '#111110',
          padding: '72px 84px',
          fontFamily: 'Georgia, serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: '1px solid #aba698',
            paddingBottom: '24px',
            fontSize: 22,
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            color: '#525048',
            fontFamily: 'monospace',
          }}
        >
          <span>ELENCHUM.COM</span>
          <span>VIRTUAL DEBATE</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div
            style={{
              fontSize: 96,
              lineHeight: 1.05,
              letterSpacing: '-0.03em',
              color: '#111110',
            }}
          >
            elenchum
          </div>
          <div
            style={{
              fontSize: 34,
              lineHeight: 1.35,
              color: '#3f3d37',
              maxWidth: '900px',
            }}
          >
            Research without AI. Debate in writing. Let the community jury decide.
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            borderTop: '1px solid #aba698',
            paddingTop: '24px',
            fontSize: 20,
            color: '#525048',
            fontFamily: 'monospace',
          }}
        >
          <span>NO AI CRUTCHES · HUMAN SOURCES ONLY</span>
          <span>EN · TR · DE</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
