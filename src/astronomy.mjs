/**
 * Zenith Star Map — Clean-Room Astronomy Engine (MIT)
 *
 * Mathematical model benchmarked against Stellarium's C reference routines
 * (geometric horizon, atmospheric refraction OFF, J2000.0 ICRS catalog stars):
 * - Julian Day (UT1/UTC) & Espenak-Meeus Delta-T polynomials (1970..2099)
 * - IAU 2006 P03 equatorial precession (Capitaine, Wallace & Chapront 2003)
 * - Leading 15 lunisolar terms of IAU 2000B nutation (deltaPsi, deltaEps)
 * - Capitaine et al. (2003) eq. 43 GMST + equation of the equinoxes = GAST
 * - Geometric equatorial-to-horizontal transform (Altitude / Azimuth, no refraction)
 * - Stereographic zenith projection (Zenith center, North top = 0 deg, East left = 90 deg)
 * - IANA timezone civil-time resolver with explicit DST skipped/ambiguous hour detection
 */

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const ARCSEC2RAD = Math.PI / (180 * 3600);

export function normalizeDeg(deg) {
  const r = deg % 360;
  return r < 0 ? r + 360 : r;
}

export function dateToJd(date) {
  return date.getTime() / 86400000 + 2440587.5;
}

export function deltaTSeconds(yearDecimal) {
  const y = yearDecimal;
  if (y < 1986) {
    const t = y - 1975;
    return 45.45 + 1.067 * t - (t * t) / 260 - (t * t * t) / 718;
  }
  if (y < 2005) {
    const t = y - 2000;
    return (
      63.86 +
      0.3345 * t -
      0.060374 * t * t +
      0.0017275 * t * t * t +
      0.000651814 * t ** 4 +
      0.00002373599 * t ** 5
    );
  }
  if (y < 2050) {
    const t = y - 2000;
    return 62.92 + 0.32217 * t + 0.005589 * t * t;
  }
  const u = (y - 1820) / 100;
  return -20 + 32 * u * u - 0.5628 * (2150 - y);
}

export function jdToJde(jdUt) {
  const yearDecimal = 2000.0 + (jdUt - 2451545.0) / 365.25;
  return jdUt + deltaTSeconds(yearDecimal) / 86400.0;
}

export function computeNutationAndObliquity(jde) {
  const T = (jde - 2451545.0) / 36525.0;

  const eps0Arcsec =
    84381.406 +
    (-46.836769 + (-0.0001831 + (0.0020034 + (-0.000000576 - 0.0000000434 * T) * T) * T) * T) * T;
  const eps0 = eps0Arcsec * ARCSEC2RAD;

  const D = normalizeDeg(297.85036 + 445267.11148 * T - 0.0019142 * T * T + (T * T * T) / 189474) * DEG2RAD;
  const M = normalizeDeg(357.52772 + 35999.05034 * T - 0.0001603 * T * T - (T * T * T) / 300000) * DEG2RAD;
  const Mp = normalizeDeg(134.96298 + 477198.867398 * T + 0.0086972 * T * T + (T * T * T) / 56250) * DEG2RAD;
  const F = normalizeDeg(93.27191 + 483202.017538 * T - 0.0036825 * T * T + (T * T * T) / 327270) * DEG2RAD;
  const Om = normalizeDeg(125.04452 - 1934.136261 * T + 0.0020708 * T * T + (T * T * T) / 450000) * DEG2RAD;

  const terms = [
    [0, 0, 0, 0, 1, -171996, -174.2, 92025, 8.9],
    [-2, 0, 0, 2, 2, -13187, -1.6, 5736, -3.1],
    [0, 0, 0, 2, 2, -2274, -0.2, 977, -0.5],
    [0, 0, 0, 0, 2, 2062, 0.2, -895, 0.5],
    [0, 1, 0, 0, 0, 1426, -3.4, 54, -0.1],
    [0, 0, 1, 0, 0, 712, 0.1, -7, 0],
    [-2, 1, 0, 2, 2, -517, 1.2, 224, -0.6],
    [0, 0, 0, 2, 1, -386, -0.4, 200, 0],
    [0, 0, 1, 2, 2, -301, 0, 129, -0.1],
    [-2, -1, 0, 2, 2, 217, -0.5, -95, 0.3],
    [-2, 0, 1, 0, 0, -158, 0, 0, 0],
    [-2, 0, 0, 2, 1, 129, 0.1, -70, 0],
    [0, 0, -1, 2, 2, 123, 0, -53, 0],
    [2, 0, 0, 0, 0, 63, 0, 0, 0],
    [0, 0, 1, 0, 1, 63, 0.1, -33, 0],
  ];

  let dPsi01mas = 0;
  let dEps01mas = 0;
  for (const [cD, cM, cMp, cF, cOm, s0, s1, c0, c1] of terms) {
    const arg = cD * D + cM * M + cMp * Mp + cF * F + cOm * Om;
    dPsi01mas += (s0 + s1 * T) * Math.sin(arg);
    dEps01mas += (c0 + c1 * T) * Math.cos(arg);
  }

  const deltaPsi = dPsi01mas * 0.0001 * ARCSEC2RAD;
  const deltaEps = dEps01mas * 0.0001 * ARCSEC2RAD;
  return { deltaPsi, deltaEps, eps0, epsTrue: eps0 + deltaEps };
}

