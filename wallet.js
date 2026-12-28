// Document wallet: Apple Wallet (.pkpass) and Google Wallet save links.
// Apple needs a Pass Type ID certificate and key; Google needs an issuer ID
// and a service account key. See docs/CURRENT-FEATURES.md for the settings.
const enc = new TextEncoder();
const WWDR_G4 = `-----BEGIN CERTIFICATE-----
MIIEVTCCAz2gAwIBAgIUE9x3lVJx5T3GMujM/+Uh88zFztIwDQYJKoZIhvcNAQEL
BQAwYjELMAkGA1UEBhMCVVMxEzARBgNVBAoTCkFwcGxlIEluYy4xJjAkBgNVBAsT
HUFwcGxlIENlcnRpZmljYXRpb24gQXV0aG9yaXR5MRYwFAYDVQQDEw1BcHBsZSBS
b290IENBMB4XDTIwMTIxNjE5MzYwNFoXDTMwMTIxMDAwMDAwMFowdTFEMEIGA1UE
Aww7QXBwbGUgV29ybGR3aWRlIERldmVsb3BlciBSZWxhdGlvbnMgQ2VydGlmaWNh
dGlvbiBBdXRob3JpdHkxCzAJBgNVBAsMAkc0MRMwEQYDVQQKDApBcHBsZSBJbmMu
MQswCQYDVQQGEwJVUzCCASIwDQYJKoZIhvcNAQEBBQADggEPADCCAQoCggEBANAf
eKp6JzKwRl/nF3bYoJ0OKY6tPTKlxGs3yeRBkWq3eXFdDDQEYHX3rkOPR8SGHgjo
v9Y5Ui8eZ/xx8YJtPH4GUnadLLzVQ+mxtLxAOnhRXVGhJeG+bJGdayFZGEHVD41t
QSo5SiHgkJ9OE0/QjJoyuNdqkh4laqQyziIZhQVg3AJK8lrrd3kCfcCXVGySjnYB
5kaP5eYq+6KwrRitbTOFOCOL6oqW7Z+uZk+jDEAnbZXQYojZQykn/e2kv1MukBVl
PNkuYmQzHWxq3Y4hqqRfFcYw7V/mjDaSlLfcOQIA+2SM1AyB8j/VNJeHdSbCb64D
YyEMe9QbsWLFApy9/a8CAwEAAaOB7zCB7DASBgNVHRMBAf8ECDAGAQH/AgEAMB8G
A1UdIwQYMBaAFCvQaUeUdgn+9GuNLkCm90dNfwheMEQGCCsGAQUFBwEBBDgwNjA0
BggrBgEFBQcwAYYoaHR0cDovL29jc3AuYXBwbGUuY29tL29jc3AwMy1hcHBsZXJv
b3RjYTAuBgNVHR8EJzAlMCOgIaAfhh1odHRwOi8vY3JsLmFwcGxlLmNvbS9yb290
LmNybDAdBgNVHQ4EFgQUW9n6HeeaGgujmXYiUIY+kchbd6gwDgYDVR0PAQH/BAQD
AgEGMBAGCiqGSIb3Y2QGAgEEAgUAMA0GCSqGSIb3DQEBCwUAA4IBAQA/Vj2e5bbD
eeZFIGi9v3OLLBKeAuOugCKMBB7DUshwgKj7zqew1UJEggOCTwb8O0kU+9h0UoWv
p50h5wESA5/NQFjQAde/MoMrU1goPO6cn1R2PWQnxn6NHThNLa6B5rmluJyJlPef
x4elUWY0GzlxOSTjh2fvpbFoe4zuPfeutnvi0v/fYcZqdUmVIkSoBPyUuAsuORFJ
EtHlgepZAE9bPFo22noicwkJac3AfOriJP6YRLj477JxPxpd1F1+M02cHSS+APCQ
A1iZQT0xWmJArzmoUUOSqwSonMJNsUvSq3xKX+udO7xPiEAGE/+QF4oIRynoYpgp
pU8RBWk6z/Kf
-----END CERTIFICATE-----`;

export const appleReady = env => !!(env.APPLE_PASS_TYPE_ID && env.APPLE_TEAM_ID && env.APPLE_PASS_CERT && env.APPLE_PASS_KEY);
export const googleReady = env => !!(env.GOOGLE_WALLET_ISSUER_ID && env.GOOGLE_WALLET_KEY);

