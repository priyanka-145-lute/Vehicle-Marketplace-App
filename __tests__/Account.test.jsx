/* eslint-env jest */
import React from 'react';
import {act, create} from 'react-test-renderer';
import {Alert, AppState, Linking, Text, TextInput, TouchableOpacity} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {keepLocalCopy, pick} from '@react-native-documents/picker';
import GoogleMapBox from '../src/components/GoogleMapBox';
import AccountNavigator, {AccountLogoutContext} from '../src/screens/AccountScreens';
import {useDeleteAddressMutation, useDeleteGalleryImageMutation, useGetBusinessProfileQuery, useGetBusinessProfileByIdQuery, useGetMyGalleryQuery, useGetSubBusinessServicesQuery, useGetProfileQuery, useGetServiceMasterQuery, useGetUserAddressByIdMutation, useGetUserAddressesQuery, useSaveBusinessDetailsMutation, useSaveBusinessProfileMutation, useSaveBusinessServiceMutation, useSaveGalleryMutation, useUpdateAddressMutation, useUpdateBusinessServiceMutation} from '../src/redux/api';

jest.mock('@react-native-async-storage/async-storage', () => ({getItem: jest.fn(), setItem: jest.fn()}));
jest.mock('@react-native-documents/picker', () => ({pick: jest.fn(), keepLocalCopy: jest.fn()}));
jest.mock('react-redux', () => ({useSelector: jest.fn(selector => selector({auth: {session: {userId: 10}}}))}));

jest.mock('../src/redux/api', () => ({
  BASE_URL: 'https://apipro.gadidekho.online/api/',
  useGetBusinessCitiesQuery: jest.fn(() => ({currentData: {success: true, data: [{CityID: 1, CityName: 'Nagpur', CountryID: 1, StateID: 1}]}})),
  useGetUserAddressByIdMutation: jest.fn(() => [jest.fn()]),
  useUpdateAddressMutation: jest.fn(() => [jest.fn()]),
  useDeleteAddressMutation: jest.fn(() => [jest.fn()]),
  useSaveBusinessProfileMutation: jest.fn(() => [jest.fn()]),
  useSaveBusinessDetailsMutation: jest.fn(() => [jest.fn()]),
  useSaveBusinessServiceMutation: jest.fn(() => [jest.fn()]),
  useUpdateBusinessServiceMutation: jest.fn(() => [jest.fn()]),
  useGetSubBusinessServicesQuery: jest.fn(),
  useSaveGalleryMutation: jest.fn(() => [jest.fn()]),
  useGetMyGalleryQuery: jest.fn(() => ({})),
  useDeleteGalleryImageMutation: jest.fn(() => [jest.fn()]),
  useGetBusinessProfileQuery: jest.fn(() => ({})),
  useGetBusinessProfileByIdQuery: jest.fn(() => ({})),
  useGetServiceMasterQuery: jest.fn(),
  useGetVehicleTypesQuery: jest.fn(() => ({currentData: {success: true, data: [{VEHICLETYPEID: '2000', VEHICLETYPENAME: 'Car'}, {VEHICLETYPEID: 2001, VEHICLETYPENAME: 'Bike'}, {VEHICLETYPEID: 2002, VEHICLETYPENAME: 'Truck'}]}})),
  useGetProfileQuery: jest.fn(() => ({})),
  useGetUserAddressesQuery: jest.fn(),
  useGetCountriesQuery: jest.fn(() => ({currentData: {success: true, data: [{CountryID: 1, CountryName: 'India'}]}})),
  useGetStatesQuery: jest.fn(() => ({currentData: {success: true, data: [{StateID: 1, StateName: 'Maharashtra'}]}})),
  useGetCitiesQuery: jest.fn(() => ({currentData: {success: true, data: [{CityID: 1, CityName: 'Nagpur'}]}})),
  useGetAreasQuery: jest.fn(() => ({currentData: {success: true, data: [{AreaID: 10, AreaName: 'Ayodhya Nagar', Pincode: '440024'}]}})),
}));

jest.mock('react-native-vector-icons/Ionicons', () => 'Icon');
jest.mock('react-native-safe-area-context', () => ({SafeAreaView: require('react-native').View}));
const mockAccountFocusListeners = new Set();
jest.mock('@react-navigation/native-stack', () => {
  const ReactModule = require('react');
  return {createNativeStackNavigator: () => ({
    Navigator: ({children}) => {
      const [history, setHistory] = ReactModule.useState([{name: 'AccountHome'}]);
      const {name, params} = history[history.length - 1];
      const route = ReactModule.Children.toArray(children).find(child => child.props.name === name);
      return ReactModule.createElement(route.props.component, {navigation: {navigate: (next, nextParams) => setHistory(current => [...current, {name: next, params: nextParams}]), replace: (next, nextParams) => setHistory(current => [...current.slice(0, -1), {name: next, params: nextParams}]), goBack: () => setHistory(current => current.slice(0, -1)), canGoBack: () => history.length > 1, addListener: (event, listener) => {if (event === 'focus') {mockAccountFocusListeners.add(listener);} return () => mockAccountFocusListeners.delete(listener);}}, route: {name, params}});
    },
    Screen: () => null,
  })};
});
const press = async (tree, label) => {
  const target = tree.root.findAllByType(TouchableOpacity).find(node => node.props.accessibilityLabel === label || node.findAllByType(Text).some(text => text.props.children === label));
  await act(async () => target.props.onPress());
};
const openManagedBusiness = async tree => {
  await press(tree, 'Manage Business');
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'My Businesses')).toBe(true);
  await press(tree, 'Manage Business');
};
const emptyBusinessQuery = () => ({currentData: {success: true, data: []}, refetch: jest.fn(() => ({unwrap: async () => ({success: true, data: []})}))});
const serviceMasterRows = [
  {ServicesId: 2002, VEHICLETYPEID: 2000, ServicesNAME: 'Tyre Shop', DISPLAYORDER: '3', ISACTIVE: 'Y'},
  {ServicesId: 2003, VEHICLETYPEID: 2001, ServicesNAME: 'Glass Shop', DISPLAYORDER: '4', ISACTIVE: 'Y'},
  {ServicesId: 2000, VEHICLETYPEID: 2000, ServicesNAME: 'Washing Center', DISPLAYORDER: '1', ISACTIVE: 'Y'},
  {ServicesId: 2005, VEHICLETYPEID: 2001, ServicesNAME: 'Inactive Service', DISPLAYORDER: '2', ISACTIVE: 'N'},
  {ServicesId: 0, VEHICLETYPEID: 2000, ServicesNAME: 'Invalid Service', DISPLAYORDER: '1', ISACTIVE: 'Y'},
];
const serviceMasterResponse = {success: true, data: serviceMasterRows};
beforeEach(() => {jest.clearAllMocks(); mockAccountFocusListeners.clear(); useGetProfileQuery.mockReturnValue({}); useGetBusinessProfileQuery.mockReturnValue(emptyBusinessQuery()); useGetBusinessProfileByIdQuery.mockReturnValue({}); useGetServiceMasterQuery.mockReturnValue({currentData: serviceMasterResponse}); useGetSubBusinessServicesQuery.mockReturnValue({currentData: {success: true, data: []}}); useGetMyGalleryQuery.mockReturnValue({currentData: {status: true, data: []}}); AsyncStorage.getItem.mockResolvedValue(null); AsyncStorage.setItem.mockResolvedValue(undefined);});

test('additional business registration is a local pending draft and cannot overwrite the existing server business', async () => {
  const response = {success: true, data: [{BusinessProfileID: 42, UserID: 10, BusinessName: 'Existing Garage', ApprovalStatus: 'Confirm'}]};
  useGetBusinessProfileQuery.mockReturnValue({currentData: response});
  const saveBusinessProfile = jest.fn();
  useSaveBusinessProfileMutation.mockReturnValue([saveBusinessProfile]);
  let draftStorage = null;
  const draftKey = 'vehicle-business-drafts:10';
  AsyncStorage.getItem.mockImplementation(async key => key === draftKey ? draftStorage : null);
  AsyncStorage.setItem.mockImplementation(async (key, value) => {if (key === draftKey) {draftStorage = value;}});
  let tree;
  await act(async () => {tree = create(<AccountNavigator />);});
  const hasText = value => tree.root.findAllByType(Text).some(node => node.props.children === value);
  expect(hasText('Manage Business')).toBe(true);
  expect(hasText('My Businesses')).toBe(false);
  expect(tree.root.findAllByType(TouchableOpacity).filter(node => node.findAllByType(Text).some(text => text.props.children === 'Manage Business'))).toHaveLength(1);
  await press(tree, 'Manage Business');
  expect(hasText('Existing Garage')).toBe(true);
  await press(tree, 'Add New Business');
  const field = label => tree.root.findAllByType(TextInput).find(node => node.props.accessibilityLabel === label);
  for (const [label, value] of [['Name', 'Test Vendor'], ['Email', 'vendor@example.com'], ['Mobile number', '9876543210'], ['Address', 'Main Road'], ['Business name', 'New Garage'], ['Pincode', '440027']]) {
    await act(async () => field(label).props.onChangeText(value));
  }
  await press(tree, 'Select District');
  await press(tree, 'District: Nagpur');
  await press(tree, 'Select City');
  await press(tree, 'City: Nagpur');
  await press(tree, 'Select Service');
  await press(tree, 'Service: Tyre Shop');
  await press(tree, 'Select Vehicle Types');
  await press(tree, 'Vehicle Type: Car');
  await press(tree, 'Done');
  await press(tree, 'Save Registration');
  expect(saveBusinessProfile).not.toHaveBeenCalled();
  expect(JSON.parse(draftStorage)[0].details).toMatchObject({BusinessName: 'New Garage', Servicesid: '2002', VehicleTypeIds: [2000]});
  expect(hasText('Existing Garage')).toBe(true);
  expect(hasText('New Garage')).toBe(true);
  expect(hasText('Saved on this device. Not submitted to admin.')).toBe(true);
  const pending = tree.root.findAllByType(TouchableOpacity).find(node => node.findAllByType(Text).some(text => text.props.children === 'Pending'));
  expect(pending.props.disabled).toBe(true);
  await press(tree, 'Manage Business');
  expect(hasText('Business Profile')).toBe(true);
  await act(async () => tree.unmount());
});

