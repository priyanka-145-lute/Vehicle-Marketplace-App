/* eslint-env jest */
import React from 'react';
import {act, create} from 'react-test-renderer';
import {Alert, FlatList, Platform, Switch, Text, TextInput, TouchableOpacity} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import MySalesScreen from '../src/screens/MySalesScreen';
import {keepLocalCopy, pick} from '@react-native-documents/picker';
import {useGetAllVendorsQuery} from '../src/redux/api';

jest.mock('@react-native-async-storage/async-storage', () => ({getItem: jest.fn(), setItem: jest.fn()}));
jest.mock('@react-native-documents/picker', () => ({pick: jest.fn(), keepLocalCopy: jest.fn()}));

jest.mock('../src/redux/api', () => ({
  useGetAllVendorsQuery: jest.fn(),
  useGetBusinessCitiesQuery: jest.fn(() => ({})),
  useGetVehicleCategoriesQuery: jest.fn(() => ({currentData: {success: true, data: [{VehicleCategoryId: 2008, VEHICLETYPEID: 2000, VEHICLETYPENAME: 'Car', CATEGORYCODE: 'VC2005', CATEGORYNAME: 'SUV', ParentCategoryID: 0, CategoryLevel: 1}]}})),
  useGetVehicleTypesQuery: jest.fn(() => ({currentData: {success: true, data: [{VEHICLETYPEID: 2000, VEHICLETYPECODE: 'VT2001', VEHICLETYPENAME: 'Car'}, {VEHICLETYPEID: 2003, VEHICLETYPECODE: 'VT2003', VEHICLETYPENAME: 'Bike'}, {VEHICLETYPEID: 2006, VEHICLETYPENAME: 'Scooter'}]}})),
  useGetModelsByBrandQuery: jest.fn(() => ({currentData: {success: true, data: [{VEHICLEMODELID: 3001, MODELCODE: 'VM3001', MODELNAME: 'Nexon', VehicleBrandId: 2003}, {VEHICLEMODELID: 3002, MODELCODE: 'VM3002', MODELNAME: 'Apache', VehicleBrandId: 2004}]}})),
  useGetBrandsByVehicleTypeQuery: jest.fn(() => ({currentData: {success: true, data: [{VehicleBrandId: 2003, VEHICLETYPEID: 2001, VEHICLETYPENAME: 'Four-Wheeler', BrandName: 'Tata', DisplayOrder: '1'}, {VehicleBrandId: 2004, VEHICLETYPEID: 2000, VEHICLETYPENAME: 'Two-Wheeler', BrandName: 'TVS', DisplayOrder: '4'}]}})),
  useGetCountriesQuery: jest.fn(() => ({currentData: {success: true, data: [{CountryID: 1, CountryName: 'India'}]}})),
  useGetStatesQuery: jest.fn(() => ({currentData: {success: true, data: [{StateID: 1, StateName: 'Maharashtra'}]}})),
  useGetCitiesQuery: jest.fn(() => ({currentData: {success: true, data: [{CityID: 1, CityName: 'Nagpur'}]}})),
  useGetAreasQuery: jest.fn(() => ({currentData: {success: true, data: [{AreaID: 10, AreaName: 'Ayodhya Nagar', Pincode: '440024'}]}})),
}));

jest.mock('react-native-vector-icons/Ionicons', () => 'Icon');
jest.mock('react-native-safe-area-context', () => ({SafeAreaView: require('react-native').View}));

const press = async (tree, label) => {
  const target = tree.root.findAllByType(TouchableOpacity).find(node => node.props.accessibilityLabel === label || node.findAllByType(Text).some(text => React.Children.toArray(text.props.children).join('') === label));
  await act(async () => target.props.onPress());
};
const fill = async (tree, label, value) => {
  await act(async () => tree.root.findAllByType(TextInput).find(node => node.props.accessibilityLabel === label).props.onChangeText(value));
};
beforeEach(() => {
  jest.clearAllMocks();
  useGetAllVendorsQuery.mockReturnValue({currentData: {success: true, data: [
    {VCODE: 1013, VFULL_NAME: 'Test Vendor A (9000000001)', VMOBILE: '9000000001', VMAIL: 'vendor-a@example.com'},
    {VCODE: 1012, VFULL_NAME: 'Test Vendor B (9000000002)', VMOBILE: '9000000002', VMAIL: 'vendor-b@example.com'},
  ]}});
  AsyncStorage.getItem.mockResolvedValue(null);
  AsyncStorage.setItem.mockResolvedValue(undefined);
});

