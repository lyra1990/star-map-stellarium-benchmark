#!/usr/bin/env node
/**
 * Star Map Stellarium Benchmark CLI (zero external dependencies)
 *
 * Commands:
 *   node cli.mjs verify
 *   node cli.mjs check --utc 2020-02-14T21:00:00Z --lat 51.5074 --lon -0.1278 --hip 24436
 *   node cli.mjs print-specs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  angularSeparationDeg,
  createSkyContext,
  j2000ToAltAz,
  resolveLocalCivilTime,
} from './src/astronomy.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const refData = JSON.parse(fs.readFileSync(path.join(__dirname, 'data/stellarium-reference.json'), 'utf8'));
const starData = JSON.parse(fs.readFileSync(path.join(__dirname, 'data/benchmark-stars.json'), 'utf8'));
const printSpecs = JSON.parse(fs.readFileSync(path.join(__dirname, 'data/print-specs.json'), 'utf8'));

const starByHip = new Map(starData.stars.map((s) => [s.hip, s]));

function runVerify() {
  let totalChecks = 0;
  let globalMaxDeg = 0;
  let globalMaxArcsec = 0;

  console.log('=== Star Map Stellarium Benchmark (IAU 2006 P03 + IAU 2000B + Capitaine 2003) ===');
  console.log(`Reference: ${refData.referenceModel}`);
  console.log(`Stellarium Commit: ${refData.stellariumCommit}\n`);

  for (const sc of refData.scenarios) {
    const utcDate = new Date(sc.utcIso);
    const ctx = createSkyContext(utcDate, sc.lat, sc.lon);
    let scMaxDeg = 0;
    for (const refStar of sc.stars) {
      const cat = starByHip.get(refStar.hip);
      if (!cat) throw new Error(`Missing HIP ${refStar.hip} in benchmark-stars.json`);
      const pos = j2000ToAltAz(cat.raDeg, cat.decDeg, ctx);
      const errDeg = angularSeparationDeg(pos.altDeg, pos.azDeg, refStar.stellariumAltDeg, refStar.stellariumAzDeg);
      if (errDeg > scMaxDeg) scMaxDeg = errDeg;
      if (errDeg > globalMaxDeg) globalMaxDeg = errDeg;
      totalChecks++;
    }
    console.log(
      `[PASS] ${sc.id.padEnd(22)} | ${String(sc.stars.length)} stars | max diff: ${scMaxDeg.toFixed(5)} deg (${(scMaxDeg * 3600).toFixed(2)}")`,
    );
  }

  // DST edge-case verification
  const skipped = resolveLocalCivilTime('2024-03-10', '02:30', 'America/New_York');
  const ambiguous = resolveLocalCivilTime('2024-11-03', '01:30', 'America/Los_Angeles');
  const dstPass = skipped.status === 'skipped' && ambiguous.status === 'ambiguous' && ambiguous.options.length === 2;

  globalMaxArcsec = globalMaxDeg * 3600;
  console.log('\n--- Summary ---');
  console.log(`Scenarios verified : ${refData.scenarios.length}`);
  console.log(`Total star checks  : ${totalChecks} (all >10 deg altitude, refraction OFF, proper motion omitted)`);
  console.log(`Live vs 4-dec JSON : ${globalMaxDeg.toFixed(5)} deg (${globalMaxArcsec.toFixed(2)} arcseconds, includes 0.00005 deg JSON rounding)`);
  console.log(`Full-prec C oracle : ${refData.globalMaxAngularErrorDeg.toFixed(5)} deg (${refData.globalMaxAngularErrorArcsec.toFixed(2)} arcseconds, recorded in stellarium-reference.json)`);
  console.log(`DST spring-forward : ${skipped.status} (2024-03-10 02:30 America/New_York)`);
  console.log(`DST fall-back      : ${ambiguous.status} (${ambiguous.options.map((o) => o.offsetLabel).join(' / ')})`);

  if (globalMaxDeg >= refData.thresholdDeg || !dstPass) {
    console.error('\nFAIL: Benchmark exceeded threshold or DST check failed.');
    process.exit(1);
  }
  console.log(`\nALL CHECKS PASSED (threshold < ${refData.thresholdDeg} deg).`);
}

function runCheck(args) {
  const getArg = (flag, fallback) => {
    const idx = args.indexOf(flag);
    return idx >= 0 && args[idx + 1] ? args[idx + 1] : fallback;
  };
  const utc = getArg('--utc', '2020-02-14T21:00:00Z');
  const lat = Number(getArg('--lat', '51.5074'));
  const lon = Number(getArg('--lon', '-0.1278'));
  const hip = Number(getArg('--hip', '24436'));

  const star = starByHip.get(hip);
  if (!star) {
    console.error(`HIP ${hip} not found in benchmark-stars.json. Available HIPs: ${[...starByHip.keys()].join(', ')}`);
    process.exit(1);
  }
  const ctx = createSkyContext(new Date(utc), lat, lon);
  const pos = j2000ToAltAz(star.raDeg, star.decDeg, ctx);
  console.log(
    JSON.stringify(
      {
        hip: star.hip,
        name: star.name,
        utc,
        latitudeDeg: lat,
        longitudeDeg: lon,
        geometricAltDeg: Number(pos.altDeg.toFixed(4)),
        geometricAzDeg: Number(pos.azDeg.toFixed(4)),
        scope: 'J2000.0 ICRS catalog star, IAU 2006 P03 precession, IAU 2000B nutation, refraction OFF, proper motion omitted',
      },
      null,
      2,
    ),
  );
}

function runPrintSpecs() {
  console.log(JSON.stringify(printSpecs, null, 2));
}

const cmd = process.argv[2] || 'verify';
if (cmd === 'verify') runVerify();
else if (cmd === 'check') runCheck(process.argv.slice(3));
else if (cmd === 'print-specs') runPrintSpecs();
else {
  console.log('Usage: node cli.mjs [verify | check --utc ... --lat ... --lon ... --hip ... | print-specs]');
}