test('multiple backend businesses use the selected business ID for profile, services and gallery', async () => {
  const first = {BusinessProfileID: 42, UserID: 10, BusinessName: 'First Garage', ApprovalStatus: 'Confirm'};
  const second = {BusinessProfileID: 73, UserID: 10, BusinessName: 'Second Garage', ApprovalStatus: 'Approved'};
  const response = {success: true, data: [first, second, {BusinessProfileID: 88, UserID: 10, BusinessName: 'Pending Garage', ApprovalStatus: 'Pending'}]};
  useGetBusinessProfileQuery.mockReturnValue({currentData: response, refetch: jest.fn(() => ({unwrap: async () => response}))});
  const saveService = jest.fn(() => ({unwrap: async () => ({status: true})}));
  useSaveBusinessServiceMutation.mockReturnValue([saveService]);
  let tree;
  await act(async () => {tree = create(<AccountNavigator />);});
  await press(tree, 'Manage Business');
  const manageButtons = tree.root.findAllByType(TouchableOpacity).filter(node => node.findAllByType(Text).some(text => text.props.children === 'Manage Business'));
  expect(manageButtons).toHaveLength(2);
  await act(async () => manageButtons[1].props.onPress());
  await press(tree, 'Business Profile');
  expect(useGetBusinessProfileByIdQuery).toHaveBeenLastCalledWith(73, {skip: false, refetchOnMountOrArgChange: true});
  const hasText = value => tree.root.findAllByType(Text).some(node => node.props.children === value);
  expect(hasText('Second Garage')).toBe(true);
  expect(hasText('First Garage')).toBe(false);
  await press(tree, 'Edit');
  expect(tree.root.findAllByType(TextInput).find(node => node.props.accessibilityLabel === 'Business name').props.value).toBe('Second Garage');
  await press(tree, 'Go back');
  await press(tree, 'Go back');
  await press(tree, 'Add Services');
  expect(useGetSubBusinessServicesQuery).toHaveBeenLastCalledWith('73', {skip: false, refetchOnMountOrArgChange: true});
  await press(tree, 'Add service');
  await act(async () => tree.root.findAllByType(TextInput).find(node => node.props.accessibilityLabel === 'Service name').props.onChangeText('Cleaning'));
  const append = jest.spyOn(FormData.prototype, 'append').mockImplementation(() => {});
  await press(tree, 'Save Service');
  expect(append.mock.calls).toContainEqual(['BusinessProfileID', '73']);
  expect(saveService).toHaveBeenCalledTimes(1);
  append.mockRestore();
  await press(tree, 'Go back');
  await press(tree, 'Add Images');
  expect(useGetMyGalleryQuery).toHaveBeenLastCalledWith('73', {skip: false, refetchOnMountOrArgChange: true});
  expect(AsyncStorage.getItem).toHaveBeenCalledWith('vehicle-vendor-setup:10:VendorImages:73');
  useGetBusinessProfileQuery.mockReturnValue({currentData: {success: true, data: [first]}});
  await act(async () => tree.update(<AccountNavigator />));
  expect(useGetMyGalleryQuery).toHaveBeenLastCalledWith(undefined, {skip: true, refetchOnMountOrArgChange: true});
  await act(async () => tree.unmount());
});

test('backend profile supplies Account, My Profile and the edit form; failures can retry', async () => {
  const refetch = jest.fn();
  useGetProfileQuery.mockReturnValue({currentData: {success: true, data: [{UserID: 10, FirstName: 'SHUBHAM', LastName: 'GHODPAGE', MobileNo: '8766568596', Email: ''}]}, refetch});
  let tree;
  await act(async () => {tree = create(<AccountNavigator />);});
  const hasText = value => tree.root.findAllByType(Text).some(node => node.props.children === value);
  expect(hasText('SHUBHAM GHODPAGE')).toBe(true);
  expect(tree.root.findAllByType(TouchableOpacity).some(node => node.findAllByType(Text).some(text => text.props.children === 'SHUBHAM GHODPAGE'))).toBe(false);
  await press(tree, 'My Profile');
  expect(hasText('8766568596')).toBe(true);
  expect(hasText('Not added')).toBe(true);
  await press(tree, 'Edit Profile');
  expect(tree.root.findAllByType(TextInput).find(node => node.props.accessibilityLabel === 'Full name *').props.value).toBe('SHUBHAM GHODPAGE');
  await press(tree, 'Go back');
  useGetProfileQuery.mockReturnValue({isError: true, refetch});
  await act(async () => tree.update(<AccountNavigator />));
  await press(tree, 'Try Again');
  expect(refetch).toHaveBeenCalledTimes(1);
  await act(async () => tree.unmount());
});

test('existing vendors open setup and can view the backend business profile', async () => {
  const response = {success: true, data: [{BusinessProfileID: 42, BusinessName: 'Test Garage', ServicesId: 2000, ApprovalStatus: 'Approved'}]};
  const refetch = jest.fn();
  useGetBusinessProfileQuery.mockReturnValue({isError: true, refetch});
  let tree;
  await act(async () => {tree = create(<AccountNavigator />);});
  const hasText = value => tree.root.findAllByType(Text).some(node => node.props.children === value);
  await press(tree, 'Try Again');
  expect(refetch).toHaveBeenCalledTimes(1);
  expect(hasText('Could not load your business profile. Please try again.')).toBe(true);
  expect(hasText('Vendor Registration')).toBe(false);
  useGetBusinessProfileQuery.mockReturnValue({currentData: {success: true, data: [{...response.data[0], ApprovalStatus: 'Pending'}]}});
  await act(async () => tree.update(<AccountNavigator />));
  expect(hasText('Register as a Vendor')).toBe(false);
  const pendingButton = tree.root.findAllByType(TouchableOpacity).find(node => node.findAllByType(Text).some(text => text.props.children === 'Pending'));
  expect(pendingButton.props.disabled).toBe(true);
  expect(pendingButton.props.onPress).toBeUndefined();
  expect(hasText('Waiting for admin approval')).toBe(true);
  expect(hasText('Business Setup')).toBe(false);
  expect(useGetBusinessProfileQuery).toHaveBeenLastCalledWith(undefined, {refetchOnMountOrArgChange: true, pollingInterval: 15000});
  // The poll returns Approved: the setup screen opens by itself.
  useGetBusinessProfileQuery.mockReturnValue({currentData: response});
  await act(async () => tree.update(<AccountNavigator />));
  expect(hasText('Business Setup')).toBe(true);
  await press(tree, 'Go back');
  expect(useGetBusinessProfileQuery).toHaveBeenLastCalledWith(undefined, {refetchOnMountOrArgChange: true, pollingInterval: 0});
  expect(hasText('Waiting for admin approval')).toBe(false);
  expect(hasText('Business Setup')).toBe(false);
  await openManagedBusiness(tree);
  expect(hasText('Business Setup')).toBe(true);
  expect(hasText('Vendor Registration')).toBe(false);
  expect(hasText('Add Business Details')).toBe(false);
  expect(hasText('Add Services')).toBe(true);
  expect(hasText('Add Images')).toBe(true);
  // The by-ID lookup fails or returns an empty businessDetails (as the live
  // backend does): the GetMyBusiness row is shown instead of an error.
  useGetBusinessProfileByIdQuery.mockReturnValue({isError: true, refetch: jest.fn()});
  await press(tree, 'Business Profile');
  expect(useGetBusinessProfileByIdQuery).toHaveBeenLastCalledWith(42, {skip: false, refetchOnMountOrArgChange: true});
  expect(hasText('Could not load your business profile.')).toBe(false);
  expect(hasText('Test Garage')).toBe(true);
  useGetBusinessProfileByIdQuery.mockReturnValue({currentData: {success: true, data: {businessDetails: {}, services: [{businessProfileID: 42, servicesId: 0, serviceName: null, isActive: true}]}}});
  await act(async () => tree.update(<AccountNavigator />));
  expect(hasText('Test Garage')).toBe(true);
  expect(hasText('Approved')).toBe(false);
  expect(hasText('No business profile found.')).toBe(false);
  useGetBusinessProfileByIdQuery.mockReturnValue({currentData: {success: true, data: {
    businessDetails: {...response.data[0], BusinessName: 'Backend Garage', ServicesNAME: 'WASHING CENTER', ShortDescription: 'Backend short description', LongDescription: 'Backend long description'},
    services: [{servicesId: 0, serviceName: null, isActive: true}, {servicesId: 2001, serviceName: 'Vehicle detailing', isActive: true}, {servicesId: 2002, serviceName: 'Inactive service', isActive: false}],
  }}});
  await act(async () => tree.update(<AccountNavigator />));
  expect(hasText('Backend Garage')).toBe(true);
  expect(hasText('WASHING CENTER')).toBe(true);
  expect(hasText('Backend short description')).toBe(true);
  expect(hasText('Vehicle detailing')).toBe(true);
  expect(hasText('Inactive service')).toBe(false);
  expect(hasText('Approved')).toBe(false);
  await act(async () => tree.unmount());
  useGetBusinessProfileQuery.mockReturnValue({});
});

