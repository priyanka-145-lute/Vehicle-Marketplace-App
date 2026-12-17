/* eslint-env jest */
import {api, BASE_URL, useGetVehiclesQuery} from '../src/redux/api';
jest.mock('react-native-keychain', () => ({}));
import {store} from '../src/redux/store';
import {setSession} from '../src/redux/authSlice';

const originalFetch = global.fetch;

test('Home vehicle categories use the exact GET endpoint, current token and backend fields without parameters', async () => {
  const payload = {success: true, message: 'Data retrieved successfully', data: [{VEHICLETYPEID: 2000, VEHICLETYPECODE: 'VT2002', VEHICLETYPENAME: 'Two-Wheeler', DESCRIPTION: 'Motorcycles and scooters', ICONPATH: 'https://example.com/bike.jpeg'}]};
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify(payload), {status: 200, headers: {'Content-Type': 'application/json'}}));
  store.dispatch(setSession({accessToken: 'categories-session-token'}));
  const request = store.dispatch(api.endpoints.getHomeVehicleCategories.initiate());
  await expect(request.unwrap()).resolves.toEqual(payload);
  const sent = global.fetch.mock.calls[0][0];
  expect(sent.url).toBe(`${BASE_URL}Master/VehicalCategory`);
  expect(sent.method).toBe('GET');
  expect(sent.headers.get('Authorization')).toBe('Bearer categories-session-token');
  expect(await sent.clone().text()).toBe('');
  request.unsubscribe();
});

test('Home service vehicle types use the authenticated GET endpoint and preserve the new response fields', async () => {
  const payload = {success: true, data: [{VEHICLETYPEID: 2000, VEHICLETYPENAME: 'Two-Wheeler', VEHICLETYPEICONPATH: 'https://example.com/service-bike.jpeg', DESCRIPTION: 'Two-wheel vehicle'}]};
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify(payload), {status: 200, headers: {'Content-Type': 'application/json'}}));
  store.dispatch(setSession({accessToken: 'services-session-token'}));
  const request = store.dispatch(api.endpoints.getServiceVehicleTypes.initiate());
  await expect(request.unwrap()).resolves.toEqual(payload);
  const sent = global.fetch.mock.calls[0][0];
  expect(sent.url).toBe(`${BASE_URL}BusinessService/GetService`);
  expect(sent.method).toBe('GET');
  expect(sent.headers.get('Authorization')).toBe('Bearer services-session-token');
  expect(await sent.clone().text()).toBe('');
  request.unsubscribe();
});

test.each([{success: false, data: []}, {success: true, data: null}])('rejects invalid service vehicle type responses', async payload => {
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify(payload), {status: 200, headers: {'Content-Type': 'application/json'}}));
  const request = store.dispatch(api.endpoints.getServiceVehicleTypes.initiate());
  await expect(request.unwrap()).rejects.toMatchObject({status: 200});
  request.unsubscribe();
});

test.each([2000, 2001, 2002])('business service listings POST the selected type and page as strings (%s)', async typeId => {
  const first = {status: true, data: [{BusinessProfileID: 3, BusinessName: 'Car Wash', IsActive: true, ApprovalStatus: 'Approved'}]};
  const second = {status: true, data: []};
  global.fetch = jest.fn()
    .mockImplementationOnce(async () => new global.Response(JSON.stringify(first), {status: 200, headers: {'Content-Type': 'application/json'}}))
    .mockImplementation(async () => new global.Response(JSON.stringify(second), {status: 200, headers: {'Content-Type': 'application/json'}}));
  store.dispatch(setSession({accessToken: 'business-list-session-token'}));
  const endpoint = api.endpoints.getBusinessServicesByType;
  const request = store.dispatch(endpoint.initiate(typeId));
  expect(await request.unwrap()).toEqual({pages: [first], pageParams: [1]});
  const sent = global.fetch.mock.calls[0][0];
  expect(sent.url).toBe(`${BASE_URL}BusinessService/GetBusinessServiceById`);
  expect(sent.method).toBe('POST');
  expect(sent.headers.get('Authorization')).toBe('Bearer business-list-session-token');
  expect(JSON.parse(await sent.clone().text())).toEqual({PageNumber: '1', vehicletypeid: String(typeId)});
  const next = store.dispatch(endpoint.initiate(typeId, {direction: 'forward', subscribe: false}));
  expect(await next.unwrap()).toEqual({pages: [first, second], pageParams: [1, 2]});
  expect(JSON.parse(await global.fetch.mock.calls[1][0].clone().text())).toEqual({PageNumber: '2', vehicletypeid: String(typeId)});
  expect(endpoint.select(typeId)(store.getState()).hasNextPage).toBe(false);
  request.unsubscribe();
});

