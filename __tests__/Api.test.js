/* eslint-env jest */
import {api, BASE_URL, useGetVehiclesQuery} from '../src/redux/api';
import {getBusinessProfileSaveResult, isBusinessApproved} from '../src/redux/businessProfileResult';
import * as Keychain from 'react-native-keychain';
jest.mock('react-native-keychain', () => ({getGenericPassword: jest.fn(), setGenericPassword: jest.fn()}));
import {store} from '../src/redux/store';
import {setSession} from '../src/redux/authSlice';
import {buildVehicleListingFormData} from '../src/data/vehicleListingPayload';

const originalFetch = global.fetch;
const businessReferences = new Map();

test('gallery uses the documented BusinessService endpoints and fetches actual image IDs after upload', async () => {
  const imagePath = '/uploads/businessVendor/businessgallery/test.png';
  const uploaded = {status: true, message: 'Gallery images uploaded successfully.', data: [{galleryID: 0, businessProfileID: 87, imagePath}]};
  const fetched = {status: true, data: [{galleryID: 10019, businessProfileID: 87, imagePath: `https://apipro.gadidekho.online${imagePath}`}]};
  let saved = false;
  global.fetch = jest.fn(async request => {
    const uploading = request.url.endsWith('BusinessService/SaveGallery');
    if (uploading) {saved = true;}
    const payload = uploading ? uploaded : saved ? fetched : {status: true, data: []};
    return new global.Response(JSON.stringify(payload), {status: 200, headers: {'Content-Type': 'application/json'}});
  });
  store.dispatch(setSession({accessToken: 'gallery-session-token'}));
  const query = store.dispatch(api.endpoints.getMyGallery.initiate('87'));
  await expect(query.unwrap()).resolves.toEqual({status: true, data: []});
  const getRequest = global.fetch.mock.calls[0][0];
  expect(getRequest.url).toBe(`${BASE_URL}BusinessService/GetMyGallery`);
  expect(getRequest.method).toBe('POST');
  expect(getRequest.headers.get('Authorization')).toBe('Bearer gallery-session-token');
  expect(getRequest.headers.get('Content-Type')).toContain('application/json');
  expect(JSON.parse(await getRequest.clone().text())).toEqual({BusinessProfileID: '87'});
  const body = new FormData();
  body.append('BusinessProfileID', '87');
  body.append('Images', {uri: 'file:///gallery.png', name: 'gallery.png', type: 'image/png'});
  const mutation = store.dispatch(api.endpoints.saveGallery.initiate(body));
  await expect(mutation.unwrap()).resolves.toEqual(uploaded);
  const sent = global.fetch.mock.calls.find(([entry]) => entry.url.endsWith('BusinessService/SaveGallery'))[0];
  expect(sent.url).toBe(`${BASE_URL}BusinessService/SaveGallery`);
  expect(sent.method).toBe('POST');
  expect(sent.headers.get('Authorization')).toBe('Bearer gallery-session-token');
  expect(sent.headers.get('Content-Type')).toMatch(/^multipart\/form-data; boundary=/i);
  const requestBody = await sent.clone().text();
  expect(requestBody).toContain('name="BusinessProfileID"');
  expect(requestBody).toContain('name="Images"');
  await expect(store.dispatch(api.endpoints.getMyGallery.initiate('87', {subscribe: false})).unwrap()).resolves.toEqual(fetched);
  expect(global.fetch.mock.calls.filter(([entry]) => entry.url.endsWith('BusinessService/GetMyGallery'))).toHaveLength(2);
  query.unsubscribe();
  mutation.reset();
});

test('delete gallery image posts the selected gallery ID to the BusinessService endpoint and refreshes the gallery', async () => {
  let deleted = false;
  const image = {galleryID: 10019, businessProfileID: 87, imagePath: '/uploads/businessVendor/businessgallery/test.png'};
  global.fetch = jest.fn(async request => {
    const deleting = request.url.includes('BusinessService/DeleteImage?');
    if (deleting) {deleted = true;}
    return new global.Response(JSON.stringify(deleting ? {status: true} : {status: true, data: deleted ? [] : [image]}), {status: 200, headers: {'Content-Type': 'application/json'}});
  });
  store.dispatch(setSession({accessToken: 'gallery-session-token'}));
  const gallery = store.dispatch(api.endpoints.getMyGallery.initiate('87'));
  await expect(gallery.unwrap()).resolves.toMatchObject({data: [image]});
  const deletion = store.dispatch(api.endpoints.deleteGalleryImage.initiate(10019));
  await expect(deletion.unwrap()).resolves.toEqual({status: true});
  const sent = global.fetch.mock.calls.find(([request]) => request.url.includes('BusinessService/DeleteImage?'))[0];
  expect(sent.url).toBe(`${BASE_URL}BusinessService/DeleteImage?galleryID=10019`);
  expect(sent.method).toBe('POST');
  expect(sent.headers.get('Authorization')).toBe('Bearer gallery-session-token');
  expect(await sent.clone().text()).toBe('');
  await expect(store.dispatch(api.endpoints.getMyGallery.initiate('87', {subscribe: false})).unwrap()).resolves.toMatchObject({data: []});
  gallery.unsubscribe();
  deletion.reset();
});

test.each([
  [200, {success: true, data: [{galleryID: 17, imagePath: '/uploads/gallery.png'}]}],
  [200, {status: true, data: null}],
  [200, {status: false, message: ' Gallery data not found '}],
  [404, {success: false, message: 'No gallery images found for this business profile.'}],
  [200, {status: false, data: []}],
  [204, null],
])('GetMyGallery handles valid success and empty galleries (HTTP %s)', async (status, payload) => {
  global.fetch = jest.fn(async () => new global.Response(payload === null ? null : JSON.stringify(payload), {status, headers: {'Content-Type': 'application/json'}}));
  const request = store.dispatch(api.endpoints.getMyGallery.initiate('3'));
  await expect(request.unwrap()).resolves.toEqual({...payload, data: Array.isArray(payload?.data) ? payload.data : []});
  const sent = global.fetch.mock.calls[0][0];
  expect(sent.url).toBe(`${BASE_URL}BusinessService/GetMyGallery`);
  expect(sent.method).toBe('POST');
  expect(JSON.parse(await sent.clone().text())).toEqual({BusinessProfileID: '3'});
  request.unsubscribe();
});

