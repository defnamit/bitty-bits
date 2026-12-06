export type Kind = 'text' | 'image' | 'pdf' | 'audio';
export interface Pixels { data: Uint8ClampedArray; width: number; height: number }
export interface EncodeResult { pixels: Pixels; payloadBytes: number; container: Uint8Array }
export interface DecodeResult { kind: Kind; encrypted: boolean; text?: string; name?: string; mime?: string; data?: Uint8Array; expires?: number }