test('business service listings reject unsuccessful or malformed envelopes', async () => {
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify({status: false, data: []}), {status: 200, headers: {'Content-Type': 'application/json'}}));
  const request = store.dispatch(api.endpoints.getBusinessServicesByType.initiate(2000));
  await expect(request.unwrap()).rejects.toMatchObject({status: 200});
  request.unsubscribe();
});

test('vehicle details posts exact ListingId with the saved token and maps the detail response gallery', async () => {
  const payload = {success: true, data: {listingId: 11, listingTitle: 'Backend car', vehicleTypeName: 'Four-Wheeler', price: 510000, registrationYear: 2017, images: [{imagePath: '/Images/second.jpeg', isPrimary: false}, {imagePath: '/Images/primary.jpeg', isPrimary: true}], dealer: {dealerName: 'Test Dealer', mobileNo: '9000000000', isVerified: true}, features: [], similarVehicles: []}};
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify(payload), {status: 200, headers: {'Content-Type': 'application/json'}}));
  store.dispatch(setSession({accessToken: 'detail-session-token'}));
  const request = store.dispatch(api.endpoints.getVehicleDetails.initiate(11));
  const details = await request.unwrap();
  const sent = global.fetch.mock.calls[0][0];
  expect(sent.url).toBe(`${BASE_URL}VehicleListing/VehicledetailListingId`);
  expect(sent.method).toBe('POST');
  expect(sent.headers.get('Authorization')).toBe('Bearer detail-session-token');
  expect(JSON.parse(await sent.clone().text())).toEqual({ListingId: '11'});
  expect(details).toMatchObject({listingId: 11, title: 'Backend car', registrationYear: 2017, gallery: ['https://apipro.gadidekho.online/Images/primary.jpeg', 'https://apipro.gadidekho.online/Images/second.jpeg'], dealer: payload.data.dealer});
  request.unsubscribe();
});

test.each([{success: false, data: null}, {success: true, data: {listingId: 12, vehicleTypeName: 'Four-Wheeler', price: 10}}])('rejects failed or mismatched vehicle details responses', async payload => {
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify(payload), {status: 200, headers: {'Content-Type': 'application/json'}}));
  const request = store.dispatch(api.endpoints.getVehicleDetails.initiate(11));
  await expect(request.unwrap()).rejects.toMatchObject({status: 200});
  request.unsubscribe();
});

test.each([2000, 2001, 2002])('vehicles by type posts the documented string fields for type %s using the active token', async typeId => {
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify({success: true, data: []}), {status: 200, headers: {'Content-Type': 'application/json'}}));
  store.dispatch(setSession({accessToken: 'type-session-token'}));
  const request = store.dispatch(api.endpoints.getVehiclesByType.initiate({page: 2, typeId}));
  await expect(request.unwrap()).resolves.toEqual({vehicles: [], hasMore: false});
  const sent = global.fetch.mock.calls[0][0];
  expect(sent.url).toBe(`${BASE_URL}VehicleListing/VehicleBytypeid`);
  expect(sent.method).toBe('POST');
  expect(sent.headers.get('Authorization')).toBe('Bearer type-session-token');
  expect(JSON.parse(await sent.clone().text())).toEqual({PageNumber: '2', vehicletypeid: String(typeId)});
  request.unsubscribe();
});