test.each([
  [200, {status: false, message: 'Database error', data: []}],
  [200, {status: true, data: {}}],
  [404, {status: false, message: 'Endpoint not found'}],
  [405, {status: false, message: 'Gallery data not found'}],
  [500, {status: false, message: 'Gallery data not found'}],
])('GetMyGallery preserves real errors rather than fabricating an empty gallery (HTTP %s)', async (status, payload) => {
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify(payload), {status, headers: {'Content-Type': 'application/json'}}));
  const request = store.dispatch(api.endpoints.getMyGallery.initiate('3'));
  await expect(request.unwrap()).rejects.toMatchObject({status, data: payload});
  request.unsubscribe();
});

test.each([200, 404])('SelfVehiclelisting treats the documented no-data message as an empty page (HTTP %s)', async status => {
  const payload = {success: false, message: ' Self Vehicle listing data not found'};
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify(payload), {status, headers: {'Content-Type': 'application/json'}}));
  store.dispatch(setSession({accessToken: 'self-listing-session-token'}));
  const endpoint = api.endpoints.getSelfVehicleListings;
  const request = store.dispatch(endpoint.initiate());
  await expect(request.unwrap()).resolves.toEqual({pages: [{vehicles: []}], pageParams: [1]});
  const sent = global.fetch.mock.calls[0][0];
  expect(sent.url).toBe(`${BASE_URL}VehicleListing/SelfVehiclelisting`);
  expect(sent.method).toBe('POST');
  expect(sent.headers.get('Authorization')).toBe('Bearer self-listing-session-token');
  expect(JSON.parse(await sent.clone().text())).toEqual({PageNumber: '1'});
  expect(endpoint.select(undefined)(store.getState()).hasNextPage).toBe(false);
  request.unsubscribe();
});

test('SelfVehiclelisting maps the existing vehicle listing fields and loads the next page until no data', async () => {
  const first = {success: true, data: [{ListingId: 42, ListingTitle: 'Online Test Car', VEHICLETYPENAME: 'Four-Wheeler', FUELNAME: 'Petrol', Price: 125000, RegistrationYear: 2022, ListingStatus: 'Sold', PrimaryImagePath: 'https://example.invalid/car.png'}]};
  const second = {success: false, message: ' Self Vehicle listing data not found'};
  global.fetch = jest.fn().mockImplementationOnce(async () => new global.Response(JSON.stringify(first), {status: 200, headers: {'Content-Type': 'application/json'}})).mockImplementation(async () => new global.Response(JSON.stringify(second), {status: 200, headers: {'Content-Type': 'application/json'}}));
  const endpoint = api.endpoints.getSelfVehicleListings;
  const request = store.dispatch(endpoint.initiate());
  await expect(request.unwrap()).resolves.toMatchObject({pages: [{vehicles: [{id: 'listing-42', listingId: 42, title: 'Online Test Car', category: '4 Wheeler', registrationYear: 2022, price: 125000, fuel: 'Petrol', status: 'Sold', online: true, image: 'https://example.invalid/car.png'}]}]});
  const more = store.dispatch(endpoint.initiate(undefined, {direction: 'forward', subscribe: false}));
  await expect(more.unwrap()).resolves.toMatchObject({pages: [{vehicles: [{listingId: 42}]}, {vehicles: []}], pageParams: [1, 2]});
  expect(JSON.parse(await global.fetch.mock.calls[1][0].clone().text())).toEqual({PageNumber: '2'});
  expect(endpoint.select(undefined)(store.getState()).hasNextPage).toBe(false);
  request.unsubscribe();
});

test('SelfVehiclelisting does not hide real backend failures as empty data', async () => {
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify({success: false, message: 'Database error'}), {status: 200, headers: {'Content-Type': 'application/json'}}));
  const request = store.dispatch(api.endpoints.getSelfVehicleListings.initiate());
  await expect(request.unwrap()).rejects.toMatchObject({status: 200, data: {message: 'Database error'}});
  request.unsubscribe();
});

test('SaveBusinessService posts multipart data using session auth and refreshes the service listings', async () => {
  const payload = {status: true, message: 'Business service added successfully.', serviceImage: '/uploads/businessVendor/Businesservices/service.png'};
  let saved = false;
  global.fetch = jest.fn(async request => {
    const saving = request.url.endsWith('BusinessService/SaveBusinessService');
    if (saving) {saved = true;}
    const response = saving ? payload : {status: true, data: saved ? [{BusinessProfileID: 87, BusinessName: 'Test Garage'}] : []};
    return new global.Response(JSON.stringify(response), {status: 200, headers: {'Content-Type': 'application/json'}});
  });
  store.dispatch(setSession({accessToken: 'business-service-session-token'}));
  const list = store.dispatch(api.endpoints.getBusinessServicesByType.initiate(2001));
  await list.unwrap();
  const body = new FormData();
  body.append('BusinessProfileID', '87');
  body.append('ServicesName', 'Vehicle detailing');
  body.append('Short_description', 'Car wash');
  body.append('ServiceImageFile', {uri: 'file:///service.png', name: 'service.png', type: 'image/png'});
  const request = store.dispatch(api.endpoints.saveBusinessService.initiate(body));
  await expect(request.unwrap()).resolves.toEqual(payload);
  const sent = global.fetch.mock.calls.find(([entry]) => entry.url.endsWith('BusinessService/SaveBusinessService'))[0];
  expect(sent.method).toBe('POST');
  expect(sent.url).toBe(`${BASE_URL}BusinessService/SaveBusinessService`);
  expect(sent.headers.get('Authorization')).toBe('Bearer business-service-session-token');
  expect(sent.headers.get('Content-Type')).toMatch(/^multipart\/form-data; boundary=/i);
  expect(await sent.clone().text()).toContain('name="BusinessProfileID"');
  const refreshed = store.dispatch(api.endpoints.getBusinessServicesByType.initiate(2001, {subscribe: false}));
  await expect(refreshed.unwrap()).resolves.toMatchObject({pages: [{status: true, data: [{BusinessProfileID: 87, BusinessName: 'Test Garage'}]}]});
  expect(global.fetch.mock.calls.filter(([entry]) => entry.url.endsWith('BusinessService/GetBusinessServiceById'))).toHaveLength(2);
  list.unsubscribe();
  request.reset();
});

