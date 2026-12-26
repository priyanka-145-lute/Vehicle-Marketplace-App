/* eslint-env jest */
import React from 'react';
import {act, create} from 'react-test-renderer';
import {Alert, FlatList, Platform, Switch, Text, TextInput, TouchableOpacity} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import MySalesScreen from '../src/screens/MySalesScreen';
import {keepLocalCopy, pick} from '@react-native-documents/picker';
import {useGetAllVendorsQuery, useGetFuelTypesQuery, useGetTransmissionTypesQuery, useGetVehicleFeaturesQuery, useGetSelfVehicleListingsInfiniteQuery, useSaveVehicleListingMutation} from '../src/redux/api';

jest.mock('@react-native-async-storage/async-storage', () => ({getItem: jest.fn(), setItem: jest.fn()}));
jest.mock('@react-native-documents/picker', () => ({pick: jest.fn(), keepLocalCopy: jest.fn()}));

jest.mock('../src/redux/api', () => ({
  useGetAllVendorsQuery: jest.fn(),
  useGetFuelTypesQuery: jest.fn(),
  useGetTransmissionTypesQuery: jest.fn(),
  useGetVehicleFeaturesQuery: jest.fn(),
  useGetSelfVehicleListingsInfiniteQuery: jest.fn(),
  useSaveVehicleListingMutation: jest.fn(),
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
const saveListing = jest.fn();
const refetchOnline = jest.fn();
beforeEach(() => {
  jest.clearAllMocks();
  saveListing.mockReturnValue({unwrap: async () => ({success: true, listingId: 58})});
  useSaveVehicleListingMutation.mockReturnValue([saveListing]);
  useGetSelfVehicleListingsInfiniteQuery.mockReturnValue({currentData: {pages: [{vehicles: []}], pageParams: [1]}, refetch: refetchOnline});
  useGetAllVendorsQuery.mockReturnValue({currentData: {success: true, data: [
    {VCODE: 1013, VFULL_NAME: 'Test Vendor A (9000000001)', VMOBILE: '9000000001', VMAIL: 'vendor-a@example.com'},
    {VCODE: 1012, VFULL_NAME: 'Test Vendor B (9000000002)', VMOBILE: '9000000002', VMAIL: 'vendor-b@example.com'},
  ]}});
  useGetVehicleFeaturesQuery.mockReturnValue({currentData: {success: true, data: [
    {FEATUREID: 2000, FEATURENAME: 'Power Window', VehicleTypeId: 2001},
    {FEATUREID: 2003, FEATURENAME: 'Airbags', VehicleTypeId: 2001},
    {FEATUREID: 2008, FEATURENAME: 'Electric Start', VehicleTypeId: 2000},
    {FEATUREID: 2009, FEATURENAME: 'Air Brakes', VehicleTypeId: 2002},
  ]}});
  useGetFuelTypesQuery.mockReturnValue({currentData: {success: true, data: [
    {FUELTYPEID: 2000, FUELNAME: 'Petrol', DESCRIPTION: 'Petrol'},
    {FUELTYPEID: 2001, FUELNAME: 'Diseal', DESCRIPTION: 'Diseal'},
    {FUELTYPEID: 2002, FUELNAME: 'Electric', DESCRIPTION: 'Electric'},
    {FUELTYPEID: 2003, FUELNAME: 'CNG', DESCRIPTION: 'CNG'},
    {FUELTYPEID: 2004, FUELNAME: 'Hybrid (Petrol+CNG)', DESCRIPTION: 'Hybrid (Petrol+CNG)'},
  ]}});
  useGetTransmissionTypesQuery.mockReturnValue({currentData: {success: true, data: [
    {TRANSMISSIONTYPEID: 1000, TRANSMISSIONNAME: 'Manual', DESCRIPTION: 'Manual Transmission '},
    {TRANSMISSIONTYPEID: 1001, TRANSMISSIONNAME: 'Automatic', DESCRIPTION: 'Automatic Transmission '},
  ]}});
  AsyncStorage.getItem.mockResolvedValue(null);
  AsyncStorage.setItem.mockResolvedValue(undefined);
});

test('My Sales keeps local listings when the online API has no data, then displays backend rows when available', async () => {
  const local = {id: 'local-test', title: 'Local car', category: '4 Wheeler', price: 650000, fuel: 'Petrol', location: 'Nagpur', status: 'Active'};
  const online = {id: 'listing-32', title: 'Backend car', category: '4 Wheeler', price: 120000, fuel: 'Diesel', location: 'Pune', status: 'Sold', online: true};
  AsyncStorage.getItem.mockResolvedValue(JSON.stringify([local]));
  let tree;
  await act(async () => {tree = create(<MySalesScreen />);});
  const rows = () => tree.root.findByType(FlatList).props.data;
  expect(rows()).toEqual([local]);
  const retry = jest.fn();
  useGetSelfVehicleListingsInfiniteQuery.mockReturnValue({isError: true, refetch: retry});
  await act(async () => tree.update(<MySalesScreen />));
  expect(rows()).toEqual([local]);
  await press(tree, 'Retry online listings');
  expect(retry).toHaveBeenCalledTimes(1);
  const loadMore = jest.fn();
  useGetSelfVehicleListingsInfiniteQuery.mockReturnValue({currentData: {pages: [{vehicles: [online]}, {vehicles: [online]}], pageParams: [1, 2]}, hasNextPage: true, fetchNextPage: loadMore});
  await act(async () => tree.update(<MySalesScreen />));
  expect(rows()).toEqual([online, local]);
  await press(tree, 'Load more');
  expect(loadMore).toHaveBeenCalledTimes(1);
  await press(tree, 'Sold (1)');
  expect(rows()).toEqual([online]);
  await press(tree, 'Active (1)');
  expect(rows()).toEqual([local]);
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  await act(async () => tree.unmount());
});

test('vehicle features are selected by type, saved, restored and cleared when the type changes', async () => {
  AsyncStorage.getItem.mockResolvedValue(JSON.stringify([{id: 'feature-test', title: 'Vehicle', category: '4 Wheeler', price: 650000, fuel: 'Petrol', location: 'Nagpur', status: 'Active'}]));
  let tree;
  await act(async () => {tree = create(<MySalesScreen />);});
  expect(useGetVehicleFeaturesQuery).toHaveBeenLastCalledWith(2001, expect.objectContaining({skip: true}));
  await press(tree, 'Edit');
  expect(useGetVehicleFeaturesQuery).toHaveBeenLastCalledWith(2001, expect.objectContaining({skip: false}));
  await press(tree, 'Select Vehicle Features');
  expect(tree.root.findAllByProps({accessibilityLabel: 'Feature: Electric Start'})).toHaveLength(0);
  await press(tree, 'Feature: Power Window');
  await press(tree, 'Feature: Airbags');
  await press(tree, 'Done');
  await press(tree, 'Save Changes');
  expect(JSON.parse(AsyncStorage.setItem.mock.calls.at(-1)[1])[0].selectedFeatures).toEqual([{FEATUREID: 2000, FEATURENAME: 'Power Window'}, {FEATUREID: 2003, FEATURENAME: 'Airbags'}]);
  await press(tree, 'Edit');
  await press(tree, 'Select Vehicle Features');
  const checked = name => tree.root.findAllByType(TouchableOpacity).find(node => node.props.accessibilityLabel === `Feature: ${name}`).props.accessibilityState.checked;
  expect(checked('Power Window')).toBe(true);
  expect(checked('Airbags')).toBe(true);
  await press(tree, 'Feature: Power Window');
  expect(checked('Power Window')).toBe(false);
  await press(tree, 'Done');
  await press(tree, 'Select Vehicle Type');
  await press(tree, 'Vehicle Type: 2 Wheeler');
  expect(useGetVehicleFeaturesQuery).toHaveBeenLastCalledWith(2000, expect.objectContaining({skip: false}));
  await press(tree, 'Select Vehicle Features');
  expect(tree.root.findAllByProps({accessibilityLabel: 'Feature: Airbags'})).toHaveLength(0);
  expect(checked('Electric Start')).toBe(false);
  await press(tree, 'Feature: Electric Start');
  await press(tree, 'Done');
  await press(tree, 'Select Vehicle Type');
  await press(tree, 'Vehicle Type: Commercial');
  expect(useGetVehicleFeaturesQuery).toHaveBeenLastCalledWith(2002, expect.objectContaining({skip: false}));
  await press(tree, 'Select Vehicle Features');
  expect(checked('Air Brakes')).toBe(false);
  await press(tree, 'Done');
  await press(tree, 'Save Changes');
  expect(JSON.parse(AsyncStorage.setItem.mock.calls.at(-1)[1])[0].selectedFeatures).toEqual([]);
  await act(async () => tree.unmount());
}, 15000);

test('vehicle features handle loading, failure, retry, and empty backend data', async () => {
  let tree;
  const retry = jest.fn();
  useGetVehicleFeaturesQuery.mockReturnValue({isFetching: true});
  await act(async () => {tree = create(<MySalesScreen />);});
  await press(tree, '+ Sell Vehicle');
  await press(tree, 'Select Vehicle Features');
  expect(tree.root.findAllByProps({accessibilityLabel: 'Loading features'}).length).toBeGreaterThan(0);
  useGetVehicleFeaturesQuery.mockReturnValue({isError: true, refetch: retry});
  await act(async () => {tree.update(<MySalesScreen />);});
  await press(tree, 'Retry features');
  expect(retry).toHaveBeenCalledTimes(1);
  useGetVehicleFeaturesQuery.mockReturnValue({currentData: {success: true, data: []}});
  await act(async () => {tree.update(<MySalesScreen />);});
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'No vehicle features available.')).toBe(true);
  await act(async () => tree.unmount());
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

test('fuel dropdown loads backend names and IDs and handles loading, retry, and empty data', async () => {
  const refetch = jest.fn();
  useGetFuelTypesQuery.mockReturnValue({isFetching: true, refetch});
  AsyncStorage.getItem.mockResolvedValue(JSON.stringify([{id: 'fuel-test', title: 'Vehicle', category: '4 Wheeler', price: 650000, fuel: 'Petrol', location: 'Nagpur', status: 'Active'}]));
  let tree;
  await act(async () => {tree = create(<MySalesScreen />);});
  expect(useGetFuelTypesQuery).toHaveBeenLastCalledWith(undefined, expect.objectContaining({skip: true}));
  await press(tree, 'Edit');
  expect(useGetFuelTypesQuery).toHaveBeenLastCalledWith(undefined, expect.objectContaining({skip: false}));
  await press(tree, 'Select Fuel type *');
  expect(tree.root.findAllByProps({accessibilityLabel: 'Loading fuel types'}).length).toBeGreaterThan(0);
  useGetFuelTypesQuery.mockReturnValue({isError: true, refetch});
  await act(async () => tree.update(<MySalesScreen />));
  await press(tree, 'Retry fuel types');
  expect(refetch).toHaveBeenCalledTimes(1);
  useGetFuelTypesQuery.mockReturnValue({currentData: {success: true, data: []}});
  await act(async () => tree.update(<MySalesScreen />));
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'No fuel types available.')).toBe(true);
  useGetFuelTypesQuery.mockReturnValue({currentData: {success: true, data: [
    {FUELTYPEID: 2004, FUELNAME: 'Hybrid (Petrol+CNG)'},
    {FUELTYPEID: 2081, FUELNAME: 'Hydrogen'},
    {FUELTYPEID: 0, FUELNAME: 'Invalid fuel'},
  ]}});
  await act(async () => tree.update(<MySalesScreen />));
  expect(tree.root.findAllByProps({accessibilityLabel: 'Fuel type *: LPG'})).toHaveLength(0);
  expect(tree.root.findAllByProps({accessibilityLabel: 'Fuel type *: Invalid fuel'})).toHaveLength(0);
  await press(tree, 'Fuel type *: Hydrogen');
  await press(tree, 'Save Changes');
  expect(JSON.parse(AsyncStorage.setItem.mock.calls.at(-1)[1])[0]).toMatchObject({fuel: 'Hydrogen', FuelTypeId: 2081});
  await press(tree, 'Edit');
  await press(tree, 'Select Fuel type *');
  expect(tree.root.findAllByType(TouchableOpacity).find(node => node.props.accessibilityLabel === 'Fuel type *: Hydrogen').props.accessibilityState.selected).toBe(true);
  await press(tree, 'Fuel type *: Clear');
  await press(tree, 'Select Fuel type *');
  expect(tree.root.findAllByType(TouchableOpacity).find(node => node.props.accessibilityLabel === 'Fuel type *: Clear').props.accessibilityState.selected).toBe(true);
  await act(async () => tree.unmount());
});

test('transmission dropdown loads backend names and IDs and handles loading, retry, and empty data', async () => {
  const refetch = jest.fn();
  useGetTransmissionTypesQuery.mockReturnValue({isFetching: true, refetch});
  AsyncStorage.getItem.mockResolvedValue(JSON.stringify([{id: 'transmission-test', title: 'Vehicle', category: '4 Wheeler', price: 650000, fuel: 'Petrol', location: 'Nagpur', status: 'Active'}]));
  let tree;
  await act(async () => {tree = create(<MySalesScreen />);});
  expect(useGetTransmissionTypesQuery).toHaveBeenLastCalledWith(undefined, expect.objectContaining({skip: true}));
  await press(tree, 'Edit');
  expect(useGetTransmissionTypesQuery).toHaveBeenLastCalledWith(undefined, expect.objectContaining({skip: false}));
  await press(tree, 'Select Transmission');
  expect(tree.root.findAllByProps({accessibilityLabel: 'Loading transmission types'}).length).toBeGreaterThan(0);
  useGetTransmissionTypesQuery.mockReturnValue({isError: true, refetch});
  await act(async () => tree.update(<MySalesScreen />));
  await press(tree, 'Retry transmission types');
  expect(refetch).toHaveBeenCalledTimes(1);
  useGetTransmissionTypesQuery.mockReturnValue({currentData: {success: true, data: []}});
  await act(async () => tree.update(<MySalesScreen />));
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'No transmission types available.')).toBe(true);
  useGetTransmissionTypesQuery.mockReturnValue({currentData: {success: true, data: [
    {TRANSMISSIONTYPEID: 1000, TRANSMISSIONNAME: 'Manual'},
    {TRANSMISSIONTYPEID: 1081, TRANSMISSIONNAME: 'Semi-automatic'},
    {TRANSMISSIONTYPEID: 0, TRANSMISSIONNAME: 'Invalid transmission'},
  ]}});
  await act(async () => tree.update(<MySalesScreen />));
  expect(tree.root.findAllByProps({accessibilityLabel: 'Transmission: CVT'})).toHaveLength(0);
  expect(tree.root.findAllByProps({accessibilityLabel: 'Transmission: Invalid transmission'})).toHaveLength(0);
  await press(tree, 'Transmission: Semi-automatic');
  await press(tree, 'Save Changes');
  expect(JSON.parse(AsyncStorage.setItem.mock.calls.at(-1)[1])[0]).toMatchObject({transmission: 'Semi-automatic', TransmissionTypeId: 1081});
  await press(tree, 'Edit');
  await press(tree, 'Select Transmission');
  expect(tree.root.findAllByType(TouchableOpacity).find(node => node.props.accessibilityLabel === 'Transmission: Semi-automatic').props.accessibilityState.selected).toBe(true);
  await press(tree, 'Transmission: Clear');
  await press(tree, 'Save Changes');
  expect(JSON.parse(AsyncStorage.setItem.mock.calls.at(-1)[1])[0]).toMatchObject({transmission: '', TransmissionTypeId: null});
  await act(async () => tree.unmount());
});