test('latest vehicles posts PageNumber with the active token and maps the documented listing fields', async () => {
  const row = {ListingId: 21, VEHICLETYPENAME: 'Four-Wheeler', CATEGORYNAME: 'SUV', ListingTitle: 'Test car', FUELNAME: 'Petrol', TRANSMISSIONNAME: 'Manual', Price: 700000, PrimaryImagePath: '/Images/vehiclelistings/test.jpeg'};
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify({success: true, data: [row]}), {status: 200, headers: {'Content-Type': 'application/json'}}));
  store.dispatch(setSession({accessToken: 'latest-session-token'}));
  const request = store.dispatch(api.endpoints.getLatestVehicles.initiate(2));
  const result = await request.unwrap();
  const sent = global.fetch.mock.calls[0][0];
  expect(sent.url).toBe(`${BASE_URL}VehicleListing/GetLatestVehicle`);
  expect(sent.method).toBe('POST');
  expect(sent.headers.get('Authorization')).toBe('Bearer latest-session-token');
  expect(JSON.parse(await sent.clone().text())).toEqual({PageNumber: '2'});
  expect(result.vehicles[0]).toMatchObject({id: 'listing-21', listingId: 21, vehicleType: '4wheeler', title: 'Test car', price: 700000, image: 'https://apipro.gadidekho.online/Images/vehiclelistings/test.jpeg'});
  request.unsubscribe();
});

test('latest vehicles rejects unsuccessful backend envelopes rather than showing demo listings', async () => {
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify({success: false, data: []}), {status: 200, headers: {'Content-Type': 'application/json'}}));
  const request = store.dispatch(api.endpoints.getLatestVehicles.initiate(1));
  await expect(request.unwrap()).rejects.toMatchObject({status: 200});
  request.unsubscribe();
});
beforeEach(() => {jest.useFakeTimers();});
afterEach(() => {
  store.dispatch(api.util.resetApiState());
  store.dispatch(setSession(null));
  global.fetch = originalFetch;
  jest.clearAllTimers();
  jest.useRealTimers();
});

test('registration posts the exact fields and protected requests use the saved token', async () => {
  const body = {FirstName: 'Test', LastName: 'Customer', mobileNo: '9000000000', Email: 'test@example.invalid'};
  global.fetch = jest.fn().mockImplementation(async () => new global.Response(JSON.stringify({success: true}), {
    status: 200, headers: {'Content-Type': 'application/json'},
  }));
  store.dispatch(setSession({accessToken: 'test-access-token'}));
  const registration = store.dispatch(api.endpoints.registerUser.initiate(body));
  await registration.unwrap();
  const request = global.fetch.mock.calls[0][0];
  expect(request.url).toBe(`${BASE_URL}AuthCustomer/RegisterUser`);
  expect(request.method).toBe('POST');
  expect(JSON.parse(await request.clone().text())).toEqual(body);
  expect(request.headers.get('Authorization')).toBeNull();
  registration.reset();
  const vehicles = store.dispatch(api.endpoints.getVehicles.initiate());
  await vehicles.unwrap();
  expect(global.fetch.mock.calls[1][0].headers.get('Authorization')).toBe('Bearer test-access-token');
  vehicles.unsubscribe();
});