test('SaveBusinessService rejects an unsuccessful backend status', async () => {
  const payload = {status: false, message: 'Service rejected'};
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify(payload), {status: 200, headers: {'Content-Type': 'application/json'}}));
  const request = store.dispatch(api.endpoints.saveBusinessService.initiate(new FormData()));
  await expect(request.unwrap()).rejects.toMatchObject({status: 200, data: payload});
  request.reset();
});

test('UpdateBusinessService posts authenticated multipart fields and refreshes the existing service list', async () => {
  const row = {BusinessProfileID: 87, BusinessServiceID: 29, ServicesName: 'Wash'};
  const updated = {...row, ServicesName: 'Premium wash'};
  const payload = {status: true, message: 'Business service updated successfully.'};
  let saved = false;
  global.fetch = jest.fn(async request => {
    const updating = request.url.endsWith('BusinessService/UpdateBusinessService');
    if (updating) {saved = true;}
    return new global.Response(JSON.stringify(updating ? payload : {success: true, data: [saved ? updated : row]}), {status: 200, headers: {'Content-Type': 'application/json'}});
  });
  store.dispatch(setSession({accessToken: 'business-update-session-token'}));
  const list = store.dispatch(api.endpoints.getSubBusinessServices.initiate('87'));
  await expect(list.unwrap()).resolves.toMatchObject({data: [row]});
  const body = new FormData();
  body.append('BusinessProfileID', '87');
  body.append('BusinessServiceID', '29');
  body.append('ServicesName', 'Premium wash');
  body.append('Short_description', 'Basic wash');
  body.append('ServiceImageFile', {uri: 'file:///service.png', name: 'service.png', type: 'image/png'});
  const mutation = store.dispatch(api.endpoints.updateBusinessService.initiate(body));
  await expect(mutation.unwrap()).resolves.toEqual(payload);
  const sent = global.fetch.mock.calls.find(([request]) => request.url.endsWith('BusinessService/UpdateBusinessService'))[0];
  expect(sent.url).toBe(`${BASE_URL}BusinessService/UpdateBusinessService`);
  expect(sent.method).toBe('POST');
  expect(sent.headers.get('Authorization')).toBe('Bearer business-update-session-token');
  expect(sent.headers.get('Content-Type')).toMatch(/^multipart\/form-data; boundary=/i);
  const requestBody = await sent.clone().text();
  for (const field of ['BusinessProfileID', 'BusinessServiceID', 'ServicesName', 'Short_description', 'ServiceImageFile']) {expect(requestBody).toContain(`name="${field}"`);}
  await expect(store.dispatch(api.endpoints.getSubBusinessServices.initiate('87', {subscribe: false})).unwrap()).resolves.toMatchObject({data: [updated]});
  expect(global.fetch.mock.calls.filter(([request]) => request.url.endsWith('BusinessService/GetmySubBusiness'))).toHaveLength(2);
  list.unsubscribe();
  mutation.reset();
});

test('SaveVehicleListing uses POST, authentication and a multipart body with the exact backend field names', async () => {
  const form = {VCODE: 1011, VehicleBrandId: 2005, VEHICLEMODELID: 2004, variant: 'DEMO CAR', insurance: 'Yes', greenTax: 'Yes', TransmissionTypeId: 1001, registrationYear: '2015', FuelTypeId: 2004, OwnershipTypeId: 2003, kilometres: '3000', engineCapacity: '1200', seatingCapacity: '5', price: 15000, negotiable: true, title: 'CAR', description: 'NEW CAR', locationDetails: {countryId: 1, stateId: 1, cityId: 1, areaId: 1}, pincode: '440027', ownerName: 'Test Owner', ownerMobile: '9000000001', addressLine1: 'Nagpur', selectedFeatures: [{FEATUREID: 2000}, {FEATUREID: 2001}]};
  const append = jest.spyOn(FormData.prototype, 'append');
  const body = buildVehicleListingFormData(form, {vehicleTypeId: 2001, newImages: ['file:///car.png', 'file:///car.jpg'], primaryImageIndex: 1});
  expect(append.mock.calls).toEqual([
    ['ListingId', '0'], ['VendorId', '1011'], ['VehicleTypeId', '2001'], ['VehicleBrandId', '2005'], ['VehicleModelId', '2004'],
    ['VehicleVariantName', 'DEMO CAR'], ['Insurance', 'true'], ['Greentax', 'true'], ['TransmissionTypeId', '1001'], ['RegistrationYear', '2015'], ['FuelTypeId', '2004'], ['OwnershipTypeId', '2003'], ['KilometersDriven', '3000'], ['EngineCC', '1200'], ['SeatingCapacity', '5'], ['Price', '15000'], ['IsPriceNegotiable', 'true'], ['ListingTitle', 'CAR'], ['Description', 'NEW CAR'], ['CountryId', '1'], ['StateId', '1'], ['CityId', '1'], ['AreaId', '1'], ['Pincode', '440027'], ['Ownername', 'Test Owner'], ['OwnerMobileNo', '9000000001'], ['Addressline1', 'Nagpur'], ['FeatureIdsJson', '[2000,2001]'], ['RemoveImageIdsJson', '[]'], ['PrimaryExistingImageId', ''], ['PrimaryImageIndex', '1'], ['Images', {uri: 'file:///car.png', name: 'car.png', type: 'image/png'}], ['Images', {uri: 'file:///car.jpg', name: 'car.jpg', type: 'image/jpeg'}],
  ]);
  append.mockRestore();
  const payload = {success: true, message: 'Saved'};
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify(payload), {status: 200, headers: {'Content-Type': 'application/json'}}));
  store.dispatch(setSession({accessToken: 'listing-session-token'}));
  const request = store.dispatch(api.endpoints.saveVehicleListing.initiate(body));
  await expect(request.unwrap()).resolves.toEqual(payload);
  const sent = global.fetch.mock.calls[0][0];
  expect(sent.method).toBe('POST');
  expect(sent.url).toBe(`${BASE_URL}VehicleListing/SaveVehicleListing`);
  expect(sent.headers.get('Authorization')).toBe('Bearer listing-session-token');
  expect(sent.headers.get('Content-Type')).toMatch(/^multipart\/form-data; boundary=/i);
  request.reset();
});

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

