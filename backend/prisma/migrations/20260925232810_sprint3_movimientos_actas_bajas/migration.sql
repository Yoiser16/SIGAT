-- CreateEnum
CREATE TYPE "TipoMovimiento" AS ENUM ('ASIGNACION', 'DEVOLUCION', 'TRASLADO_SALIDA', 'TRASLADO_RECEPCION');

-- CreateEnum
CREATE TYPE "EstadoSolicitudBaja" AS ENUM ('PENDIENTE', 'APROBADA', 'RECHAZADA');

-- CreateEnum
CREATE TYPE "MotivoBaja" AS ENUM ('OBSOLESCENCIA', 'DANO_IRREPARABLE', 'PERDIDA', 'HURTO', 'DEVOLUCION_PROVEEDOR');

-- CreateTable
CREATE TABLE "Movimiento" (
    "id" UUID NOT NULL,
    "tipo" "TipoMovimiento" NOT NULL,
    "activoId" UUID NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sedeOrigenId" UUID,
    "sedeDestinoId" UUID,
    "colaboradorOrigenId" UUID,
    "colaboradorDestinoId" UUID,
    "registradoPorId" UUID NOT NULL,
    "trasladoId" UUID,
    "observaciones" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Movimiento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Acta" (
    "id" UUID NOT NULL,
    "numero" TEXT NOT NULL,
    "movimientoId" UUID NOT NULL,
    "estadoEquipo" TEXT NOT NULL,
    "accesorios" TEXT NOT NULL,
    "observaciones" TEXT,
    "firmaReceptorRuta" TEXT NOT NULL,
    "nombreFirmante" TEXT NOT NULL,
    "documentoFirmante" TEXT NOT NULL,
    "pdfRuta" TEXT NOT NULL,
    "fechaFirma" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Acta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SolicitudBaja" (
    "id" UUID NOT NULL,
    "activoId" UUID NOT NULL,
    "motivo" "MotivoBaja" NOT NULL,
    "justificacion" TEXT NOT NULL,
    "solicitadaPorId" UUID NOT NULL,
    "estado" "EstadoSolicitudBaja" NOT NULL DEFAULT 'PENDIENTE',
    "resueltaPorId" UUID,
    "fechaResolucion" TIMESTAMP(3),
    "comentarioResolucion" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SolicitudBaja_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Movimiento_activoId_fecha_idx" ON "Movimiento"("activoId", "fecha");

-- CreateIndex
CREATE INDEX "Movimiento_colaboradorOrigenId_idx" ON "Movimiento"("colaboradorOrigenId");

-- CreateIndex
CREATE INDEX "Movimiento_colaboradorDestinoId_idx" ON "Movimiento"("colaboradorDestinoId");

-- CreateIndex
CREATE INDEX "Movimiento_trasladoId_idx" ON "Movimiento"("trasladoId");

-- CreateIndex
CREATE UNIQUE INDEX "Acta_numero_key" ON "Acta"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "Acta_movimientoId_key" ON "Acta"("movimientoId");

-- CreateIndex
CREATE INDEX "SolicitudBaja_estado_idx" ON "SolicitudBaja"("estado");

-- CreateIndex
CREATE INDEX "SolicitudBaja_activoId_idx" ON "SolicitudBaja"("activoId");

-- AddForeignKey
ALTER TABLE "Movimiento" ADD CONSTRAINT "Movimiento_activoId_fkey" FOREIGN KEY ("activoId") REFERENCES "Activo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Movimiento" ADD CONSTRAINT "Movimiento_sedeOrigenId_fkey" FOREIGN KEY ("sedeOrigenId") REFERENCES "Sede"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Movimiento" ADD CONSTRAINT "Movimiento_sedeDestinoId_fkey" FOREIGN KEY ("sedeDestinoId") REFERENCES "Sede"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Movimiento" ADD CONSTRAINT "Movimiento_colaboradorOrigenId_fkey" FOREIGN KEY ("colaboradorOrigenId") REFERENCES "Colaborador"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Movimiento" ADD CONSTRAINT "Movimiento_colaboradorDestinoId_fkey" FOREIGN KEY ("colaboradorDestinoId") REFERENCES "Colaborador"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Movimiento" ADD CONSTRAINT "Movimiento_registradoPorId_fkey" FOREIGN KEY ("registradoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Acta" ADD CONSTRAINT "Acta_movimientoId_fkey" FOREIGN KEY ("movimientoId") REFERENCES "Movimiento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SolicitudBaja" ADD CONSTRAINT "SolicitudBaja_activoId_fkey" FOREIGN KEY ("activoId") REFERENCES "Activo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SolicitudBaja" ADD CONSTRAINT "SolicitudBaja_solicitadaPorId_fkey" FOREIGN KEY ("solicitadaPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SolicitudBaja" ADD CONSTRAINT "SolicitudBaja_resueltaPorId_fkey" FOREIGN KEY ("resueltaPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ─────────────────────────────────────────────────────────────
-- Número consecutivo de las actas (ACT-2026-00042). Una secuencia de
-- PostgreSQL entrega números únicos aunque dos actas se firmen a la vez.
-- ─────────────────────────────────────────────────────────────
CREATE SEQUENCE acta_numero_seq START 1;

-- ─────────────────────────────────────────────────────────────
-- §5.3: los movimientos no se editan ni se borran (una corrección se
-- registra como un movimiento inverso) y el acta firmada es inmutable.
-- ─────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION registro_inmutable() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'El registro de % es inmutable: no se permite %', TG_TABLE_NAME, TG_OP
    USING ERRCODE = 'insufficient_privilege';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER movimiento_inmutable
  BEFORE UPDATE OR DELETE ON "Movimiento"
  FOR EACH ROW EXECUTE FUNCTION registro_inmutable();

CREATE TRIGGER acta_inmutable
  BEFORE UPDATE OR DELETE ON "Acta"
  FOR EACH ROW EXECUTE FUNCTION registro_inmutable();