test('business registration posts the new endpoint and exact vehicle type array with the active token', async () => {
  const body = {BusinessName: 'Test Garage', BusinessAddress: 'Main Road', Mobile: '9876543210', Email: 'vendor@example.com', OwnerName: 'Test Vendor', Servicesid: '2000', VehicleTypeIds: [2000, 2001, 2002], City: 'Nagpur', District: 'Nagpur', Pincode: '440027'};
  const response = {success: true, data: [{Status: 1}]};
  store.dispatch(setSession({accessToken: 'business-session-token'}));
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify(response), {status: 200, headers: {'Content-Type': 'application/json'}}));
  const request = store.dispatch(api.endpoints.saveBusinessProfile.initiate(body));
  await expect(request.unwrap()).resolves.toEqual(response);
  const sent = global.fetch.mock.calls[0][0];
  expect(sent.url).toBe(`${BASE_URL}BusinessService/SaveBusinessProfile`);
  expect(sent.method).toBe('POST');
  expect(sent.headers.get('Authorization')).toBe('Bearer business-session-token');
  expect(sent.headers.get('Content-Type')).toContain('application/json');
  expect(JSON.parse(await sent.clone().text())).toEqual(body);
  request.reset();
});

test.each([
  ['getUserAddressById', 'AuthCustomer/UserAddressById', {AddressID: '4'}],
  ['updateAddress', 'AuthCustomer/UpdateAddress', {AddressID: '2', AddressType: 'WORK', AddressLine1: 'Updated road', AddressLine2: '', Landmark: 'Hudkeshwar', Pincode: '440022', Latitude: '21.0898000', Longitude: '79.1350000'}],
  ['deleteAddress', 'AuthCustomer/UserDeleteAddressById', {AddressID: '4'}],
])('%s posts the exact address fields with the session token', async (endpoint, path, body) => {
  store.dispatch(setSession({accessToken: 'address-session-token'}));
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify({success: true}), {status: 200, headers: {'Content-Type': 'application/json'}}));
  const mutation = store.dispatch(api.endpoints[endpoint].initiate(body));
  await mutation.unwrap();
  const sent = global.fetch.mock.calls[0][0];
  expect(sent.url).toBe(`${BASE_URL}${path}`);
  expect(sent.method).toBe('POST');
  expect(sent.headers.get('Authorization')).toBe('Bearer address-session-token');
  expect(JSON.parse(await sent.clone().text())).toEqual(body);
  mutation.reset();
});

test.each([
  ['sendOtp', 'AuthCustomer/SendOtp', {mobileNo: '9000000000'}],
  ['verifyOtp', 'AuthCustomer/verifyotp', {mobileNo: '9000000000', OTP: '247710'}],
  ['refreshToken', 'AuthCustomer/refreshtoken', {refreshToken: 'test-refresh-token'}],
])('%s posts the documented fields without a bearer header', async (endpoint, path, body) => {
  store.dispatch(setSession({accessToken: 'test-access-token'}));
  global.fetch = jest.fn().mockImplementation(async () => new global.Response(JSON.stringify({success: true}), {
    status: 200, headers: {'Content-Type': 'application/json'},
  }));
  const mutation = store.dispatch(api.endpoints[endpoint].initiate(body));
  await mutation.unwrap();
  const request = global.fetch.mock.calls[0][0];
  expect(request.url).toBe(`${BASE_URL}${path}`);
  expect(request.method).toBe('POST');
  expect(request.headers.get('Content-Type')).toContain('application/json');
  expect(request.headers.get('Authorization')).toBeNull();
  expect(JSON.parse(await request.clone().text())).toEqual(body);
  mutation.reset();
});

test('uses the configured URL and filters, stores data and reuses the cache', async () => {
  const vehicles = [{id: 1, title: 'Test vehicle'}];
  global.fetch = jest.fn().mockResolvedValue(new global.Response(JSON.stringify(vehicles), {
    status: 200, headers: {'Content-Type': 'application/json'},
  }));
  const request = store.dispatch(api.endpoints.getVehicles.initiate({page: 1}));
  try {
    await expect(request.unwrap()).resolves.toEqual(vehicles);
    expect(global.fetch.mock.calls[0][0].url).toBe(`${BASE_URL}vehicles?page=1`);
    expect(api.endpoints.getVehicles.select({page: 1})(store.getState()).data).toEqual(vehicles);
    const cached = store.dispatch(api.endpoints.getVehicles.initiate({page: 1}));
    await expect(cached.unwrap()).resolves.toEqual(vehicles);
    cached.unsubscribe();
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(typeof useGetVehiclesQuery).toBe('function');
  } finally {
    request.unsubscribe();
  }
});