test('vendor registration service master uses authenticated GET with no parameters and returns exact backend fields', async () => {
  const payload = {success: true, message: 'Data retrieved successfully', data: [{ServicesId: 2004, VEHICLETYPEID: 2001, ServicesCODE: 'VS2004', ServicesNAME: 'AC Gas And Repairing', DESCRIPTION: 'AC Gas And Repairing', DISPLAYORDER: '5', ISACTIVE: 'Y'}]};
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify(payload), {status: 200, headers: {'Content-Type': 'application/json'}}));
  store.dispatch(setSession({accessToken: 'service-master-session-token'}));
  const request = store.dispatch(api.endpoints.getServiceMaster.initiate());
  await expect(request.unwrap()).resolves.toEqual(payload);
  const sent = global.fetch.mock.calls[0][0];
  expect(sent.url).toBe(`${BASE_URL}BusinessService/GetService`);
  expect(sent.method).toBe('GET');
  expect(sent.headers.get('Authorization')).toBe('Bearer service-master-session-token');
  expect(await sent.clone().text()).toBe('');
  request.unsubscribe();
});

test('Home dashboard services use the authenticated GET endpoint and preserve backend fields', async () => {
  const payload = {success: true, message: 'Data retrieved successfully', data: [{VEHICLETYPEID: 2000, VEHICLETYPESERVICES: 'Two-Wheeler Servicess', DESCRIPTION: 'A vehicle with two wheels, such as a motorcycle or scooter.'}]};
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify(payload), {status: 200, headers: {'Content-Type': 'application/json'}}));
  store.dispatch(setSession({accessToken: 'services-session-token'}));
  const request = store.dispatch(api.endpoints.getDashboardServices.initiate());
  await expect(request.unwrap()).resolves.toEqual(payload);
  const sent = global.fetch.mock.calls[0][0];
  expect(sent.url).toBe(`${BASE_URL}BusinessService/GetdashboardService`);
  expect(sent.method).toBe('GET');
  expect(sent.headers.get('Authorization')).toBe('Bearer services-session-token');
  expect(sent.headers.get('Cache-Control')).toBe('no-cache');
  expect(await sent.clone().text()).toBe('');
  request.unsubscribe();
});

test.each([{success: false, data: []}, {success: true, data: null}, {success: false, message: 'Database error'}])('rejects invalid dashboard service responses', async payload => {
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify(payload), {status: 200, headers: {'Content-Type': 'application/json'}}));
  const request = store.dispatch(api.endpoints.getDashboardServices.initiate());
  await expect(request.unwrap()).rejects.toMatchObject({status: 200});
  request.unsubscribe();
});

test('empty dashboard services are not errors and polling loads newly added backend data', async () => {
  const empty = {success: false, message: ' Service data not found'};
  const populated = {success: true, data: [{VEHICLETYPEID: 3001, VEHICLETYPESERVICES: 'Four-Wheeler Servicess', DESCRIPTION: 'Backend services'}]};
  let payload = empty;
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify(payload), {status: 200, headers: {'Content-Type': 'application/json'}}));
  store.dispatch(setSession({accessToken: 'dashboard-session-token'}));
  const request = store.dispatch(api.endpoints.getDashboardServices.initiate(undefined, {subscriptionOptions: {pollingInterval: 15000}}));
  await expect(request.unwrap()).resolves.toEqual({...empty, data: []});
  payload = populated;
  await jest.advanceTimersByTimeAsync(15100);
  expect(global.fetch).toHaveBeenCalledTimes(2);
  expect(api.endpoints.getDashboardServices.select()(store.getState()).data).toEqual(populated);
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

test('logged-in business lookup uses the authenticated GetMyBusiness GET endpoint', async () => {
  const payload = {success: true, data: [{BusinessProfileID: 42, UserID: 10, BusinessName: 'Backend Garage', ApprovalStatus: 'Approved'}]};
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify(payload), {status: 200, headers: {'Content-Type': 'application/json'}}));
  store.dispatch(setSession({accessToken: 'my-business-session-token', userId: 10}));
  const request = store.dispatch(api.endpoints.getBusinessProfile.initiate());
  await expect(request.unwrap()).resolves.toEqual(payload);
  const sent = global.fetch.mock.calls[0][0];
  expect(sent.url).toBe(`${BASE_URL}BusinessService/GetMyBusiness`);
  expect(sent.method).toBe('GET');
  expect(sent.headers.get('Authorization')).toBe('Bearer my-business-session-token');
  expect(await sent.clone().text()).toBe('');
  request.unsubscribe();
});

test.each(['Confirm', 'Pending'])('editing a registered business recovers an empty lookup using fresh by-ID status %s', async approval => {
  jest.useRealTimers();
  const original = {BusinessProfileID: 15, UserID: 18, ApprovalStatus: 'Confirm', IsActive: true, BusinessName: 'Car Wash'};
  const updated = {...original, ApprovalStatus: approval, BusinessName: 'Updated Car Wash'};
  let saved = false;
  const json = body => new global.Response(JSON.stringify(body), {status: 200, headers: {'Content-Type': 'application/json'}});
  global.fetch = jest.fn(async request => {
    if (request.url.endsWith('BusinessService/SaveBusinessDetaiil')) {
      saved = true;
      return json({success: true, data: [{Status: 1}]});
    }
    if (request.url.endsWith('BusinessService/GetBusinessProfilebyid')) {
      return json({success: true, message: 'Business profile fetched successfully.', data: {businessDetails: updated, vehicletype: [{businessVehicleTypeID: 102, businessProfileID: 15, vehicletypeid: 2000, vehicletypename: 'Two-Wheeler'}]}});
    }
    return json({success: true, data: saved ? [] : [original]});
  });
  store.dispatch(setSession({userId: 18, accessToken: 'registered-session-token'}));
  const lookup = store.dispatch(api.endpoints.getBusinessProfile.initiate());
  await expect(lookup.unwrap()).resolves.toMatchObject({data: [original]});
  const body = new FormData();
  body.append('BusinessName', updated.BusinessName);
  const mutation = store.dispatch(api.endpoints.saveBusinessDetails.initiate(body));
  await mutation.unwrap();
  await new Promise(resolve => setTimeout(resolve, 0));
  await expect(store.dispatch(api.endpoints.getBusinessProfile.initiate(undefined, {subscribe: false})).unwrap()).resolves.toMatchObject({success: true, data: [updated]});
  const requests = global.fetch.mock.calls.map(([request]) => request);
  expect(requests.filter(request => request.url.endsWith('GetMyBusiness'))).toHaveLength(3);
  const verified = requests.find(request => request.url.endsWith('GetBusinessProfilebyid'));
  expect(verified.method).toBe('POST');
  expect(verified.headers.get('Authorization')).toBe('Bearer registered-session-token');
  expect(JSON.parse(await verified.clone().text())).toEqual({BusinessProfileID: '15'});
  expect(requests.some(request => request.url.endsWith('SaveBusinessProfile'))).toBe(false);
  lookup.unsubscribe();
  mutation.reset();
});

