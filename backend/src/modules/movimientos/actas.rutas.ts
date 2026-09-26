import { Router } from 'express';
import { noEncontrado } from '../../shared/errores.js';
import { prisma } from '../../shared/prisma.js';
import { requierePermiso, requiereSesion } from '../../shared/sesion.js';
import { leerArchivo } from '../../shared/storage.js';
import { textoOpcional, uuid, z } from '../../shared/validar.js';
import { contexto } from '../auditoria/auditoria.servicio.js';
import { decodificarFirma, firmarActa } from './movimientos.servicio.js';

// HU-19 (firma en pantalla) y HU-20 (PDF archivado y descargable).
export const rutasActas = Router();
rutasActas.use(requiereSesion);

const esquemaFirma = z.object({
  estadoEquipo: z.string().trim().min(2, 'Describa el estado del equipo.').max(200),
  accesorios: z.string().trim().min(2, 'Indique los accesorios (o «Ninguno»).').max(300),
  observaciones: textoOpcional.pipe(z.string().max(500).nullish()),
  nombreFirmante: z.string().trim().min(5, 'Escriba el nombre completo de quien firma.').max(120),
  documentoFirmante: z
    .string()
    .trim()
    .regex(/^\d{5,12}$/, 'El documento debe tener entre 5 y 12 dígitos, sin puntos ni espacios.'),
  /** Firma dibujada en pantalla: imagen PNG en base64 ("data:image/png;base64,…"). */
  firma: z.string().max(900_000, 'La imagen de la firma es demasiado grande.'),
});

rutasActas.post(
  '/:movimientoId/firmar',
  requierePermiso('movimientos:registrar'),
  async (req, res) => {
    const { firma, ...datos } = esquemaFirma.parse(req.body);
    const acta = await firmarActa(
      uuid.parse(req.params.movimientoId),
      { ...datos, firma: decodificarFirma(firma) },
      { ...contexto(req), usuarioId: req.usuario!.id },
    );
    res.status(201).json(acta);
  },
);

rutasActas.get('/:id/pdf', requierePermiso('activos:ver'), async (req, res) => {
  const acta = await prisma.acta.findUnique({ where: { id: uuid.parse(req.params.id) } });
  if (!acta) throw noEncontrado('El acta no existe.');
  let pdf: Buffer;
  try {
    pdf = await leerArchivo(acta.pdfRuta);
  } catch {
    throw noEncontrado(
      'No se encontró el archivo PDF del acta en el almacenamiento. Restaure la copia de seguridad de storage/.',
    );
  }
  res
    .type('application/pdf')
    .setHeader('Content-Disposition', `inline; filename="${acta.numero}.pdf"`)
    .send(pdf);
});