test('exposes HTTP errors to screens', async () => {
  global.fetch = jest.fn().mockResolvedValue(new global.Response(JSON.stringify({message: 'Unavailable'}), {
    status: 503, headers: {'Content-Type': 'application/json'},
  }));
  const request = store.dispatch(api.endpoints.getVehicles.initiate());
  try {
    await expect(request.unwrap()).rejects.toMatchObject({status: 503});
  } finally {
    request.unsubscribe();
  }
});

test('logout uses the saved refresh token in the header and exact RefreshToken field without refreshing on 401', async () => {
  store.dispatch(setSession({accessToken: 'access-token', refreshToken: 'refresh-token=='}));
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify({message: 'Rejected'}), {status: 401, headers: {'Content-Type': 'application/json'}}));
  const mutation = store.dispatch(api.endpoints.logout.initiate({RefreshToken: 'refresh-token=='}));
  await expect(mutation.unwrap()).rejects.toMatchObject({status: 401});
  expect(global.fetch).toHaveBeenCalledTimes(1);
  const sent = global.fetch.mock.calls[0][0];
  expect(sent.url).toBe(`${BASE_URL}AuthCustomer/logout`);
  expect(sent.method).toBe('POST');
  expect(sent.headers.get('Authorization')).toBe('Bearer refresh-token==');
  expect(JSON.parse(await sent.clone().text())).toEqual({RefreshToken: 'refresh-token=='});
  mutation.reset();
});

test('profile GET preserves backend data and uses the active bearer token', async () => {
  const payload = {success: true, data: [{UserID: 10, FirstName: 'Test', LastName: 'Customer', MobileNo: '9000000000', Email: '', Status: 'ACTIVE'}]};
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify(payload), {status: 200, headers: {'Content-Type': 'application/json'}}));
  store.dispatch(setSession({accessToken: 'profile-session-token'}));
  const request = store.dispatch(api.endpoints.getProfile.initiate());
  await expect(request.unwrap()).resolves.toEqual(payload);
  const sent = global.fetch.mock.calls[0][0];
  expect(sent.url).toBe(`${BASE_URL}AuthCustomer/profile`);
  expect(sent.method).toBe('GET');
  expect(sent.headers.get('Authorization')).toBe('Bearer profile-session-token');
  expect(await sent.clone().text()).toBe('');
  request.unsubscribe();
});

test('address GET sends the current session token without a request body', async () => {
  const payload = {success: true, data: [{AddressID: 3, AddressLine1: 'BAJRANG NAGAR', IsDefault: false}]};
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify(payload), {status: 200, headers: {'Content-Type': 'application/json'}}));
  for (const token of ['first-address-token', 'next-address-token']) {
    store.dispatch(setSession({accessToken: token}));
    const request = store.dispatch(api.endpoints.getUserAddresses.initiate(undefined, {forceRefetch: true}));
    await expect(request.unwrap()).resolves.toEqual(payload);
    const sent = global.fetch.mock.calls.at(-1)[0];
    expect(sent.url).toBe(`${BASE_URL}AuthCustomer/UserAddress`);
    expect(sent.method).toBe('GET');
    expect(sent.headers.get('Authorization')).toBe(`Bearer ${token}`);
    expect(await sent.clone().text()).toBe('');
    request.unsubscribe();
  }
});