test('an empty businessDetails response cannot overwrite the previously verified business after an edit', async () => {
  const record = {BusinessProfileID: 15, UserID: 18, ApprovalStatus: 'Confirm', BusinessName: 'Car Wash'};
  const emptyDetails = {success: true, message: 'Business profile fetched successfully.', data: {businessDetails: {}, vehicletype: [{businessProfileID: 15, vehicletypeid: 2000}]}};
  const json = body => new global.Response(JSON.stringify(body), {status: 200, headers: {'Content-Type': 'application/json'}});
  global.fetch = jest.fn().mockImplementationOnce(async () => json({success: true, data: [record]}))
    .mockImplementation(async request => json(request.url.endsWith('GetBusinessProfilebyid') ? emptyDetails : {success: true, data: []}));
  store.dispatch(setSession({userId: 18, accessToken: 'existing-business-token'}));
  const lookup = store.dispatch(api.endpoints.getBusinessProfile.initiate());
  await expect(lookup.unwrap()).resolves.toMatchObject({data: [record]});
  await expect(lookup.refetch().unwrap()).rejects.toMatchObject({status: 200, data: emptyDetails});
  expect(api.endpoints.getBusinessProfile.select(undefined)(store.getState())).toMatchObject({isError: true, data: {success: true, data: [record]}});
  lookup.unsubscribe();
});

test('a transient empty business lookup retries GetMyBusiness before using the by-ID API', async () => {
  const record = {BusinessProfileID: 15, UserID: 18, ApprovalStatus: 'Confirm'};
  const updated = {...record, ShortDescription: 'New details'};
  const json = body => new global.Response(JSON.stringify(body), {status: 200, headers: {'Content-Type': 'application/json'}});
  global.fetch = jest.fn().mockImplementationOnce(async () => json({success: true, data: [record]}))
    .mockImplementationOnce(async () => json({success: true, data: []}))
    .mockImplementationOnce(async () => json({success: true, data: [updated]}));
  store.dispatch(setSession({userId: 18, accessToken: 'registered-session-token'}));
  const lookup = store.dispatch(api.endpoints.getBusinessProfile.initiate());
  await lookup.unwrap();
  await expect(lookup.refetch().unwrap()).resolves.toEqual({success: true, data: [updated]});
  expect(global.fetch.mock.calls.every(([request]) => request.url.endsWith('GetMyBusiness'))).toBe(true);
  expect(global.fetch).toHaveBeenCalledTimes(3);
  lookup.unsubscribe();
});

test('a verified vendor is recovered from the stored ID after the Redux cache is reset, without caching approval or business details', async () => {
  const owner = {BusinessProfileID: 15, UserID: 18, ApprovalStatus: 'Confirm', BusinessName: 'Original Car Wash'};
  let empty = false;
  const updated = {...owner, ApprovalStatus: 'Pending', BusinessName: 'Updated Car Wash'};
  global.fetch = jest.fn(async request => {
    const payload = request.url.endsWith('GetBusinessProfilebyid')
      ? {success: true, data: {businessDetails: updated, vehicletype: []}}
      : {success: true, data: empty ? [] : [owner]};
    return new global.Response(JSON.stringify(payload), {status: 200, headers: {'Content-Type': 'application/json'}});
  });
  store.dispatch(setSession({userId: 18, accessToken: 'registered-session-token'}));
  const first = store.dispatch(api.endpoints.getBusinessProfile.initiate());
  await expect(first.unwrap()).resolves.toMatchObject({data: [owner]});
  expect(businessReferences.get('vehicle-business-profile-18')).toEqual({username: 'business-profile', password: '15'});
  first.unsubscribe();
  store.dispatch(api.util.resetApiState());
  empty = true;
  const restored = store.dispatch(api.endpoints.getBusinessProfile.initiate());
  await expect(restored.unwrap()).resolves.toMatchObject({success: true, data: [updated]});
  const sent = global.fetch.mock.calls.find(([request]) => request.url.endsWith('GetBusinessProfilebyid'))[0];
  expect(JSON.parse(await sent.clone().text())).toEqual({BusinessProfileID: '15'});
  restored.unsubscribe();

  // A different signed-in account must not inherit the reference.
  store.dispatch(api.util.resetApiState());
  store.dispatch(setSession({userId: 19, accessToken: 'new-user-token'}));
  const newUser = store.dispatch(api.endpoints.getBusinessProfile.initiate());
  await expect(newUser.unwrap()).resolves.toEqual({success: true, data: []});
  expect(global.fetch.mock.calls.filter(([request]) => request.url.endsWith('GetBusinessProfilebyid'))).toHaveLength(1);
  newUser.unsubscribe();
});