test('API vendor selection saves backend details, restores the selected ID and clears all vendor fields', async () => {
  AsyncStorage.getItem.mockResolvedValue(JSON.stringify([{id: 'age-test', title: 'Vehicle', category: '4 Wheeler', price: 650000, fuel: 'Petrol', location: 'Nagpur', status: 'Active'}]));
  let tree;
  await act(async () => {tree = create(<MySalesScreen />);});
  await press(tree, 'Edit');
  await press(tree, 'Select Vendor');
  for (const name of ['Test Vendor A (9000000001)', 'Test Vendor B (9000000002)']) {
    expect(tree.root.findAllByProps({accessibilityLabel: `Vendor: ${name}`}).length).toBeGreaterThan(0);
  }
  expect(tree.root.findAllByProps({accessibilityLabel: 'Vendor: Priyanka'})).toHaveLength(0);
  await press(tree, 'Vendor: Test Vendor A (9000000001)');
  await press(tree, 'Save Changes');
  expect(JSON.parse(AsyncStorage.setItem.mock.calls.at(-1)[1])[0]).toMatchObject({vendorName: 'Test Vendor A (9000000001)', VCODE: 1013, VFULL_NAME: 'Test Vendor A (9000000001)', VMOBILE: '9000000001', VMAIL: 'vendor-a@example.com'});
  await press(tree, 'Edit');
  await press(tree, 'Select Vendor');
  expect(tree.root.findAllByType(TouchableOpacity).find(node => node.props.accessibilityLabel === 'Vendor: Test Vendor A (9000000001)').props.accessibilityState.selected).toBe(true);
  await press(tree, 'Vendor: Clear');
  await press(tree, 'Save Changes');
  expect(JSON.parse(AsyncStorage.setItem.mock.calls.at(-1)[1])[0]).toMatchObject({vendorName: '', VCODE: null, VFULL_NAME: '', VMOBILE: '', VMAIL: ''});
  await act(async () => tree.unmount());
}, 15000);

test('insurance saves and restores; Green Tax enables at 15 years and clears when a newer year is selected', async () => {
  AsyncStorage.getItem.mockResolvedValue(JSON.stringify([{id: 'age-test', title: 'Vehicle', category: '4 Wheeler', price: 650000, fuel: 'Petrol', location: 'Nagpur', status: 'Active'}]));
  let tree;
  await act(async () => {tree = create(<MySalesScreen />);});
  await press(tree, 'Edit');
  const greenTax = () => tree.root.findAllByType(TouchableOpacity).find(node => node.props.accessibilityLabel === 'Select Green Tax');
  expect(greenTax().props.disabled).toBe(true);
  await press(tree, 'Select Insurance');
  await press(tree, 'Insurance: Yes');
  const year = new Date().getFullYear();
  await press(tree, 'Select Registration year');
  await press(tree, `Registration year: ${year - 14}`);
  expect(greenTax().props.disabled).toBe(true);
  await press(tree, 'Select Registration year');
  await press(tree, `Registration year: ${year - 15}`);
  expect(greenTax().props.disabled).toBe(false);
  await press(tree, 'Select Green Tax');
  await press(tree, 'Green Tax: Yes');
  await press(tree, 'Save Changes');
  expect(JSON.parse(AsyncStorage.setItem.mock.calls.at(-1)[1])[0]).toMatchObject({insurance: 'Yes', greenTax: 'Yes'});
  await press(tree, 'Edit');
  expect(greenTax().findAllByType(Text).some(node => node.props.children === 'Yes')).toBe(true);
  await press(tree, 'Select Insurance');
  await press(tree, 'Insurance: No');
  await press(tree, 'Select Registration year');
  await press(tree, `Registration year: ${year - 14}`);
  expect(greenTax().props.disabled).toBe(true);
  await press(tree, 'Save Changes');
  expect(JSON.parse(AsyncStorage.setItem.mock.calls.at(-1)[1])[0]).toMatchObject({insurance: 'No', greenTax: ''});
  await act(async () => tree.unmount());
});

test('vendor dropdown loads on form entry and handles loading, failure, retry and an empty response', async () => {
  const refetch = jest.fn();
  useGetAllVendorsQuery.mockReturnValue({isFetching: true, refetch});
  let tree;
  await act(async () => {tree = create(<MySalesScreen />);});
  expect(useGetAllVendorsQuery).toHaveBeenLastCalledWith(undefined, {skip: true, refetchOnMountOrArgChange: true});
  await press(tree, '+ Sell Vehicle');
  expect(useGetAllVendorsQuery).toHaveBeenLastCalledWith(undefined, {skip: false, refetchOnMountOrArgChange: true});
  await press(tree, 'Select Vendor');
  expect(tree.root.findAllByProps({accessibilityLabel: 'Loading vendors'}).length).toBeGreaterThan(0);
  useGetAllVendorsQuery.mockReturnValue({isError: true, refetch});
  await act(async () => tree.update(<MySalesScreen />));
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'Could not load vendors.')).toBe(true);
  await press(tree, 'Retry vendors');
  expect(refetch).toHaveBeenCalledTimes(1);
  useGetAllVendorsQuery.mockReturnValue({currentData: {success: true, data: []}});
  await act(async () => tree.update(<MySalesScreen />));
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'No vendors available.')).toBe(true);
  await act(async () => tree.unmount());
});

