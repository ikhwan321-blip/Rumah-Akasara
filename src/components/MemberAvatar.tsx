import React, { useEffect, useMemo, useState } from 'react';

export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';

interface MemberAvatarProps {
  memberId: string;
  fullName: string;
  photoUrl?: string | null;
  size?: AvatarSize;
  className?: string;
  onClick?: () => void;
  title?: string;
}

const SIZE_CLASSES: Record<AvatarSize, string> = {
  xs: 'size-8',
  sm: 'size-10',
  md: 'size-12',
  lg: 'size-14',
  xl: 'size-20',
  '2xl': 'size-28',
};

function fnv1aHash(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function inferFemaleHint(name: string): boolean | null {
  const lower = ` ${name.toLowerCase().replace(/[.,]/g, ' ')} `;
  const femaleTokens = [
    ' hj ',
    ' dra ',
    ' ibu ',
    ' siti ',
    ' nurul ',
    ' sri ',
    ' dewi ',
    ' rina ',
    ' rini ',
    ' ayu ',
    ' ani ',
    ' anni ',
    ' lilis ',
    ' putri ',
    ' ratna ',
    ' indah ',
    ' wahidah ',
    ' arie ',
    ' fatimah ',
    ' maya ',
    ' yanti ',
    ' widya ',
    ' widiastuti ',
    ' nita ',
    ' fitri ',
    ' fitriani ',
    ' rahma ',
    ' rahmawati ',
    ' sari ',
    ' wulan ',
    ' dian ',
    ' diah ',
    ' dini ',
    ' tina ',
    ' tini ',
    ' tri ',
    ' ningsih ',
    ' endah ',
    ' eni ',
    ' erni ',
    ' ermawangsa ',
    ' himmatul ',
    ' fauziah ',
    ' asmaniar ',
    ' lestari ',
    ' susanti ',
    ' susilawati ',
    ' yuli ',
    ' yulia ',
    ' yuliana ',
    ' kartika ',
    ' mulyati ',
    ' mulyani ',
    ' rohana ',
    ' rohani ',
    ' syarifah ',
    ' umi ',
    ' ummi ',
    ' khodijah ',
    ' aminah ',
    ' halimah ',
    ' latifah ',
    ' puspa ',
    ' melati ',
    ' anggraini ',
    ' puspita ',
    ' novita ',
    ' novi ',
    ' eka ',
    ' vera ',
    ' vina ',
    ' tika ',
    ' ita ',
    ' ida ',
    ' iis ',
    ' ina ',
    ' intan ',
    ' mutiara ',
    ' niken ',
    ' retno ',
    ' astuti ',
    ' wahyuni ',
  ];
  const maleTokens = [
    ' drs ',
    ' bpk ',
    ' pak ',
    ' maman ',
    ' wahyu ',
    ' nurhadi ',
    ' khairul ',
    ' agus ',
    ' budi ',
    ' ahmad ',
    ' muhammad ',
    ' mohammad ',
    ' dede ',
    ' dedi ',
    ' hendra ',
    ' joko ',
    ' teguh ',
    ' ikhwan ',
    ' andi ',
    ' eko ',
    ' mardian ',
    ' mugiriyanto ',
    ' suryaman ',
    ' widodo ',
    ' hari ',
    ' heri ',
    ' heru ',
    ' bambang ',
    ' slamet ',
    ' supriyadi ',
    ' suherman ',
    ' sudirman ',
    ' rudi ',
    ' riyan ',
    ' rizky ',
    ' arif ',
    ' arief ',
    ' fajar ',
    ' fadli ',
    ' farhan ',
    ' hadi ',
    ' hasan ',
    ' husein ',
    ' ibrahim ',
    ' ismail ',
    ' imam ',
    ' irfan ',
    ' yusuf ',
    ' zainal ',
    ' zaki ',
    ' taufiq ',
    ' taufik ',
    ' bayu ',
    ' bagas ',
    ' dimas ',
    ' doni ',
    ' putra ',
    ' pratama ',
    ' nugroho ',
    ' santoso ',
    ' saputra ',
    ' wijaya ',
    ' gunawan ',
    ' kurniawan ',
  ];

  if (femaleTokens.some((tok) => lower.includes(tok))) return true;
  if (maleTokens.some((tok) => lower.includes(tok))) return false;
  return null;
}

const BG_PALETTES = [
  ['#F5E9D3', '#E8D2AA'],
  ['#E8EFF7', '#CEDCEB'],
  ['#F6E6DF', '#E8C5B5'],
  ['#E6EFE9', '#C7DEC9'],
  ['#F3EAD8', '#DEC492'],
  ['#EAE7F4', '#D2CBE8'],
] as const;

const SKIN_TONES = [
  { base: '#FCDCC6', shadow: '#E8B899', blush: '#F49D8B' },
  { base: '#F5CBA9', shadow: '#DCA37A', blush: '#EC8D78' },
  { base: '#E9B993', shadow: '#C99068', blush: '#DF7F6A' },
  { base: '#DA9F78', shadow: '#B87B55', blush: '#D1705C' },
  { base: '#FDE4D2', shadow: '#ECC1A6', blush: '#F6A598' },
] as const;

const HAIR_COLORS = [
  { main: '#252834', highlight: '#3E4357' },
  { main: '#3B2820', highlight: '#5A3E33' },
  { main: '#1C2230', highlight: '#333E54' },
  { main: '#4A3123', highlight: '#6B4834' },
  { main: '#2F2623', highlight: '#4E403B' },
] as const;

const HIJAB_COLORS = [
  { main: '#1D3557', fold: '#14263F', edge: '#E5C895' },
  { main: '#A85239', fold: '#843D28', edge: '#F5E6D3' },
  { main: '#3D5A47', fold: '#2B4133', edge: '#E5DFCE' },
  { main: '#5D4769', fold: '#43324D', edge: '#EADBF2' },
  { main: '#7B4046', fold: '#5C2C31', edge: '#F6E0D6' },
  { main: '#2F4D6B', fold: '#20374F', edge: '#E5C895' },
] as const;

const OUTFIT_COLORS = [
  { coat: '#172B46', inner: '#F8F5ED', accent: '#C6A46A' },
  { coat: '#8C4A32', inner: '#FAF6EC', accent: '#E5C895' },
  { coat: '#2E4735', inner: '#F8F5ED', accent: '#D8B979' },
  { coat: '#334E68', inner: '#FFFDF8', accent: '#E09F7D' },
  { coat: '#6B3D2E', inner: '#F7F1E5', accent: '#C6A46A' },
  { coat: '#3F4B5B', inner: '#FAF6EC', accent: '#C66B4E' },
] as const;

export function MemberAvatar({
  memberId,
  fullName,
  photoUrl,
  size = 'sm',
  className = '',
  onClick,
  title,
}: MemberAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [photoUrl]);

  const safeMemberId = memberId || 'member';
  const safeFullName = fullName || 'Anggota MGMP';

  const traits = useMemo(() => {
    const seed = fnv1aHash(`${safeMemberId}|${safeFullName}`);
    const femaleHint = inferFemaleHint(safeFullName);
    const isFemale = femaleHint !== null ? femaleHint : seed % 2 === 1;
    const usesHijab = isFemale && ((seed >>> 3) % 10) < 6;
    const hairStyle = (seed >>> 5) % 4; // 0..3
    const bgIdx = (seed >>> 7) % BG_PALETTES.length;
    const skinIdx = (seed >>> 10) % SKIN_TONES.length;
    const hairIdx = (seed >>> 13) % HAIR_COLORS.length;
    const hijabIdx = (seed >>> 16) % HIJAB_COLORS.length;
    const outfitIdx = (seed >>> 19) % OUTFIT_COLORS.length;
    const hasGlasses = ((seed >>> 22) % 5) === 0;
    const smileStyle = (seed >>> 25) % 3;
    const hasHairClip = isFemale && !usesHijab && ((seed >>> 27) % 2) === 0;
    const uid = `av_${safeMemberId.replace(/[^a-zA-Z0-9_-]/g, '')}_${(seed % 9999).toString(36)}`;
    return {
      isFemale,
      usesHijab,
      hairStyle,
      bg: BG_PALETTES[bgIdx] ?? BG_PALETTES[0],
      skin: SKIN_TONES[skinIdx] ?? SKIN_TONES[0],
      hair: HAIR_COLORS[hairIdx] ?? HAIR_COLORS[0],
      hijab: HIJAB_COLORS[hijabIdx] ?? HIJAB_COLORS[0],
      outfit: OUTFIT_COLORS[outfitIdx] ?? OUTFIT_COLORS[0],
      hasGlasses,
      smileStyle,
      hasHairClip,
      uid,
    };
  }, [safeMemberId, safeFullName]);

  const showPhoto = Boolean(photoUrl && photoUrl.trim().length > 8 && !imgFailed);
  const sizeClass = SIZE_CLASSES[size] ?? SIZE_CLASSES.sm;

  const innerContent = showPhoto ? (
    <img
      src={photoUrl || undefined}
      alt={`Foto profil ${safeFullName}`}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
    />
  ) : (
    <svg
      viewBox="0 0 120 120"
      className="h-full w-full transition-transform duration-300 group-hover:scale-105"
      role="img"
      aria-label={`Avatar ilustrasi ${safeFullName}`}
    >
      <defs>
        <radialGradient id={`${traits.uid}_bg`} cx="35%" cy="28%" r="75%">
          <stop offset="0%" stopColor={traits.bg[0]} />
          <stop offset="100%" stopColor={traits.bg[1]} />
        </radialGradient>
        <radialGradient id={`${traits.uid}_skin`} cx="38%" cy="32%" r="70%">
          <stop offset="0%" stopColor={traits.skin.base} />
          <stop offset="100%" stopColor={traits.skin.shadow} />
        </radialGradient>
        <linearGradient id={`${traits.uid}_coat`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={traits.outfit.coat} />
          <stop offset="100%" stopColor="#0F1D30" stopOpacity="0.92" />
        </linearGradient>
      </defs>

      {/* Soft Pastel Backdrop */}
      <circle cx="60" cy="60" r="60" fill={`url(#${traits.uid}_bg)`} />
      <circle cx="24" cy="24" r="16" fill="#FFFFFF" fillOpacity="0.32" />

      {/* Back Hair / Hijab Drape */}
      {traits.usesHijab ? (
        <path
          d="M27 58 C27 32, 40 20, 60 20 C80 20, 93 32, 93 58 L95 96 C85 104, 35 104, 25 96 Z"
          fill={traits.hijab.fold}
        />
      ) : traits.isFemale ? (
        traits.hairStyle === 0 ? (
          <path
            d="M27 52 C27 29, 41 19, 60 19 C79 19, 93 29, 93 52 C95 72, 88 86, 82 90 L38 90 C32 86, 25 72, 27 52 Z"
            fill={traits.hair.main}
          />
        ) : traits.hairStyle === 1 ? (
          <>
            <circle cx="60" cy="21" r="12" fill={traits.hair.main} />
            <path
              d="M29 52 C29 31, 43 22, 60 22 C77 22, 91 31, 91 52 Z"
              fill={traits.hair.main}
            />
          </>
        ) : (
          <path
            d="M28 53 C28 30, 41 20, 60 20 C79 20, 92 30, 92 53 C92 66, 86 76, 80 80 L40 80 C34 76, 28 66, 28 53 Z"
            fill={traits.hair.main}
          />
        )
      ) : null}

      {/* Academic Blazer / Batik Collar Torso */}
      <path
        d="M20 120 C22 93, 38 83, 60 83 C82 83, 98 93, 100 120 Z"
        fill={`url(#${traits.uid}_coat)`}
      />
      <path d="M47 84 L60 105 L73 84 Z" fill={traits.outfit.inner} />
      <path d="M56 98 L60 116 L64 98 Z" fill={traits.outfit.accent} />
      {/* Lapel Pin */}
      <circle cx="76" cy="100" r="2.6" fill={traits.outfit.accent} />

      {/* Neck */}
      <rect x="52" y="71" width="16" height="17" rx="8" fill={traits.skin.shadow} />

      {/* Ears (visible when not wearing hijab) */}
      {!traits.usesHijab && (
        <>
          <circle cx="33" cy="56" r="6" fill={traits.skin.shadow} />
          <circle cx="87" cy="56" r="6" fill={traits.skin.shadow} />
        </>
      )}

      {/* Chibi Head */}
      <ellipse cx="60" cy="54" rx="26" ry="25" fill={`url(#${traits.uid}_skin)`} />

      {/* Cute Rosy Cheeks */}
      <ellipse cx="42" cy="60" rx="5.2" ry="3" fill={traits.skin.blush} fillOpacity="0.48" />
      <ellipse cx="78" cy="60" rx="5.2" ry="3" fill={traits.skin.blush} fillOpacity="0.48" />

      {/* Eyes with 3D Catchlights */}
      <g>
        <ellipse cx="48.5" cy="52" rx="4.1" ry="4.7" fill="#172B46" />
        <ellipse cx="71.5" cy="52" rx="4.1" ry="4.7" fill="#172B46" />
        <circle cx="47.2" cy="50.3" r="1.5" fill="#FFFFFF" />
        <circle cx="70.2" cy="50.3" r="1.5" fill="#FFFFFF" />
        <circle cx="50" cy="53.5" r="0.7" fill="#FFFFFF" fillOpacity="0.7" />
        <circle cx="73" cy="53.5" r="0.7" fill="#FFFFFF" fillOpacity="0.7" />
      </g>

      {/* Friendly Eyebrows */}
      <path
        d="M43 44.5 Q48.5 42 54 44.5"
        fill="none"
        stroke={traits.hair.main}
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M66 44.5 Q71.5 42 77 44.5"
        fill="none"
        stroke={traits.hair.main}
        strokeWidth="2.1"
        strokeLinecap="round"
      />

      {/* Tiny Soft Nose */}
      <path
        d="M58.5 57.5 Q60 59.5 61.5 57.5"
        fill="none"
        stroke={traits.skin.shadow}
        strokeWidth="1.8"
        strokeLinecap="round"
      />

      {/* Happy Smiling Mouth */}
      {traits.smileStyle === 0 ? (
        <path
          d="M52 64 Q60 71 68 64 Z"
          fill="#C66B4E"
          stroke="#8C4A32"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
      ) : traits.smileStyle === 1 ? (
        <path
          d="M53 64.5 Q60 70.5 67 64.5"
          fill="none"
          stroke="#8C4A32"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      ) : (
        <>
          <path
            d="M52.5 64 Q60 70.5 67.5 64 Z"
            fill="#FFFFFF"
            stroke="#8C4A32"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </>
      )}

      {/* Optional Academic Glasses */}
      {traits.hasGlasses && (
        <g stroke="#2C3545" strokeWidth="1.8" fill="none">
          <circle cx="48.5" cy="52" r="7.5" fill="#FFFFFF" fillOpacity="0.14" />
          <circle cx="71.5" cy="52" r="7.5" fill="#FFFFFF" fillOpacity="0.14" />
          <path d="M56 52 Q60 50.2 64 52" />
        </g>
      )}

      {/* Front Hair / Hijab Framing */}
      {traits.usesHijab ? (
        <>
          <path
            d="M31 54 C31 32, 43 22, 60 22 C77 22, 89 32, 89 54 C89 42, 78 33, 60 33 C42 33, 31 42, 31 54 Z"
            fill={traits.hijab.main}
          />
          <path
            d="M31 54 C30 74, 39 89, 60 91 C81 89, 90 74, 89 54 C86 70, 76 80, 60 80 C44 80, 34 70, 31 54 Z"
            fill={traits.hijab.main}
          />
          <path
            d="M42 86 Q60 95 78 86"
            fill="none"
            stroke={traits.hijab.edge}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </>
      ) : traits.isFemale ? (
        <>
          <path
            d="M32 49 C33 29, 45 21, 60 21 C76 21, 87 30, 88 49 C80 39, 69 36, 60 38 C50 36, 40 39, 32 49 Z"
            fill={traits.hair.main}
          />
          <path
            d="M44 29 Q60 24 75 31"
            fill="none"
            stroke={traits.hair.highlight}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          {traits.hasHairClip && (
            <rect x="74" y="34" width="7" height="3" rx="1.5" fill="#E5C895" />
          )}
        </>
      ) : traits.hairStyle === 0 ? (
        <>
          <path
            d="M33 47 C33 27, 45 20, 60 20 C76 20, 87 28, 87 47 C81 36, 70 33, 57 34 C46 35, 38 39, 33 47 Z"
            fill={traits.hair.main}
          />
          <path
            d="M44 28 Q60 23 76 30"
            fill="none"
            stroke={traits.hair.highlight}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </>
      ) : traits.hairStyle === 1 ? (
        <path
          d="M33 48 C32 30, 44 20, 60 20 C77 20, 88 30, 87 48 C83 37, 74 34, 64 35 C54 33, 41 35, 33 48 Z"
          fill={traits.hair.main}
        />
      ) : (
        <>
          <path
            d="M32 48 C34 26, 46 19, 61 20 C76 21, 87 29, 88 48 C80 39, 68 35, 58 37 C46 38, 39 41, 32 48 Z"
            fill={traits.hair.main}
          />
          <circle cx="48" cy="27" r="4.5" fill={traits.hair.highlight} fillOpacity="0.5" />
        </>
      )}
    </svg>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={title || `Lihat rincian & foto ${safeFullName}`}
        aria-label={title || `Lihat rincian ${safeFullName}`}
        className={`group relative shrink-0 overflow-hidden rounded-full border border-[#C6A46A]/60 bg-[#F8F5ED] shadow-xs ring-offset-2 transition-all hover:border-[#C66B4E] hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C66B4E] ${sizeClass} ${className}`}
      >
        {innerContent}
      </button>
    );
  }

  return (
    <div
      className={`group relative shrink-0 overflow-hidden rounded-full border border-[#C6A46A]/60 bg-[#F8F5ED] shadow-xs ${sizeClass} ${className}`}
      title={title}
    >
      {innerContent}
    </div>
  );
}