const cat = (...parts) => { let n = 0; for (const p of parts) n += p.length; const o = new Uint8Array(n); let i = 0; for (const p of parts) { o.set(p, i); i += p.length; } return o; };
const hex = async (alg, data) => [...new Uint8Array(await crypto.subtle.digest(alg, data))].map(x => x.toString(16).padStart(2, '0')).join('');
const fmtDate = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

// --- minimal DER writer (enough for CMS SignedData) ---
const derLen = n => n < 128 ? [n] : n < 256 ? [0x81, n] : [0x82, n >> 8, n & 255];
const tlv = (tag, bytes) => cat(Uint8Array.of(tag, ...derLen(bytes.length)), bytes);
const seq = (...p) => tlv(0x30, cat(...p));
const set = (...p) => tlv(0x31, cat(...p));
const nul = () => Uint8Array.of(5, 0);
const oct = b => tlv(0x04, b);
const oid = s => { const a = s.split('.').map(Number), out = [a[0] * 40 + a[1]]; for (const v of a.slice(2)) { if (v < 128) { out.push(v); continue; } const t = [v & 127]; let x = v >> 7; while (x) { t.unshift((x & 127) | 128); x >>= 7; } out.push(...t); } return tlv(0x06, Uint8Array.from(out)); };
const int = n => { const b = []; do { b.unshift(n & 255); n = Math.floor(n / 256); } while (n); if (b[0] & 128) b.unshift(0); return tlv(0x02, Uint8Array.from(b)); };
const utcTime = d => { const p = n => String(n).padStart(2, '0'); return tlv(0x17, enc.encode(String(d.getUTCFullYear()).slice(2) + p(d.getUTCMonth() + 1) + p(d.getUTCDate()) + p(d.getUTCHours()) + p(d.getUTCMinutes()) + p(d.getUTCSeconds()) + 'Z')); };
const algSha256 = () => seq(oid('2.16.840.1.101.3.4.2.1'), nul());
const algRsa = () => seq(oid('1.2.840.113549.1.1.1'), nul());
const OID_DATA = '1.2.840.113549.1.7.1', OID_SIGNED = '1.2.840.113549.1.7.2';

const pemToDer = pem => { const m = String(pem).replace(/\\n/g, '\n').match(/-----BEGIN [A-Z0-9 ]+-----([\s\S]+?)-----END [A-Z0-9 ]+-----/); if (!m) throw Error('The wallet key or certificate is not valid PEM'); return Uint8Array.from(atob(m[1].replace(/\s+/g, '')), c => c.charCodeAt(0)); };
function readTLV(b, off) { const tag = b[off], l1 = b[off + 1]; let len, h = 2; if (l1 & 128) { const n = l1 & 127; len = 0; for (let i = 0; i < n; i++) len = len * 256 + b[off + 2 + i]; h = 2 + n; } else len = l1; return { tag, start: off, hdr: h, len, end: off + h + len }; }
function issuerSerial(cert) {
 const c = readTLV(cert, 0), tbs = readTLV(cert, c.start + c.hdr);
 let p = tbs.start + tbs.hdr, t = readTLV(cert, p);
 if (t.tag === 0xa0) { p = t.end; t = readTLV(cert, p); }
 const serial = cert.slice(t.start, t.end); p = t.end;
 p = readTLV(cert, p).end; // signature algorithm
 const issuerTlv = readTLV(cert, p);
 return { issuer: cert.slice(issuerTlv.start, issuerTlv.end), serial };
}
const cmpBytes = (a, b) => { for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] - b[i]; return a.length - b.length; };

// Detached PKCS#7 / CMS SignedData over manifest.json (SHA-256, RSA).
export async function cmsSign(manifest, certPem, keyPem, wwdrPem) {
 const signer = pemToDer(certPem), wwdr = pemToDer(wwdrPem);
 let keyDer = pemToDer(keyPem);
 if (/BEGIN RSA PRIVATE KEY/.test(keyPem)) keyDer = seq(int(0), algRsa(), oct(keyDer));
 const key = await crypto.subtle.importKey('pkcs8', keyDer, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
 const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', manifest));
 const attrs = [
  seq(oid('1.2.840.113549.1.9.3'), set(oid(OID_DATA))),
  seq(oid('1.2.840.113549.1.9.4'), set(oct(digest))),
  seq(oid('1.2.840.113549.1.9.5'), set(utcTime(new Date())))
 ].sort(cmpBytes);
 const attrBody = cat(...attrs);
 const signedSet = tlv(0x31, attrBody);
 const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, signedSet));
 const { issuer, serial } = issuerSerial(signer);
 const signerInfo = seq(int(1), seq(issuer, serial), algSha256(), tlv(0xa0, attrBody), algRsa(), oct(sig));
 const signedData = seq(int(1), set(algSha256()), seq(oid(OID_DATA)), tlv(0xa0, cat(signer, wwdr)), set(signerInfo));
 return seq(oid(OID_SIGNED), tlv(0xa0, signedData));
}