test('the backend-assigned registration ID is kept before the next business lookup', async () => {
  const created = {BusinessProfileID: 27, UserID: 18, ApprovalStatus: 'Pending'};
  global.fetch = jest.fn(async request => {
    let payload = {success: true, data: []};
    if (request.url.endsWith('SaveBusinessProfile')) {payload = {success: true, data: [{Status: 1, BusinessProfileID: 27}]};}
    if (request.url.endsWith('GetBusinessProfilebyid')) {payload = {success: true, data: {businessDetails: created, vehicletype: []}};}
    return new global.Response(JSON.stringify(payload), {status: 200, headers: {'Content-Type': 'application/json'}});
  });
  store.dispatch(setSession({userId: 18, accessToken: 'registered-session-token'}));
  const save = store.dispatch(api.endpoints.saveBusinessProfile.initiate({BusinessName: 'Car Wash'}));
  await save.unwrap();
  expect(businessReferences.get('vehicle-business-profile-18').password).toBe('27');
  const lookup = store.dispatch(api.endpoints.getBusinessProfile.initiate());
  await expect(lookup.unwrap()).resolves.toMatchObject({data: [created]});
  lookup.unsubscribe();
  save.reset();
});

test('a failed lookup of a saved business reference does not allow a duplicate registration', async () => {
  businessReferences.set('vehicle-business-profile-18', {username: 'business-profile', password: '15'});
  global.fetch = jest.fn(async request => {
    const byId = request.url.endsWith('GetBusinessProfilebyid');
    return new global.Response(JSON.stringify(byId ? {success: false, message: 'Business profile not found'} : {success: true, data: []}), {status: byId ? 404 : 200, headers: {'Content-Type': 'application/json'}});
  });
  store.dispatch(setSession({userId: 18, accessToken: 'registered-session-token'}));
  const request = store.dispatch(api.endpoints.getBusinessProfile.initiate());
  await expect(request.unwrap()).rejects.toMatchObject({status: 404});
  expect(businessReferences.get('vehicle-business-profile-18').password).toBe('15');
  request.unsubscribe();
});

test.each([null, 99])('an empty lookup for a known vendor never allows registration using an unverified by-ID owner (%s)', async owner => {
  const record = {BusinessProfileID: 15, UserID: 18, ApprovalStatus: 'Confirm'};
  let first = true;
  global.fetch = jest.fn(async request => {
    const payload = request.url.endsWith('GetBusinessProfilebyid')
      ? {success: true, data: {businessDetails: {...record, UserID: owner}, vehicletype: []}}
      : {success: true, data: first ? [record] : []};
    first = false;
    return new global.Response(JSON.stringify(payload), {status: 200, headers: {'Content-Type': 'application/json'}});
  });
  store.dispatch(setSession({userId: 18, accessToken: 'registered-session-token'}));
  const lookup = store.dispatch(api.endpoints.getBusinessProfile.initiate());
  await lookup.unwrap();
  await expect(lookup.refetch().unwrap()).rejects.toMatchObject({status: 'CUSTOM_ERROR'});
  expect(api.endpoints.getBusinessProfile.select(undefined)(store.getState())).toMatchObject({isError: true, data: {data: [record]}});
  lookup.unsubscribe();
});

test.each([true, false])('empty logged-in business lookup allows registration (success=%s)', async success => {
  const payload = {success, data: []};
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify(payload), {status: 200, headers: {'Content-Type': 'application/json'}}));
  const request = store.dispatch(api.endpoints.getBusinessProfile.initiate());
  await expect(request.unwrap()).resolves.toEqual(payload);
  request.unsubscribe();
});

test.each([
  [200, {success: false, message: 'Business data not found'}],
  [404, {success: false, message: 'Business data not found', data: null}],
])('business lookup "not found" means no vendor registration yet (HTTP %s)', async (status, payload) => {
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify(payload), {status, headers: {'Content-Type': 'application/json'}}));
  const request = store.dispatch(api.endpoints.getBusinessProfile.initiate(undefined, {forceRefetch: true}));
  await expect(request.unwrap()).resolves.toMatchObject({success: false, data: []});
  request.unsubscribe();
});

test.each([
  [{success: true, data: [{Status: 1}]}, true],
  [{success: true, data: [{Status: '1'}]}, true],
  [{status: true, message: 'Business profile saved successfully.'}, false],
])('Save Registration POSTs to the backend and refetches the business as Pending (%j)', async (saveResponse, successKey) => {
  jest.useRealTimers();
  let saved = false;
  global.fetch = jest.fn(async request => {
    if (request.url.endsWith('BusinessService/SaveBusinessProfile')) {
      saved = true;
      return new global.Response(JSON.stringify(saveResponse), {status: 200, headers: {'Content-Type': 'application/json'}});
    }
    const flag = successKey ? 'success' : 'status';
    const body = saved ? {[flag]: true, data: [{BusinessProfileID: 42, ApprovalStatus: 'Pending'}]} : {[flag]: false, message: 'Business data not found'};
    return new global.Response(JSON.stringify(body), {status: 200, headers: {'Content-Type': 'application/json'}});
  });
  store.dispatch(setSession({accessToken: 'register-session-token', userId: 10}));
  const lookup = store.dispatch(api.endpoints.getBusinessProfile.initiate(undefined, {forceRefetch: true}));
  await expect(lookup.unwrap()).resolves.toMatchObject({data: []});
  const registration = {BusinessName: 'Test Garage', Servicesid: '2000', VehicleTypeIds: [2000]};
  await store.dispatch(api.endpoints.saveBusinessProfile.initiate(registration)).unwrap();
  const sent = global.fetch.mock.calls.find(([entry]) => entry.url.endsWith('BusinessService/SaveBusinessProfile'))[0];
  expect(sent.method).toBe('POST');
  expect(sent.headers.get('Authorization')).toBe('Bearer register-session-token');
  expect(JSON.parse(await sent.clone().text())).toEqual(registration);
  await new Promise(resolve => setTimeout(resolve, 0));
  await expect(store.dispatch(api.endpoints.getBusinessProfile.initiate(undefined)).unwrap()).resolves.toMatchObject({data: [{ApprovalStatus: 'Pending'}]});
  expect(global.fetch.mock.calls.filter(([entry]) => entry.url.endsWith('BusinessService/GetMyBusiness'))).toHaveLength(2);
  lookup.unsubscribe();
});

