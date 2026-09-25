-- CreateEnum
CREATE TYPE "Rol" AS ENUM ('ADMIN', 'COORDINADOR', 'TECNICO', 'CONSULTA');

-- CreateEnum
CREATE TYPE "EstadoActivo" AS ENUM ('DISPONIBLE', 'ASIGNADO', 'EN_MANTENIMIENTO', 'EN_TRANSITO', 'DADO_DE_BAJA', 'DEVUELTO_PROVEEDOR');

-- CreateEnum
CREATE TYPE "Propiedad" AS ENUM ('PROPIO', 'ARRENDADO');

-- CreateTable
CREATE TABLE "Sede" (
    "id" UUID NOT NULL,
    "codigo" VARCHAR(3) NOT NULL,
    "nombre" TEXT NOT NULL,
    "direccion" TEXT NOT NULL,
    "ciudad" TEXT NOT NULL,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Sede_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Area" (
    "id" UUID NOT NULL,
    "nombre" TEXT NOT NULL,
    "sedeId" UUID NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Area_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Colaborador" (
    "id" UUID NOT NULL,
    "documento" TEXT NOT NULL,
    "nombres" TEXT NOT NULL,
    "apellidos" TEXT NOT NULL,
    "cargo" TEXT NOT NULL,
    "areaId" UUID NOT NULL,
    "correo" TEXT,
    "telefono" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Colaborador_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Usuario" (
    "id" UUID NOT NULL,
    "correo" TEXT NOT NULL,
    "hashContrasena" TEXT NOT NULL,
    "rol" "Rol" NOT NULL,
    "colaboradorId" UUID NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "ultimoAcceso" TIMESTAMP(3),
    "debeCambiarContrasena" BOOLEAN NOT NULL DEFAULT true,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Categoria" (
    "id" UUID NOT NULL,
    "nombre" TEXT NOT NULL,
    "prefijo" VARCHAR(3) NOT NULL,
    "frecuenciaMantenimientoDias" INTEGER,
    "ultimoConsecutivo" INTEGER NOT NULL DEFAULT 0,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Categoria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Activo" (
    "id" UUID NOT NULL,
    "codigo" TEXT NOT NULL,
    "categoriaId" UUID NOT NULL,
    "marca" TEXT NOT NULL,
    "modelo" TEXT NOT NULL,
    "serie" TEXT,
    "especificaciones" JSONB NOT NULL DEFAULT '{}',
    "valorCompra" DECIMAL(14,2),
    "fechaCompra" DATE,
    "fechaFinGarantia" DATE,
    "propiedad" "Propiedad" NOT NULL DEFAULT 'PROPIO',
    "contratoId" UUID,
    "estado" "EstadoActivo" NOT NULL DEFAULT 'DISPONIBLE',
    "sedeId" UUID NOT NULL,
    "areaId" UUID,
    "responsableId" UUID,
    "requiereRevision" BOOLEAN NOT NULL DEFAULT false,
    "observaciones" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Activo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Proveedor" (
    "id" UUID NOT NULL,
    "nit" TEXT NOT NULL,
    "razonSocial" TEXT NOT NULL,
    "contacto" TEXT NOT NULL,
    "correo" TEXT NOT NULL,
    "telefono" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Proveedor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContratoArrendamiento" (
    "id" UUID NOT NULL,
    "numero" TEXT NOT NULL,
    "proveedorId" UUID NOT NULL,
    "fechaInicio" DATE NOT NULL,
    "fechaFin" DATE NOT NULL,
    "canonMensual" DECIMAL(14,2) NOT NULL,
    "condicionesDevolucion" TEXT NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContratoArrendamiento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EventoAuditoria" (
    "id" UUID NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "usuarioId" UUID,
    "accion" TEXT NOT NULL,
    "entidad" TEXT NOT NULL,
    "entidadId" TEXT,
    "valoresAnteriores" JSONB,
    "valoresNuevos" JSONB,
    "ip" TEXT,

    CONSTRAINT "EventoAuditoria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LineaBase" (
    "id" UUID NOT NULL,
    "indicador" TEXT NOT NULL,
    "sedeId" UUID,
    "valor" DECIMAL(10,2) NOT NULL,
    "unidad" TEXT NOT NULL,
    "fuente" TEXT NOT NULL,
    "fecha" DATE NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LineaBase_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Sede_codigo_key" ON "Sede"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "Area_nombre_sedeId_key" ON "Area"("nombre", "sedeId");

-- CreateIndex
CREATE UNIQUE INDEX "Colaborador_documento_key" ON "Colaborador"("documento");

-- CreateIndex
CREATE INDEX "Colaborador_apellidos_nombres_idx" ON "Colaborador"("apellidos", "nombres");

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_correo_key" ON "Usuario"("correo");

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_colaboradorId_key" ON "Usuario"("colaboradorId");

-- CreateIndex
CREATE UNIQUE INDEX "Categoria_nombre_key" ON "Categoria"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "Categoria_prefijo_key" ON "Categoria"("prefijo");

-- CreateIndex
CREATE UNIQUE INDEX "Activo_codigo_key" ON "Activo"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "Activo_serie_key" ON "Activo"("serie");

-- CreateIndex
CREATE INDEX "Activo_sedeId_idx" ON "Activo"("sedeId");

-- CreateIndex
CREATE INDEX "Activo_responsableId_idx" ON "Activo"("responsableId");

-- CreateIndex
CREATE INDEX "Activo_estado_idx" ON "Activo"("estado");

-- CreateIndex
CREATE INDEX "Activo_categoriaId_idx" ON "Activo"("categoriaId");

-- CreateIndex
CREATE UNIQUE INDEX "Proveedor_nit_key" ON "Proveedor"("nit");

-- CreateIndex
CREATE UNIQUE INDEX "ContratoArrendamiento_numero_key" ON "ContratoArrendamiento"("numero");

-- CreateIndex
CREATE INDEX "EventoAuditoria_entidad_entidadId_idx" ON "EventoAuditoria"("entidad", "entidadId");

-- CreateIndex
CREATE INDEX "EventoAuditoria_fecha_idx" ON "EventoAuditoria"("fecha");

-- CreateIndex
CREATE INDEX "EventoAuditoria_usuarioId_idx" ON "EventoAuditoria"("usuarioId");

-- CreateIndex
CREATE INDEX "LineaBase_indicador_idx" ON "LineaBase"("indicador");

-- AddForeignKey
ALTER TABLE "Area" ADD CONSTRAINT "Area_sedeId_fkey" FOREIGN KEY ("sedeId") REFERENCES "Sede"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Colaborador" ADD CONSTRAINT "Colaborador_areaId_fkey" FOREIGN KEY ("areaId") REFERENCES "Area"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Usuario" ADD CONSTRAINT "Usuario_colaboradorId_fkey" FOREIGN KEY ("colaboradorId") REFERENCES "Colaborador"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Activo" ADD CONSTRAINT "Activo_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "Categoria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Activo" ADD CONSTRAINT "Activo_contratoId_fkey" FOREIGN KEY ("contratoId") REFERENCES "ContratoArrendamiento"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Activo" ADD CONSTRAINT "Activo_sedeId_fkey" FOREIGN KEY ("sedeId") REFERENCES "Sede"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Activo" ADD CONSTRAINT "Activo_areaId_fkey" FOREIGN KEY ("areaId") REFERENCES "Area"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Activo" ADD CONSTRAINT "Activo_responsableId_fkey" FOREIGN KEY ("responsableId") REFERENCES "Colaborador"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContratoArrendamiento" ADD CONSTRAINT "ContratoArrendamiento_proveedorId_fkey" FOREIGN KEY ("proveedorId") REFERENCES "Proveedor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventoAuditoria" ADD CONSTRAINT "EventoAuditoria_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LineaBase" ADD CONSTRAINT "LineaBase_sedeId_fkey" FOREIGN KEY ("sedeId") REFERENCES "Sede"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ─────────────────────────────────────────────────────────────
-- HU-09 / RF-13: la bitácora de auditoría es de solo inserción.
-- Cualquier UPDATE o DELETE sobre "EventoAuditoria" lanza una excepción,
-- incluso si se ejecuta directamente en la base de datos (pgAdmin, psql).
-- ─────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION bitacora_solo_insercion() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'La bitácora de auditoría es inmutable: no se permite % sobre EventoAuditoria', TG_OP
    USING ERRCODE = 'insufficient_privilege';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER evento_auditoria_inmutable
  BEFORE UPDATE OR DELETE ON "EventoAuditoria"
  FOR EACH ROW EXECUTE FUNCTION bitacora_solo_insercion();