// --- tiny ZIP writer (no compression) ---
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
export function zip(files) {
 const d = new Date(), time = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xFFFF, date = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xFFFF;
 const u16 = n => Uint8Array.of(n & 255, (n >> 8) & 255), u32 = n => Uint8Array.of(n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >> 24) & 255);
 const parts = [], central = []; let off = 0;
 for (const f of files) {
  const name = enc.encode(f.name), crc = crc32(f.data), size = f.data.length;
  const lh = cat(u32(0x04034b50), u16(20), u16(0), u16(0), u16(time), u16(date), u32(crc), u32(size), u32(size), u16(name.length), u16(0), name);
  parts.push(lh, f.data);
  central.push(cat(u32(0x02014b50), u16(20), u16(20), u16(0), u16(0), u16(time), u16(date), u32(crc), u32(size), u32(size), u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(off), name));
  off += lh.length + size;
 }
 const cd = cat(...central);
 parts.push(cd, cat(u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length), u32(cd.length), u32(off), u16(0)));
 return cat(...parts);
}

// Build a .pkpass file. load(url) returns image bytes.
export async function applePass(env, base, doc, load) {
 const qr = base + '/?check=' + encodeURIComponent(doc.code);
 const barcode = { format: 'PKBarcodeFormatQR', message: qr, messageEncoding: 'iso-8859-1', altText: doc.code };
 const pass = {
  formatVersion: 1, passTypeIdentifier: env.APPLE_PASS_TYPE_ID, teamIdentifier: env.APPLE_TEAM_ID,
  serialNumber: doc.code + '-' + (doc.until || 0), organizationName: 'Government of Eelam',
  description: doc.title + ' - ' + doc.name, logoText: 'Kingdom of Eelam',
  foregroundColor: 'rgb(34,35,40)', backgroundColor: 'rgb(255,255,255)', labelColor: 'rgb(141,21,58)',
  storeCard: {
   primaryFields: [{ key: 'name', label: 'NAME', value: doc.name || '-' }],
   secondaryFields: [{ key: 'doc', label: 'DOCUMENT', value: doc.title }, { key: 'code', label: 'CODE', value: doc.code }],
   auxiliaryFields: doc.until ? [{ key: 'until', label: 'VALID UNTIL', value: fmtDate(doc.until) }] : [],
   backFields: [{ key: 'verify', label: 'Verify', value: qr }, ...(doc.extra ? [{ key: 'extra', label: 'Details', value: doc.extra }] : [])]
  },
  barcode, barcodes: [barcode]
 };
 const files = [{ name: 'pass.json', data: enc.encode(JSON.stringify(pass)) }];
 for (const n of ['icon.png', 'icon@2x.png', 'icon@3x.png']) files.push({ name: n, data: await load('/icons/wallet/' + n) });
 const manifest = {};
 for (const f of files) manifest[f.name] = await hex('SHA-1', f.data);
 const manifestBytes = enc.encode(JSON.stringify(manifest));
 const signature = await cmsSign(manifestBytes, env.APPLE_PASS_CERT, env.APPLE_PASS_KEY, env.APPLE_WWDR_CERT || WWDR_G4);
 return zip([...files, { name: 'manifest.json', data: manifestBytes }, { name: 'signature', data: signature }]);
}

