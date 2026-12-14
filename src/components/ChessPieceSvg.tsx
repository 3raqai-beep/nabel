import {useId} from 'react';
import type {PieceColor, PieceType} from '../utils/chessEngine';

interface ChessPieceSvgProps {
  type: PieceType;
  color: PieceColor;
  className?: string;
}

export function ChessPieceSvg({
  type,
  color,
  className = 'h-full w-full',
}: ChessPieceSvgProps) {
  const uid = useId();
  const isWhite = color === 'w';
  const fillId = `${isWhite ? 'chess-fill-w' : 'chess-fill-b'}-${uid}`;
  const baseFillId = `${isWhite ? 'chess-base-w' : 'chess-base-b'}-${uid}`;
  const stroke = isWhite ? '#162033' : '#E2E8F0';
  const accent = isWhite ? '#8A7967' : '#94A3B8';
  const highlight = isWhite ? '#FFFFFF' : '#64748B';
  const shadowColor = isWhite
    ? 'drop-shadow(0 3px 4px rgba(15,23,42,0.48))'
    : 'drop-shadow(0 4px 5px rgba(2,6,23,0.72))';

  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      style={{filter: shadowColor}}
      aria-hidden="true"
    >
      <defs>
        {isWhite ? (
          <>
            <linearGradient id={fillId} x1="15%" y1="5%" x2="85%" y2="95%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="55%" stopColor="#F5EFE6" />
              <stop offset="100%" stopColor="#D7CCC0" />
            </linearGradient>
            <linearGradient id={baseFillId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#D9CEBF" />
              <stop offset="35%" stopColor="#FFFDF9" />
              <stop offset="100%" stopColor="#CFC2B2" />
            </linearGradient>
          </>
        ) : (
          <>
            <linearGradient id={fillId} x1="15%" y1="5%" x2="85%" y2="95%">
              <stop offset="0%" stopColor="#3B4760" />
              <stop offset="52%" stopColor="#1D263B" />
              <stop offset="100%" stopColor="#0C1220" />
            </linearGradient>
            <linearGradient id={baseFillId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#12192A" />
              <stop offset="35%" stopColor="#364259" />
              <stop offset="100%" stopColor="#0D1321" />
            </linearGradient>
          </>
        )}
      </defs>

      {/* Pawn (الجندي) — Compact, clear silhouette */}
      {type === 'p' && (
        <g
          stroke={stroke}
          strokeWidth="1.55"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path
            d="M12.5 42.5h23v-2.8c0-.5-.4-.9-.9-.9H13.4c-.5 0-.9.4-.9.9v2.8z"
            fill={`url(#${baseFillId})`}
          />
          <path
            d="M15.2 38.8c1-4.5 3.6-7.6 4.5-11.8h8.6c.9 4.2 3.5 7.3 4.5 11.8H15.2z"
            fill={`url(#${fillId})`}
          />
          <path
            d="M18.3 24.4c3.6-1.1 7.8-1.1 11.4 0l-.8 2.6c-3-.8-6.8-.8-9.8 0l-.8-2.6z"
            fill={`url(#${baseFillId})`}
          />
          <circle cx="24" cy="18.6" r="4.3" fill={`url(#${fillId})`} />
          <path
            d="M22.2 16.8a2.3 2.3 0 0 1 2.4-.5"
            stroke={highlight}
            strokeWidth="1.2"
            fill="none"
          />
          <path
            d="M16.2 36.6h15.6"
            stroke={accent}
            strokeWidth="1.15"
            fill="none"
          />
        </g>
      )}

      {/* Rook (القلعة) — Architectural battlement fortress */}
      {type === 'r' && (
        <g
          stroke={stroke}
          strokeWidth="1.55"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path
            d="M11 42.5h26v-3.2H11v3.2z"
            fill={`url(#${baseFillId})`}
          />
          <path
            d="M13.5 39.3l1.7-3h17.6l1.7 3H13.5z"
            fill={`url(#${baseFillId})`}
          />
          <path
            d="M16 36.3L17.2 20h13.6L32 36.3H16z"
            fill={`url(#${fillId})`}
          />
          <path
            d="M13 17.4L16 20h16l3-2.6V10.5h-4.5v3h-4.3v-3h-4.4v3h-4.3v-3H13v6.9z"
            fill={`url(#${fillId})`}
          />
          <path
            d="M13.6 17.4h20.8M17.2 20h13.6M16.4 33.8h15.2"
            stroke={accent}
            strokeWidth="1.15"
            fill="none"
          />
          <path
            d="M24 23.8v6"
            stroke={accent}
            strokeWidth="1.5"
            fill="none"
          />
        </g>
      )}

      {/* Knight (الحصان) — Sculpted warhorse with layered mane */}
      {type === 'n' && (
        <g
          stroke={stroke}
          strokeWidth="1.55"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path
            d="M12 42.5h24v-3H12v3z"
            fill={`url(#${baseFillId})`}
          />
          <path
            d="M14.2 39.5l1.3-2.4h18.8l1.2 2.4H14.2z"
            fill={`url(#${baseFillId})`}
          />
          <path
            d="M15.4 37.1c.2-5 3.1-7.8 6.4-10.2 2.4-1.8 3.2-3.8 1.9-5.7-1.6 1.2-4.2 2.6-6.9 3.4-2.3.7-4.5.3-5.6-1.4-.7-1.1-.3-2.7 1.1-3.9l4.3-4.6c1.6-2 3.8-3.3 6.3-3.5l-1-3.3 3.4 2.4 2.8-2.2.8 3.6c6.6 2.1 9.6 8.9 9 25.8H15.4z"
            fill={`url(#${fillId})`}
          />
          {/* Eye & nostril */}
          <circle cx="18.2" cy="17" r="1.15" fill={stroke} stroke="none" />
          <circle cx="13.5" cy="22.1" r="0.85" fill={stroke} stroke="none" />
          {/* Flowing mane ridges & jaw line */}
          <path
            d="M28.6 13.6c3.3 2.7 5.2 7.5 5 14.5M26.5 16.4c2.4 2.3 3.8 6.1 3.7 11.4M16.5 23.6c2.6-.7 4.7-1.9 6.3-3.4"
            stroke={accent}
            strokeWidth="1.2"
            fill="none"
          />
        </g>
      )}

      {/* Bishop (الفيل) — Tall pointed mitre with deep diagonal notch & ribbon base */}
      {type === 'b' && (
        <g
          stroke={stroke}
          strokeWidth="1.55"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {/* Sweeping miter ribbons base */}
          <path
            d="M9.6 39.2c3.8-1 10.6.6 14.4-2.1 3.8 2.7 10.6 1.1 14.4 2.1 0 0 1.6.6 2.9 2.1-.7 1-1.7 1-3 .5-3.8-1-10.6.6-14.3-1.1-3.7 1.7-10.5.1-14.3 1.1-1.3.5-2.3.5-3-.5 1.3-1.5 2.9-2.1 2.9-2.1z"
            fill={`url(#${baseFillId})`}
          />
          <path
            d="M18.8 29.4c-.7 2.8-2.6 4.9-3.9 7.2h18.2c-1.3-2.3-3.2-4.4-3.9-7.2H18.8z"
            fill={`url(#${fillId})`}
          />
          <rect
            x="16.8"
            y="26.2"
            width="14.4"
            height="3.2"
            rx="1.6"
            fill={`url(#${baseFillId})`}
          />
          {/* Pointed mitre with wide open diagonal cut */}
          <path
            d="M24 9.8c2 .9 3.6 2.3 4.7 4.2l-5 4.9 1.4 1.4 4.9-4.6c1.1 2.9.8 6.9-1 10.5H19c-2.2-4.7-1.7-12.5 5-16.4z"
            fill={`url(#${fillId})`}
          />
          <circle cx="24" cy="7.3" r="2.2" fill={`url(#${fillId})`} />
          <path
            d="M17.2 34h13.6"
            stroke={accent}
            strokeWidth="1.15"
            fill="none"
          />
        </g>
      )}

      {/* Queen (الوزير) — 5-pointed royal coronet with jewel tips */}
      {type === 'q' && (
        <g
          stroke={stroke}
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="7.5" cy="14.2" r="2.1" fill={`url(#${fillId})`} />
          <circle cx="15.2" cy="10.2" r="2.1" fill={`url(#${fillId})`} />
          <circle cx="24" cy="8.5" r="2.2" fill={`url(#${fillId})`} />
          <circle cx="32.8" cy="10.2" r="2.1" fill={`url(#${fillId})`} />
          <circle cx="40.5" cy="14.2" r="2.1" fill={`url(#${fillId})`} />

          <path
            d="M11 28.4c8.5-1.6 17.5-1.6 26 0l3.1-12-7.3 10.1-1.3-13.9-5.3 13.3L24 10.8l-2.2 15.1-5.3-13.3-1.3 13.9-7.3-10.1 3.1 12z"
            fill={`url(#${fillId})`}
          />
          <path
            d="M11 28.4c0 2.1 1.6 2.4 2.5 4.2.9 1.5.7 1.6.3 3.7-1.5 1-1.7 2.5-1.7 2.5-1.4 1.5.6 2.7.6 2.7 6.8 1.2 15.8 1.2 22.6 0 0 0 2-1.2.6-2.7 0 0-.2-1.5-1.7-2.5-.4-2.1-.6-2.2.3-3.7.9-1.8 2.5-2.1 2.5-4.2-8.5-1.6-17.5-1.6-26 0z"
            fill={`url(#${baseFillId})`}
          />
          <path
            d="M13.5 32.6c4.5-1 16.5-1 21 0M13.8 36.2c6.2-1 14.2-1 20.4 0"
            stroke={accent}
            strokeWidth="1.15"
            fill="none"
          />
        </g>
      )}

      {/* King (الملك) — Imperial arched crown with prominent cross */}
      {type === 'k' && (
        <g
          stroke={stroke}
          strokeWidth="1.55"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {/* Royal cross */}
          <path d="M24 11.8V5M20.6 7.8h6.8" strokeWidth="2.1" fill="none" />
          {/* Central upright crest */}
          <path
            d="M24 26c3.8-6.4 2.8-10.5 0-11.8-2.8 1.3-3.8 5.4 0 11.8z"
            fill={`url(#${fillId})`}
          />
          {/* Broad imperial crown shoulders & torso */}
          <path
            d="M12.2 38.8c5.8 3.6 17.8 3.6 23.6 0v-7.2s8.8-4.5 5.8-10.8c-3.8-6.6-13.4-3.6-17.6 3.5V28v-3.7c-4.2-7.1-13.8-10.1-17.6-3.5-3 6.3 5.8 10.8 5.8 10.8v7.2z"
            fill={`url(#${fillId})`}
          />
          {/* Base curves & inner crown ribs */}
          <path
            d="M12.2 31.8c5.8-3 17.8-3 23.6 0M12.2 35.4c5.8-3 17.8-3 23.6 0M12.2 38.8c5.8-3 17.8-3 23.6 0"
            stroke={accent}
            strokeWidth="1.2"
            fill="none"
          />
          <path
            d="M16 20.4c2.4 1.1 4.4 3.3 5.4 6.1M32 20.4c-2.4 1.1-4.4 3.3-5.4 6.1"
            stroke={accent}
            strokeWidth="1.1"
            fill="none"
          />
        </g>
      )}
    </svg>
  );
}
