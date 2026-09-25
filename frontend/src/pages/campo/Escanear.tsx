import { useState, type FormEvent } from 'react';
import { EscanerDiferido as Escaner } from '../../components/EscanerDiferido';
import { useAbrirHojaDeVida } from '../../hooks/useHojaDeVida';
import { extraerCodigo, normalizarCodigoDigitado } from '../../lib/codigo';
import { avisar } from '../../lib/dispositivo';

// HU-12 (escaneo con la cámara) y HU-13 (código digitado a mano).
export default function Escanear() {
  const [manual, setManual] = useState('');
  const [error, setError] = useState('');

  const abrir = useAbrirHojaDeVida();

  const alLeer = (texto: string) => {
    const codigo = extraerCodigo(texto);
    if (codigo) {
      avisar('ENCONTRADO');
      abrir(codigo);
    } else {
      avisar('ERROR');
      setError('Esa etiqueta no es de SIGAT. Intente con otra o digite el código.');
    }
  };

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const codigo = normalizarCodigoDigitado(manual);
    if (!codigo) {
      setError('Escriba el código como aparece en la etiqueta, por ejemplo ALT-TAB-0042.');
      return;
    }
    abrir(codigo);
  };

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-semibold">Escanear etiqueta</h1>
      <Escaner onLectura={alLeer} />
      <p className="text-center text-sm text-stone-600">
        Apunte la cámara al código QR de la etiqueta.
      </p>
      {error && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}
      <form onSubmit={enviar} className="tarjeta space-y-2 p-4">
        <label htmlFor="codigo-manual" className="etiqueta">
          ¿La etiqueta está dañada? Digite el código
        </label>
        <div className="flex gap-2">
          <input
            id="codigo-manual"
            className="campo-texto min-h-12 font-mono text-base uppercase"
            placeholder="ALT-TAB-0042"
            autoCapitalize="characters"
            autoComplete="off"
            value={manual}
            onChange={(e) => {
              setManual(e.target.value);
              setError('');
            }}
          />
          <button
            type="submit"
            className="min-h-12 rounded-md bg-acento-700 px-5 font-semibold text-white"
          >
            Ver
          </button>
        </div>
      </form>
    </div>
  );
}
