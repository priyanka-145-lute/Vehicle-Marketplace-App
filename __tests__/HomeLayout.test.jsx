/* eslint-env jest */
import React from 'react';
import {act, create} from 'react-test-renderer';
import {FlatList, ScrollView, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import HomeScreen from '../src/screens/HomeScreen';
import {useGetHomeVehicleCategoriesQuery, useGetDashboardServicesQuery} from '../src/redux/api';
jest.mock('../src/redux/api', () => ({useGetHomeVehicleCategoriesQuery: jest.fn(), useGetDashboardServicesQuery: jest.fn()}));
jest.mock('@react-native-async-storage/async-storage', () => ({getItem: jest.fn(), setItem: jest.fn()}));
jest.mock('react-native-safe-area-context', () => ({SafeAreaView: require('react-native').View}));
jest.mock('../src/screens/AccountScreens', () => ({AccountLogoutContext: require('react').createContext(null)}));
jest.mock('react-native-vector-icons/Ionicons', () => 'Icon');
jest.mock('../src/components/Header', () => 'Header');
jest.mock('../src/components/SearchBar', () => 'SearchBar');
jest.mock('../src/components/BannerSlider', () => 'Banner');
jest.mock('../src/components/CategoryCard', () => 'Category');
jest.mock('../src/assets/images/categories/two-wheeler.jpg', () => 101);
jest.mock('../src/assets/images/categories/four-wheeler.jpg', () => 102);
jest.mock('../src/assets/images/categories/commercial-vehicle.jpg', () => 103);
jest.mock('../src/assets/images/categories/two-wheeler-services.jpg', () => 104);
jest.mock('../src/assets/images/categories/four-wheeler-services.jpg', () => 105);
jest.mock('../src/assets/images/categories/commercial-vehicle-services.jpg', () => 106);

const categories = [
  {VEHICLETYPEID: 2000, VEHICLETYPECODE: 'VT2002', VEHICLETYPENAME: 'Two-Wheeler', DESCRIPTION: 'Motorcycles and scooters', ICONPATH: 'https://example.com/bike.jpeg'},
  {VEHICLETYPEID: 2001, VEHICLETYPECODE: 'VT2001', VEHICLETYPENAME: 'Four-Wheeler', DESCRIPTION: 'Cars and SUVs', ICONPATH: 'https://example.com/car.png'},
  {VEHICLETYPEID: 2002, VEHICLETYPECODE: 'VT2002', VEHICLETYPENAME: 'Commercial Vehicle', DESCRIPTION: 'Goods and passengers', ICONPATH: 'https://example.com/commercial.png'},
];

const categoryImages = [
  require('../src/assets/images/categories/two-wheeler.jpg'),
  require('../src/assets/images/categories/four-wheeler.jpg'),
  require('../src/assets/images/categories/commercial-vehicle.jpg'),
];
const serviceCategoryImages = [
  require('../src/assets/images/categories/two-wheeler-services.jpg'),
  require('../src/assets/images/categories/four-wheeler-services.jpg'),
  require('../src/assets/images/categories/commercial-vehicle-services.jpg'),
];

const serviceTypes = [
  {VEHICLETYPEID: 2000, VEHICLETYPESERVICES: 'Two-Wheeler Servicess', DESCRIPTION: 'A vehicle with two wheels, such as a motorcycle or scooter.'},
  {VEHICLETYPEID: 2001, VEHICLETYPESERVICES: 'Four-Wheeler Servicess', DESCRIPTION: 'A vehicle with four wheels, such as a car, SUV, or jeep.'},
  {VEHICLETYPEID: 2002, VEHICLETYPESERVICES: 'Commercial Vehicle Servicess', DESCRIPTION: 'A vehicle used for business purposes, such as transporting goods or passengers.'},
];

beforeEach(() => {
  useGetDashboardServicesQuery.mockReturnValue({currentData: {success: true, data: serviceTypes}});
});

test('Home uses the original scrollable category layout', async () => {
  useGetHomeVehicleCategoriesQuery.mockReturnValue({data: {success: true, data: categories}});
  let tree;
  await act(async () => {tree = create(<HomeScreen navigation={{navigate: jest.fn()}} />);});
  expect(tree.root.findByType(ScrollView).props.onLayout).toBeUndefined();
  const items = tree.root.findAllByType('Category').map(node => node.props.item);
  expect(items).toHaveLength(6);
  expect(tree.root.findByType(FlatList).props.data).toHaveLength(3);
  const headings = () => tree.root.findAllByType(Text).filter(node => node.props.accessibilityRole === 'header').map(node => node.props.children);
  expect(headings()).toEqual(['Buy / Sale', 'Services']);
  const serviceCards = tree.root.findAllByType('Category').filter(node => node.props.compact);
  expect(serviceCards.map(node => node.props.item.type)).toEqual(['services', 'services', 'services']);
  const row = tree.root.findAllByType(View).find(node => Array.isArray(node.props.children) && node.props.children[0]?.props?.compact);
  expect(row.props.children).toHaveLength(3);
  expect(StyleSheet.flatten(row.props.style).flexDirection).toBe('row');
  expect(items.some(item => item.type === 'other')).toBe(true);
  expect(items.some(item => item.type === 'services')).toBe(true);
  const card = tree.root.findAllByType('Category')[0];
  expect(items.map(item => item.title)).toEqual(['Two-Wheeler', 'Four-Wheeler', 'Commercial Vehicle', 'Two-Wheeler Servicess', 'Four-Wheeler Servicess', 'Commercial Vehicle Servicess']);
  expect(items.slice(0, 3)).toEqual(categories.map((item, index) => ({...item, id: `vehicle-category-${item.VEHICLETYPEID}`, title: item.VEHICLETYPENAME, subtitle: item.DESCRIPTION, image: categoryImages[index], type: ['2wheeler', '4wheeler', 'other'][index]})));
  expect(items.slice(3)).toEqual(serviceTypes.map((item, index) => ({
    id: `service-category-${item.VEHICLETYPEID}`,
    VEHICLETYPEID: item.VEHICLETYPEID,
    title: item.VEHICLETYPESERVICES,
    type: 'services',
    subtitle: item.DESCRIPTION,
    image: serviceCategoryImages[index],
  })));
  expect(card.props.compact).toBeUndefined();
  expect(card.props.cardHeight).toBeUndefined();
  expect(tree.root.findByType('Banner').props.height).toBeUndefined();
  await act(async () => tree.root.findByType('SearchBar').props.onChangeText('motorcycles'));
  expect(tree.root.findAllByType('Category').map(node => node.props.item).map(item => item.VEHICLETYPEID)).toEqual([2000]);
  await act(async () => tree.root.findByType('SearchBar').props.onChangeText('servicess'));
  expect(tree.root.findAllByType('Category').map(node => node.props.item).map(item => item.type)).toEqual(['services', 'services', 'services']);
  expect(headings()).toEqual(['Services']);
  await act(async () => tree.root.findByType('SearchBar').props.onChangeText('zzz'));
  expect(headings()).toEqual([]);
  expect(tree.root.findAllByType(Text).some(node => String(node.props.children).includes('No categories found for'))).toBe(true);
  await act(async () => tree.unmount());
});

test('Home service categories have independent loading, retry and empty states', async () => {
  const refetch = jest.fn();
  useGetHomeVehicleCategoriesQuery.mockReturnValue({data: {success: true, data: categories}});
  useGetDashboardServicesQuery.mockReturnValue({isLoading: true, refetch});
  let tree;
  await act(async () => {tree = create(<HomeScreen navigation={{navigate: jest.fn()}} />);});
  const cards = () => tree.root.findAllByType('Category').map(node => node.props.item);
  expect(cards()).toHaveLength(3);
  expect(tree.root.findAllByProps({accessibilityLabel: 'Loading service categories'}).length).toBeGreaterThan(0);
  useGetDashboardServicesQuery.mockReturnValue({isError: true, refetch});
  await act(async () => tree.update(<HomeScreen navigation={{navigate: jest.fn()}} />));
  await act(async () => tree.root.findAllByType(TouchableOpacity).find(node => node.props.accessibilityLabel === 'Retry service categories').props.onPress());
  expect(refetch).toHaveBeenCalledTimes(1);
  expect(cards()).toHaveLength(3);
  useGetDashboardServicesQuery.mockReturnValue({currentData: {success: false, message: ' Service data not found', data: []}});
  await act(async () => tree.update(<HomeScreen navigation={{navigate: jest.fn()}} />));
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'No service categories found.')).toBe(true);
  useGetDashboardServicesQuery.mockReturnValue({currentData: {success: true, data: [{...serviceTypes[1], VEHICLETYPEID: 3001}]}});
  await act(async () => tree.update(<HomeScreen navigation={{navigate: jest.fn()}} />));
  expect(cards().slice(3)).toEqual([expect.objectContaining({title: 'Four-Wheeler Servicess', VEHICLETYPEID: 3001, subtitle: serviceTypes[1].DESCRIPTION, image: serviceCategoryImages[1]})]);
  useGetDashboardServicesQuery.mockReturnValue({currentData: {success: true, data: [{...serviceTypes[1], VEHICLETYPESERVICES: 'Car repair and maintenance'}, {VEHICLETYPEID: 3002, VEHICLETYPESERVICES: 'Electric Vehicle Services', DESCRIPTION: 'Electric vehicle repairs'}]}});
  await act(async () => tree.update(<HomeScreen navigation={{navigate: jest.fn()}} />));
  expect(cards()[3].image).toEqual(serviceCategoryImages[1]);
  expect(cards()[3].title).toBe('Car repair and maintenance');
  expect(cards()[4]).toEqual(expect.objectContaining({title: 'Electric Vehicle Services', VEHICLETYPEID: 3002, subtitle: 'Electric vehicle repairs'}));
  await act(async () => tree.unmount());
});

