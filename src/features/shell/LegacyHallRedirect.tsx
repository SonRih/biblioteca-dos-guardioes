import { Navigate, useLocation, useParams } from 'react-router';

/** Links antigos de "Hall da Fama" levam aos Zerados, com a busca preservada. */
export function LegacyHallRedirect() {
  const { userGameId } = useParams();
  const { search } = useLocation();
  return <Navigate to={`/zerados${userGameId ? `/${userGameId}` : ''}${search}`} replace />;
}
