-- CreateEnum
CREATE TYPE "TipoMantenimiento" AS ENUM ('PREVENTIVO', 'CORRECTIVO');

-- CreateEnum
CREATE TYPE "EstadoMantenimiento" AS ENUM ('PROGRAMADO', 'EJECUTADO', 'CANCELADO');

-- CreateTable
CREATE TABLE "Mantenimiento" (
    "id" UUID NOT NULL,
    "activoId" UUID NOT NULL,
    "tipo" "TipoMantenimiento" NOT NULL,
    "estado" "EstadoMantenimiento" NOT NULL DEFAULT 'PROGRAMADO',
    "fechaProgramada" DATE,
    "fechaEjecucion" DATE,
    "tecnicoId" UUID,
    "diagnostico" TEXT,
    "actividades" TEXT,
    "costo" DECIMAL(14,2),
    "generadoAutomaticamente" BOOLEAN NOT NULL DEFAULT false,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Mantenimiento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecepcionArrendado" (
    "id" UUID NOT NULL,
    "activoId" UUID NOT NULL,
    "contratoId" UUID NOT NULL,
    "fecha" DATE NOT NULL,
    "estadoFisico" TEXT NOT NULL,
    "accesorios" TEXT NOT NULL,
    "observaciones" TEXT,
    "fotos" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "registradoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RecepcionArrendado_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DevolucionProveedor" (
    "id" UUID NOT NULL,
    "activoId" UUID NOT NULL,
    "contratoId" UUID NOT NULL,
    "fecha" DATE NOT NULL,
    "estadoFisico" TEXT NOT NULL,
    "accesorios" TEXT NOT NULL,
    "observaciones" TEXT,
    "fotos" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "registradoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DevolucionProveedor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notificacion" (
    "id" UUID NOT NULL,
    "usuarioId" UUID NOT NULL,
    "tipo" TEXT NOT NULL,
    "mensaje" TEXT NOT NULL,
    "enlace" TEXT,
    "leida" BOOLEAN NOT NULL DEFAULT false,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Notificacion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Mantenimiento_estado_fechaProgramada_idx" ON "Mantenimiento"("estado", "fechaProgramada");

-- CreateIndex
CREATE INDEX "Mantenimiento_activoId_idx" ON "Mantenimiento"("activoId");

-- CreateIndex
CREATE INDEX "RecepcionArrendado_contratoId_idx" ON "RecepcionArrendado"("contratoId");

-- CreateIndex
CREATE INDEX "DevolucionProveedor_contratoId_idx" ON "DevolucionProveedor"("contratoId");

-- CreateIndex
CREATE INDEX "Notificacion_usuarioId_leida_idx" ON "Notificacion"("usuarioId", "leida");

-- AddForeignKey
ALTER TABLE "Mantenimiento" ADD CONSTRAINT "Mantenimiento_activoId_fkey" FOREIGN KEY ("activoId") REFERENCES "Activo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Mantenimiento" ADD CONSTRAINT "Mantenimiento_tecnicoId_fkey" FOREIGN KEY ("tecnicoId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecepcionArrendado" ADD CONSTRAINT "RecepcionArrendado_activoId_fkey" FOREIGN KEY ("activoId") REFERENCES "Activo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecepcionArrendado" ADD CONSTRAINT "RecepcionArrendado_contratoId_fkey" FOREIGN KEY ("contratoId") REFERENCES "ContratoArrendamiento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DevolucionProveedor" ADD CONSTRAINT "DevolucionProveedor_activoId_fkey" FOREIGN KEY ("activoId") REFERENCES "Activo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DevolucionProveedor" ADD CONSTRAINT "DevolucionProveedor_contratoId_fkey" FOREIGN KEY ("contratoId") REFERENCES "ContratoArrendamiento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notificacion" ADD CONSTRAINT "Notificacion_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
