import {useGetModelsByBrandQuery} from '../redux/api';

export default function useBrandModels(brandId, enabled = true) {
  const ready = enabled && brandId != null;
  const {currentData, isFetching, isError, refetch} = useGetModelsByBrandQuery(brandId, {skip: !ready});
  const failed = isError || (currentData && (currentData.success !== true || !Array.isArray(currentData.data)));
  const models = ready && !failed && Array.isArray(currentData?.data)
    ? currentData.data.filter(item => item && ['number', 'string'].includes(typeof item.VEHICLEMODELID) && ['number', 'string'].includes(typeof item.VehicleBrandId) && String(item.VehicleBrandId) === String(brandId) && typeof item.MODELNAME === 'string' && item.MODELNAME.trim())
      .sort((a, b) => (Number(a.DisplayOrder) || 0) - (Number(b.DisplayOrder) || 0))
    : [];
  return {ready, models, isFetching, failed, refetch};
}