const b64url = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
// Signed "Save to Google Wallet" link (RS256 JWT with the service account key).
export async function googleSaveUrl(env, base, doc) {
 const issuer = String(env.GOOGLE_WALLET_ISSUER_ID).trim();
 let raw = String(env.GOOGLE_WALLET_KEY).trim();
 if (!raw.startsWith('{')) raw = atob(raw.replace(/\\n/g, ''));
 const sa = JSON.parse(raw);
 const key = await crypto.subtle.importKey('pkcs8', pemToDer(sa.private_key), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
 const origin = new URL(base).origin, qr = origin + '/?check=' + encodeURIComponent(doc.code);
 const suffix = doc.code.replace(/[^A-Za-z0-9._-]/g, '-');
 const classId = issuer + '.eelam-gov-document';
 const text = [{ id: 'code', header: 'Code', body: doc.code }];
 if (doc.extra) text.push({ id: 'class', header: 'Details', body: doc.extra });
 if (doc.until) text.push({ id: 'until', header: 'Valid until', body: fmtDate(doc.until) });
 const object = {
  id: classId + '.' + suffix + '-' + (doc.until || 0), classId, state: 'ACTIVE',
  cardTitle: { defaultValue: { language: 'en-US', value: 'Kingdom of Eelam' } },
  header: { defaultValue: { language: 'en-US', value: doc.title } },
  subheader: { defaultValue: { language: 'en-US', value: doc.name } },
  logo: { sourceUri: { uri: origin + '/icons/icon-192.png' }, contentDescription: { defaultValue: { language: 'en-US', value: 'National flag of Eelam' } } },
  hexBackgroundColor: '#8D153A',
  barcode: { type: 'QR_CODE', value: qr, alternateText: doc.code },
  textModulesData: text
 };
 const claims = { iss: sa.client_email, aud: 'google', origins: [origin], typ: 'savetowallet', iat: Math.floor(Date.now() / 1000), payload: { genericClasses: [{ id: classId }], genericObjects: [object] } };
 const head = b64url(enc.encode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))), body = b64url(enc.encode(JSON.stringify(claims)));
 const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, enc.encode(head + '.' + body));
 return 'https://pay.google.com/gp/v/save/' + head + '.' + body + '.' + b64url(sig);
}

// Find one of the signed-in user's own approved documents.
export async function findDoc(DB, s, raw) {
 const full = String(raw || '').toUpperCase().trim();
 if (!/^EE-[A-Z]{3}-[A-Z0-9]{6}(-P)?$/.test(full)) throw Error('Unknown document code');
 const passport = full.endsWith('-P'), code = passport ? full.slice(0, -2) : full, now = Date.now();
 const row = await DB.prepare('SELECT data FROM apps WHERE code=? AND who=?').bind(code, s.id).first();
 if (row) {
  const a = JSON.parse(row.data);
  if (a.who !== s.id || a.status !== 'Approved') throw Error('This document is not approved');
  if (passport) {
   if (a.type !== 'citizen' || !(a.passportUntil > now)) throw Error('No valid passport');
   return { code: full, title: 'Passport', name: a.name, until: a.passportUntil, extra: '' };
  }
  if (a.expires && a.expires < now) throw Error('This document has expired');
  const T = { citizen: 'National identity card', resident: 'Resident permit', visitor: 'Visitor visa', business: 'Business visa', diplomatic: 'Diplomatic visa', work: 'Work permit' };
  return { code: full, title: T[a.type] || 'Document', name: a.name, until: a.expires || 0, extra: '' };
 }
 const r = await DB.prepare('SELECT data FROM records WHERE code=? AND who=?').bind(code, s.id).first();
 if (r) {
  const x = JSON.parse(r.data), L = { driver: 'Driver licence', boat: 'Boat licence', air: 'Air licence' };
  if (!L[x.kind] || x.status !== 'Approved') throw Error('This licence is not approved');
  return { code: full, title: L[x.kind], name: x.fields.title || '', until: 0, extra: x.fields.lclass ? 'Class: ' + x.fields.lclass : '' };
 }
 throw Error('Document not found');
}

export async function wallet({ p, q, u, s, DB, env, BASE, send }) {
 if (!s) return send(401, { error: 'Sign in first' });
 if (p === '/api/wallet/status') return send(200, { apple: appleReady(env), google: googleReady(env) });
 const code = u.searchParams.get('code') || '';
 if (p === '/api/wallet/apple') {
  if (!appleReady(env)) return send(503, { error: 'Apple Wallet is not set up yet' });
  const doc = await findDoc(DB, s, code);
  const file = await applePass(env, BASE, doc, async url => {
   const r = await fetch(new URL(url, BASE).href);
   if (!r.ok) throw Error('Pass image not found');
   return new Uint8Array(await r.arrayBuffer());
  });
  return new Response(file, { headers: { 'Content-Type': 'application/vnd.apple.pkpass', 'Content-Disposition': `attachment; filename="${doc.code}.pkpass"`, 'Cache-Control': 'no-store' } });
 }
 if (p === '/api/wallet/google') {
  if (!googleReady(env)) return send(503, { error: 'Google Wallet is not set up yet' });
  const doc = await findDoc(DB, s, code);
  return send(200, { url: await googleSaveUrl(env, BASE, doc) });
 }
 return send(404, { error: 'Not found' });
}