test.each([
  ['getCountries', undefined, 'Master/Country', 'GET'],
  ['getVehicleTypes', undefined, 'Master/VehicalType', 'GET'],
  ['getStates', 1, 'Master/State?CountryID=1', 'POST'],
  ['getCities', 1, 'Master/City?stateid=1', 'POST'],
  ['getAreas', 1, 'Master/AreaName?cityid=1', 'POST'],
  ['getVehicleCategories', 2000, 'Master/CategoryByVehicaltype?typeid=2000', 'POST'],
  ['getVehicleCategories', 5678, 'Master/CategoryByVehicaltype?typeid=5678', 'POST'],
])('%s uses the documented method and parameter casing', async (endpoint, id, path, method) => {
  const payload = {success: true, data: []};
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify(payload), {
    status: 200, headers: {'Content-Type': 'application/json'},
  }));
  const request = store.dispatch(api.endpoints[endpoint].initiate(id));
  await expect(request.unwrap()).resolves.toEqual(payload);
  const sent = global.fetch.mock.calls[0][0];
  expect(sent.url).toBe(`${BASE_URL}${path}`);
  expect(sent.method).toBe(method);
  expect(await sent.clone().text()).toBe('');
  request.unsubscribe();
});

test('banner GET uses the active session token and preserves exact backend fields', async () => {
  const payload = {success: true, message: 'Data retrieved successfully', data: [{BANCODE: 51, BNAME: 'new banner', BURL: null, IMG: 'new_banner_51.jpg', PLACEMENT: 'Top', APAGE: 'Index', APP: 'User'}]};
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify(payload), {
    status: 200, headers: {'Content-Type': 'application/json'},
  }));
  for (const token of ['first-session-token', 'second-session-token']) {
    store.dispatch(setSession({accessToken: token}));
    const request = store.dispatch(api.endpoints.getBanners.initiate(undefined, {forceRefetch: true}));
    await expect(request.unwrap()).resolves.toEqual(payload);
    const sent = global.fetch.mock.calls.at(-1)[0];
    expect(sent.url).toBe(`${BASE_URL}Master/Banner`);
    expect(sent.method).toBe('GET');
    expect(await sent.clone().text()).toBe('');
    expect(sent.headers.get('Authorization')).toBe(`Bearer ${token}`);
    request.unsubscribe();
  }
});

test('brand GET uses session authorization without adding request parameters or changing response fields', async () => {
  const payload = {success: true, data: [{VehicleBrandId: 2003, VEHICLETYPEID: 2000, VEHICLETYPENAME: 'Car', BrandCode: 'VB2000', BrandName: 'Tata', DESCRIPTION: 'Tata Tata ', LogoPath: 'tata.png', WebsiteUrl: 'https://www.tata.com/', DisplayOrder: '1'}]};
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify(payload), {status: 200, headers: {'Content-Type': 'application/json'}}));
  store.dispatch(setSession({accessToken: 'current-brand-session-token'}));
  const request = store.dispatch(api.endpoints.getBrands.initiate());
  await expect(request.unwrap()).resolves.toEqual(payload);
  const sent = global.fetch.mock.calls[0][0];
  expect(sent.url).toBe(`${BASE_URL}Master/Brand`);
  expect(sent.method).toBe('GET');
  expect(await sent.clone().text()).toBe('');
  expect(sent.headers.get('Authorization')).toBe('Bearer current-brand-session-token');
  request.unsubscribe();
});

test.each([2000, 2001, 2002, 5678])('brand by vehicle type uses exact query parameter and the session token for type %s', async typeId => {
  const payload = {success: true, data: [{VehicleBrandId: 3210, VEHICLETYPEID: typeId, VEHICLETYPENAME: 'Vehicle type', BrandName: 'Test Brand', DisplayOrder: '1'}]};
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify(payload), {status: 200, headers: {'Content-Type': 'application/json'}}));
  store.dispatch(setSession({accessToken: 'type-brand-session-token'}));
  const request = store.dispatch(api.endpoints.getBrandsByVehicleType.initiate(typeId));
  await expect(request.unwrap()).resolves.toEqual(payload);
  const sent = global.fetch.mock.calls[0][0];
  expect(sent.url).toBe(`${BASE_URL}Master/GetBrandVehicalType?Vehicaltype=${typeId}`);
  expect(sent.method).toBe('GET');
  expect(sent.headers.get('Authorization')).toBe('Bearer type-brand-session-token');
  expect(await sent.clone().text()).toBe('');
  request.unsubscribe();
});

