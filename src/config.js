// Web address used in share links. Empty = the address the game was opened from.
export const PUBLIC_URL = (import.meta.env || {}).VITE_PUBLIC_URL || '';
export const RELAY = 'wss://broker.hivemq.com:8884/mqtt';
export const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
/** Added to the addresses of pictures and voice clips; it changes when one of them does, so a phone never mixes old and new ones. */
export const MARK = typeof __MEDIA__ === 'string' ? '?' + __MEDIA__ : '';
/** Raise this with every change to the rules or messages: phones with different numbers tell each other to update. */
export const VER = 3;