test('Home polls dashboard services while focused and refreshes on returning to Home', async () => {
  const refetch = jest.fn();
  const listeners = {};
  const unsubscribe = jest.fn();
  const navigation = {navigate: jest.fn(), isFocused: () => true, addListener: (event, handler) => {listeners[event] = handler; return unsubscribe;}};
  useGetHomeVehicleCategoriesQuery.mockReturnValue({data: {success: true, data: categories}});
  useGetDashboardServicesQuery.mockReturnValue({currentData: {success: false, data: []}, refetch});
  let tree;
  await act(async () => {tree = create(<HomeScreen navigation={navigation} />);});
  expect(useGetDashboardServicesQuery).toHaveBeenLastCalledWith(undefined, {refetchOnMountOrArgChange: true, pollingInterval: 15000});
  await act(async () => listeners.blur());
  expect(useGetDashboardServicesQuery).toHaveBeenLastCalledWith(undefined, {refetchOnMountOrArgChange: true, pollingInterval: 0});
  await act(async () => listeners.focus());
  expect(refetch).toHaveBeenCalledTimes(1);
  expect(useGetDashboardServicesQuery).toHaveBeenLastCalledWith(undefined, {refetchOnMountOrArgChange: true, pollingInterval: 15000});
  await act(async () => tree.unmount());
  expect(unsubscribe).toHaveBeenCalledTimes(2);
});