test('business profile displays the saved banner and map link without entering edit mode even when by-ID omits them', async () => {
  const business = {BusinessProfileID: 42, UserID: 10, ApprovalStatus: 'Confirm', BusinessName: 'Garage', BannerImage: '/uploads/businessVendor/businessbanners/saved.png', MapLink: 'https://maps.example.com/garage', ShortDescription: 'Saved description', LongDescription: 'Saved long description'};
  useGetBusinessProfileQuery.mockReturnValue({currentData: {success: true, data: [business]}});
  useGetBusinessProfileByIdQuery.mockReturnValue({currentData: {success: true, data: {businessDetails: {BusinessProfileID: 42, UserID: 10, BusinessName: 'Garage', ApprovalStatus: 'Confirm'}, vehicletype: []}}});
  let tree;
  await act(async () => {tree = create(<AccountNavigator />);});
  await openManagedBusiness(tree);
  await press(tree, 'Business Profile');
  const hasText = value => tree.root.findAllByType(Text).some(node => node.props.children === value);
  expect(tree.root.findAllByProps({uri: 'https://apipro.gadidekho.online/uploads/businessVendor/businessbanners/saved.png'}).length).toBeGreaterThan(0);
  expect(hasText(business.MapLink)).toBe(false);
  expect(tree.root.findByType(GoogleMapBox).props.mapLink).toBe(business.MapLink);
  expect(hasText(business.ShortDescription)).toBe(true);
  expect(hasText(business.LongDescription)).toBe(true);
  expect(tree.root.findAllByType(TextInput)).toHaveLength(0);
  useGetBusinessProfileQuery.mockReturnValue({currentData: {success: true, data: [{...business, BannerImage: 'https://apipro.gadidekho.online'}]}});
  await act(async () => tree.update(<AccountNavigator />));
  expect(tree.root.findAllByProps({uri: 'https://apipro.gadidekho.online'})).toHaveLength(0);
  expect(tree.root.findAllByProps({accessibilityLabel: 'No banner image added'}).length).toBeGreaterThan(0);
  await act(async () => tree.unmount());
});

test('a Pending business is checked again when the app returns to the foreground', async () => {
  const refetch = jest.fn();
  const listeners = new Set();
  const remove = jest.fn();
  const addListener = jest.spyOn(AppState, 'addEventListener').mockImplementation((type, handler) => {listeners.add(handler); return {remove: () => {listeners.delete(handler); remove();}};});
  try {
    useGetBusinessProfileQuery.mockReturnValue({currentData: {success: true, data: [{BusinessProfileID: 42, ApprovalStatus: 'Pending'}]}, refetch});
    let tree;
    await act(async () => {tree = create(<AccountNavigator />);});
    expect(addListener).toHaveBeenCalledWith('change', expect.any(Function));
    await act(async () => listeners.forEach(handler => handler('background')));
    expect(refetch).not.toHaveBeenCalled();
    await act(async () => listeners.forEach(handler => handler('active')));
    expect(refetch).toHaveBeenCalledTimes(1);
    useGetBusinessProfileQuery.mockReturnValue({currentData: {success: true, data: [{BusinessProfileID: 42, ApprovalStatus: 'Approved'}]}, refetch});
    await act(async () => tree.update(<AccountNavigator />));
    expect(remove).toHaveBeenCalled();
    await act(async () => tree.unmount());
  } finally {addListener.mockRestore();}
});

test('Account refreshes on focus even after a previous empty lookup and waits for a real initial response', async () => {
  const refetch = jest.fn();
  useGetBusinessProfileQuery.mockReturnValue({refetch});
  let tree;
  await act(async () => {tree = create(<AccountNavigator />);});
  const hasText = value => tree.root.findAllByType(Text).some(node => node.props.children === value);
  expect(hasText('Register as a Vendor')).toBe(false);
  expect(hasText('Loading business profile…')).toBe(true);
  useGetBusinessProfileQuery.mockReturnValue({currentData: {success: true, data: []}, refetch});
  await act(async () => tree.update(<AccountNavigator />));
  expect(hasText('Register as a Vendor')).toBe(true);
  await act(async () => [...mockAccountFocusListeners].forEach(listener => listener()));
  expect(refetch).toHaveBeenCalledTimes(1);
  useGetBusinessProfileQuery.mockReturnValue({currentData: {success: true, data: [{BusinessProfileID: 87, UserID: 10, ApprovalStatus: 'Confirm', IsActive: true}]}, refetch});
  await act(async () => tree.update(<AccountNavigator />));
  expect(hasText('Manage Business')).toBe(true);
  expect(hasText('Register as a Vendor')).toBe(false);
  await act(async () => tree.unmount());
});

test('a stale Register button checks the actual approval status before opening registration', async () => {
  const approved = {success: true, data: [{BusinessProfileID: 87, UserID: 10, ApprovalStatus: 'Confirm', IsActive: true}]};
  const refetch = jest.fn(() => ({unwrap: async () => approved}));
  useGetBusinessProfileQuery.mockReturnValue({currentData: {success: true, data: []}, refetch});
  let tree;
  await act(async () => {tree = create(<AccountNavigator />);});
  await press(tree, 'Register as a Vendor');
  expect(refetch).toHaveBeenCalledTimes(1);
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'Business Setup')).toBe(true);
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'Vendor Registration')).toBe(false);
  await act(async () => tree.unmount());
});

test('an existing vendor stays out of registration when the business refresh cannot be verified', async () => {
  const approved = {success: true, data: [{BusinessProfileID: 15, UserID: 10, ApprovalStatus: 'Confirm', IsActive: true}]};
  const refetch = jest.fn();
  useGetBusinessProfileQuery.mockReturnValue({currentData: approved, refetch});
  let tree;
  await act(async () => {tree = create(<AccountNavigator />);});
  const hasText = value => tree.root.findAllByType(Text).some(node => node.props.children === value);
  expect(hasText('Manage Business')).toBe(true);
  useGetBusinessProfileQuery.mockReturnValue({currentData: approved, isError: true, refetch});
  await act(async () => tree.update(<AccountNavigator />));
  expect(hasText('Register as a Vendor')).toBe(false);
  expect(hasText('Vendor Registration')).toBe(false);
  expect(hasText('Manage Business')).toBe(true);
  expect(hasText('Your business is registered. Latest profile could not be refreshed. Please try again.')).toBe(true);
  expect(hasText('Try Again')).toBe(true);
  await press(tree, 'Try Again');
  expect(refetch).toHaveBeenCalledTimes(1);
  useGetBusinessProfileQuery.mockReturnValue({currentData: approved, refetch});
  await act(async () => tree.update(<AccountNavigator />));
  expect(hasText('Manage Business')).toBe(true);
  await openManagedBusiness(tree);
  expect(hasText('Business Setup')).toBe(true);
  await act(async () => tree.unmount());
});

test('an incomplete backend business response retries automatically without opening registration', async () => {
  const missing = {status: 200, data: {success: true, message: 'Business profile fetched successfully.', data: {businessDetails: {}, vehicletype: [{businessProfileID: 10, vehicletypeid: 2000}]}}};
  const verified = {success: true, data: [{BusinessProfileID: 10, UserID: 10, BusinessName: 'Car Wash', ApprovalStatus: 'Confirm'}]};
  const refetch = jest.fn();
  useGetBusinessProfileQuery.mockReturnValue({isError: true, error: missing, refetch});
  let tree;
  await act(async () => {tree = create(<AccountNavigator />);});
  const hasText = value => tree.root.findAllByType(Text).some(node => node.props.children === value);
  expect(hasText('Business profile details are temporarily unavailable from the server. Checking again automatically.')).toBe(true);
  expect(hasText('Could not load your business profile. Please try again.')).toBe(false);
  expect(hasText('Register as a Vendor')).toBe(false);
  expect(hasText('Manage Business')).toBe(false);
  expect(tree.root.findAllByType(Text).some(node => typeof node.props.children === 'string' && node.props.children.includes('"businessDetails"'))).toBe(false);
  expect(useGetBusinessProfileQuery).toHaveBeenLastCalledWith(undefined, {refetchOnMountOrArgChange: true, pollingInterval: 15000});
  await press(tree, 'Try Again');
  expect(refetch).toHaveBeenCalledTimes(1);
  useGetBusinessProfileQuery.mockReturnValue({currentData: verified, refetch});
  await act(async () => tree.update(<AccountNavigator />));
  expect(hasText('Manage Business')).toBe(true);
  expect(useGetBusinessProfileQuery).toHaveBeenLastCalledWith(undefined, {refetchOnMountOrArgChange: true, pollingInterval: 0});
  useGetBusinessProfileQuery.mockReturnValue({currentData: verified, isError: true, error: missing, refetch});
  await act(async () => tree.update(<AccountNavigator />));
  await press(tree, 'View Business Profile');
  expect(hasText('Car Wash')).toBe(true);
  const edit = tree.root.findAllByType(TouchableOpacity).find(node => node.findAllByType(Text).some(label => label.props.children === 'Edit'));
  expect(edit.props.disabled).toBe(true);
  await act(async () => tree.unmount());
});

