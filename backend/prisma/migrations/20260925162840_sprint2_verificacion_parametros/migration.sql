-- CreateEnum
CREATE TYPE "EstadoSesion" AS ENUM ('ABIERTA', 'CERRADA');

-- CreateEnum
CREATE TYPE "ResultadoLectura" AS ENUM ('ENCONTRADO', 'ENCONTRADO_CON_DIFERENCIA', 'OTRA_SEDE', 'NO_REGISTRADO');

-- CreateTable
CREATE TABLE "Parametro" (
    "id" UUID NOT NULL,
    "clave" TEXT NOT NULL,
    "valor" JSONB NOT NULL,
    "descripcion" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Parametro_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SesionVerificacion" (
    "id" UUID NOT NULL,
    "sedeId" UUID NOT NULL,
    "estado" "EstadoSesion" NOT NULL DEFAULT 'ABIERTA',
    "inicio" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fin" TIMESTAMP(3),
    "creadaPorId" UUID NOT NULL,
    "totalEsperados" INTEGER NOT NULL DEFAULT 0,
    "totalEncontrados" INTEGER NOT NULL DEFAULT 0,
    "totalConDiferencia" INTEGER NOT NULL DEFAULT 0,
    "totalFaltantes" INTEGER NOT NULL DEFAULT 0,
    "totalOtraSede" INTEGER NOT NULL DEFAULT 0,
    "totalNoRegistrados" INTEGER NOT NULL DEFAULT 0,
    "indiceDiscrepancia" DECIMAL(6,2),
    "horasTecnico" DECIMAL(8,2),
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SesionVerificacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EsperadoVerificacion" (
    "sesionId" UUID NOT NULL,
    "activoId" UUID NOT NULL,

    CONSTRAINT "EsperadoVerificacion_pkey" PRIMARY KEY ("sesionId","activoId")
);

-- CreateTable
CREATE TABLE "LecturaVerificacion" (
    "id" UUID NOT NULL,
    "sesionId" UUID NOT NULL,
    "codigoLeido" TEXT NOT NULL,
    "activoId" UUID,
    "resultado" "ResultadoLectura" NOT NULL,
    "detalleDiferencia" TEXT,
    "leidoPorId" UUID NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LecturaVerificacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_ParticipantesVerificacion" (
    "A" UUID NOT NULL,
    "B" UUID NOT NULL,

    CONSTRAINT "_ParticipantesVerificacion_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "Parametro_clave_key" ON "Parametro"("clave");

-- CreateIndex
CREATE INDEX "SesionVerificacion_sedeId_estado_idx" ON "SesionVerificacion"("sedeId", "estado");

-- CreateIndex
CREATE INDEX "LecturaVerificacion_activoId_idx" ON "LecturaVerificacion"("activoId");

-- CreateIndex
CREATE UNIQUE INDEX "LecturaVerificacion_sesionId_codigoLeido_key" ON "LecturaVerificacion"("sesionId", "codigoLeido");

-- CreateIndex
CREATE INDEX "_ParticipantesVerificacion_B_index" ON "_ParticipantesVerificacion"("B");

-- AddForeignKey
ALTER TABLE "SesionVerificacion" ADD CONSTRAINT "SesionVerificacion_sedeId_fkey" FOREIGN KEY ("sedeId") REFERENCES "Sede"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SesionVerificacion" ADD CONSTRAINT "SesionVerificacion_creadaPorId_fkey" FOREIGN KEY ("creadaPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EsperadoVerificacion" ADD CONSTRAINT "EsperadoVerificacion_sesionId_fkey" FOREIGN KEY ("sesionId") REFERENCES "SesionVerificacion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EsperadoVerificacion" ADD CONSTRAINT "EsperadoVerificacion_activoId_fkey" FOREIGN KEY ("activoId") REFERENCES "Activo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LecturaVerificacion" ADD CONSTRAINT "LecturaVerificacion_sesionId_fkey" FOREIGN KEY ("sesionId") REFERENCES "SesionVerificacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LecturaVerificacion" ADD CONSTRAINT "LecturaVerificacion_activoId_fkey" FOREIGN KEY ("activoId") REFERENCES "Activo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LecturaVerificacion" ADD CONSTRAINT "LecturaVerificacion_leidoPorId_fkey" FOREIGN KEY ("leidoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ParticipantesVerificacion" ADD CONSTRAINT "_ParticipantesVerificacion_A_fkey" FOREIGN KEY ("A") REFERENCES "SesionVerificacion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ParticipantesVerificacion" ADD CONSTRAINT "_ParticipantesVerificacion_B_fkey" FOREIGN KEY ("B") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ─────────────────────────────────────────────────────────────
-- HU-10: el código del activo (ALT-XXX-0000) es inmutable.
-- Cualquier UPDATE que intente cambiarlo lanza una excepción,
-- incluso si se ejecuta directamente en la base de datos.
-- ─────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION activo_codigo_inmutable() RETURNS trigger AS $$
BEGIN
  IF NEW.codigo IS DISTINCT FROM OLD.codigo THEN
    RAISE EXCEPTION 'El código del activo es inmutable (% no puede cambiar a %)', OLD.codigo, NEW.codigo
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER activo_codigo_inmutable
  BEFORE UPDATE OF codigo ON "Activo"
  FOR EACH ROW EXECUTE FUNCTION activo_codigo_inmutable();