test.each([2000, 2012])('model by brand uses the exact GET query parameter and authorization for brand %s', async brandId => {
  const payload = {success: true, data: [{VEHICLEMODELID: 2008, VehicleBrandId: brandId, MODELNAME: 'Test Model', MODELCODE: 'VM2008'}]};
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify(payload), {status: 200, headers: {'Content-Type': 'application/json'}}));
  store.dispatch(setSession({accessToken: 'model-session-token'}));
  const request = store.dispatch(api.endpoints.getModelsByBrand.initiate(brandId));
  await expect(request.unwrap()).resolves.toEqual(payload);
  const sent = global.fetch.mock.calls[0][0];
  expect(sent.url).toBe(`${BASE_URL}Master/GetModelBrandVehicalType?Brandid=${brandId}`);
  expect(sent.method).toBe('GET');
  expect(sent.headers.get('Authorization')).toBe('Bearer model-session-token');
  expect(await sent.clone().text()).toBe('');
  request.unsubscribe();
});

test('all vendors GET uses the documented endpoint and preserves vendor IDs and fields', async () => {
  const payload = {success: true, message: 'Data retrieved successfully', data: [{VCODE: 1013, VFULL_NAME: 'Test Vendor (9000000001)', VMOBILE: '9000000001', VMAIL: 'vendor@example.com'}]};
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify(payload), {status: 200, headers: {'Content-Type': 'application/json'}}));
  const request = store.dispatch(api.endpoints.getAllVendors.initiate());
  await expect(request.unwrap()).resolves.toEqual(payload);
  const sent = global.fetch.mock.calls[0][0];
  expect(sent.url).toBe(`${BASE_URL}Master/GetAllVendor`);
  expect(sent.method).toBe('GET');
  expect(await sent.clone().text()).toBe('');
  request.unsubscribe();
});

test('all vendors rejects failed backend responses', async () => {
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify({success: false, message: 'Vendor data not found'}), {status: 200, headers: {'Content-Type': 'application/json'}}));
  const request = store.dispatch(api.endpoints.getAllVendors.initiate());
  await expect(request.unwrap()).rejects.toMatchObject({status: 200});
  request.unsubscribe();
});


test('business city choices combine states and skip states with no city data', async () => {
  const payloads = [
    [{CountryID: 1}], [{StateID: 1}, {StateID: 2}, {StateID: 3}],
    null, [{CityID: 10, CityName: 'Nagpur'}], [{CityID: 20, CityName: 'Other City'}],
  ];
  global.fetch = jest.fn(async () => {
    const data = payloads.shift();
    const body = data ? {success: true, data} : {success: false, message: 'City data not found'};
    return new global.Response(JSON.stringify(body), {status: data ? 200 : 404, headers: {'Content-Type': 'application/json'}});
  });
  const request = store.dispatch(api.endpoints.getBusinessCities.initiate());
  await expect(request.unwrap()).resolves.toEqual({success: true, data: [
    {CityID: 10, CityName: 'Nagpur', CountryID: 1, StateID: 2},
    {CityID: 20, CityName: 'Other City', CountryID: 1, StateID: 3},
  ]});
  expect(global.fetch.mock.calls.map(([sent]) => sent.url)).toEqual([
    `${BASE_URL}Master/Country`, `${BASE_URL}Master/State?CountryID=1`,
    `${BASE_URL}Master/City?stateid=1`, `${BASE_URL}Master/City?stateid=2`, `${BASE_URL}Master/City?stateid=3`,
  ]);
  request.unsubscribe();
});

test('business city lookup reports a failed master response for retry', async () => {
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify({success: false}), {status: 200, headers: {'Content-Type': 'application/json'}}));
  const request = store.dispatch(api.endpoints.getBusinessCities.initiate());
  await expect(request.unwrap()).rejects.toMatchObject({status: 'CUSTOM_ERROR'});
  request.unsubscribe();
});
