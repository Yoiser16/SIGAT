/**
 * HU-08: importación del inventario desde la hoja de cálculo heredada.
 *
 * Paso 1 (vista previa): se lee el archivo, se normaliza cada fila y se analiza
 *   (válidas, duplicadas, serie incompleta, responsables). El análisis se guarda en
 *   storage/importaciones/{id}.json; todavía no se crea nada en la base de datos.
 * Paso 2 (confirmación): con las decisiones del usuario sobre los responsables
 *   aproximados, se crean los activos con código nuevo en una sola transacción,
 *   se registra la bitácora y se guarda el reporte de migración.
 */
import ExcelJS from 'exceljs';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Propiedad } from '../../generated/prisma/client.js';
import { config } from '../../shared/config.js';
import { conflicto, noEncontrado, solicitudInvalida } from '../../shared/errores.js';
import { prisma } from '../../shared/prisma.js';
import { normalizarTexto, similitudNombres } from '../../shared/texto.js';
import { registrarEvento } from '../auditoria/auditoria.servicio.js';
import { programarPreventivosFaltantes } from '../mantenimientos/mantenimientos.servicio.js';
import { formatearCodigo } from './activos.servicio.js';
import {
  COLUMNAS,
  COLUMNAS_OBLIGATORIAS,
  analizarFecha,
  analizarPropiedad,
  analizarSerie,
  analizarValor,
  normalizarMarca,
  prefijoDeTipo,
  resolverArea,
  resolverSede,
} from './importacion.normalizar.js';

export type EstadoFila = 'VALIDA' | 'DUPLICADA' | 'YA_EXISTE' | 'INVALIDA';
export type TipoCoincidencia = 'EXACTO' | 'APROXIMADO' | 'NO_ENCONTRADO';

export interface FilaAnalizada {
  fila: number;
  estado: EstadoFila;
  tipo: string;
  categoria: string | null;
  marca: string;
  modelo: string;
  serieOriginal: string;
  serie: string | null;
  serieIncompleta: boolean;
  sede: string | null;
  area: string | null;
  responsableTexto: string;
  duplicadaDeFila?: number;
  codigoExistente?: string;
  advertencias: string[];
  errores: string[];
  datos: {
    categoriaId: string | null;
    sedeId: string | null;
    areaId: string | null;
    fechaCompra: string | null;
    valorCompra: number | null;
    fechaFinGarantia: string | null;
    propiedad: Propiedad;
    observaciones: string | null;
  };
}

export interface Sugerencia {
  colaboradorId: string;
  nombre: string;
  documento: string;
  areaSede: string;
  puntaje: number;
}

export interface ResponsableAnalizado {
  clave: string;
  texto: string;
  tipo: TipoCoincidencia;
  filas: number;
  propuestoId: string | null;
  sugerencias: Sugerencia[];
}

export interface Analisis {
  id: string;
  archivo: string;
  creadoEn: string;
  usuarioId: string;
  estado: 'PENDIENTE' | 'CONFIRMADA';
  resumen: {
    filasLeidas: number;
    validas: number;
    duplicadas: number;
    yaExistentes: number;
    invalidas: number;
    serieIncompleta: number;
    responsables: Record<TipoCoincidencia, number>;
  };
  filas: FilaAnalizada[];
  responsables: ResponsableAnalizado[];
}

export interface ReporteMigracion {
  importacionId: string;
  archivo: string;
  fecha: string;
  filasLeidas: number;
  duplicadasDescartadas: number;
  yaExistentesDescartadas: number;
  invalidasDescartadas: number;
  importadas: number;
  marcadasRevision: number;
  conResponsable: number;
  sinResponsable: number;
  porCategoria: Record<string, { cantidad: number; desde: string; hasta: string }>;
  porSede: Record<string, number>;
}

const carpeta = () => path.join(config.rutaStorage, 'importaciones');
const rutaAnalisis = (id: string) => path.join(carpeta(), `${id}.json`);
const rutaReporte = (id: string) => path.join(carpeta(), `${id}-reporte.json`);

/** Texto de una celda de ExcelJS (texto enriquecido, fórmulas, hipervínculos). */
function valorCelda(celda: ExcelJS.CellValue): unknown {
  if (celda && typeof celda === 'object' && !(celda instanceof Date)) {
    if ('richText' in celda) return celda.richText.map((r) => r.text).join('');
    if ('result' in celda) return celda.result;
    if ('text' in celda) return celda.text;
  }
  return celda;
}