test('dropdown popups preserve registration number and close without changing the form', async () => {
  let tree;
  await act(async () => {tree = create(<MySalesScreen />);});
  await press(tree, '+ Sell Vehicle');
  await fill(tree, 'Registration number', 'MH31AB1234');
  for (const label of ['Vehicle Type', 'Model', 'Registration year', 'Owner', 'Insurance']) {
    await press(tree, `Select ${label}`);
    expect(tree.root.findAllByType(TextInput).find(node => node.props.accessibilityLabel === 'Registration number').props.value).toBe('MH31AB1234');
    await press(tree, 'Close options');
    expect(tree.root.findAllByProps({accessibilityLabel: 'Close options'})).toHaveLength(0);
  }
  await act(async () => tree.unmount());
});

test('creates, edits, marks sold, restores and deletes a listing', async () => {
  let tree;
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await act(async () => {tree = create(<MySalesScreen />);});
  await press(tree, '+ Sell Vehicle');
  await press(tree, 'Select Brand');
  await press(tree, 'Brand: Tata');
  expect(tree.root.findAllByProps({accessibilityLabel: 'Select Vehicle Category'})).toHaveLength(0);
  await press(tree, 'Select Owner');
  await press(tree, 'Owner: Second owner');
  await fill(tree, 'Listing title *', 'Tata Nexon');
  await fill(tree, 'Expected price (₹) *', '650000');
  expect(tree.root.findAllByType(TextInput).some(node => node.props.accessibilityLabel === 'Manufacturing year *')).toBe(false);
  expect(tree.root.findAllByProps({accessibilityLabel: 'Select Vehicle Type'}).length).toBeGreaterThan(0);
  await press(tree, 'Select Model');
  await press(tree, 'Model: Nexon');
  await fill(tree, 'Variant', 'XZ');

  await fill(tree, 'Kilometres driven', '35000');
  await fill(tree, 'Owner mobile number', '9876543210');
  await fill(tree, 'Address line 1', 'Main Road');
  await fill(tree, 'Fuel type *', 'Petrol');
  await act(async () => tree.root.findByType(Switch).props.onValueChange(true));
  for (const label of ['Select Country', 'Country: India', 'Select State', 'State: Maharashtra', 'Select City', 'City: Nagpur', 'Select Area', 'Area: Ayodhya Nagar']) {await press(tree, label);}
  await press(tree, 'Select Registration year');
  await press(tree, 'Registration year: 2025');
  pick.mockResolvedValue([{uri: 'content://vehicle', name: 'vehicle.jpg', type: 'image/jpeg', hasRequestedType: true, size: 1000}]);
  keepLocalCopy.mockResolvedValue([{status: 'success', localUri: 'file:///saved-vehicle.jpg'}]);
  const platform = jest.replaceProperty(Platform, 'OS', 'android');
  try {
    await press(tree, 'Choose vehicle photos');
    expect(pick).toHaveBeenCalledWith({type: 'image/*', allowMultiSelection: true});
  } finally {
    platform.restore();
  }
  await press(tree, 'Save Listing');
  expect(tree.root.findByType(FlatList).props.data[0]).toMatchObject({
    title: 'Tata Nexon', model: 'Nexon', VEHICLEMODELID: 3001, MODELCODE: 'VM3001', MODELNAME: 'Nexon', variant: 'XZ', registrationYear: '2025', ownership: 'Second owner', kilometres: '35000',
    ownerMobile: '9876543210', addressLine1: 'Main Road', pincode: '440024', negotiable: true,
    photos: ['file:///saved-vehicle.jpg'],
  });
  await press(tree, 'Edit');
  expect(tree.root.findAllByType(Text).some(node => React.Children.toArray(node.props.children).join('').includes('Nexon'))).toBe(true);
  await press(tree, 'Remove photo 1');
  await fill(tree, 'Expected price (₹) *', '620000');
  await press(tree, 'Save Changes');
  expect(tree.root.findByType(FlatList).props.data[0].photos).toEqual([]);
  await press(tree, 'Mark as Sold');
  await act(async () => alert.mock.calls.at(-1)[2][1].onPress());
  await press(tree, 'Active (0)');
  expect(tree.root.findByType(FlatList).props.data).toHaveLength(0);
  const saved = AsyncStorage.setItem.mock.calls.at(-1)[1];
  expect(JSON.parse(saved)[0]).toMatchObject({price: 620000, status: 'Sold', BrandName: 'Tata', VehicleBrandId: 2003, VEHICLETYPEID: 2001, VEHICLETYPENAME: 'Four-Wheeler', VehicleCategoryId: null, CATEGORYCODE: '', CATEGORYNAME: '', ParentCategoryID: null, CategoryLevel: null, location: 'Ayodhya Nagar, Nagpur, Maharashtra', locationDetails: {countryId: 1, stateId: 1, cityId: 1, areaId: 10, pincode: '440024'}});
  await act(async () => tree.unmount());
  AsyncStorage.getItem.mockResolvedValue(saved);
  await act(async () => {tree = create(<MySalesScreen />);});
  expect(tree.root.findByType(FlatList).props.data).toHaveLength(1);
  await press(tree, 'Delete');
  await act(async () => alert.mock.calls.at(-1)[2][1].onPress());
  expect(tree.root.findByType(FlatList).props.data).toHaveLength(0);
  await act(async () => tree.unmount());
  alert.mockRestore();
});