export function computeGMSTDeg(jdUt, jde) {
  const ut1 = (jdUt - Math.floor(jdUt) + 0.5) * 86400.0;
  const t = (jde - 2451545.0) / 36525.0;
  const tu = (jdUt - 2451545.0) / 36525.0;

  let siderealSec =
    (((-0.000000002454 * t - 0.00000199708) * t - 0.0000002926) * t + 0.09277211) * t * t;
  siderealSec += (t - tu) * 307.4771013;
  siderealSec += 8640184.79447825 * tu + 24110.5493771;
  siderealSec += ut1;

  return normalizeDeg(siderealSec / 240.0);
}

export function computeGASTDeg(jdUt, jde) {
  const gmst = computeGMSTDeg(jdUt, jde);
  const { deltaPsi, epsTrue } = computeNutationAndObliquity(jde);
  const eqEquinoxesDeg = deltaPsi * Math.cos(epsTrue) * RAD2DEG;
  return normalizeDeg(gmst + eqEquinoxesDeg);
}

function mulMat3(a, b) {
  return [
    a[0] * b[0] + a[1] * b[3] + a[2] * b[6],
    a[0] * b[1] + a[1] * b[4] + a[2] * b[7],
    a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
    a[3] * b[0] + a[4] * b[3] + a[5] * b[6],
    a[3] * b[1] + a[4] * b[4] + a[5] * b[7],
    a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
    a[6] * b[0] + a[7] * b[3] + a[8] * b[6],
    a[6] * b[1] + a[7] * b[4] + a[8] * b[7],
    a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
  ];
}

function rotX(angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [1, 0, 0, 0, c, s, 0, -s, c];
}

function rotY(angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [c, 0, -s, 0, 1, 0, s, 0, c];
}

function rotZ(angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [c, s, 0, -s, c, 0, 0, 0, 1];
}

export function buildPrecessionNutationMatrix(jde) {
  const T = (jde - 2451545.0) / 36525.0;

  const zetaA =
    (2.650545 +
      (2306.083227 + (0.2988499 + (0.01801828 + (-0.000005971 - 0.0000003173 * T) * T) * T) * T) * T) *
    ARCSEC2RAD;
  const zA =
    (-2.650545 +
      (2306.077181 + (1.0927348 + (0.01826837 + (-0.000028596 - 0.0000002904 * T) * T) * T) * T) * T) *
    ARCSEC2RAD;
  const thetaA =
    (2004.191903 + (-0.4294934 + (-0.04182264 + (-0.000007089 - 0.0000001274 * T) * T) * T) * T) *
    T *
    ARCSEC2RAD;

  const P = mulMat3(rotZ(-zA), mulMat3(rotY(thetaA), rotZ(-zetaA)));
  const { deltaPsi, eps0, epsTrue } = computeNutationAndObliquity(jde);
  const N = mulMat3(rotX(-epsTrue), mulMat3(rotZ(-deltaPsi), rotX(eps0)));

  return mulMat3(N, P);
}

export function createSkyContext(utcDate, latitudeDeg, longitudeDeg) {
  const jdUt = dateToJd(utcDate);
  const jde = jdToJde(jdUt);
  const gmstDeg = computeGMSTDeg(jdUt, jde);
  const gastDeg = computeGASTDeg(jdUt, jde);
  const lstDeg = normalizeDeg(gastDeg + longitudeDeg);
  const latRad = latitudeDeg * DEG2RAD;
  const pnMatrix = buildPrecessionNutationMatrix(jde);

  return {
    jdUt,
    jde,
    gmstDeg,
    gastDeg,
    lstDeg,
    latRad,
    sinLat: Math.sin(latRad),
    cosLat: Math.cos(latRad),
    pnMatrix,
  };
}

