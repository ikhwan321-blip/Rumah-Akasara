import { useId } from 'react';

/**
 * Lightweight, semi-transparent literary & editorial decorative SVG illustrations
 * (open book, quill feather & inkwell, stacked volumes, manuscript lines, gold filigree)
 * positioned strictly at peripheral margins so foreground content contrast stays intact.
 */

export function QuillInkwellSvg({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 260 320"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Faint manuscript sheet behind quill */}
      <g opacity="0.55">
        <rect
          x="18"
          y="140"
          width="176"
          height="160"
          rx="4"
          transform="rotate(-7 18 140)"
          fill="#EFE6D2"
          stroke="#C6A46A"
          strokeWidth="0.9"
        />
        <path
          d="M38 175 Q92 167 148 162 M41 194 Q102 186 164 179 M44 213 Q95 206 150 200 M47 232 Q108 223 168 216 M50 251 Q98 244 146 239 M53 270 Q105 262 158 256"
          stroke="#8F6E38"
          strokeWidth="0.9"
          strokeLinecap="round"
          strokeDasharray="2 3"
          opacity="0.55"
        />
      </g>

      {/* Glass & brass inkwell */}
      <g>
        <path
          d="M72 232 L114 232 L124 252 L122 284 C122 289 117 293 111 293 L75 293 C69 293 64 289 64 284 L62 252 Z"
          fill="#D7C8AA"
          fillOpacity="0.48"
          stroke="#8F6E38"
          strokeWidth="1.2"
        />
        <path
          d="M67 262 C78 258 108 258 119 262 L118 282 C118 286 114 289 109 289 L77 289 C72 289 68 286 68 282 Z"
          fill="#172B46"
          fillOpacity="0.22"
        />
        <rect
          x="78"
          y="217"
          width="30"
          height="15"
          rx="2.5"
          fill="#C6A46A"
          fillOpacity="0.45"
          stroke="#8F6E38"
          strokeWidth="1.1"
        />
        <ellipse
          cx="93"
          cy="217"
          rx="15"
          ry="4"
          fill="#E5C895"
          fillOpacity="0.55"
          stroke="#8F6E38"
          strokeWidth="1"
        />
      </g>

      {/* Feather quill */}
      <g>
        {/* Central shaft */}
        <path
          d="M93 218 C114 162 152 94 218 22"
          stroke="#8F6E38"
          strokeWidth="2"
          strokeLinecap="round"
        />
        {/* Feather vane */}
        <path
          d="M114 172 C104 128 134 62 218 22 C196 76 168 128 138 158 C130 166 122 170 114 172 Z"
          fill="#C6A46A"
          fillOpacity="0.34"
          stroke="#8F6E38"
          strokeWidth="1.1"
        />
        {/* Subtle feather barbs */}
        <path
          d="M126 150 L114 134 M140 128 L127 108 M156 105 L144 82 M174 82 L164 59 M194 58 L187 39 M134 152 L152 140 M151 128 L170 114 M170 102 L188 86"
          stroke="#8F6E38"
          strokeWidth="0.8"
          opacity="0.55"
        />
      </g>
    </svg>
  );
}