test('Save Service uploads the exact fields with the current business ID and only saves a successful response', async () => {
  const profile = {success: true, data: [{BusinessProfileID: 87, UserID: 10, ApprovalStatus: 'Confirm', IsActive: true}]};
  const refreshProfile = jest.fn()
    .mockResolvedValueOnce({success: true, data: []})
    .mockResolvedValueOnce({success: true, data: [{BusinessProfileID: 10, UserID: 2}]})
    .mockRejectedValueOnce({data: {message: 'Profile request failed'}})
    .mockResolvedValue(profile);
  const refetch = jest.fn(() => ({unwrap: refreshProfile}));
  useGetBusinessProfileQuery.mockReturnValue({currentData: profile, refetch});
  const unwrap = jest.fn().mockResolvedValueOnce({status: false, message: 'Service rejected'}).mockImplementation(async () => {
    useGetBusinessProfileQuery.mockReturnValue({currentData: profile, refetch});
    useGetSubBusinessServicesQuery.mockReturnValue({currentData: {success: true, data: [{BusinessProfileID: 87, ServicesName: 'Vehicle detailing', Short_description: 'Car wash', ServiceImage: '/uploads/businessVendor/Businesservices/service.png'}]}});
    return {status: true, message: 'Business service added successfully.', serviceImage: '/uploads/businessVendor/Businesservices/service.png'};
  });
  const submit = jest.fn(() => ({unwrap}));
  useSaveBusinessServiceMutation.mockReturnValue([submit]);
  let tree;
  await act(async () => {tree = create(<AccountNavigator />);});
  await openManagedBusiness(tree);
  await press(tree, 'Add Services');
  await press(tree, 'Add service');
  const field = label => tree.root.findAllByType(TextInput).find(node => node.props.accessibilityLabel === label);
  const hasText = value => tree.root.findAllByType(Text).some(node => node.props.children === value);
  await act(async () => field('Service name').props.onChangeText('  Vehicle detailing  '));
  await act(async () => field('Short description').props.onChangeText('  Car wash  '));
  pick.mockResolvedValue([{uri: 'content://service-image', name: 'service.png', type: 'image/png', hasRequestedType: true, size: 1000}]);
  keepLocalCopy.mockResolvedValue([{status: 'success', localUri: 'file:///service.png'}]);
  await press(tree, 'Add service image');
  useGetBusinessProfileQuery.mockReturnValue({currentData: {success: true, data: []}, refetch});
  await act(async () => tree.update(<AccountNavigator />));
  await press(tree, 'Save Service');
  expect(submit).not.toHaveBeenCalled();
  expect(hasText('A business profile is required to save services.')).toBe(true);
  // The refreshed profile must belong to the signed-in user; a failed lookup must not upload.
  await press(tree, 'Save Service');
  expect(submit).not.toHaveBeenCalled();
  expect(hasText('A business profile is required to save services.')).toBe(true);
  await press(tree, 'Save Service');
  expect(submit).not.toHaveBeenCalled();
  expect(hasText('Profile request failed')).toBe(true);
  // Keep the cached result empty; saving must use the fresh valid BusinessProfileID instead.
  const append = jest.spyOn(FormData.prototype, 'append').mockImplementation(() => {});
  try {
    await press(tree, 'Save Service');
    expect(hasText('Service rejected')).toBe(true);
    expect(AsyncStorage.setItem).not.toHaveBeenCalled();
    expect(append.mock.calls).toEqual([
      ['BusinessProfileID', '87'], ['ServicesName', 'Vehicle detailing'], ['Short_description', 'Car wash'],
      ['ServiceImageFile', {uri: 'file:///service.png', name: 'service.png', type: 'image/png'}],
    ]);
    await press(tree, 'Save Service');
  } finally {append.mockRestore();}
  expect(submit).toHaveBeenCalledTimes(2);
  expect(refetch).toHaveBeenCalledTimes(5);
  expect(hasText('Vehicle detailing')).toBe(true);
  expect(field('Service name')).toBeUndefined();
  expect(useGetSubBusinessServicesQuery).toHaveBeenLastCalledWith('87', {skip: false, refetchOnMountOrArgChange: true});
  expect(tree.root.findAllByProps({uri: 'https://apipro.gadidekho.online/uploads/businessVendor/Businesservices/service.png'}).length).toBeGreaterThan(0);
  await press(tree, 'Edit Vehicle detailing');
  expect(hasText('The service ID is missing from the server response.')).toBe(true);
  await press(tree, 'Remove Vehicle detailing');
  expect(hasText('Removing a published service requires a backend delete API.')).toBe(true);
  expect(submit).toHaveBeenCalledTimes(2);
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  expect(AsyncStorage.getItem.mock.calls.some(([key]) => key === 'vehicle-vendor-setup:10:VendorServices')).toBe(false);
  await act(async () => tree.unmount());
});

test('editing a service uses its backend ID, preserves the existing image and uploads a replacement only when selected', async () => {
  const profile = {success: true, data: [{BusinessProfileID: 87, UserID: 10, ApprovalStatus: 'Approved'}]};
  const row = {BusinessProfileID: 87, BusinessServiceID: 29, ServicesName: 'Wash', Short_description: 'Basic wash', ServiceImage: '/uploads/businessVendor/service.png'};
  useGetBusinessProfileQuery.mockReturnValue({currentData: profile, refetch: jest.fn(() => ({unwrap: async () => profile}))});
  useGetSubBusinessServicesQuery.mockReturnValue({currentData: {success: true, data: [row, {...row, BusinessServiceID: 30, ServicesName: 'Polish'}]}});
  const add = jest.fn();
  useSaveBusinessServiceMutation.mockReturnValue([add]);
  const unwrap = jest.fn().mockResolvedValueOnce({status: false, message: 'Update rejected'}).mockImplementation(async () => {
    useGetSubBusinessServicesQuery.mockReturnValue({currentData: {success: true, data: [{...row, ServicesName: 'Premium wash'}, {...row, BusinessServiceID: 30, ServicesName: 'Polish'}]}});
    return {status: true};
  });
  const update = jest.fn(() => ({unwrap}));
  useUpdateBusinessServiceMutation.mockReturnValue([update]);
  let tree;
  await act(async () => {tree = create(<AccountNavigator />);});
  await openManagedBusiness(tree);
  await press(tree, 'Add Services');
  await press(tree, 'Edit Wash');
  const field = label => tree.root.findAllByType(TextInput).find(node => node.props.accessibilityLabel === label);
  expect(field('Service name').props.value).toBe('Wash');
  expect(field('Short description').props.value).toBe('Basic wash');
  expect(tree.root.findAllByProps({uri: 'https://apipro.gadidekho.online/uploads/businessVendor/service.png'}).length).toBeGreaterThan(0);
  await act(async () => field('Service name').props.onChangeText('Premium wash'));
  const append = jest.spyOn(FormData.prototype, 'append').mockImplementation(() => {});
  try {
    await press(tree, 'Save Service');
    const fields = [['BusinessProfileID', '87'], ['BusinessServiceID', '29'], ['ServicesName', 'Premium wash'], ['Short_description', 'Basic wash']];
    expect(append.mock.calls).toEqual(fields);
    expect(field('Service name').props.value).toBe('Premium wash');
    expect(tree.root.findAllByType(Text).some(node => node.props.children === 'Update rejected')).toBe(true);
    append.mockClear();
    pick.mockResolvedValue([{uri: 'content://replacement', name: 'replacement.png', type: 'image/png', hasRequestedType: true, size: 1000}]);
    keepLocalCopy.mockResolvedValue([{status: 'success', localUri: 'file:///replacement.png'}]);
    await press(tree, 'Change service image');
    await press(tree, 'Save Service');
    expect(append.mock.calls).toEqual([...fields, ['ServiceImageFile', {uri: 'file:///replacement.png', name: 'replacement.png', type: 'image/png'}]]);
  } finally {append.mockRestore();}
  expect(update).toHaveBeenCalledTimes(2);
  expect(add).not.toHaveBeenCalled();
  expect(field('Service name')).toBeUndefined();
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'Premium wash')).toBe(true);
  await act(async () => tree.unmount());
});