const texto = (v: unknown) => (v == null ? '' : String(v).trim());
const iso = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

/** Lee la hoja y devuelve las filas como objetos con los campos internos. */
async function leerFilas(buffer: Buffer) {
  const libro = new ExcelJS.Workbook();
  try {
    await libro.xlsx.load(buffer as unknown as ArrayBuffer);
  } catch {
    throw solicitudInvalida(
      'No se pudo leer el archivo. Verifique que sea un libro de Excel (.xlsx).',
    );
  }
  const hoja = libro.worksheets[0];
  if (!hoja) throw solicitudInvalida('El archivo no contiene hojas.');

  // El encabezado puede no estar en la primera fila (títulos, filas en blanco).
  let filaEncabezado = 0;
  let mapa = new Map<number, string>();
  for (let n = 1; n <= Math.min(15, hoja.rowCount) && !filaEncabezado; n++) {
    const candidato = new Map<number, string>();
    hoja.getRow(n).eachCell((celda, col) => {
      const campo = COLUMNAS[normalizarTexto(valorCelda(celda.value))];
      if (campo) candidato.set(col, campo);
    });
    if (COLUMNAS_OBLIGATORIAS.every((c) => [...candidato.values()].includes(c))) {
      filaEncabezado = n;
      mapa = candidato;
    }
  }
  if (!filaEncabezado) {
    throw solicitudInvalida(
      `No se encontró la fila de encabezados. Columnas mínimas: ${COLUMNAS_OBLIGATORIAS.join(', ')}.`,
    );
  }

  const filas: { fila: number; valores: Record<string, unknown> }[] = [];
  for (let n = filaEncabezado + 1; n <= hoja.rowCount; n++) {
    const valores: Record<string, unknown> = {};
    for (const [col, campo] of mapa) valores[campo] = valorCelda(hoja.getRow(n).getCell(col).value);
    if (Object.values(valores).some((v) => texto(v) !== '')) filas.push({ fila: n, valores });
  }
  return filas;
}

/** Similitud mínima para preseleccionar un responsable aproximado. */
export const UMBRAL_PROPUESTA = 0.75;
/** Ventaja mínima sobre el segundo candidato para preseleccionarlo. */
export const MARGEN_PROPUESTA = 0.05;

/** Empareja los nombres escritos en la hoja con los colaboradores registrados. */
async function analizarResponsables(textos: Map<string, { texto: string; filas: number }>) {
  const colaboradores = await prisma.colaborador.findMany({
    where: { activo: true },
    select: {
      id: true,
      documento: true,
      nombres: true,
      apellidos: true,
      area: { select: { nombre: true, sede: { select: { codigo: true } } } },
    },
  });
  const firma = (t: string) => normalizarTexto(t).split(' ').sort().join(' ');
  const porFirma = new Map<string, typeof colaboradores>();
  for (const c of colaboradores) {
    const f = firma(`${c.nombres} ${c.apellidos}`);
    porFirma.set(f, [...(porFirma.get(f) ?? []), c]);
  }
  const sugerencia = (c: (typeof colaboradores)[number], puntaje: number): Sugerencia => ({
    colaboradorId: c.id,
    nombre: `${c.nombres} ${c.apellidos}`,
    documento: c.documento,
    areaSede: `${c.area.nombre} (${c.area.sede.codigo})`,
    puntaje: Math.round(puntaje * 100) / 100,
  });

  const resultado: ResponsableAnalizado[] = [];
  for (const [clave, { texto: t, filas }] of textos) {
    // Mismas palabras en cualquier orden, sin tildes ni mayúsculas: coincidencia exacta.
    const exactos = porFirma.get(firma(t)) ?? [];
    if (exactos.length === 1) {
      resultado.push({
        clave,
        texto: t,
        tipo: 'EXACTO',
        filas,
        propuestoId: exactos[0].id,
        sugerencias: [sugerencia(exactos[0], 1)],
      });
      continue;
    }
    const candidatos = colaboradores
      .map((c) => ({ c, puntaje: similitudNombres(t, `${c.nombres} ${c.apellidos}`) }))
      .filter((x) => x.puntaje >= 0.55)
      .sort((a, b) => b.puntaje - a.puntaje)
      .slice(0, 5);
    // Solo se preselecciona una sugerencia clara: parecida (≥ 0,75) y sin un segundo
    // candidato casi empatado. Si no, el usuario debe elegir (evita asignar equipos a
    // la persona equivocada; falla detectada en la migración real del Sprint 1).
    const [mejor, segundo] = candidatos;
    const clara =
      mejor &&
      mejor.puntaje >= UMBRAL_PROPUESTA &&
      (!segundo || mejor.puntaje - segundo.puntaje >= MARGEN_PROPUESTA);
    resultado.push({
      clave,
      texto: t,
      tipo: candidatos.length ? 'APROXIMADO' : 'NO_ENCONTRADO',
      filas,
      propuestoId: clara ? mejor.c.id : null,
      sugerencias: candidatos.map((x) => sugerencia(x.c, x.puntaje)),
    });
  }
  return resultado.sort((a, b) => a.texto.localeCompare(b.texto, 'es'));
}

