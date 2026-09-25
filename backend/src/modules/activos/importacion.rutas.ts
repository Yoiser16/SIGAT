import { Router } from 'express';
import multer from 'multer';
import { solicitudInvalida } from '../../shared/errores.js';
import { requierePermiso, requiereSesion } from '../../shared/sesion.js';
import { uuid, z } from '../../shared/validar.js';
import { contexto } from '../auditoria/auditoria.servicio.js';
import { analizarArchivo, confirmarImportacion } from './importacion.servicio.js';

// HU-08: asistente de importación del inventario heredado.
export const rutasImportacion = Router();
rutasImportacion.use(requiereSesion, requierePermiso('activos:editar'));

const subida = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

// Paso 1 y 2: carga del archivo, vista previa y análisis (no crea nada todavía).
rutasImportacion.post('/vista-previa', subida.single('archivo'), async (req, res) => {
  const archivo = req.file;
  if (!archivo) throw solicitudInvalida('Adjunte el archivo de Excel en el campo "archivo".');
  if (!/\.xlsx$/i.test(archivo.originalname)) {
    throw solicitudInvalida('El archivo debe ser un libro de Excel (.xlsx).');
  }
  // multer entrega el nombre en latin1; se convierte a UTF-8 para conservar tildes.
  const nombre = Buffer.from(archivo.originalname, 'latin1').toString('utf8');
  res.json(await analizarArchivo(archivo.buffer, nombre, req.usuario!.id));
});

const esquemaConfirmar = z.object({
  importacionId: uuid,
  /** Texto normalizado del responsable → id del colaborador elegido, o null (sin responsable). */
  decisiones: z.record(z.string(), uuid.nullable()).default({}),
});

// Paso 3: confirmación, creación de los activos y reporte de migración.
rutasImportacion.post('/confirmar', async (req, res) => {
  const { importacionId, decisiones } = esquemaConfirmar.parse(req.body);
  res.status(201).json(await confirmarImportacion(importacionId, decisiones, contexto(req)));
});