test('after Save Registration the cached business is not fabricated and the real GetMyBusiness status is used', async () => {
  jest.useRealTimers();
  const saveResponse = {success: true, message: 'Business registered successfully. Awaiting approval.', data: [{Status: 1, Message: 'Business registered successfully. Awaiting approval.', BusinessProfileID: 11}]};
  const record = {BusinessProfileID: 11, ServicesNAME: 'Washing Center', BusinessName: 'Car Wash', ApprovalStatus: 'Confirm', IsActive: true};
  let saved = false;
  let releaseRefetch;
  global.fetch = jest.fn(async request => {
    const json = body => new global.Response(JSON.stringify(body), {status: 200, headers: {'Content-Type': 'application/json'}});
    if (request.url.endsWith('BusinessService/SaveBusinessProfile')) {
      saved = true;
      return json(saveResponse);
    }
    if (!saved) {
      return json({success: false, message: 'Business data not found'});
    }
    await new Promise(resolve => {releaseRefetch = resolve;});
    return json({success: true, message: 'Data retrieved successfully', data: [record]});
  });
  store.dispatch(setSession({accessToken: 'pending-session-token', userId: 16}));
  const lookup = store.dispatch(api.endpoints.getBusinessProfile.initiate(undefined, {forceRefetch: true}));
  await lookup.unwrap();
  expect(global.fetch.mock.calls[0][0].headers.get('Cache-Control')).toBe('no-cache');
  const select = () => api.endpoints.getBusinessProfile.select(undefined)(store.getState()).data;
  await store.dispatch(api.endpoints.saveBusinessProfile.initiate({BusinessName: 'Car Wash', OwnerName: 'Ashish'})).unwrap();
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(select().data).toEqual([]);
  for (let i = 0; i < 20 && !releaseRefetch; i++) {await new Promise(resolve => setTimeout(resolve, 0));}
  releaseRefetch();
  for (let i = 0; i < 20 && select().data[0]?.ServicesNAME !== 'Washing Center'; i++) {await new Promise(resolve => setTimeout(resolve, 0));}
  expect(select().data).toEqual([record]);
  lookup.unsubscribe();
});

test.each([
  [{status: false, message: 'Mobile already registered'}, false, 'Mobile already registered'],
  [{success: true, data: [{Status: 0, Message: 'Invalid service'}]}, false, 'Invalid service'],
  [{success: false, message: 'Rejected'}, false, 'Rejected'],
])('Save Registration result %j is not treated as saved', (body, saved, message) => {
  expect(getBusinessProfileSaveResult(body)).toEqual({saved, message});
});

test('business lookup does not hide real backend failures', async () => {
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify({success: false, message: 'Database error'}), {status: 200, headers: {'Content-Type': 'application/json'}}));
  const request = store.dispatch(api.endpoints.getBusinessProfile.initiate(undefined, {forceRefetch: true}));
  await expect(request.unwrap()).rejects.toMatchObject({status: 200});
  request.unsubscribe();
});

test.each([3, 42])('business profile details POST the exact dynamic ID and keep the object response (%s)', async id => {
  const payload = {success: true, data: {businessDetails: {BusinessProfileID: id, BusinessName: 'Backend Garage', ServicesNAME: 'WASHING CENTER'}, services: [{businessProfileID: id, servicesId: 0, serviceName: null, isActive: true}]}};
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify(payload), {status: 200, headers: {'Content-Type': 'application/json'}}));
  store.dispatch(setSession({accessToken: 'business-detail-session-token'}));
  const request = store.dispatch(api.endpoints.getBusinessProfileById.initiate(id));
  await expect(request.unwrap()).resolves.toEqual(payload);
  const sent = global.fetch.mock.calls[0][0];
  expect(sent.url).toBe(`${BASE_URL}BusinessService/GetBusinessProfilebyid`);
  expect(sent.method).toBe('POST');
  expect(sent.headers.get('Authorization')).toBe('Bearer business-detail-session-token');
  expect(JSON.parse(await sent.clone().text())).toEqual({BusinessProfileID: String(id)});
  request.unsubscribe();
});

test('business profile by ID accepts the updated vehicletype response without a services array', async () => {
  const payload = {success: true, message: 'Business profile fetched successfully.', data: {
    businessDetails: {BusinessProfileID: 15, UserID: 18, BusinessName: 'Car Wash', ApprovalStatus: 'Confirm', IsActive: true},
    vehicletype: [
      {businessVehicleTypeID: 102, businessProfileID: 15, vehicletypeid: 2000, vehicletypename: 'Two-Wheeler'},
      {businessVehicleTypeID: 103, businessProfileID: 15, vehicletypeid: 2001, vehicletypename: 'Four-Wheeler'},
    ],
  }};
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify(payload), {status: 200, headers: {'Content-Type': 'application/json'}}));
  store.dispatch(setSession({userId: 18, accessToken: 'business-detail-session-token'}));
  const request = store.dispatch(api.endpoints.getBusinessProfileById.initiate(15));
  await expect(request.unwrap()).resolves.toEqual(payload);
  const sent = global.fetch.mock.calls[0][0];
  expect(sent.method).toBe('POST');
  expect(JSON.parse(await sent.clone().text())).toEqual({BusinessProfileID: '15'});
  request.unsubscribe();
});

test.each([
  {success: true, data: [{BusinessProfileID: 42}]},
  {success: true, data: {businessDetails: {BusinessProfileID: 43}, services: []}},
  {success: true, data: {businessDetails: {BusinessProfileID: 43}, vehicletype: []}},
  {success: true, data: {businessDetails: {BusinessProfileID: 42}, vehicletype: {}}},
])('business details reject array or mismatched ID responses', async payload => {
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify(payload), {status: 200, headers: {'Content-Type': 'application/json'}}));
  const request = store.dispatch(api.endpoints.getBusinessProfileById.initiate(42));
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
beforeEach(() => {
  jest.useFakeTimers();
  businessReferences.clear();
  Keychain.getGenericPassword.mockImplementation(async ({service}) => businessReferences.get(service) || false);
  Keychain.setGenericPassword.mockImplementation(async (username, password, {service}) => {
    businessReferences.set(service, {username, password});
    return true;
  });
});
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