test('vendor registration displays active backend services in display order rather than a manual ID field', async () => {
  let tree;
  await act(async () => {tree = create(<AccountNavigator />);});
  await press(tree, 'Register as a Vendor');
  expect(tree.root.findAllByType(TextInput).find(node => node.props.accessibilityLabel === 'Service ID')).toBeUndefined();
  await press(tree, 'Select Service');
  const options = tree.root.findAllByType(TouchableOpacity).map(node => node.props.accessibilityLabel).filter(label => label?.startsWith('Service: '));
  expect(options).toEqual(['Service: Washing Center', 'Service: Tyre Shop', 'Service: Glass Shop']);
  await press(tree, 'Service: Tyre Shop');
  const dropdown = tree.root.findAllByType(TouchableOpacity).find(node => node.props.accessibilityLabel === 'Select Service');
  expect(dropdown.findAllByType(Text).some(node => node.props.children === 'Tyre Shop')).toBe(true);
  await act(async () => tree.unmount());
});

test('service master picker handles loading, errors, retry and empty results', async () => {
  const refetch = jest.fn();
  useGetServiceMasterQuery.mockReturnValue({isFetching: true, refetch});
  let tree;
  await act(async () => {tree = create(<AccountNavigator />);});
  await press(tree, 'Register as a Vendor');
  await press(tree, 'Select Service');
  expect(tree.root.findAllByProps({accessibilityLabel: 'Loading services'}).length).toBeGreaterThan(0);
  useGetServiceMasterQuery.mockReturnValue({isError: true, refetch});
  await act(async () => tree.update(<AccountNavigator />));
  await press(tree, 'Retry services');
  expect(refetch).toHaveBeenCalledTimes(1);
  useGetServiceMasterQuery.mockReturnValue({currentData: {success: true, data: []}, refetch});
  await act(async () => tree.update(<AccountNavigator />));
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'No services available.')).toBe(true);
  await act(async () => tree.unmount());
});

