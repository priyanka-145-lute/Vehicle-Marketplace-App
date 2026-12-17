/* eslint-env jest */
import React from 'react';
import {act, create} from 'react-test-renderer';
import {Alert, Linking, Text, TextInput, TouchableOpacity} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {keepLocalCopy, pick} from '@react-native-documents/picker';
import AccountNavigator, {AccountLogoutContext} from '../src/screens/AccountScreens';
import {useDeleteAddressMutation, useDeleteGalleryImageMutation, useGetBusinessProfileQuery, useGetMyGalleryQuery, useGetProfileQuery, useGetUserAddressByIdMutation, useGetUserAddressesQuery, useSaveBusinessDetailsMutation, useSaveBusinessProfileMutation, useSaveGalleryMutation, useUpdateAddressMutation} from '../src/redux/api';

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
  useSaveGalleryMutation: jest.fn(() => [jest.fn()]),
  useGetMyGalleryQuery: jest.fn(() => ({})),
  useDeleteGalleryImageMutation: jest.fn(() => [jest.fn()]),
  useGetBusinessProfileQuery: jest.fn(() => ({})),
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
jest.mock('@react-navigation/native-stack', () => {
  const ReactModule = require('react');
  return {createNativeStackNavigator: () => ({
    Navigator: ({children}) => {
      const [history, setHistory] = ReactModule.useState(['AccountHome']);
      const name = history[history.length - 1];
      const route = ReactModule.Children.toArray(children).find(child => child.props.name === name);
      return ReactModule.createElement(route.props.component, {navigation: {navigate: next => setHistory(current => [...current, next]), replace: next => setHistory(current => [...current.slice(0, -1), next]), goBack: () => setHistory(current => current.slice(0, -1)), canGoBack: () => history.length > 1}, route: {name}});
    },
    Screen: () => null,
  })};
});
const press = async (tree, label) => {
  const target = tree.root.findAllByType(TouchableOpacity).find(node => node.props.accessibilityLabel === label || node.findAllByType(Text).some(text => text.props.children === label));
  await act(async () => target.props.onPress());
};
beforeEach(() => {jest.clearAllMocks(); useGetProfileQuery.mockReturnValue({}); AsyncStorage.getItem.mockResolvedValue(null); AsyncStorage.setItem.mockResolvedValue(undefined);});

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
  const response = {success: true, data: [{BusinessName: 'Test Garage', ServicesId: 2000, ApprovalStatus: 'Pending'}]};
  const refetch = jest.fn();
  useGetBusinessProfileQuery.mockReturnValue({isError: true, refetch});
  let tree;
  await act(async () => {tree = create(<AccountNavigator />);});
  const hasText = value => tree.root.findAllByType(Text).some(node => node.props.children === value);
  await press(tree, 'Try Again');
  expect(refetch).toHaveBeenCalledTimes(1);
  expect(hasText('Could not load your business profile. Please try again.')).toBe(true);
  expect(hasText('Vendor Registration')).toBe(false);
  useGetBusinessProfileQuery.mockReturnValue({currentData: response});
  await act(async () => tree.update(<AccountNavigator />));
  expect(hasText('Register as a Vendor')).toBe(false);
  await press(tree, 'Manage Business · Request Pending');
  expect(hasText('Business Setup')).toBe(true);
  expect(hasText('Vendor Registration')).toBe(false);
  await press(tree, 'Business Profile');
  expect(hasText('Test Garage')).toBe(true);
  expect(hasText('Pending')).toBe(true);
  await act(async () => tree.unmount());
  useGetBusinessProfileQuery.mockReturnValue({});
});

test('vendor registration exposes a manual service ID field without a service picker', async () => {
  let tree;
  await act(async () => {tree = create(<AccountNavigator />);});
  await press(tree, 'Register as a Vendor');
  const serviceId = () => tree.root.findAllByType(TextInput).find(node => node.props.accessibilityLabel === 'Service ID');
  expect(serviceId().props.keyboardType).toBe('number-pad');
  expect(tree.root.findAllByProps({accessibilityLabel: 'Select Service'})).toHaveLength(0);
  await act(async () => serviceId().props.onChangeText('2000'));
  expect(serviceId().props.value).toBe('2000');
  await act(async () => tree.unmount());
});

