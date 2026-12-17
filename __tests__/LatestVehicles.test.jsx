/* eslint-env jest */
import React from 'react';
import {act, create} from 'react-test-renderer';
import {FlatList} from 'react-native';
import {mapLatestVehicles} from '../src/data/latestVehicles';
import useVehicleListings from '../src/hooks/useVehicleListings';
import {useGetLatestVehiclesQuery, useGetVehiclesByTypeQuery} from '../src/redux/api';
import AllTwoWheelersScreen from '../src/screens/AllTwoWheelersScreen';
import AllFourWheelersScreen from '../src/screens/AllFourWheelersScreen';
import AllOtherVehiclesScreen from '../src/screens/AllOtherVehiclesScreen';
import OtherVehicleFilterDrawer, {OTHER_FILTER_DEFAULTS} from '../src/components/OtherVehicleFilterDrawer';
jest.mock('../src/redux/api', () => ({useGetLatestVehiclesQuery: jest.fn(), useGetVehiclesByTypeQuery: jest.fn(() => ({}))}));
jest.mock('@react-native-async-storage/async-storage', () => ({getItem: jest.fn(), setItem: jest.fn()}));
jest.mock('react-native-safe-area-context', () => ({SafeAreaView: require('react-native').View}));
jest.mock('react-native-vector-icons/Ionicons', () => 'Icon');
jest.mock('../src/components/WishlistHeart', () => 'WishlistHeart');
jest.mock('../src/components/NetworkVehicleImage', () => 'VehicleImage');
jest.mock('../src/components/TwoWheelerFilterDrawer', () => ({__esModule: true, default: () => null, TWO_WHEELER_FILTER_DEFAULTS: {type: 'All', fuel: 'All', brand: 'All Brands', model: 'All Models', yearFrom: 'Any Year', yearTo: 'Any Year', minPrice: 0, maxPrice: Infinity}}));
jest.mock('../src/components/FourWheelerFilterDrawer', () => ({__esModule: true, default: () => null, FOUR_WHEELER_FILTER_DEFAULTS: {fuel: 'All', transmission: 'All', bodyType: 'All', owner: 'Any', brand: 'All Brands', model: 'All Models', yearFrom: 'Any Year', yearTo: 'Any Year', minPrice: 0, maxPrice: Infinity}}));
jest.mock('../src/components/OtherVehicleFilterDrawer', () => ({__esModule: true, default: () => null, OTHER_FILTER_DEFAULTS: {type: 'All', fuel: 'All', brand: 'All Brands', model: 'All Models', yearFrom: 'Any Year', yearTo: 'Any Year', minPrice: 0, maxPrice: Infinity}}));

const listings = mapLatestVehicles(['Two-Wheeler', 'Four-Wheeler', 'Commercial Vehicle'].map((type, index) => ({ListingId: index + 1, VEHICLETYPENAME: type, ListingTitle: type, Price: 50000, CATEGORYNAME: 'Test', ManufacturingYear: 2024})));

test('maps all supplied vehicle type names and keeps API IDs separate from demo IDs', () => {
  expect(listings.map(item => item.vehicleType)).toEqual(['2wheeler', '4wheeler', 'other']);
  expect(listings.map(item => item.id)).toEqual(['listing-1', 'listing-2', 'listing-3']);
});

test.each([[AllTwoWheelersScreen, '2wheeler'], [AllFourWheelersScreen, '4wheeler'], [AllOtherVehiclesScreen, 'other']])('latest View All displays only its category and preserves selected listing navigation', async (Screen, vehicleType) => {
  const page = {vehicles: listings, hasMore: false};
  useGetLatestVehiclesQuery.mockReturnValue({currentData: page, isFetching: false, isError: false});
  const navigate = jest.fn();
  let tree;
  await act(async () => {tree = create(<Screen navigation={{navigate}} route={{params: {latestOnly: true}}} />);});
  const list = tree.root.findByType(FlatList);
  expect(list.props.data).toHaveLength(1);
  const item = list.props.data[0];
  expect(item.vehicleType).toBe(vehicleType);
  list.props.renderItem({item}).props.onPress();
  expect(navigate.mock.calls[0][1].item).toBe(item);
  await act(async () => tree.unmount());
});