test('vendor registration opens blank, validates details and opens blank again', async () => {
  const unwrap = jest.fn()
    .mockResolvedValue({status: true, message: 'Business profile saved successfully.'})
    .mockResolvedValueOnce({success: true, data: [{Status: 0, Message: 'Invalid service'}]});
  const saveBusinessProfile = jest.fn(() => ({unwrap}));
  useSaveBusinessProfileMutation.mockReturnValue([saveBusinessProfile]);
  useGetProfileQuery.mockReturnValue({currentData: {success: true, data: [{UserID: 10, FirstName: 'Test', LastName: 'Vendor', MobileNo: '9876543210', Email: 'vendor@example.com'}]}});
  let tree;
  await act(async () => {tree = create(<AccountNavigator />);});
  await press(tree, 'My Profile');
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'Register as a Vendor')).toBe(false);
  await press(tree, 'Go back');
  await press(tree, 'Register as a Vendor');
  const field = label => tree.root.findAllByType(TextInput).find(node => node.props.accessibilityLabel === label);
  for (const label of ['Name', 'Email', 'Mobile number', 'Address', 'Pincode']) {
    expect(field(label).props.value).toBe('');
  }
  expect(field('Event category')).toBeUndefined();
  expect(field('Business name').props.value).toBe('');
  expect(field('Service ID')).toBeUndefined();
  expect(tree.root.findAllByType(TouchableOpacity).some(node => node.props.accessibilityLabel === 'Select Service')).toBe(true);
  await press(tree, 'Save Registration');
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  await act(async () => field('Name').props.onChangeText('Test Vendor'));
  await act(async () => field('Email').props.onChangeText('vendor@example.com'));
  await act(async () => field('Mobile number').props.onChangeText('9876543210'));
  await act(async () => field('Address').props.onChangeText('Main Road'));
  await act(async () => field('Business name').props.onChangeText('  Test Garage  '));
  await act(async () => field('Pincode').props.onChangeText('440027'));
  await press(tree, 'Select District');
  await press(tree, 'District: Pune');
  await press(tree, 'Select City');
  await press(tree, 'City: Pune');
  await press(tree, 'Select District');
  await press(tree, 'District: Nagpur');
  await press(tree, 'Save Registration');
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  await press(tree, 'Select City');
  await press(tree, 'City: Nagpur');
  await press(tree, 'Save Registration');
  expect(saveBusinessProfile).not.toHaveBeenCalled();
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'Please select a valid service.')).toBe(true);
  await press(tree, 'Select Service');
  await press(tree, 'Service: Tyre Shop');
  await press(tree, 'Save Registration');
  expect(saveBusinessProfile).not.toHaveBeenCalled();
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'Please select at least one vehicle type.')).toBe(true);
  await press(tree, 'Select Vehicle Types');
  await press(tree, 'Vehicle Type: Car');
  await press(tree, 'Vehicle Type: Bike');
  await press(tree, 'Vehicle Type: Truck');
  await press(tree, 'Vehicle Type: Truck');
  await press(tree, 'Done');
  await press(tree, 'Save Registration');
  expect(saveBusinessProfile).toHaveBeenCalledTimes(1);
  expect(saveBusinessProfile).toHaveBeenCalledWith({
    BusinessName: 'Test Garage', BusinessAddress: 'Main Road', Mobile: '9876543210',
    Email: 'vendor@example.com', OwnerName: 'Test Vendor', Servicesid: '2002', VehicleTypeIds: [2000, 2001],
    City: 'Nagpur', District: 'Nagpur', Pincode: '440027',
  });
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'Invalid service')).toBe(true);
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'ACCOUNT & SUPPORT')).toBe(false);
  await press(tree, 'Save Registration');
  expect(saveBusinessProfile).toHaveBeenCalledTimes(2);
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  const hasText = value => tree.root.findAllByType(Text).some(node => node.props.children === value);
  expect(hasText('Business Setup')).toBe(false);
  expect(hasText('ACCOUNT & SUPPORT')).toBe(true);
  useGetBusinessProfileQuery.mockReturnValue({currentData: {success: true, data: [{BusinessProfileID: 42, ApprovalStatus: 'Pending'}]}});
  await act(async () => tree.update(<AccountNavigator />));
  const pendingButton = tree.root.findAllByType(TouchableOpacity).find(node => node.findAllByType(Text).some(text => text.props.children === 'Pending'));
  expect(pendingButton.props.disabled).toBe(true);
  expect(hasText('Register as a Vendor')).toBe(false);
  for (const ApprovalStatus of [null, '', 'Rejected']) {
    useGetBusinessProfileQuery.mockReturnValue({currentData: {success: true, data: [{BusinessProfileID: 42, ApprovalStatus}]}});
    await act(async () => tree.update(<AccountNavigator />));
    expect(hasText('Pending')).toBe(true);
    expect(hasText('Manage Business')).toBe(false);
  }
  useGetBusinessProfileQuery.mockReturnValue({currentData: {success: true, data: [{BusinessProfileID: 42, ApprovalStatus: 'Confirm', IsActive: true}]}});
  await act(async () => tree.update(<AccountNavigator />));
  expect(hasText('Business Setup')).toBe(true);
  await press(tree, 'Go back');
  expect(hasText('Manage Business')).toBe(true);
  useGetBusinessProfileQuery.mockReturnValue(emptyBusinessQuery());
  useGetProfileQuery.mockReturnValue({isError: true});
  await act(async () => tree.update(<AccountNavigator />));
  await press(tree, 'Register as a Vendor');
  expect(hasText('Vendor Registration')).toBe(true);
  expect(hasText('Save Registration')).toBe(true);
  expect(hasText('Save Changes')).toBe(false);
  for (const label of ['Name', 'Email', 'Mobile number', 'Address', 'Business name', 'Pincode']) {
    expect(field(label).props.value).toBe('');
  }
  expect(hasText('Car, Bike')).toBe(false);
  expect(hasText('Select service')).toBe(true);
  expect(hasText('Photography, Hall')).toBe(false);
  await press(tree, 'Go back');
  const approvedProfile = {success: true, data: [{BusinessProfileID: 42, ApprovalStatus: 'Approved'}]};
  useGetBusinessProfileQuery.mockReturnValue({currentData: approvedProfile, refetch: jest.fn(() => ({unwrap: async () => approvedProfile}))});
  useSaveBusinessServiceMutation.mockReturnValue([jest.fn(() => ({unwrap: async () => {
    useGetSubBusinessServicesQuery.mockReturnValue({currentData: {success: true, data: [{BusinessProfileID: 42, ServicesName: 'Vehicle detailing', Short_description: '', ServiceImage: ''}]}});
    return {status: true, message: 'Business service added successfully.'};
  }}))]);
  await act(async () => tree.update(<AccountNavigator />));
  await openManagedBusiness(tree);
  await press(tree, 'Add Services');
  await press(tree, 'Add service');
  await act(async () => field('Service name').props.onChangeText('Vehicle detailing'));
  await press(tree, 'Save Service');
  expect(hasText('Vehicle detailing')).toBe(true);
  await press(tree, 'Go back');

  const galleryKey = 'vehicle-vendor-setup:10:VendorImages:42';
  const galleryPath = '/uploads/businessVendor/businessgallery/42/gallery.jpg';
  const galleryUrl = `https://apipro.gadidekho.online${galleryPath}`;
  const uploadGallery = jest.fn(() => ({unwrap: async () => ({status: true, data: [{imagePath: galleryPath}]})}))
    .mockReturnValueOnce({unwrap: async () => ({status: false, message: 'Upload failed.'})});
  useSaveGalleryMutation.mockReturnValue([uploadGallery]);
  useGetBusinessProfileQuery.mockReturnValue({currentData: {success: true, data: [{BusinessProfileID: 42, UserID: 10, ApprovalStatus: 'Approved'}]}});
  await press(tree, 'Add Images');
  expect(useGetMyGalleryQuery).toHaveBeenLastCalledWith('42', {skip: false, refetchOnMountOrArgChange: true});
  pick.mockResolvedValue([{uri: 'content://vendor-image', name: 'gallery.jpg', type: 'image/jpeg', hasRequestedType: true, size: 1000}]);
  keepLocalCopy.mockResolvedValue([{status: 'success', localUri: 'file:///vendor-gallery.jpg'}]);
  await press(tree, 'Add image');
  const galleryAppend = jest.spyOn(FormData.prototype, 'append').mockImplementation(() => {});
  await press(tree, 'Save Images');
  expect(hasText('Upload failed.')).toBe(true);
  expect(AsyncStorage.setItem.mock.calls.some(([savedKey]) => savedKey === galleryKey)).toBe(false);
  expect(galleryAppend.mock.calls).toEqual([
    ['Images', {uri: 'file:///vendor-gallery.jpg', name: 'vendor-gallery.jpg', type: 'image/jpeg'}],
    ['BusinessProfileID', '42'],
  ]);
  await press(tree, 'Save Images');
  galleryAppend.mockRestore();
  expect(AsyncStorage.setItem).toHaveBeenCalledWith(galleryKey, '[]');
  useGetMyGalleryQuery.mockReturnValue({currentData: {status: true, data: [{galleryID: 17, businessProfileID: 42, imagePath: galleryPath}]}});
  const deleteGalleryImage = jest.fn(() => ({unwrap: async () => {
    useGetMyGalleryQuery.mockReturnValue({currentData: {status: true, data: []}});
  }}));
  useDeleteGalleryImageMutation.mockReturnValue([deleteGalleryImage]);
  const galleryAlert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await press(tree, 'Add Images');
  expect(tree.root.findAllByProps({uri: galleryUrl}).length).toBeGreaterThan(0);
  await press(tree, 'Remove image 1');
  expect(deleteGalleryImage).not.toHaveBeenCalled();
  const [, , galleryActions] = galleryAlert.mock.calls[0];
  await act(async () => galleryActions.find(action => action.text === 'Delete').onPress());
  expect(deleteGalleryImage).toHaveBeenCalledWith(17);
  await act(async () => tree.update(<AccountNavigator />));
  expect(hasText('No images added yet.')).toBe(true);
  galleryAlert.mockRestore();
  await press(tree, 'Save Images');
  expect(uploadGallery).toHaveBeenCalledTimes(2);
  useGetBusinessProfileQuery.mockReturnValue({});

  const businessKey = 'vehicle-vendor-setup:10:VendorBusinessDetails';
  const bannerUrl = 'https://apipro.gadidekho.online/uploads/businessVendor/businessbanners/old.png';
  const originalBusiness = {BusinessProfileID: 42, UserID: 10, ApprovalStatus: 'Confirm', BusinessName: 'Backend Garage', BusinessAddress: 'Old Road', City: 'Nagpur', District: 'Backend District', Pincode: '440027', MapLink: 'https://maps.example.com/garage', BannerImage: bannerUrl, ShortDescription: 'Original short', LongDescription: 'Original long'};
  const updatedBusiness = {...originalBusiness, BusinessName: 'Test Garage', BusinessAddress: 'Workshop Road, Nagpur', District: 'Backend District', Pincode: '440024', MapLink: 'https://maps.app.goo.gl/TestGarage', BannerImage: 'https://apipro.gadidekho.online/uploads/businessVendor/businessbanners/new.jpg'};
  const originalResponse = {success: true, data: [originalBusiness]};
  const updatedResponse = {success: true, data: [updatedBusiness]};
  const refetchDetails = jest.fn();
  useGetBusinessProfileQuery.mockReturnValue({currentData: originalResponse, refetch: refetchDetails});
  // A successful save invalidates the profile query, which then returns the updated record.
  const saveBusinessDetails = jest.fn(() => ({unwrap: async () => {
    useGetBusinessProfileQuery.mockReturnValue({currentData: updatedResponse, refetch: refetchDetails});
    return {success: true, data: [{Status: 1}]};
  }})).mockReturnValueOnce({unwrap: async () => ({success: false, message: 'Could not upload the banner.'})});
  useSaveBusinessDetailsMutation.mockReturnValue([saveBusinessDetails]);
  AsyncStorage.getItem.mockImplementation(async requestedKey => requestedKey === businessKey ? JSON.stringify({name: 'Old Garage', shortDescription: '', longDescription: '', image: ''}) : null);
  await press(tree, 'Business Profile');
  // Keep the profile read-only until Edit is pressed, and open the existing
  // form directly with verified backend values rather than the old local copy.
  expect(hasText('Backend Garage')).toBe(true);
  expect(hasText('Original short')).toBe(true);
  expect(hasText('Backend District')).toBe(true);
  expect(hasText('440027')).toBe(true);
  expect(hasText('Old Garage')).toBe(false);
  expect(tree.root.findByType(GoogleMapBox).props.mapLink).toBe(originalBusiness.MapLink);
  expect(tree.root.findAllByProps({uri: bannerUrl}).length).toBeGreaterThan(0);
  expect(AsyncStorage.getItem.mock.calls.some(([requestedKey]) => requestedKey === businessKey)).toBe(false);
  expect(field('Business name')).toBeUndefined();
  await press(tree, 'Edit');
  expect(useGetBusinessProfileQuery).toHaveBeenLastCalledWith(undefined, {skip: false, refetchOnMountOrArgChange: true});
  expect(tree.root.findAllByProps({uri: bannerUrl}).length).toBeGreaterThan(0);
  expect(field('Business name').props.value).toBe('Backend Garage');
  expect(field('Map link').props.value).toBe(originalBusiness.MapLink);
  expect(field('Address').props.value).toBe('Old Road');
  expect(field('District').props.value).toBe('Backend District');
  expect(field('Short description').props.value).toBe('Original short');
  expect(field('Long description').props.value).toBe('Original long');
  expect(hasText('Edit Business Profile')).toBe(true);
  await act(async () => field('Business name').props.onChangeText('Cancelled change'));
  await press(tree, 'Cancel');
  // Cancel returns straight to Business Profile, never to a separate details page.
  expect(hasText('Business Profile')).toBe(true);
  expect(hasText('Edit Business Profile')).toBe(false);
  expect(field('Business name')).toBeUndefined();
  expect(hasText('Backend Garage')).toBe(true);
  expect(hasText('Cancelled change')).toBe(false);
  await press(tree, 'Edit');
  await act(async () => field('Business name').props.onChangeText('Test Garage'));
  await act(async () => field('Address').props.onChangeText('  Workshop Road, Nagpur  '));
  await act(async () => field('Map link').props.onChangeText('invalid-link'));
  await press(tree, 'Save Business Details');
  expect(hasText('Enter a valid map link starting with https:// or http://.')).toBe(true);
  await act(async () => field('Map link').props.onChangeText('  https://maps.app.goo.gl/TestGarage  '));
  // Existing location selectors remain available without requiring a new selection on every edit.
  await press(tree, 'Change location');
  for (const label of ['Select Country', 'Country: India', 'Select State', 'State: Maharashtra', 'Select City', 'City: Nagpur', 'Select Area', 'Area: Ayodhya Nagar']) {await press(tree, label);}
  expect(tree.root.findAllByType(Text).some(node => [].concat(node.props.children).join('') === 'Pincode: 440024')).toBe(true);
  expect(field('District').props.value).toBe('Backend District');
  keepLocalCopy.mockResolvedValue([{status: 'success', localUri: 'file:///vendor-banner.jpg'}]);
  await press(tree, 'Change banner image');
  await press(tree, 'Remove banner image');
  expect(tree.root.findAllByProps({uri: bannerUrl}).length).toBeGreaterThan(0);
  await press(tree, 'Change banner image');
  const append = jest.spyOn(FormData.prototype, 'append').mockImplementation(() => {});
  await press(tree, 'Save Business Details');
  expect(hasText('Could not upload the banner.')).toBe(true);
  // A failed save keeps the edit form open with the entered values.
  expect(hasText('Edit Business Profile')).toBe(true);
  expect(field('Business name').props.value).toBe('Test Garage');
  expect(AsyncStorage.setItem.mock.calls.some(([savedKey]) => savedKey === businessKey)).toBe(false);
  expect(Object.fromEntries(append.mock.calls)).toEqual({
    BusinessName: 'Test Garage', BusinessAddress: 'Workshop Road, Nagpur',
    MapLink: 'https://maps.app.goo.gl/TestGarage', City: 'Nagpur', District: 'Backend District',
    Pincode: '440024', ShortDescription: 'Original short', LongDescription: 'Original long',
    BusinessProfileID: '42',
    BannerFile: {uri: 'file:///vendor-banner.jpg', name: 'vendor-banner.jpg', type: 'image/jpeg'},
  });
  await press(tree, 'Save Business Details');
  append.mockRestore();
  expect(saveBusinessDetails).toHaveBeenCalledTimes(2);
  expect(AsyncStorage.setItem.mock.calls.some(([savedKey]) => savedKey === businessKey)).toBe(false);
  // Saving returns straight to Business Profile with the backend values.
  expect(hasText('Business Profile')).toBe(true);
  expect(hasText('Edit Business Profile')).toBe(false);
  expect(hasText('Business Details')).toBe(false);
  expect(field('Business name')).toBeUndefined();
  expect(hasText('Test Garage')).toBe(true);
  expect(hasText('Workshop Road, Nagpur')).toBe(true);
  expect(tree.root.findByType(GoogleMapBox).props.mapLink).toBe(updatedBusiness.MapLink);
  expect(tree.root.findAllByProps({uri: updatedBusiness.BannerImage}).length).toBeGreaterThan(0);
  await press(tree, 'Edit');
  expect(field('Map link').props.value).toBe(updatedBusiness.MapLink);
  expect(hasText('Ayodhya Nagar')).toBe(false);
  await act(async () => tree.unmount());
});

