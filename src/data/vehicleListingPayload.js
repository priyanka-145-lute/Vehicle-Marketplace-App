const isId = value => Number.isInteger(Number(value)) && Number(value) > 0;

const requireId = (value, label) => {
  if (!isId(value)) {throw new Error(`Select a valid ${label}.`);}
  return String(value);
};

// Confirmed by the backend response only for ID 2003 ("2st Owner").
// Add the remaining IDs once the backend team supplies them; never guess them.
export const OWNERSHIP_TYPE_IDS = {'Second owner': 2003};

const imagePart = uri => {
  const name = uri.split('/').pop();
  const extension = name.match(/\.(jpe?g|png|webp)$/i)?.[1].toLowerCase();
  return {uri, name, type: extension ? `image/${extension === 'jpg' ? 'jpeg' : extension}` : 'application/octet-stream'};
};

// Use the API's documented multipart field names, not the UI's display labels.
export const buildVehicleListingFormData = (form, {
  listingId = 0, vehicleTypeId, newImages = [], removeImageIds = [], primaryExistingImageId = '', primaryImageIndex = '',
} = {}) => {
  const location = form.locationDetails || {};
  const fields = {
    ListingId: listingId === 0 ? '0' : requireId(listingId, 'listing'),
    VendorId: requireId(form.VCODE, 'vendor'),
    VehicleTypeId: requireId(vehicleTypeId, 'vehicle type'),
    VehicleBrandId: requireId(form.VehicleBrandId, 'brand'),
    VehicleModelId: requireId(form.VEHICLEMODELID, 'model'),
    VehicleVariantName: form.variant,
    Insurance: String(form.insurance === 'Yes'),
    Greentax: String(form.greenTax === 'Yes'),
    TransmissionTypeId: requireId(form.TransmissionTypeId, 'transmission'),
    RegistrationYear: form.registrationYear,
    FuelTypeId: requireId(form.FuelTypeId, 'fuel type'),
    OwnershipTypeId: requireId(form.OwnershipTypeId, 'ownership'),
    KilometersDriven: form.kilometres,
    EngineCC: form.engineCapacity,
    SeatingCapacity: form.seatingCapacity,
    Price: form.price,
    IsPriceNegotiable: String(Boolean(form.negotiable)),
    ListingTitle: form.title,
    Description: form.description,
    CountryId: requireId(location.countryId, 'country'),
    StateId: requireId(location.stateId, 'state'),
    CityId: requireId(location.cityId, 'city'),
    AreaId: requireId(location.areaId, 'area'),
    Pincode: form.pincode,
    Ownername: form.ownerName,
    OwnerMobileNo: form.ownerMobile,
    Addressline1: [form.addressLine1, form.addressLine2].filter(Boolean).join('\n'),
    FeatureIdsJson: JSON.stringify((form.selectedFeatures || []).map(feature => Number(requireId(feature.FEATUREID, 'feature')))),
    RemoveImageIdsJson: JSON.stringify(removeImageIds.map(id => Number(requireId(id, 'image')))),
    PrimaryExistingImageId: primaryExistingImageId === '' ? '' : requireId(primaryExistingImageId, 'primary image'),
    PrimaryImageIndex: primaryImageIndex,
  };
  const body = new FormData();
  for (const [name, value] of Object.entries(fields)) {body.append(name, String(value ?? ''));}
  for (const uri of newImages) {body.append('Images', imagePart(uri));}
  return body;
};
