import { ImageResponse } from 'next/og';
import { createClient } from '@/lib/supabase/server';

export const alt = 'elenchum debate archive';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function ArchiveOpenGraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let title = 'Structured Human Debate';
  let category = 'ARCHIVE';
  let proPosition = '';
  let conPosition = '';

  try {
    const supabase = await createClient();
    if (supabase) {
      const { data } = await supabase
        .from('debates')
        .select('topics(title, category, pro_position, con_position)')
        .eq('id', id)
        .maybeSingle();

      const topic = Array.isArray(data?.topics) ? data.topics[0] : data?.topics;
      if (topic?.title) {
        title = topic.title;
        category = String(topic.category || 'archive').toUpperCase();
        proPosition = String(topic.pro_position || '').slice(0, 120);
        conPosition = String(topic.con_position || '').slice(0, 120);
      }
    }
  } catch {
    // Fallback to default editorial card
  }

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
          padding: '64px 76px',
          fontFamily: 'Georgia, serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: '1px solid #aba698',
            paddingBottom: '20px',
            fontSize: 20,
            letterSpacing: '0.12em',
            color: '#525048',
            fontFamily: 'monospace',
          }}
        >
          <span>ELENCHUM · ARCHIVE</span>
          <span>{category}</span>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '28px',
            marginTop: '16px',
            marginBottom: '16px',
          }}
        >
          <div
            style={{
              fontSize: title.length > 90 ? 42 : 52,
              lineHeight: 1.18,
              color: '#111110',
              letterSpacing: '-0.02em',
            }}
          >
            {title}
          </div>

          {(proPosition || conPosition) && (
            <div style={{ display: 'flex', gap: '32px' }}>
              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                  borderLeft: '3px solid #2c5e3b',
                  paddingLeft: '18px',
                }}
              >
                <span
                  style={{
                    fontSize: 16,
                    fontFamily: 'monospace',
                    color: '#2c5e3b',
                    letterSpacing: '0.1em',
                  }}
                >
                  PRO
                </span>
                <span style={{ fontSize: 20, color: '#3f3d37', lineHeight: 1.35 }}>
                  {proPosition}
                </span>
              </div>
              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                  borderLeft: '3px solid #8f3429',
                  paddingLeft: '18px',
                }}
              >
                <span
                  style={{
                    fontSize: 16,
                    fontFamily: 'monospace',
                    color: '#8f3429',
                    letterSpacing: '0.1em',
                  }}
                >
                  CON
                </span>
                <span style={{ fontSize: 20, color: '#3f3d37', lineHeight: 1.35 }}>
                  {conPosition}
                </span>
              </div>
            </div>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            borderTop: '1px solid #aba698',
            paddingTop: '18px',
            fontSize: 18,
            color: '#525048',
            fontFamily: 'monospace',
          }}
        >
          <span>elenchum.com</span>
          <span>THINK WITHOUT CRUTCHES</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