test('gallery waits for an authenticated business ID, shows real errors and allows adding images when empty', async () => {
  const profile = {success: true, data: [{BusinessProfileID: 42, UserID: 10, ApprovalStatus: 'Confirm'}]};
  useGetBusinessProfileQuery.mockReturnValue({currentData: profile});
  const refetch = jest.fn();
  useGetMyGalleryQuery.mockReturnValue({isError: true, error: {status: 405}, refetch});
  let tree;
  await act(async () => {tree = create(<AccountNavigator />);});
  await openManagedBusiness(tree);
  const refetchProfile = jest.fn();
  useGetBusinessProfileQuery.mockReturnValue({isFetching: true, refetch: refetchProfile});
  await press(tree, 'Add Images');
  expect(useGetMyGalleryQuery).toHaveBeenLastCalledWith(undefined, {skip: true, refetchOnMountOrArgChange: true});
  expect(tree.root.findAllByProps({accessibilityLabel: 'Loading gallery'}).length).toBeGreaterThan(0);
  useGetBusinessProfileQuery.mockReturnValue({currentData: {success: true, data: [{BusinessProfileID: 3, UserID: 18}]}, refetch: refetchProfile});
  await act(async () => tree.update(<AccountNavigator />));
  expect(useGetMyGalleryQuery).toHaveBeenLastCalledWith(undefined, {skip: true, refetchOnMountOrArgChange: true});
  useGetBusinessProfileQuery.mockReturnValue({currentData: profile, refetch: refetchProfile});
  await act(async () => tree.update(<AccountNavigator />));
  expect(useGetMyGalleryQuery).toHaveBeenLastCalledWith('42', {skip: false, refetchOnMountOrArgChange: true});
  const hasText = value => tree.root.findAllByType(Text).some(node => node.props.children === value);
  const addButton = () => tree.root.findAllByType(TouchableOpacity).find(node => node.findAllByType(Text).some(text => text.props.children === 'Add image'));
  expect(hasText('Could not load your gallery images.')).toBe(true);
  expect(hasText('HTTP 405')).toBe(true);
  expect(addButton().props.disabled).toBe(true);
  await press(tree, 'Retry Gallery');
  expect(refetch).toHaveBeenCalledTimes(1);
  useGetMyGalleryQuery.mockReturnValue({currentData: {status: false, message: 'Gallery data not found', data: []}, refetch});
  await act(async () => tree.update(<AccountNavigator />));
  expect(hasText('Could not load your gallery images.')).toBe(false);
  expect(hasText('No images added yet.')).toBe(true);
  expect(addButton().props.disabled).toBe(false);
  useGetMyGalleryQuery.mockReturnValue({currentData: {success: true, data: [{galleryID: 19, businessProfileID: 42, imagePath: '/uploads/businessVendor/businessgallery/test.png'}]}, refetch});
  await act(async () => tree.update(<AccountNavigator />));
  expect(tree.root.findAllByProps({uri: 'https://apipro.gadidekho.online/uploads/businessVendor/businessgallery/test.png'}).length).toBeGreaterThan(0);
  await act(async () => tree.unmount());
});

test('business details handle lookup failure and edit existing location without uploading the saved banner', async () => {
  const business = {BusinessProfileID: 42, UserID: 10, ApprovalStatus: 'Confirm', BusinessName: 'My Garage', BusinessAddress: 'Main Road', City: 'Nagpur', District: 'Different district', Pincode: '440027', BannerImage: 'https://apipro.gadidekho.online/uploads/businessVendor/businessbanners/saved.png', ShortDescription: null, LongDescription: 'Detailed service', MapLink: null};
  const original = {success: true, data: [business]};
  const updated = {success: true, data: [{...business, ShortDescription: 'New description'}]};
  const refetch = jest.fn();
  useGetBusinessProfileQuery.mockReturnValue({currentData: original, refetch});
  const saveDetails = jest.fn(() => ({unwrap: async () => {
    useGetBusinessProfileQuery.mockReturnValue({currentData: updated, refetch});
    return {success: true, data: [{Status: 1}]};
  }}));
  useSaveBusinessDetailsMutation.mockReturnValue([saveDetails]);
  let tree;
  await act(async () => {tree = create(<AccountNavigator />);});
  await openManagedBusiness(tree);
  await press(tree, 'Business Profile');
  useGetBusinessProfileQuery.mockReturnValue({isFetching: true, refetch});
  await press(tree, 'Edit');
  expect(tree.root.findAllByProps({accessibilityLabel: 'Loading business details'}).length).toBeGreaterThan(0);
  useGetBusinessProfileQuery.mockReturnValue({isError: true, refetch});
  await act(async () => tree.update(<AccountNavigator />));
  const hasText = value => tree.root.findAllByType(Text).some(node => node.props.children === value);
  expect(hasText('Could not load business details.')).toBe(true);
  await press(tree, 'Try Again');
  expect(refetch).toHaveBeenCalledTimes(1);
  useGetBusinessProfileQuery.mockReturnValue({currentData: original, refetch});
  await act(async () => tree.update(<AccountNavigator />));
  expect(tree.root.findAllByType(TextInput).find(input => input.props.accessibilityLabel === 'Business name').props.value).toBe('My Garage');
  const short = tree.root.findAllByType(TextInput).find(input => input.props.accessibilityLabel === 'Short description');
  expect(short.props.value).toBe('');
  await act(async () => short.props.onChangeText('New description'));
  const append = jest.spyOn(FormData.prototype, 'append').mockImplementation(() => {});
  try {
    await press(tree, 'Save Business Details');
    expect(Object.fromEntries(append.mock.calls)).toEqual({BusinessName: 'My Garage', BusinessAddress: 'Main Road', City: 'Nagpur', District: 'Different district', Pincode: '440027', MapLink: '', ShortDescription: 'New description', LongDescription: 'Detailed service', BusinessProfileID: '42'});
  } finally {append.mockRestore();}
  expect(saveDetails).toHaveBeenCalledTimes(1);
  expect(refetch).toHaveBeenCalledTimes(1);
  expect(hasText('Business Profile')).toBe(true);
  expect(hasText('New description')).toBe(true);
  expect(tree.root.findAllByProps({uri: business.BannerImage}).length).toBeGreaterThan(0);
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  await act(async () => tree.unmount());
});

test('business details can be edited without filling every field', async () => {
  const business = {BusinessProfileID: 87, UserID: 10, ApprovalStatus: 'Confirm', BusinessName: '', BusinessAddress: '', City: '', District: '', Pincode: ''};
  const original = {success: true, data: [business]};
  const updated = {success: true, data: [{...business, ShortDescription: 'Updated description'}]};
  useGetBusinessProfileQuery.mockReturnValue({currentData: original, refetch: jest.fn()});
  const saveDetails = jest.fn(() => ({unwrap: async () => {
    useGetBusinessProfileQuery.mockReturnValue({currentData: updated, refetch: jest.fn()});
    return {success: true, data: [{Status: 1}]};
  }}));
  useSaveBusinessDetailsMutation.mockReturnValue([saveDetails]);
  let tree;
  await act(async () => {tree = create(<AccountNavigator />);});
  await openManagedBusiness(tree);
  await press(tree, 'Business Profile');
  await press(tree, 'Edit');
  const short = tree.root.findAllByType(TextInput).find(input => input.props.accessibilityLabel === 'Short description');
  await act(async () => short.props.onChangeText('Updated description'));
  const append = jest.spyOn(FormData.prototype, 'append').mockImplementation(() => {});
  try {
    await press(tree, 'Save Business Details');
    expect(Object.fromEntries(append.mock.calls)).toEqual({BusinessName: '', BusinessAddress: '', MapLink: '', City: '', District: '', Pincode: '', ShortDescription: 'Updated description', LongDescription: '', BusinessProfileID: '87'});
  } finally {append.mockRestore();}
  expect(saveDetails).toHaveBeenCalledTimes(1);
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'Business Profile')).toBe(true);
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'Updated description')).toBe(true);
  await act(async () => tree.unmount());
});