test.each([2000, 2001, 2002])('vehicle features use the exact GET query parameter and authorization for type %s', async typeId => {
  const payload = {success: true, data: [{FEATUREID: 2000, FEATURENAME: 'Test Feature', VehicleTypeId: typeId}]};
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify(payload), {status: 200, headers: {'Content-Type': 'application/json'}}));
  store.dispatch(setSession({accessToken: 'feature-session-token'}));
  const request = store.dispatch(api.endpoints.getVehicleFeatures.initiate(typeId));
  await expect(request.unwrap()).resolves.toEqual(payload);
  const sent = global.fetch.mock.calls[0][0];
  expect(sent.url).toBe(`${BASE_URL}Master/VehicalFeature?Vehicaltype=${typeId}`);
  expect(sent.method).toBe('GET');
  expect(sent.headers.get('Authorization')).toBe('Bearer feature-session-token');
  expect(await sent.clone().text()).toBe('');
  request.unsubscribe();
});

test('fuel types GET uses the exact master endpoint with authorization and preserves backend IDs and names', async () => {
  const payload = {success: true, message: 'Data retrieved successfully', data: [{FUELTYPEID: 2001, FUELNAME: 'Diseal', DESCRIPTION: 'Diseal'}, {FUELTYPEID: 2004, FUELNAME: 'Hybrid (Petrol+CNG)', DESCRIPTION: 'Hybrid (Petrol+CNG)'}]};
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify(payload), {status: 200, headers: {'Content-Type': 'application/json'}}));
  store.dispatch(setSession({accessToken: 'fuel-session-token'}));
  const request = store.dispatch(api.endpoints.getFuelTypes.initiate());
  await expect(request.unwrap()).resolves.toEqual(payload);
  const sent = global.fetch.mock.calls[0][0];
  expect(sent.url).toBe(`${BASE_URL}Master/LoadFuleData`);
  expect(sent.method).toBe('GET');
  expect(sent.headers.get('Authorization')).toBe('Bearer fuel-session-token');
  expect(await sent.clone().text()).toBe('');
  request.unsubscribe();
});

test('transmission types GET uses the exact master endpoint with authorization and preserves backend IDs and names', async () => {
  const payload = {success: true, message: 'Data retrieved successfully', data: [{TRANSMISSIONTYPEID: 1000, TRANSMISSIONNAME: 'Manual', DESCRIPTION: 'Manual Transmission '}, {TRANSMISSIONTYPEID: 1001, TRANSMISSIONNAME: 'Automatic', DESCRIPTION: 'Automatic Transmission '}]};
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify(payload), {status: 200, headers: {'Content-Type': 'application/json'}}));
  store.dispatch(setSession({accessToken: 'transmission-session-token'}));
  const request = store.dispatch(api.endpoints.getTransmissionTypes.initiate());
  await expect(request.unwrap()).resolves.toEqual(payload);
  const sent = global.fetch.mock.calls[0][0];
  expect(sent.url).toBe(`${BASE_URL}Master/LoadTransmission`);
  expect(sent.method).toBe('GET');
  expect(sent.headers.get('Authorization')).toBe('Bearer transmission-session-token');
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

test.each([['Confirm', true], ['confirm ', true], ['Confirmed', true], ['Approved', true], ['approve', true], ['Pending', false], ['Rejected', false], ['', false], [null, false], [undefined, false]])('isBusinessApproved(%p) is %p', (status, approved) => {
  expect(isBusinessApproved(status)).toBe(approved);
});

test('business details are saved to the BusinessService endpoint as multipart form data', async () => {
  const saved = {success: true, message: 'Business details saved.', data: [{Status: 1, Message: 'Business details saved.'}]};
  global.fetch = jest.fn(async () => new global.Response(JSON.stringify(saved), {status: 200, headers: {'Content-Type': 'application/json'}}));
  store.dispatch(setSession({accessToken: 'business-details-session-token'}));
  const body = new FormData();
  body.append('BusinessName', 'Car Wash');
  body.append('MapLink', 'https://maps.example.com/car-wash');
  body.append('BusinessProfileID', '13');
  const mutation = store.dispatch(api.endpoints.saveBusinessDetails.initiate(body));
  await expect(mutation.unwrap()).resolves.toEqual(saved);
  const sent = global.fetch.mock.calls[0][0];
  expect(sent.url).toBe(`${BASE_URL}BusinessService/SaveBusinessDetaiil`);
  expect(sent.method).toBe('POST');
  expect(sent.headers.get('Authorization')).toBe('Bearer business-details-session-token');
  expect(sent.headers.get('Content-Type')).toMatch(/^multipart\/form-data; boundary=/i);
  const requestBody = await sent.clone().text();
  expect(requestBody).toContain('name="BusinessName"');
  expect(requestBody).toContain('name="MapLink"');
  expect(requestBody).toMatch(/name="BusinessProfileID"\r?\n\r?\n13\r?\n/);
  mutation.reset();
  global.fetch = originalFetch;
});

test('saving business details reloads the open business profile from the backend', async () => {
  jest.useRealTimers();
  let name = 'Old Garage';
  const json = body => new global.Response(JSON.stringify(body), {status: 200, headers: {'Content-Type': 'application/json'}});
  global.fetch = jest.fn(async request => {
    if (request.url.endsWith('BusinessService/SaveBusinessDetaiil')) {name = 'New Garage'; return json({success: true, data: [{Status: 1}]});}
    return json({success: true, message: 'ok', data: [{BusinessProfileID: 13, BusinessName: name, ApprovalStatus: 'Confirm'}]});
  });
  store.dispatch(api.util.resetApiState());
  store.dispatch(setSession({accessToken: 'business-details-reload-token'}));
  const query = store.dispatch(api.endpoints.getBusinessProfile.initiate());
  try {
    expect((await query.unwrap()).data[0].BusinessName).toBe('Old Garage');
    await store.dispatch(api.endpoints.saveBusinessDetails.initiate(new FormData())).unwrap();
    const current = () => api.endpoints.getBusinessProfile.select(undefined)(store.getState());
    for (let tries = 0; tries < 50 && current().data?.data[0].BusinessName !== 'New Garage'; tries += 1) {await new Promise(resolve => setTimeout(resolve, 20));}
    expect(current().data.data[0].BusinessName).toBe('New Garage');
  } finally {
    query.unsubscribe();
    store.dispatch(api.util.resetApiState());
    global.fetch = originalFetch;
  }
});
