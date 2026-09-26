/**
 * Envío de correos (HU-29). Usa el servidor SMTP configurado en .env; por defecto
 * Mailpit en localhost:1025 (bandeja de pruebas en http://localhost:8025).
 * Si el servidor no responde, el correo se guarda como archivo .eml en
 * storage/correos/ para que no se pierda y se pueda abrir con cualquier cliente.
 */
import nodemailer from 'nodemailer';
import { guardarArchivo } from '../../shared/storage.js';

export interface Correo {
  para: string[];
  asunto: string;
  html: string;
  texto: string;
}

export interface ResultadoCorreo {
  enviado: boolean;
  destinatarios: string[];
  archivo?: string;
  error?: string;
}

function transporte() {
  const puerto = Number(process.env.SMTP_PUERTO ?? 1025);
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST ?? 'localhost',
    port: puerto,
    secure: puerto === 465,
    auth: process.env.SMTP_USUARIO
      ? { user: process.env.SMTP_USUARIO, pass: process.env.SMTP_CONTRASENA ?? '' }
      : undefined,
    connectionTimeout: 5000,
    greetingTimeout: 5000,
  });
}

const remitente = () => process.env.SMTP_REMITENTE ?? 'SIGAT Altovalle <sigat@altovalle.co>';

export async function enviarCorreo(correo: Correo): Promise<ResultadoCorreo> {
  const mensaje = {
    from: remitente(),
    to: correo.para.join(', '),
    subject: correo.asunto,
    html: correo.html,
    text: correo.texto,
  };
  if (process.env.SMTP_DESACTIVADO !== 'true') {
    try {
      await transporte().sendMail(mensaje);
      return { enviado: true, destinatarios: correo.para };
    } catch (e) {
      return guardarEml(mensaje, correo.para, (e as Error).message);
    }
  }
  return guardarEml(mensaje, correo.para, 'Envío SMTP desactivado (SMTP_DESACTIVADO=true).');
}

async function guardarEml(
  mensaje: Parameters<ReturnType<typeof transporte>['sendMail']>[0],
  para: string[],
  error: string,
) {
  const info = await nodemailer
    .createTransport({ streamTransport: true, buffer: true, newline: 'windows' })
    .sendMail(mensaje);
  const archivo = `correos/${new Date().toISOString().replace(/[:.]/g, '-')}.eml`;
  await guardarArchivo(archivo, info.message as Buffer);
  return { enviado: false, destinatarios: para, archivo, error };
}
