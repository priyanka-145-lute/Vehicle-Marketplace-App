import {useEffect, useRef, useState} from 'react';
import {useGetLatestVehiclesQuery, useGetVehiclesByTypeQuery} from '../redux/api';
import {VEHICLE_TYPE_IDS} from '../data/latestVehicles';

export default function useVehicleListings(enabled = true, vehicleType, vehicleTypeId) {
  const typeId = vehicleTypeId ?? VEHICLE_TYPE_IDS[vehicleType];
  const scope = vehicleType ? `${vehicleType}:${typeId}` : 'latest';
  const [pagination, setPagination] = useState({scope, page: 1, vehicles: []});
  const {page, vehicles} = pagination.scope === scope ? pagination : {page: 1, vehicles: []};
  const advancing = useRef(null);
  const latest = useGetLatestVehiclesQuery(page, {skip: !enabled || Boolean(vehicleType)});
  const byType = useGetVehiclesByTypeQuery({page, typeId}, {skip: !enabled || !vehicleType});
  const {currentData, isFetching, isError, refetch} = vehicleType ? byType : latest;
  useEffect(() => {
    if (!enabled || !currentData) {return;}
    setPagination(previous => {
      const existing = previous.scope === scope && page !== 1 ? previous.vehicles : [];
      const merged = new Map(existing.map(item => [item.id, item]));
      currentData.vehicles.forEach(item => merged.set(item.id, item));
      return {scope, page, vehicles: [...merged.values()]};
    });
    advancing.current = null;
  }, [currentData, page, scope, enabled]);
  useEffect(() => {if (isError) {advancing.current = null;}}, [isError]);
  return {
    vehicles, isLoading: enabled && (isFetching || (!currentData && !isError)), isError: enabled && isError,
    retry: refetch, hasMore: Boolean(currentData?.hasMore),
    loadMore: () => {
      if (!enabled || isFetching || isError || !currentData?.hasMore || advancing.current === scope) {return;}
      advancing.current = scope;
      setPagination(previous => ({scope, page: page + 1, vehicles: previous.scope === scope ? previous.vehicles : []}));
    },
  };
}