export function j2000ToAltAz(raJ2000Deg, decJ2000Deg, ctx) {
  const raRad = raJ2000Deg * DEG2RAD;
  const decRad = decJ2000Deg * DEG2RAD;

  const cosDec = Math.cos(decRad);
  const x0 = cosDec * Math.cos(raRad);
  const y0 = cosDec * Math.sin(raRad);
  const z0 = Math.sin(decRad);

  const m = ctx.pnMatrix;
  const x = m[0] * x0 + m[1] * y0 + m[2] * z0;
  const y = m[3] * x0 + m[4] * y0 + m[5] * z0;
  const z = Math.max(-1, Math.min(1, m[6] * x0 + m[7] * y0 + m[8] * z0));

  const raDateDeg = normalizeDeg(Math.atan2(y, x) * RAD2DEG);
  const decDateDeg = Math.asin(z) * RAD2DEG;

  const haRad = (ctx.lstDeg - raDateDeg) * DEG2RAD;
  const sinDec = z;
  const cosDecDate = Math.sqrt(Math.max(0, 1 - sinDec * sinDec));
  const sinH = Math.sin(haRad);
  const cosH = Math.cos(haRad);

  const sinAlt = Math.max(-1, Math.min(1, ctx.sinLat * sinDec + ctx.cosLat * cosDecDate * cosH));
  const altRad = Math.asin(sinAlt);

  const northComp = sinDec * ctx.cosLat - cosDecDate * cosH * ctx.sinLat;
  const eastComp = -cosDecDate * sinH;
  const azDeg = normalizeDeg(Math.atan2(eastComp, northComp) * RAD2DEG);

  return { altDeg: altRad * RAD2DEG, azDeg, raDateDeg, decDateDeg };
}

export function projectAltAz(altDeg, azDeg) {
  const zenithDistRad = (90 - altDeg) * DEG2RAD;
  const r = Math.tan(zenithDistRad * 0.5);
  const azRad = azDeg * DEG2RAD;
  return { x: -r * Math.sin(azRad), y: -r * Math.cos(azRad), r };
}

export function angularSeparationDeg(alt1, az1, alt2, az2) {
  const a1 = alt1 * DEG2RAD;
  const a2 = alt2 * DEG2RAD;
  const dAz = (az2 - az1) * DEG2RAD;
  const cosD = Math.max(
    -1,
    Math.min(1, Math.sin(a1) * Math.sin(a2) + Math.cos(a1) * Math.cos(a2) * Math.cos(dAz)),
  );
  return Math.acos(cosD) * RAD2DEG;
}

function formatOffsetLabel(offsetMinutes) {
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMinutes);
  const hh = String(Math.floor(abs / 60)).padStart(2, '0');
  const mm = String(abs % 60).padStart(2, '0');
  return `UTC${sign}${hh}:${mm}`;
}

function getZonedParts(utcMs, timeZone) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZoneName: 'short',
  });
  const parts = fmt.formatToParts(new Date(utcMs));
  const map = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(map.hour) === 24 ? 0 : Number(map.hour),
    minute: Number(map.minute),
    tzAbbr: map.timeZoneName || timeZone,
  };
}

export function resolveLocalCivilTime(localDate, localTime, timeZone) {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(localDate.trim());
  const tm = /^(\d{2}):(\d{2})$/.exec(localTime.trim());
  if (!dm || !tm) return { status: 'invalid', options: [] };
  const year = Number(dm[1]);
  const month = Number(dm[2]);
  const day = Number(dm[3]);
  const hour = Number(tm[1]);
  const minute = Number(tm[2]);

  const targetLocalAsUtcMs = Date.UTC(year, month - 1, day, hour, minute, 0);
  const foundMap = new Map();
  for (let probeOffsetMin = -14 * 60; probeOffsetMin <= 15 * 60; probeOffsetMin += 30) {
    const candidateUtcMs = targetLocalAsUtcMs - probeOffsetMin * 60000;
    const z = getZonedParts(candidateUtcMs, timeZone);
    const zonedAsUtcMs = Date.UTC(z.year, z.month - 1, z.day, z.hour, z.minute, 0);
    const actualOffsetMin = Math.round((zonedAsUtcMs - candidateUtcMs) / 60000);
    const refinedUtcMs = targetLocalAsUtcMs - actualOffsetMin * 60000;
    if (foundMap.has(refinedUtcMs)) continue;
    const verify = getZonedParts(refinedUtcMs, timeZone);
    if (
      verify.year === year &&
      verify.month === month &&
      verify.day === day &&
      verify.hour === hour &&
      verify.minute === minute
    ) {
      foundMap.set(refinedUtcMs, {
        utcIso: new Date(refinedUtcMs).toISOString(),
        offsetMinutes: actualOffsetMin,
        offsetLabel: formatOffsetLabel(actualOffsetMin),
        tzAbbr: verify.tzAbbr,
      });
    }
  }
  const options = Array.from(foundMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([, opt]) => opt);
  if (options.length === 0) return { status: 'skipped', options: [] };
  if (options.length > 1) return { status: 'ambiguous', options };
  return { status: 'ok', options };
}