test.each([
  [{status: 401}, 'HTTP 401'],
  [{status: 404}, 'HTTP 404'],
  [{status: 500}, 'HTTP 500'],
  [{status: 200}, 'HTTP 200 - Unexpected API response'],
  [{status: 'FETCH_ERROR'}, 'Network error (FETCH_ERROR)'],
  [{status: 'TIMEOUT_ERROR'}, 'Request timed out (TIMEOUT_ERROR)'],
  [{status: 'PARSING_ERROR', originalStatus: 502}, 'HTTP 502 - Invalid JSON response (PARSING_ERROR)'],
  [{status: 'CUSTOM_ERROR'}, 'Request error (CUSTOM_ERROR)'],
  [undefined, 'Request failed (status unavailable)'],
])('Home displays a safe GetdashboardService error status for %j', async (error, label) => {
  useGetHomeVehicleCategoriesQuery.mockReturnValue({data: {success: true, data: categories}});
  useGetDashboardServicesQuery.mockReturnValue({isError: true, error: error && {...error, data: {accessToken: 'private-token'}, error: 'private-error'}, refetch: jest.fn()});
  let tree;
  await act(async () => {tree = create(<HomeScreen navigation={{navigate: jest.fn()}} />);});
  expect(tree.root.findAllByType(Text).find(node => node.props.accessibilityLabel === 'Service API error status').props.children).toBe(label);
  expect(tree.root.findAllByType('Category').map(node => node.props.item)).toHaveLength(3);
  expect(tree.root.findAllByType(Text).some(node => String(node.props.children).includes('private-token') || String(node.props.children).includes('private-error'))).toBe(false);
  await act(async () => tree.unmount());
});

test('Home shows retry on category failure without replacing the service options or showing dummy vehicle data', async () => {
  const refetch = jest.fn();
  useGetHomeVehicleCategoriesQuery.mockReturnValue({isError: true, refetch});
  let tree;
  await act(async () => {tree = create(<HomeScreen navigation={{navigate: jest.fn()}} />);});
  expect(tree.root.findAllByType('Category').map(node => node.props.item).map(item => item.type)).toEqual(['services', 'services', 'services']);
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'Could not load vehicle categories.')).toBe(true);
  await act(async () => tree.root.findAllByType(TouchableOpacity).find(node => node.props.accessibilityLabel === 'Retry vehicle categories').props.onPress());
  expect(refetch).toHaveBeenCalledTimes(1);
  await act(async () => tree.unmount());
});
