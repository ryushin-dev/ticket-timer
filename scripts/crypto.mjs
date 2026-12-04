import { webcrypto } from 'node:crypto';
import { gzipSync, gunzipSync } from 'node:zlib';
const subtle = webcrypto.subtle;
export const iterations = 600000;
const context = new TextEncoder().encode('ticket-pages-v1');
export async function derive(password, salt, usage) {
  const material = await subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, material, { name: 'AES-GCM', length: 256 }, false, [usage]);
}
export async function encrypt(html, password) {
  const salt = webcrypto.getRandomValues(new Uint8Array(16));
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const key = await derive(password, salt, 'encrypt');
  // 公開HTMLを小さくするため、暗号化の前にgzipで圧縮する（ブラウザ側はDecompressionStreamで展開）。
  const encrypted = await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: context }, key, gzipSync(Buffer.from(html), { level: 9 }));
  return { version: 2, compression: 'gzip', iterations, salt: Buffer.from(salt).toString('base64'), iv: Buffer.from(iv).toString('base64'), ciphertext: Buffer.from(encrypted).toString('base64') };
}
export async function decrypt(payload, password) {
  const key = await derive(password, Buffer.from(payload.salt, 'base64'), 'decrypt');
  const data = await subtle.decrypt({ name: 'AES-GCM', iv: Buffer.from(payload.iv, 'base64'), additionalData: context }, key, Buffer.from(payload.ciphertext, 'base64'));
  return new TextDecoder().decode(payload.compression === 'gzip' ? gunzipSync(Buffer.from(data)) : data);
}
