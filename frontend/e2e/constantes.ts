import os from 'node:os';
import path from 'node:path';

/** Video con un código QR que Chrome usa como si fuera la cámara (HU-12). */
export const VIDEO_QR = path.join(os.tmpdir(), 'sigat-e2e-qr.mjpeg');
/** Código del activo que muestra ese video. */
export const CODIGO_EN_VIDEO = 'ALT-ESC-0001';
export const CONTRASENA = 'Altovalle2026*';
export const CAPTURAS = path.join('..', 'docs', 'capturas');