test('a successful business edit followed by an empty backend profile keeps only last verified details until refresh succeeds', async () => {
  const business = {BusinessProfileID: 42, UserID: 10, ApprovalStatus: 'Confirm', BusinessName: 'My Garage', BusinessAddress: 'Main Road', City: 'Nagpur', District: 'Nagpur', Pincode: '440027', ShortDescription: 'Old description'};
  const original = {success: true, data: [business]};
  const updated = {success: true, data: [{...business, ShortDescription: 'Backend updated description'}]};
  const failedRefresh = {status: 200, data: {success: true, data: {businessDetails: {}, vehicletype: [{businessProfileID: 42, vehicletypeid: 2000}]}}};
  const refetch = jest.fn(async () => {
    useGetBusinessProfileQuery.mockReturnValue({currentData: updated, refetch});
    return {data: updated};
  });
  useGetBusinessProfileQuery.mockReturnValue({currentData: original, refetch});
  const saveDetails = jest.fn(() => ({unwrap: async () => {
    useGetBusinessProfileQuery.mockReturnValue({currentData: original, isError: true, error: failedRefresh, refetch});
    return {success: true, data: [{Status: 1}]};
  }}));
  useSaveBusinessDetailsMutation.mockReturnValue([saveDetails]);
  let tree;
  await act(async () => {tree = create(<AccountNavigator />);});
  await openManagedBusiness(tree);
  await press(tree, 'Business Profile');
  await press(tree, 'Edit');
  const short = tree.root.findAllByType(TextInput).find(input => input.props.accessibilityLabel === 'Short description');
  await act(async () => short.props.onChangeText('Submitted description'));
  await press(tree, 'Save Business Details');
  const hasText = value => tree.root.findAllByType(Text).some(node => node.props.children === value);
  expect(saveDetails).toHaveBeenCalledTimes(1);
  expect(hasText('Business Profile')).toBe(true);
  expect(hasText('Showing last loaded business profile. Latest profile could not be refreshed.')).toBe(true);
  expect(hasText('Old description')).toBe(true);
  expect(hasText('Submitted description')).toBe(false);
  const editButton = tree.root.findAllByType(TouchableOpacity).find(node => node.findAllByType(Text).some(label => label.props.children === 'Edit'));
  expect(editButton.props.disabled).toBe(true);
  await press(tree, 'Try Again');
  await act(async () => tree.update(<AccountNavigator />));
  expect(hasText('Backend updated description')).toBe(true);
  expect(hasText('Old description')).toBe(false);
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  await act(async () => tree.unmount());
});

test('profile opens backend addresses and supports retry and empty results', async () => {
  const refetch = jest.fn();
  useGetUserAddressesQuery.mockReturnValue({currentData: {success: true, data: [{AddressID: 3, AddressType: 'WORK', AddressLine1: 'BAJRANG NAGAR', AddressLine2: '', Landmark: 'Hudkeshwar', AreaName: 'Trimurtinagar', CityName: 'Nagpur', Pincode: '440022', IsDefault: true}]}, refetch});
  let tree;
  await act(async () => {tree = create(<AccountNavigator />);});
  await press(tree, 'My Profile');
  await press(tree, 'My Addresses');
  const hasText = value => tree.root.findAllByType(Text).some(node => node.props.children === value);
  for (const value of ['WORK', 'BAJRANG NAGAR', 'Hudkeshwar', 'Trimurtinagar', 'Nagpur', '440022', 'Default address']) {expect(hasText(value)).toBe(true);}
  useGetUserAddressesQuery.mockReturnValue({isError: true, refetch});
  await act(async () => tree.update(<AccountNavigator />));
  await press(tree, 'Try Again');
  expect(refetch).toHaveBeenCalledTimes(1);
  useGetUserAddressesQuery.mockReturnValue({currentData: {success: true, data: []}, refetch});
  await act(async () => tree.update(<AccountNavigator />));
  expect(hasText('No saved addresses found.')).toBe(true);
  await act(async () => tree.unmount());
});

test('address edit loads details, saves exact fields and delete requires confirmation', async () => {
  const address = {AddressID: 4, AddressType: 'WORK', AddressLine1: 'Old road', AddressLine2: '', Landmark: 'Hudkeshwar', Pincode: '440022', Latitude: 21.0898, Longitude: 79.135};
  const refetch = jest.fn();
  const get = jest.fn(() => ({unwrap: async () => ({success: true, data: [address]})}));
  const update = jest.fn(() => ({unwrap: async () => ({success: true})}));
  const remove = jest.fn(() => ({unwrap: async () => ({success: true})}));
  useGetUserAddressByIdMutation.mockReturnValue([get]);
  useUpdateAddressMutation.mockReturnValue([update]);
  useDeleteAddressMutation.mockReturnValue([remove]);
  useGetUserAddressesQuery.mockReturnValue({currentData: {success: true, data: [address]}, refetch});
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  let tree;
  await act(async () => {tree = create(<AccountNavigator />);});
  await press(tree, 'My Profile'); await press(tree, 'My Addresses'); await press(tree, 'Edit');
  expect(get).toHaveBeenCalledWith({AddressID: '4'});
  const input = label => tree.root.findAllByType(TextInput).find(node => node.props.accessibilityLabel === label);
  expect(input('AddressLine1').props.value).toBe('Old road');
  await act(async () => input('Pincode').props.onChangeText('bad'));
  await press(tree, 'Save Address'); expect(update).not.toHaveBeenCalled();
  await act(async () => {input('Pincode').props.onChangeText('440022'); input('AddressLine1').props.onChangeText('Updated road');});
  await press(tree, 'Save Address');
  expect(update).toHaveBeenCalledWith({...address, AddressID: '4', AddressLine1: 'Updated road', Latitude: '21.0898', Longitude: '79.135'});
  expect(refetch).toHaveBeenCalledTimes(1);
  await press(tree, 'Delete'); expect(remove).not.toHaveBeenCalled();
  await act(async () => alert.mock.calls.at(-1)[2].find(button => button.text === 'Delete').onPress());
  expect(remove).toHaveBeenCalledWith({AddressID: '4'});
  expect(refetch).toHaveBeenCalledTimes(2);
  await act(async () => tree.unmount()); alert.mockRestore();
});

test('contact buttons open the supplied number and handle unavailable apps', async () => {
  const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  let tree;
  await act(async () => {tree = create(<AccountNavigator />);});
  await press(tree, 'Contact Us');
  await press(tree, 'Call 8149709394');
  expect(openURL).toHaveBeenLastCalledWith('tel:+918149709394');
  await press(tree, 'WhatsApp 8149709394');
  expect(openURL).toHaveBeenLastCalledWith('https://wa.me/918149709394');
  openURL.mockRejectedValueOnce(new Error('No dialer'));
  await press(tree, 'Call 8149709394');
  expect(alert).toHaveBeenLastCalledWith('Could not open the dialer', expect.stringContaining('8149709394'));
  await act(async () => tree.unmount());
  openURL.mockRestore();
  alert.mockRestore();
});

test('profile validates, saves, appears on Account and restores after reopening', async () => {
  let tree;
  await act(async () => {tree = create(<AccountNavigator />);});
  await press(tree, 'My Profile');
  await press(tree, 'Edit Profile');
  await press(tree, 'Save Changes');
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  await act(async () => tree.root.findAllByType(TextInput).find(node => node.props.accessibilityLabel === 'Full name *').props.onChangeText('Asha Patil'));
  for (const label of ['Select Country', 'Country: India', 'Select State', 'State: Maharashtra', 'Select City', 'City: Nagpur', 'Select Area', 'Area: Ayodhya Nagar']) {await press(tree, label);}
  await press(tree, 'Save Changes');
  const saved = AsyncStorage.setItem.mock.calls.at(-1)[1];
  expect(JSON.parse(saved)).toMatchObject({name: 'Asha Patil', city: 'Nagpur', locationDetails: {countryId: 1, stateId: 1, cityId: 1, areaId: 10, pincode: '440024'}});
  await press(tree, 'Go back');
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'Asha Patil')).toBe(true);
  await act(async () => tree.unmount());
  AsyncStorage.getItem.mockResolvedValue(saved);
  await act(async () => {tree = create(<AccountNavigator />);});
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'Asha Patil')).toBe(true);
  await press(tree, 'My Profile');
  await press(tree, 'Edit Profile');
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'Ayodhya Nagar')).toBe(true);
  await act(async () => tree.unmount());
});

test('support and policy routes open and logout requires confirmation', async () => {
  const logout = jest.fn();
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  let tree;
  await act(async () => {tree = create(<AccountLogoutContext.Provider value={logout}><AccountNavigator /></AccountLogoutContext.Provider>);});
  for (const title of ['Contact Us', 'Privacy Policy', 'Terms & Conditions']) {
    await press(tree, title);
    expect(tree.root.findAllByType(Text).some(node => node.props.children === title)).toBe(true);
    await press(tree, 'Go back');
  }
  await press(tree, 'Log Out');
  expect(logout).not.toHaveBeenCalled();
  await act(async () => alert.mock.calls.at(-1)[2][1].onPress());
  expect(logout).toHaveBeenCalledTimes(1);
  await act(async () => tree.unmount());
  alert.mockRestore();
});