test('dropdown popups preserve registration number and close without changing the form', async () => {
  let tree;
  await act(async () => {tree = create(<MySalesScreen />);});
  await press(tree, '+ Sell Vehicle');
  await fill(tree, 'Registration number', 'MH31AB1234');
  for (const label of ['Vehicle Type', 'Model', 'Registration year', 'Owner', 'Insurance', 'Fuel type *', 'Transmission']) {
    await press(tree, `Select ${label}`);
    expect(tree.root.findAllByType(TextInput).find(node => node.props.accessibilityLabel === 'Registration number').props.value).toBe('MH31AB1234');
    await press(tree, 'Close options');
    expect(tree.root.findAllByProps({accessibilityLabel: 'Close options'})).toHaveLength(0);
  }
  await act(async () => tree.unmount());
});

test('submits a new listing to the backend, and edits, marks sold, restores and deletes a device listing', async () => {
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
  expect(tree.root.findAllByType(TextInput).some(node => ['Fuel type *', 'Transmission'].includes(node.props.accessibilityLabel))).toBe(false);
  await press(tree, 'Select Fuel type *');
  await press(tree, 'Fuel type *: Petrol');
  await press(tree, 'Select Transmission');
  await press(tree, 'Transmission: Automatic');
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
  const errorShown = text => tree.root.findAllByType(Text).some(node => node.props.accessibilityRole === 'alert' && node.props.children === text);
  await press(tree, 'Save Listing');
  expect(errorShown('Select a valid vendor.')).toBe(true);
  await press(tree, 'Select Vendor');
  await press(tree, 'Vendor: Test Vendor A (9000000001)');
  await press(tree, 'Select Owner');
  await press(tree, 'Owner: First owner');
  await press(tree, 'Save Listing');
  expect(errorShown('"First owner" cannot be submitted online yet.')).toBe(true);
  expect(saveListing).not.toHaveBeenCalled();
  await press(tree, 'Select Owner');
  await press(tree, 'Owner: Second owner');
  saveListing.mockReturnValueOnce({unwrap: async () => {throw {status: 400, data: {success: false, message: 'Backend rejected'}};}});
  await press(tree, 'Save Listing');
  expect(errorShown('Backend rejected')).toBe(true);
  expect(refetchOnline).not.toHaveBeenCalled();
  saveListing.mockReturnValueOnce({unwrap: async () => {throw {status: 'TIMEOUT_ERROR'};}});
  await press(tree, 'Save Listing');
  expect(errorShown('Could not confirm the listing was saved. Check your connection and My Sales before trying again.')).toBe(true);
  const append = jest.spyOn(FormData.prototype, 'append');
  await press(tree, 'Save Listing');
  const sent = append.mock.calls.slice();
  append.mockRestore();
  expect(sent).toEqual(expect.arrayContaining([
    ['ListingId', '0'], ['VendorId', '1013'], ['VehicleTypeId', '2001'], ['VehicleBrandId', '2003'], ['VehicleModelId', '3001'], ['VehicleVariantName', 'XZ'],
    ['TransmissionTypeId', '1001'], ['RegistrationYear', '2025'], ['FuelTypeId', '2000'], ['OwnershipTypeId', '2003'], ['KilometersDriven', '35000'], ['Price', '650000'],
    ['IsPriceNegotiable', 'true'], ['ListingTitle', 'Tata Nexon'], ['AreaId', '10'], ['Pincode', '440024'], ['OwnerMobileNo', '9876543210'], ['Addressline1', 'Main Road'],
    ['PrimaryImageIndex', '0'], ['Images', {uri: 'file:///saved-vehicle.jpg', name: 'saved-vehicle.jpg', type: 'image/jpeg'}],
  ]));
  expect(saveListing).toHaveBeenCalledTimes(3);
  expect(refetchOnline).toHaveBeenCalledTimes(1);
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  expect(tree.root.findAllByProps({accessibilityLabel: 'Listing title *'})).toHaveLength(0);
  await act(async () => tree.unmount());

  AsyncStorage.getItem.mockResolvedValue(JSON.stringify([{
    id: 'local-1', status: 'Active', category: '4 Wheeler', title: 'Tata Nexon', price: 650000, model: 'Nexon', VEHICLEMODELID: 3001, fuel: 'Petrol', FuelTypeId: 2000, transmission: 'Automatic', TransmissionTypeId: 1001,
    BrandName: 'Tata', VehicleBrandId: 2003, VEHICLETYPEID: 2001, VEHICLETYPENAME: 'Four-Wheeler', VehicleCategoryId: null, CATEGORYCODE: '', CATEGORYNAME: '', ParentCategoryID: null, CategoryLevel: null, photos: ['file:///saved-vehicle.jpg'],
    location: 'Ayodhya Nagar, Nagpur, Maharashtra', locationDetails: {countryId: 1, stateId: 1, cityId: 1, areaId: 10, pincode: '440024'},
  }]));
  await act(async () => {tree = create(<MySalesScreen />);});
  await press(tree, 'Edit');
  expect(tree.root.findAllByType(Text).some(node => React.Children.toArray(node.props.children).join('').includes('Nexon'))).toBe(true);
  await press(tree, 'Select Fuel type *');
  expect(tree.root.findAllByType(TouchableOpacity).find(node => node.props.accessibilityLabel === 'Fuel type *: Petrol').props.accessibilityState.selected).toBe(true);
  await press(tree, 'Close options');
  await press(tree, 'Select Transmission');
  expect(tree.root.findAllByType(TouchableOpacity).find(node => node.props.accessibilityLabel === 'Transmission: Automatic').props.accessibilityState.selected).toBe(true);
  await press(tree, 'Close options');
  await press(tree, 'Remove photo 1');
  await fill(tree, 'Expected price (₹) *', '620000');
  await press(tree, 'Save Changes');
  expect(tree.root.findByType(FlatList).props.data[0].photos).toEqual([]);
  expect(saveListing).toHaveBeenCalledTimes(3);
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
