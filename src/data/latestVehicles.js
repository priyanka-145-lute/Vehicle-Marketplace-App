const vehicleTypes = {'two wheeler': '2wheeler', '2 wheeler': '2wheeler', 'four wheeler': '4wheeler', '4 wheeler': '4wheeler', car: '4wheeler', 'commercial vehicle': 'other'};
// IDs from the supplied VehicleListing responses.
export const VEHICLE_TYPE_IDS = {'2wheeler': 2000, '4wheeler': 2001, other: 2002};
export const getVehicleType = name => vehicleTypes[String(name || '').trim().toLowerCase().replace(/-/g, ' ').replace(/\s+/g, ' ')];

export const vehicleImageUrl = path => typeof path === 'string' && /^https?:\/\//i.test(path) ? path
  : typeof path === 'string' && path.startsWith('/Images/') ? `https://apipro.gadidekho.online${path}` : undefined;

export const mapLatestVehicles = rows => rows.filter(row => row && row.ListingId != null).map(row => {
  const vehicleType = getVehicleType(row.VEHICLETYPENAME);
  const image = vehicleImageUrl(row.PrimaryImagePath);
  return {
    id: `listing-${row.ListingId}`, listingId: row.ListingId, vehicleType,
    title: row.ListingTitle || row.MODELNAME || '', brand: row.BrandName || '', model: row.MODELNAME || '',
    type: row.CATEGORYNAME || '', category: row.CATEGORYNAME || '', bodyType: row.CATEGORYNAME || '',
    fuel: row.FUELNAME || '', transmission: row.TRANSMISSIONNAME || '', owner: row.OWNERSHIPNAME || '',
    year: row.ManufacturingYear, price: Number(row.Price), image,
    location: [row.CityName, row.StateName].filter(Boolean).join(', '),
    usageLabel: 'KILOMETERS', usage: row.KilometersDriven == null ? 'Not provided' : `${row.KilometersDriven.toLocaleString('en-IN')} km`,
    engine: row.EngineCC == null ? 'Not provided' : `${row.EngineCC} cc`,
    seating: row.SeatingCapacity == null ? 'Not provided' : `${row.SeatingCapacity} seats`,
    description: row.Description || '', sellerName: row.VFULL_NAME || '',
    specifications: [['Fuel', row.FUELNAME], ['Transmission', row.TRANSMISSIONNAME], ['Registration year', row.RegistrationYear]].filter(([, value]) => value != null),
  };
}).filter(item => item.vehicleType && Number.isFinite(item.price));

export const mapVehicleDetails = row => {
  const gallery = (Array.isArray(row.images) ? row.images : []).filter(image => image && vehicleImageUrl(image.imagePath))
    .sort((a, b) => Number(Boolean(b.isPrimary)) - Number(Boolean(a.isPrimary))).map(image => vehicleImageUrl(image.imagePath));
  const item = mapLatestVehicles([{
    ListingId: row.listingId, VEHICLETYPENAME: row.vehicleTypeName, ListingTitle: row.listingTitle,
    BrandName: row.vehicleBrandName, MODELNAME: row.vehicleModelName, CATEGORYNAME: row.categoryName,
    FUELNAME: row.fuelTypeName, TRANSMISSIONNAME: row.transmissionName, OWNERSHIPNAME: row.ownershipTypeName,
    ManufacturingYear: row.manufacturingYear, Price: row.price, CityName: row.cityName, StateName: row.stateName,
    KilometersDriven: row.kilometersDriven, EngineCC: row.engine, SeatingCapacity: row.seatingCapacity,
    Description: row.description, VFULL_NAME: row.dealer?.dealerName,
  }])[0];
  if (!item) {throw new Error('Invalid vehicle details');}
  return {
    ...item, image: gallery[0], gallery, registrationYear: row.registrationYear,
    listingStatus: row.listingStatus, dealer: row.dealer || {}, dealerImage: vehicleImageUrl(row.dealer?.profileImage),
    features: (Array.isArray(row.features) ? row.features : []).filter(feature => typeof feature === 'string'),
    similarVehicles: mapLatestVehicles(Array.isArray(row.similarVehicles) ? row.similarVehicles : []),
    specifications: [
      ['Brand', row.vehicleBrandName], ['Model', row.vehicleModelName], ['Variant', row.vehicleVariantName],
      ['Engine', row.engine == null ? null : `${row.engine} cc`], ['Seating', row.seatingCapacity],
      ['Fuel', row.fuelTypeName], ['Transmission', row.transmissionName], ['Manufacturing year', row.manufacturingYear],
      ['Registration year', row.registrationYear], ['Ownership', row.ownershipTypeName], ['VIN', row.vin], ['Stock number', row.stockNumber],
    ].filter(([, value]) => value != null && value !== '').map(([label, value]) => [label, String(value)]),
  };
};