test('failed deletion preserves the listing and reports the storage error', async () => {
  AsyncStorage.getItem.mockResolvedValue(JSON.stringify([{id: '1', title: 'Bike', price: 10000, status: 'Active'}]));
  AsyncStorage.setItem.mockRejectedValue(new Error('Storage full'));
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  let tree;
  await act(async () => {tree = create(<MySalesScreen />);});
  await press(tree, 'Delete');
  await act(async () => alert.mock.calls.at(-1)[2][1].onPress());
  expect(tree.root.findByType(FlatList).props.data).toHaveLength(1);
  expect(alert).toHaveBeenLastCalledWith('Could not save', expect.any(String));
  await act(async () => tree.unmount());
  alert.mockRestore();
});

test('restores a selected brand and clears its IDs when vehicle category changes', async () => {
  AsyncStorage.getItem.mockResolvedValue(JSON.stringify([{id: '1', title: 'Vehicle', category: '4 Wheeler', price: 650000, year: '2024', fuel: 'Petrol', location: 'Nagpur', status: 'Active', BrandName: 'Tata', VehicleBrandId: 2003, VEHICLETYPEID: 2001, VEHICLETYPENAME: 'Four-Wheeler', VehicleCategoryId: 2008, CATEGORYNAME: 'SUV', CATEGORYCODE: 'VC2005', ParentCategoryID: 0, CategoryLevel: 1}]));
  let tree;
  await act(async () => {tree = create(<MySalesScreen />);});
  await press(tree, 'Edit');
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'Tata')).toBe(true);
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'Tata')).toBe(true);
  expect(tree.root.findAllByProps({accessibilityLabel: 'Select Vehicle Category'})).toHaveLength(0);
  await press(tree, 'Select Vehicle Type');
  await press(tree, 'Vehicle Type: 2 Wheeler');
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'Tata')).toBe(false);
  await press(tree, 'Save Changes');
  expect(JSON.parse(AsyncStorage.setItem.mock.calls.at(-1)[1])[0]).toMatchObject({category: '2 Wheeler', BrandName: '', VehicleBrandId: null, VEHICLETYPEID: null, VehicleCategoryId: null, CATEGORYNAME: '', CATEGORYCODE: '', ParentCategoryID: null, CategoryLevel: null, VEHICLEMODELID: null, MODELCODE: '', MODELNAME: ''});
  await press(tree, 'Edit');
  await press(tree, 'Select Brand');
  await press(tree, 'Brand: TVS');
  await press(tree, 'Save Changes');
  expect(JSON.parse(AsyncStorage.setItem.mock.calls.at(-1)[1])[0]).toMatchObject({BrandName: 'TVS', VehicleBrandId: 2004, VEHICLETYPEID: 2000, VEHICLETYPENAME: 'Two-Wheeler'});
  await act(async () => tree.unmount());
});

test('commercial replaces Other and old listings can still be edited', async () => {
  AsyncStorage.getItem.mockResolvedValue(JSON.stringify([{id: '1', title: 'Truck', category: 'Other', price: 65000, year: '2024', fuel: 'Diesel', location: 'Nagpur', status: 'Active'}]));
  let tree;
  await act(async () => {tree = create(<MySalesScreen />);});
  await press(tree, 'Edit');
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'Commercial')).toBe(true);
  expect(tree.root.findAllByType(TouchableOpacity).some(node => node.findAllByType(Text).some(text => text.props.children === 'Other'))).toBe(false);
  await press(tree, 'Select Model');
  await press(tree, 'Enter another model');
  await fill(tree, 'Model', 'Custom truck');
  await press(tree, 'Save Changes');
  expect(JSON.parse(AsyncStorage.setItem.mock.calls.at(-1)[1])[0]).toMatchObject({category: 'Commercial', model: 'Custom truck', VEHICLEMODELID: null, MODELCODE: '', MODELNAME: 'Custom truck', year: '2024'});
  await act(async () => tree.unmount());
});