test('vendor registration validates details and reopens the saved record for the same account', async () => {
  const unwrap = jest.fn()
    .mockResolvedValue({success: true, data: [{Status: 1}]})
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
  expect(field('Name').props.value).toBe('Test Vendor');
  expect(field('Event category')).toBeUndefined();
  expect(field('Business name').props.value).toBe('');
  expect(field('Service ID').props.value).toBe('');
  expect(tree.root.findAllByProps({accessibilityLabel: 'Select Service'})).toHaveLength(0);
  await press(tree, 'Save Registration');
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  await act(async () => field('Address').props.onChangeText('Main Road'));
  await act(async () => field('Business name').props.onChangeText('  Test Garage  '));
  await act(async () => field('Service ID').props.onChangeText('invalid'));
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
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'Enter a valid numeric service ID.')).toBe(true);
  await act(async () => field('Service ID').props.onChangeText('2000'));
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
    Email: 'vendor@example.com', OwnerName: 'Test Vendor', Servicesid: '2000', VehicleTypeIds: [2000, 2001],
    City: 'Nagpur', District: 'Nagpur', Pincode: '440027',
  });
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'Invalid service')).toBe(true);
  await press(tree, 'Save Registration');
  const [key, raw] = AsyncStorage.setItem.mock.calls[0];
  expect(key).toBe('vehicle-vendor-registration:10');
  const registration = JSON.parse(raw);
  expect(registration).toMatchObject({name: 'Test Vendor', mobile: '9876543210', district: 'Nagpur', city: 'Nagpur', registeredAt: expect.any(String)});
  expect(registration).not.toHaveProperty('eventCategory');
  expect(registration).toMatchObject({businessName: 'Test Garage', serviceType: '2000', pincode: '440027', vehicleTypeIds: [2000, 2001]});
  AsyncStorage.getItem.mockImplementation(async requestedKey => requestedKey === key ? JSON.stringify({...registration, eventCategory: 'Photography, Hall'}) : null);
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'Business Setup')).toBe(true);
  await press(tree, 'Go back');
  useGetProfileQuery.mockReturnValue({isError: true});
  await act(async () => tree.update(<AccountNavigator />));
  await press(tree, 'Register as a Vendor');
  const hasText = value => tree.root.findAllByType(Text).some(node => node.props.children === value);
  for (const label of ['Vendor Registration', 'Save Changes', 'Saved on this device']) {
    expect(hasText(label)).toBe(true);
  }
  expect(field('Address').props.value).toBe('Main Road');
  expect(field('Business name').props.value).toBe('Test Garage');
  expect(field('Service ID').props.value).toBe('2000');
  expect(hasText('Car, Bike')).toBe(true);
  expect(field('Address').props.editable).toBe(true);
  await act(async () => field('Address').props.onChangeText('New Road'));
  await press(tree, 'Save Changes');
  expect(JSON.parse(AsyncStorage.setItem.mock.calls[1][1])).toMatchObject({address: 'New Road', registeredAt: registration.registeredAt});
  expect(hasText('Event category')).toBe(false);
  expect(hasText('Photography, Hall')).toBe(false);
  await press(tree, 'Add Services');
  await press(tree, 'Add service');
  await act(async () => field('Service name').props.onChangeText('Vehicle detailing'));
  await press(tree, 'Save Service');
  expect(hasText('Vehicle detailing')).toBe(true);
  await press(tree, 'Go back');

  const galleryKey = 'vehicle-vendor-setup:10:VendorImages';
  const galleryPath = '/uploads/businessVendor/businessgallery/42/gallery.jpg';
  const galleryUrl = `https://apipro.gadidekho.online${galleryPath}`;
  const uploadGallery = jest.fn(() => ({unwrap: async () => ({status: true, data: [{imagePath: galleryPath}]})}))
    .mockReturnValueOnce({unwrap: async () => ({status: false, message: 'Upload failed.'})});
  useSaveGalleryMutation.mockReturnValue([uploadGallery]);
  useGetBusinessProfileQuery.mockReturnValue({currentData: {data: [{BusinessProfileID: 42}]}});
  await press(tree, 'Add Images');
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
  useGetMyGalleryQuery.mockReturnValue({currentData: {status: true, data: [{galleryID: 17, imagePath: galleryPath}]}});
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
  const saveBusinessDetails = jest.fn(() => ({unwrap: async () => ({success: true})}))
    .mockReturnValueOnce({unwrap: async () => ({success: false, message: 'Could not upload the banner.'})});
  useSaveBusinessDetailsMutation.mockReturnValue([saveBusinessDetails]);
  AsyncStorage.getItem.mockImplementation(async requestedKey => requestedKey === businessKey ? JSON.stringify({name: 'Old Garage', shortDescription: '', longDescription: '', image: ''}) : null);
  await press(tree, 'Add Business Details');
  expect(field('Business name').props.value).toBe('Old Garage');
  expect(field('Map link').props.value).toBe('');
  expect(field('Address').props.value).toBe('');
  expect(field('City')).toBeUndefined();
  expect(field('Area')).toBeUndefined();
  await act(async () => field('Business name').props.onChangeText('Test Garage'));
  await act(async () => field('Address').props.onChangeText('  Workshop Road, Nagpur  '));
  await act(async () => field('Map link').props.onChangeText('invalid-link'));
  await press(tree, 'Save Business Details');
  expect(hasText('Enter a valid map link starting with https:// or http://.')).toBe(true);
  await act(async () => field('Map link').props.onChangeText('  https://maps.app.goo.gl/TestGarage  '));
  expect(tree.root.findAllByProps({accessibilityLabel: 'Select Country'})).toHaveLength(0);
  expect(tree.root.findAllByProps({accessibilityLabel: 'Select State'})).toHaveLength(0);
  for (const label of ['Select City', 'City: Nagpur', 'Select Area', 'Area: Ayodhya Nagar']) {await press(tree, label);}
  await act(async () => field('District').props.onChangeText('Nagpur'));
  keepLocalCopy.mockResolvedValue([{status: 'success', localUri: 'file:///vendor-banner.jpg'}]);
  await press(tree, 'Add banner image');
  expect(hasText('Change banner image')).toBe(false);
  expect(hasText('Remove banner image')).toBe(false);
  await press(tree, 'Change banner image');
  await press(tree, 'Remove banner image');
  expect(hasText('Add banner image')).toBe(true);
  await press(tree, 'Add banner image');
  const append = jest.spyOn(FormData.prototype, 'append').mockImplementation(() => {});
  await press(tree, 'Save Business Details');
  expect(hasText('Could not upload the banner.')).toBe(true);
  expect(AsyncStorage.setItem.mock.calls.some(([savedKey]) => savedKey === businessKey)).toBe(false);
  expect(Object.fromEntries(append.mock.calls)).toEqual({
    BusinessName: 'Test Garage', BusinessAddress: 'Workshop Road, Nagpur',
    MapLink: 'https://maps.app.goo.gl/TestGarage', City: 'Nagpur', District: 'Nagpur',
    Pincode: '440024', ShortDescription: '', LongDescription: '',
    BannerFile: {uri: 'file:///vendor-banner.jpg', name: 'vendor-banner.jpg', type: 'image/jpeg'},
  });
  await press(tree, 'Save Business Details');
  append.mockRestore();
  expect(AsyncStorage.setItem).toHaveBeenCalledWith('vehicle-vendor-setup:10:VendorBusinessDetails', expect.stringContaining('Test Garage'));
  const savedBusiness = AsyncStorage.setItem.mock.calls.find(([savedKey]) => savedKey === businessKey)[1];
  expect(JSON.parse(savedBusiness).address).toBe('Workshop Road, Nagpur');
  expect(JSON.parse(savedBusiness).mapLink).toBe('https://maps.app.goo.gl/TestGarage');
  expect(JSON.parse(savedBusiness)).toMatchObject({city: 'Nagpur', area: 'Ayodhya Nagar', locationDetails: {cityId: 1, areaId: 10}});
  expect(hasText('Business Setup')).toBe(true);
  AsyncStorage.getItem.mockResolvedValue(savedBusiness);
  await press(tree, 'Add Business Details');
  expect(field('Address').props.value).toBe('Workshop Road, Nagpur');
  expect(field('Map link').props.value).toBe('https://maps.app.goo.gl/TestGarage');
  expect(hasText('Nagpur')).toBe(true);
  expect(hasText('Ayodhya Nagar')).toBe(true);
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