export function OpenBookManuscriptSvg({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 380 240"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Left & right open pages */}
      <path
        d="M190 54 C146 34 78 36 28 54 L16 184 C70 168 142 168 190 192 C238 168 310 168 364 184 L352 54 C302 36 234 34 190 54 Z"
        fill="#F6EEDF"
        fillOpacity="0.62"
        stroke="#C6A46A"
        strokeWidth="1.2"
      />
      {/* Stacked page depth underneath */}
      <path
        d="M16 184 L12 195 C68 179 140 179 190 204 C240 179 312 179 368 195 L364 184"
        stroke="#8F6E38"
        strokeWidth="1.1"
        opacity="0.6"
      />
      <path
        d="M12 195 L10 203 C68 188 140 188 190 212 C240 188 312 188 370 203 L368 195"
        stroke="#172B46"
        strokeWidth="1"
        opacity="0.35"
      />
      {/* Center spine crease */}
      <path d="M190 54 L190 192" stroke="#8F6E38" strokeWidth="1.2" opacity="0.55" />
      {/* Manuscript lines on left page */}
      <g stroke="#8F6E38" strokeWidth="0.9" strokeLinecap="round" opacity="0.45">
        <path d="M48 76 C88 67 132 68 168 79" />
        <path d="M46 93 C86 84 130 85 168 96" />
        <path d="M44 110 C84 101 128 102 168 113" />
        <path d="M42 127 C82 118 126 119 168 130" />
        <path d="M40 144 C80 135 124 136 168 147" />
        <path d="M38 161 C76 153 114 154 150 162" />
      </g>
      {/* Manuscript lines on right page */}
      <g stroke="#8F6E38" strokeWidth="0.9" strokeLinecap="round" opacity="0.45">
        <path d="M212 79 C248 68 292 67 332 76" />
        <path d="M212 96 C250 85 294 84 334 93" />
        <path d="M212 113 C252 102 296 101 336 110" />
        <path d="M212 130 C254 119 298 118 338 127" />
        <path d="M212 147 C256 136 300 135 340 144" />
        <path d="M230 162 C266 154 304 153 342 161" />
      </g>
      {/* Delicate gold ribbon bookmark */}
      <path
        d="M190 185 L208 228 L197 221 L188 231 Z"
        fill="#C6A46A"
        fillOpacity="0.48"
        stroke="#8F6E38"
        strokeWidth="0.9"
      />
    </svg>
  );
}

export function StackedBooksSvg({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 280 210"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Bottom book (largest) */}
      <g>
        <rect
          x="18"
          y="148"
          width="236"
          height="40"
          rx="5"
          fill="#172B46"
          fillOpacity="0.22"
          stroke="#172B46"
          strokeOpacity="0.45"
          strokeWidth="1.2"
        />
        <rect x="34" y="155" width="186" height="26" rx="2" fill="#F8F5ED" fillOpacity="0.55" />
        <path d="M46 155 L46 181 M204 155 L204 181" stroke="#C6A46A" strokeWidth="1.4" />
        <path d="M62 165 H188 M62 172 H170" stroke="#8F6E38" strokeWidth="0.8" opacity="0.5" />
      </g>
      {/* Middle book */}
      <g>
        <rect
          x="32"
          y="108"
          width="212"
          height="38"
          rx="5"
          fill="#C6A46A"
          fillOpacity="0.28"
          stroke="#8F6E38"
          strokeOpacity="0.55"
          strokeWidth="1.2"
        />
        <path d="M52 115 H220 M52 139 H220" stroke="#8F6E38" strokeWidth="1.1" opacity="0.6" />
        <circle cx="138" cy="127" r="6" stroke="#8F6E38" strokeWidth="1" fill="#F8F5ED" fillOpacity="0.5" />
      </g>
      {/* Top book slightly angled */}
      <g transform="rotate(-3 135 88)">
        <rect
          x="48"
          y="68"
          width="184"
          height="34"
          rx="4"
          fill="#172B46"
          fillOpacity="0.25"
          stroke="#172B46"
          strokeOpacity="0.5"
          strokeWidth="1.2"
        />
        <path d="M70 76 H212 M70 94 H212" stroke="#E5C895" strokeWidth="1.2" opacity="0.8" />
        <rect x="108" y="80" width="64" height="10" rx="2" fill="#C6A46A" fillOpacity="0.35" />
      </g>
    </svg>
  );
}

/**
 * Thin gold editorial hairline ornament divider
 */