export async function analizarArchivo(
  buffer: Buffer,
  archivo: string,
  usuarioId: string,
): Promise<Analisis> {
  const filas = await leerFilas(buffer);
  if (!filas.length) throw solicitudInvalida('El archivo no tiene filas de datos.');

  const [sedes, areas, categorias] = await Promise.all([
    prisma.sede.findMany({ where: { activa: true } }),
    prisma.area.findMany(),
    prisma.categoria.findMany(),
  ]);

  const primeraPorSerie = new Map<string, number>();
  const textosResponsable = new Map<string, { texto: string; filas: number }>();
  const analizadas: FilaAnalizada[] = [];

  for (const { fila, valores: v } of filas) {
    const advertencias: string[] = [];
    const errores: string[] = [];

    const prefijo = prefijoDeTipo(v.tipo);
    const categoria = categorias.find((c) => c.prefijo === prefijo) ?? null;
    if (!categoria) errores.push(`Tipo de equipo no reconocido: "${texto(v.tipo)}".`);

    const sede = resolverSede(v.sede, sedes);
    if (!sede) errores.push(`Sede no reconocida: "${texto(v.sede)}".`);

    const area = sede ? resolverArea(v.area, sede.id, areas) : null;
    if (sede && texto(v.area) && !area)
      advertencias.push(`Área "${texto(v.area)}" no reconocida en la sede; se importa sin área.`);

    const marca = normalizarMarca(v.marca);
    const modelo = texto(v.modelo);
    if (!marca) errores.push('Falta la marca.');
    if (!modelo) errores.push('Falta el modelo.');

    const { serie, incompleta } = analizarSerie(v.serie);
    if (incompleta)
      advertencias.push('Serie incompleta o ausente: se importará marcado para revisión.');

    const compra = analizarFecha(v.fechaCompra);
    if (compra.invalida)
      advertencias.push(`Fecha de compra no reconocida: "${texto(v.fechaCompra)}".`);
    const garantia = analizarFecha(v.garantia);
    if (garantia.invalida)
      advertencias.push(`Fecha de garantía no reconocida: "${texto(v.garantia)}".`);
    const valor = analizarValor(v.valor);
    if (valor.invalido) advertencias.push(`Valor no reconocido: "${texto(v.valor)}".`);

    const responsableTexto = texto(v.responsable);
    const claveResponsable = normalizarTexto(responsableTexto);

    const observaciones = [texto(v.observaciones)];
    if (incompleta && texto(v.serie))
      observaciones.push(`Serie en el archivo heredado: "${texto(v.serie)}".`);

    let estado: EstadoFila = errores.length ? 'INVALIDA' : 'VALIDA';
    let duplicadaDeFila: number | undefined;
    // Los duplicados se detectan por serie normalizada; una serie incompleta no permite compararlos.
    if (estado === 'VALIDA' && serie && !incompleta) {
      duplicadaDeFila = primeraPorSerie.get(serie);
      if (duplicadaDeFila) estado = 'DUPLICADA';
      else primeraPorSerie.set(serie, fila);
    }
    if (estado === 'VALIDA' && claveResponsable) {
      const actual = textosResponsable.get(claveResponsable);
      textosResponsable.set(claveResponsable, {
        texto: actual?.texto ?? responsableTexto,
        filas: (actual?.filas ?? 0) + 1,
      });
    }

    analizadas.push({
      fila,
      estado,
      tipo: texto(v.tipo),
      categoria: categoria?.nombre ?? null,
      marca,
      modelo,
      serieOriginal: texto(v.serie),
      serie: incompleta ? null : serie,
      serieIncompleta: incompleta,
      sede: sede?.nombre ?? null,
      area: area?.nombre ?? null,
      responsableTexto,
      duplicadaDeFila,
      advertencias,
      errores,
      datos: {
        categoriaId: categoria?.id ?? null,
        sedeId: sede?.id ?? null,
        areaId: area?.id ?? null,
        fechaCompra: iso(compra.fecha),
        valorCompra: valor.valor,
        fechaFinGarantia: iso(garantia.fecha),
        propiedad: analizarPropiedad(v.propiedad),
        observaciones: observaciones.filter(Boolean).join(' ') || null,
      },
    });
  }

  // Series que ya están registradas en SIGAT (por ejemplo, si se importa dos veces).
  const series = analizadas.filter((f) => f.estado === 'VALIDA' && f.serie).map((f) => f.serie!);
  const existentes = await prisma.activo.findMany({
    where: { serie: { in: series } },
    select: { serie: true, codigo: true },
  });
  const codigoPorSerie = new Map(existentes.map((a) => [a.serie!, a.codigo]));
  for (const f of analizadas) {
    if (f.estado === 'VALIDA' && f.serie && codigoPorSerie.has(f.serie)) {
      f.estado = 'YA_EXISTE';
      f.codigoExistente = codigoPorSerie.get(f.serie);
    }
  }

  const responsables = await analizarResponsables(textosResponsable);
  const contar = (e: EstadoFila) => analizadas.filter((f) => f.estado === e).length;
  const analisis: Analisis = {
    id: randomUUID(),
    archivo,
    creadoEn: new Date().toISOString(),
    usuarioId,
    estado: 'PENDIENTE',
    resumen: {
      filasLeidas: analizadas.length,
      validas: contar('VALIDA'),
      duplicadas: contar('DUPLICADA'),
      yaExistentes: contar('YA_EXISTE'),
      invalidas: contar('INVALIDA'),
      serieIncompleta: analizadas.filter((f) => f.estado === 'VALIDA' && f.serieIncompleta).length,
      responsables: {
        EXACTO: responsables.filter((r) => r.tipo === 'EXACTO').length,
        APROXIMADO: responsables.filter((r) => r.tipo === 'APROXIMADO').length,
        NO_ENCONTRADO: responsables.filter((r) => r.tipo === 'NO_ENCONTRADO').length,
      },
    },
    filas: analizadas,
    responsables,
  };

  await mkdir(carpeta(), { recursive: true });
  await writeFile(rutaAnalisis(analisis.id), JSON.stringify(analisis));
  return analisis;
}

