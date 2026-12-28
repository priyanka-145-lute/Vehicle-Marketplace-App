import {BASE_URL} from '../redux/api';

export const isBusinessProfileId = id =>
  ['string', 'number'].includes(typeof id) && /^\d+$/.test(String(id)) && Number.isSafeInteger(Number(id)) && Number(id) > 0;

// A multi-business route must never fall back to another business when its ID
// is missing from the latest authenticated response.
export const selectOwnedBusiness = (response, businessProfileId, userId) => {
  if (response?.success !== true || !Array.isArray(response.data)) {return undefined;}
  const rows = response.data.filter(row => isBusinessProfileId(row?.BusinessProfileID) &&
    (userId == null || row.UserID == null || String(row.UserID) === String(userId)));
  return businessProfileId != null
    ? rows.find(row => String(row.BusinessProfileID) === String(businessProfileId))
    : rows.length === 1 ? rows[0] : undefined;
};

export const getBusinessBannerUrl = value => {
  const banner = typeof value === 'string' ? value.trim() : '';
  const root = BASE_URL.replace(/\/api\/$/, '');
  if (!banner || banner.replace(/\/+$/, '') === root || banner === '/') {return '';}
  return /^https?:\/\//i.test(banner) ? banner : `${root}/${banner.replace(/^\/+/, '')}`;
};

export const mapSubBusinessServices = (response, businessProfileId) => {
  if (!isBusinessProfileId(businessProfileId) || response?.success !== true || !Array.isArray(response.data)) {return [];}
  return response.data.filter(row => row && String(row.BusinessProfileID) === String(businessProfileId) && typeof row.ServicesName === 'string' && row.ServicesName.trim()).map(row => {
    const path = typeof row.ServiceImage === 'string' ? row.ServiceImage.trim() : '';
    const id = row.BusinessServiceID ?? row.businessServiceID ?? row.BusinessServiceId ?? row.businessServiceId;
    return {
      businessServiceId: isBusinessProfileId(id) ? String(id) : undefined,
      name: row.ServicesName,
      description: typeof row.Short_description === 'string' ? row.Short_description : '',
      image: path ? (/^https?:\/\//i.test(path) ? path : `${BASE_URL.replace(/\/api\/$/, '/')}${path.replace(/^\/+/, '')}`) : '',
    };
  });
};

export const mapBusinessGallery = (response, businessProfileId) => {
  if (!isBusinessProfileId(businessProfileId) || !Array.isArray(response?.data)) {return [];}
  return response.data
    .filter(row => row && String(row.businessProfileID) === String(businessProfileId) && typeof row.imagePath === 'string' && row.imagePath.trim())
    .map(row => {
      const path = row.imagePath.trim();
      return /^https?:\/\//i.test(path) ? path : `${BASE_URL.replace(/\/api\/$/, '/')}${path.replace(/^\/+/, '')}`;
    });
};