export function GoldHairlineDivider({ className = '' }: { className?: string }) {
  return (
    <div
      className={`no-print pointer-events-none flex items-center justify-center gap-3 ${className}`}
      aria-hidden="true"
    >
      <span className="h-px flex-1 bg-gradient-to-r from-transparent via-[#C6A46A]/60 to-[#C6A46A]/85" />
      <span className="flex items-center gap-1.5 text-[#B38D4F]">
        <span className="size-1.5 rotate-45 border border-[#C6A46A]" />
        <span className="font-serif text-sm leading-none text-[#C6A46A]">❦</span>
        <span className="size-1.5 rotate-45 border border-[#C6A46A]" />
      </span>
      <span className="h-px flex-1 bg-gradient-to-l from-transparent via-[#C6A46A]/60 to-[#C6A46A]/85" />
    </div>
  );
}

/**
 * Decorative sweeping navy & metallic gold ribbon wave separating page sections
 */
export function NavyGoldWaveDivider({
  topColor = '#FAF6EC',
  bottomColor = '#EFE8D6',
  flip = false,
  className = '',
}: {
  topColor?: string;
  bottomColor?: string;
  flip?: boolean;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const goldGradId = `gold-wave-${uid}`;
  const navyGradId = `navy-wave-${uid}`;

  return (
    <div
      className={`no-print pointer-events-none relative -my-px w-full overflow-hidden select-none ${className}`}
      style={{ backgroundColor: topColor }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 1440 84"
        preserveAspectRatio="none"
        className={`block h-11 w-full sm:h-14 md:h-[72px] ${flip ? '-scale-x-100' : ''}`}
      >
        <defs>
          <linearGradient id={goldGradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#9C7A42" />
            <stop offset="32%" stopColor="#E5C895" />
            <stop offset="65%" stopColor="#C6A46A" />
            <stop offset="100%" stopColor="#8F6E38" />
          </linearGradient>
          <linearGradient id={navyGradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#12233B" />
            <stop offset="50%" stopColor="#172B46" />
            <stop offset="100%" stopColor="#1D3557" />
          </linearGradient>
        </defs>

        {/* Bottom section base fill */}
        <path
          d="M0,48 C310,80 560,12 930,44 C1170,64 1320,38 1440,22 L1440,84 L0,84 Z"
          fill={bottomColor}
        />

        {/* Metallic gold ribbon sweep */}
        <path
          d="M0,30 C290,74 560,2 950,36 C1190,56 1340,28 1440,12 L1440,26 C1330,44 1175,70 935,48 C550,14 295,84 0,44 Z"
          fill={`url(#${goldGradId})`}
          opacity="0.9"
        />

        {/* Main deep navy wave ribbon */}
        <path
          d="M0,38 C305,78 555,8 938,41 C1175,62 1330,34 1440,18 L1440,34 C1322,52 1168,76 926,53 C555,20 305,86 0,52 Z"
          fill={`url(#${navyGradId})`}
        />

        {/* Thin delicate gold accent highlight line */}
        <path
          d="M0,51 C305,85 555,19 926,52 C1168,75 1322,51 1440,33"
          fill="none"
          stroke="#E5C895"
          strokeWidth="1.25"
          opacity="0.85"
        />
      </svg>
    </div>
  );
}

/**
 * Global ambient literary backdrop mounted once in Layout so inner pages share
 * lightweight, non-intrusive ivory parchment texture, thin gold corner filigree,
 * and faint literary illustrations without crowding content or lowering contrast.
 */
export function LiteraryBackdrop() {
  return (
    <div
      className="no-print pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Subtle vertical gold margin hairlines on wide screens */}
      <div className="mx-auto hidden h-full max-w-[1440px] border-x border-[#C6A46A]/12 xl:block" />

      {/* Top-left subtle quill & inkwell */}
      <QuillInkwellSvg className="absolute -left-8 top-20 w-36 opacity-[0.075] sm:-left-4 sm:w-48 lg:w-60 lg:opacity-[0.09]" />

      {/* Top-right faint open manuscript book */}
      <OpenBookManuscriptSvg className="absolute -right-12 top-24 w-48 opacity-[0.065] sm:-right-6 sm:w-64 lg:w-80 lg:opacity-[0.08]" />

      {/* Bottom-left stacked books silhouette */}
      <StackedBooksSvg className="absolute -left-6 bottom-10 hidden w-48 opacity-[0.065] md:block lg:w-60 lg:opacity-[0.08]" />

      {/* Bottom-right quill watermark */}
      <QuillInkwellSvg className="absolute -right-8 bottom-8 hidden w-44 -scale-x-100 opacity-[0.06] md:block lg:w-56 lg:opacity-[0.075]" />
    </div>
  );
}

/**
 * Subtle gold-leaf & ivory literary ornament watermark tailored for the dark navy footer
 * (open antique book, fountain quill pen, and manuscript page lines).
 */
export function FooterLiteraryWatermark() {
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Top thin inner gold hairline highlight */}
      <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#C6A46A]/65 to-transparent" />
      <div className="absolute inset-x-0 top-[5px] h-px bg-gradient-to-r from-transparent via-[#E5C895]/20 to-transparent" />

      {/* Left margin subtle manuscript ruled lines & quill silhouette */}
      <svg
        viewBox="0 0 220 220"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="absolute -left-8 top-4 w-44 opacity-[0.055] sm:w-52 lg:opacity-[0.07]"
      >
        <path
          d="M28 188 C58 134 94 76 156 22"
          stroke="#E5C895"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M52 146 C44 108 74 54 156 22 C136 72 110 114 78 138 C68 144 60 146 52 146 Z"
          fill="#C6A46A"
          fillOpacity="0.35"
          stroke="#E5C895"
          strokeWidth="1"
        />
        <path
          d="M16 172 H130 M16 188 H112 M16 204 H92"
          stroke="#C6A46A"
          strokeWidth="0.9"
          strokeDasharray="2 4"
        />
      </svg>

      {/* Bottom-right open book & literary bookmark watermark */}
      <svg
        viewBox="0 0 380 230"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="absolute -bottom-6 -right-10 w-64 opacity-[0.065] sm:-right-4 sm:w-80 lg:w-96 lg:opacity-[0.08]"
      >
        <path
          d="M190 48 C144 28 76 30 24 48 L12 182 C68 164 140 164 190 190 C240 164 312 164 368 182 L356 48 C304 30 236 28 190 48 Z"
          fill="#E5C895"
          fillOpacity="0.16"
          stroke="#E5C895"
          strokeWidth="1.2"
        />
        <path
          d="M12 182 L8 194 C66 177 138 177 190 202 C242 177 314 177 372 194 L368 182"
          stroke="#C6A46A"
          strokeWidth="1.1"
        />
        <path d="M190 48 L190 190" stroke="#E5C895" strokeWidth="1.1" opacity="0.7" />
        <g stroke="#E5C895" strokeWidth="0.9" strokeLinecap="round" opacity="0.65">
          <path d="M46 72 C88 62 132 63 168 74" />
          <path d="M44 90 C86 80 130 81 168 92" />
          <path d="M42 108 C84 98 128 99 168 110" />
          <path d="M40 126 C82 116 126 117 168 128" />
          <path d="M38 144 C80 134 124 135 168 146" />
          <path d="M212 74 C248 63 292 62 334 72" />
          <path d="M212 92 C250 81 294 80 336 90" />
          <path d="M212 110 C252 99 296 98 338 108" />
          <path d="M212 128 C254 117 298 116 340 126" />
          <path d="M212 146 C256 135 300 134 342 144" />
        </g>
        <path
          d="M190 184 L208 224 L196 216 L186 226 Z"
          fill="#C6A46A"
          fillOpacity="0.45"
          stroke="#E5C895"
          strokeWidth="0.9"
        />
      </svg>
    </div>
  );
}