test.each([[AllTwoWheelersScreen, '2wheeler', 2000], [AllFourWheelersScreen, '4wheeler', 2001], [AllOtherVehiclesScreen, 'other', 2002]])('All Vehicles View All requests its correct type and displays backend listings', async (Screen, vehicleType, typeId) => {
  const page = {vehicles: listings.filter(item => item.vehicleType === vehicleType), hasMore: false};
  useGetVehiclesByTypeQuery.mockReturnValue({currentData: page});
  let tree;
  await act(async () => {tree = create(<Screen navigation={{navigate: jest.fn()}} route={{params: {latestOnly: false}}} />);});
  expect(useGetVehiclesByTypeQuery).toHaveBeenLastCalledWith({page: 1, typeId}, {skip: false});
  expect(tree.root.findByType(FlatList).props.data).toEqual(page.vehicles);
  await act(async () => tree.unmount());
});

test.each([[AllTwoWheelersScreen, 3000], [AllFourWheelersScreen, 3001], [AllOtherVehiclesScreen, 3002]])('View All preserves the selected backend vehicle type ID', async (Screen, VEHICLETYPEID) => {
  const page = {vehicles: [], hasMore: false};
  useGetVehiclesByTypeQuery.mockReturnValue({currentData: page});
  let tree;
  await act(async () => {tree = create(<Screen navigation={{navigate: jest.fn()}} route={{params: {latestOnly: false, VEHICLETYPEID}}} />);});
  expect(useGetVehiclesByTypeQuery).toHaveBeenLastCalledWith({page: 1, typeId: VEHICLETYPEID}, {skip: false});
  await act(async () => tree.unmount());
});

test('commercial vehicle parent type allows filtering by the selected API brand across subcategories', async () => {
  const page = {vehicles: [{...listings[2], type: 'Truck', brand: 'Tata'}, {...listings[2], id: 'listing-4', type: 'Bus', brand: 'Ashok Leyland'}], hasMore: false};
  useGetVehiclesByTypeQuery.mockReturnValue({currentData: page});
  let tree;
  await act(async () => {tree = create(<AllOtherVehiclesScreen navigation={{navigate: jest.fn()}} route={{params: {VEHICLETYPEID: 2002}}} />);});
  await act(async () => tree.root.findByType(OtherVehicleFilterDrawer).props.onApply({...OTHER_FILTER_DEFAULTS, type: 'Commercial Vehicle', brand: 'Tata'}));
  expect(tree.root.findByType(FlatList).props.data).toEqual([page.vehicles[0]]);
  await act(async () => tree.unmount());
});

test('changing vehicle type resets pagination and never displays the previous type rows', async () => {
  const first = {vehicles: [listings[0]], hasMore: true};
  const next = {vehicles: [listings[1]], hasMore: false};
  useGetVehiclesByTypeQuery.mockImplementation(({typeId}) => ({currentData: typeId === 2000 ? first : next}));
  let result;
  const Harness = ({type}) => {result = useVehicleListings(true, type); return null;};
  let tree;
  await act(async () => {tree = create(<Harness type="2wheeler" />);});
  await act(async () => result.loadMore());
  await act(async () => tree.update(<Harness type="4wheeler" />));
  expect(useGetVehiclesByTypeQuery).toHaveBeenLastCalledWith({page: 1, typeId: 2001}, {skip: false});
  expect(result.vehicles).toEqual(next.vehicles);
  await act(async () => tree.unmount());
});

test('pagination appends, deduplicates, keeps rows on failure and retries the failed page', async () => {
  const first = {vehicles: [listings[0]], hasMore: true};
  const second = {vehicles: [listings[0], listings[1]], hasMore: false};
  const retry = jest.fn();
  let failed = true;
  useGetLatestVehiclesQuery.mockImplementation(page => page === 1 ? {currentData: first} : failed ? {isError: true, refetch: retry} : {currentData: second});
  let latest;
  const Harness = () => {latest = useVehicleListings(); return null;};
  let tree;
  await act(async () => {tree = create(<Harness />);});
  await act(async () => latest.loadMore());
  expect(latest.vehicles).toHaveLength(1);
  expect(latest.isError).toBe(true);
  latest.retry();
  expect(retry).toHaveBeenCalledTimes(1);
  failed = false;
  await act(async () => tree.update(<Harness />));
  expect(latest.vehicles).toHaveLength(2);
  expect(latest.hasMore).toBe(false);
  await act(async () => tree.unmount());
});
