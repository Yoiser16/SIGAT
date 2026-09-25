import { Navigate, useParams } from 'react-router';
import { esMovil } from '../lib/dispositivo';

/**
 * Ruta /a/{codigo}, que es la URL impresa en el QR de cada etiqueta (§5.1).
 * Está protegida: sin sesión se pide iniciarla y luego se vuelve aquí. Con sesión
 * abre la hoja de vida (en el celular, la versión de campo).
 */
export default function RedireccionEtiqueta() {
  const { codigo = '' } = useParams();
  const destino = esMovil() ? `/campo/activo/${codigo}` : `/admin/activos/${codigo}`;
  return <Navigate to={destino} replace />;
}
