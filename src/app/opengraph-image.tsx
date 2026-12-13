import { ImageResponse } from 'next/server';

export const runtime = 'edge';
export const alt = 'Little Cuckoo — Made for Little Wonders | Organic Baby Clothing';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#FFF8ED',
          padding: '64px 72px',
          border: '14px solid #F3848F',
          fontFamily: 'Georgia, serif',
        }}
      >
        {/* Top Brand Pill */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '9999px',
              backgroundColor: '#F3848F',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#FFFFFF',
              fontSize: '24px',
              fontWeight: 700,
            }}
          >
            LC
          </div>
          <div
            style={{
              fontSize: '22px',
              letterSpacing: '0.18em',
              textTransform: 'uppercase',
              color: '#71564A',
              fontFamily: 'sans-serif',
              fontWeight: 700,
            }}
          >
            LITTLE CUCKOO • ANANT GARMENTS
          </div>
        </div>

        {/* Center Hero Headline */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '880px' }}>
          <div
            style={{
              fontSize: '68px',
              lineHeight: 1.08,
              color: '#393432',
              fontWeight: 700,
            }}
          >
            Made for Little Wonders.
          </div>
          <div
            style={{
              fontSize: '30px',
              lineHeight: 1.35,
              color: '#71564A',
              fontFamily: 'sans-serif',
            }}
          >
            Pure 100% GOTS Combed Organic Cotton Baby Clothing Crafted in Rajkot, Gujarat.
          </div>
        </div>

        {/* Bottom Ice Cream Pastel Trust Pills */}
        <div style={{ display: 'flex', gap: '18px', fontFamily: 'sans-serif', fontSize: '20px', fontWeight: 700 }}>
          <div
            style={{
              backgroundColor: '#F3848F',
              color: '#FFFFFF',
              padding: '12px 26px',
              borderRadius: '9999px',
            }}
          >
            0–24M Organic Essentials
          </div>
          <div
            style={{
              backgroundColor: '#3689BA',
              color: '#FFFFFF',
              padding: '12px 26px',
              borderRadius: '9999px',
            }}
          >
            Azo-Free &amp; Hypoallergenic
          </div>
          <div
            style={{
              backgroundColor: '#C8E6D5',
              color: '#393432',
              padding: '12px 26px',
              borderRadius: '9999px',
            }}
          >
            Free Shipping &gt; ₹999
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