export async function leerAnalisis(id: string): Promise<Analisis> {
  try {
    return JSON.parse(await readFile(rutaAnalisis(id), 'utf8')) as Analisis;
  } catch {
    throw noEncontrado(
      'La vista previa de la importación no existe o expiró. Cargue el archivo de nuevo.',
    );
  }
}

/** Importaciones que se están confirmando en este momento (evita confirmar dos veces). */
const enCurso = new Set<string>();

export async function confirmarImportacion(
  id: string,
  decisiones: Record<string, string | null>,
  ctx: { usuarioId: string | null; ip: string | null },
): Promise<ReporteMigracion> {
  if (enCurso.has(id)) throw conflicto('Esta importación ya se está procesando.');
  enCurso.add(id);
  try {
    const analisis = await leerAnalisis(id);
    if (analisis.estado === 'CONFIRMADA')
      throw conflicto('Esta importación ya fue confirmada.', 'IMPORTACION_CONFIRMADA');

    // Responsable final de cada texto: exacto automático; aproximado o no encontrado
    // según lo que decidió el usuario (null = sin responsable).
    const responsableDe = new Map<string, string | null>();
    for (const r of analisis.responsables) {
      responsableDe.set(
        r.clave,
        r.clave in decisiones ? decisiones[r.clave] : r.tipo === 'EXACTO' ? r.propuestoId : null,
      );
    }
    const idsElegidos = [...new Set([...responsableDe.values()].filter((v): v is string => !!v))];
    const colaboradores = await prisma.colaborador.findMany({
      where: { id: { in: idsElegidos }, activo: true },
      select: { id: true },
    });
    const validos = new Set(colaboradores.map((c) => c.id));
    const invalido = idsElegidos.find((c) => !validos.has(c));
    if (invalido)
      throw solicitudInvalida('Uno de los responsables seleccionados no existe o está inactivo.');

    const aImportar = analisis.filas.filter((f) => f.estado === 'VALIDA');
    const categorias = await prisma.categoria.findMany();
    const sedes = await prisma.sede.findMany();

    const reporte = await prisma.$transaction(
      async (tx) => {
        // Reserva un bloque de consecutivos por categoría (bloquea la fila de cada categoría).
        const siguiente = new Map<string, number>();
        const porCategoria: ReporteMigracion['porCategoria'] = {};
        for (const categoria of categorias) {
          const cantidad = aImportar.filter((f) => f.datos.categoriaId === categoria.id).length;
          if (!cantidad) continue;
          const { ultimoConsecutivo } = await tx.categoria.update({
            where: { id: categoria.id },
            data: { ultimoConsecutivo: { increment: cantidad } },
          });
          const primero = ultimoConsecutivo - cantidad + 1;
          siguiente.set(categoria.id, primero);
          porCategoria[categoria.prefijo] = {
            cantidad,
            desde: formatearCodigo(categoria.prefijo, primero),
            hasta: formatearCodigo(categoria.prefijo, ultimoConsecutivo),
          };
        }

        const activos = aImportar.map((f) => {
          const consecutivo = siguiente.get(f.datos.categoriaId!)!;
          siguiente.set(f.datos.categoriaId!, consecutivo + 1);
          const prefijo = categorias.find((c) => c.id === f.datos.categoriaId)!.prefijo;
          const responsableId = f.responsableTexto
            ? (responsableDe.get(normalizarTexto(f.responsableTexto)) ?? null)
            : null;
          const notas = [f.datos.observaciones];
          if (f.responsableTexto && !responsableId)
            notas.push(
              `Responsable en el archivo heredado: "${f.responsableTexto}" (no vinculado).`,
            );
          return {
            id: randomUUID(),
            codigo: formatearCodigo(prefijo, consecutivo),
            categoriaId: f.datos.categoriaId!,
            marca: f.marca,
            modelo: f.modelo,
            serie: f.serie,
            valorCompra: f.datos.valorCompra,
            fechaCompra: f.datos.fechaCompra ? new Date(`${f.datos.fechaCompra}T00:00:00Z`) : null,
            fechaFinGarantia: f.datos.fechaFinGarantia
              ? new Date(`${f.datos.fechaFinGarantia}T00:00:00Z`)
              : null,
            propiedad: f.datos.propiedad,
            estado: responsableId ? ('ASIGNADO' as const) : ('DISPONIBLE' as const),
            sedeId: f.datos.sedeId!,
            areaId: f.datos.areaId,
            responsableId,
            requiereRevision: f.serieIncompleta,
            observaciones: notas.filter(Boolean).join(' ') || null,
          };
        });

        await tx.activo.createMany({ data: activos });
        // HU-26: primer preventivo de cada activo importado.
        await programarPreventivosFaltantes(
          tx,
          activos.map((a) => a.id),
        );
        await tx.eventoAuditoria.createMany({
          data: activos.map((a) => ({
            usuarioId: ctx.usuarioId,
            accion: 'CREAR',
            entidad: 'Activo',
            entidadId: a.id,
            valoresNuevos: JSON.parse(JSON.stringify({ ...a, origen: `importación ${id}` })),
            ip: ctx.ip,
          })),
        });

        const porSede: Record<string, number> = {};
        for (const a of activos) {
          const codigo = sedes.find((s) => s.id === a.sedeId)!.codigo;
          porSede[codigo] = (porSede[codigo] ?? 0) + 1;
        }
        const r: ReporteMigracion = {
          importacionId: id,
          archivo: analisis.archivo,
          fecha: new Date().toISOString(),
          filasLeidas: analisis.resumen.filasLeidas,
          duplicadasDescartadas: analisis.resumen.duplicadas,
          yaExistentesDescartadas: analisis.resumen.yaExistentes,
          invalidasDescartadas: analisis.resumen.invalidas,
          importadas: activos.length,
          marcadasRevision: activos.filter((a) => a.requiereRevision).length,
          conResponsable: activos.filter((a) => a.responsableId).length,
          sinResponsable: activos.filter((a) => !a.responsableId).length,
          porCategoria,
          porSede,
        };
        await registrarEvento(tx, {
          ...ctx,
          accion: 'IMPORTAR',
          entidad: 'Importacion',
          entidadId: id,
          nuevos: r,
        });
        return r;
      },
      { timeout: 120_000 },
    );

    analisis.estado = 'CONFIRMADA';
    await writeFile(rutaAnalisis(id), JSON.stringify(analisis));
    await writeFile(rutaReporte(id), JSON.stringify(reporte, null, 2));
    return reporte;
  } finally {
    enCurso.delete(id);
  }
}
