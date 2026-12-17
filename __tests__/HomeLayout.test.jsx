/* eslint-env jest */
import React from 'react';
import {act, create} from 'react-test-renderer';
import {FlatList, ScrollView, Text, TouchableOpacity} from 'react-native';
import HomeScreen from '../src/screens/HomeScreen';
import {useGetHomeVehicleCategoriesQuery, useGetServiceVehicleTypesQuery} from '../src/redux/api';
import {categoryData} from '../src/data/dummyData';
jest.mock('../src/redux/api', () => ({useGetHomeVehicleCategoriesQuery: jest.fn(), useGetServiceVehicleTypesQuery: jest.fn()}));
jest.mock('@react-native-async-storage/async-storage', () => ({getItem: jest.fn(), setItem: jest.fn()}));
jest.mock('react-native-safe-area-context', () => ({SafeAreaView: require('react-native').View}));
jest.mock('../src/screens/AccountScreens', () => ({AccountLogoutContext: require('react').createContext(null)}));
jest.mock('../src/components/Header', () => 'Header');
jest.mock('../src/components/SearchBar', () => 'SearchBar');
jest.mock('../src/components/BannerSlider', () => 'Banner');
jest.mock('../src/components/CategoryCard', () => 'Category');

const categories = [
  {VEHICLETYPEID: 2000, VEHICLETYPECODE: 'VT2002', VEHICLETYPENAME: 'Two-Wheeler', DESCRIPTION: 'Motorcycles and scooters', ICONPATH: 'https://example.com/bike.jpeg'},
  {VEHICLETYPEID: 2001, VEHICLETYPECODE: 'VT2001', VEHICLETYPENAME: 'Four-Wheeler', DESCRIPTION: 'Cars and SUVs', ICONPATH: 'https://example.com/car.png'},
  {VEHICLETYPEID: 2002, VEHICLETYPECODE: 'VT2002', VEHICLETYPENAME: 'Commercial Vehicle', DESCRIPTION: 'Goods and passengers', ICONPATH: 'https://example.com/commercial.png'},
];

const serviceTypes = [
  {VEHICLETYPEID: 2000, VEHICLETYPENAME: 'Two-Wheeler', VEHICLETYPEICONPATH: 'https://autoadmin.menucardhub.com/Images/vehicleImage/Two-Wheeler_2wheeler_25_11_2026_06_27_54.jpeg', DESCRIPTION: 'A vehicle with two wheels, such as a motorcycle or scooter.'},
  {VEHICLETYPEID: 2001, VEHICLETYPENAME: 'Four-Wheeler', VEHICLETYPEICONPATH: 'https://autoadmin.menucardhub.com/Images/vehicleImage/Four-Wheeler_4wheeler_25_11_2026_06_28_07.png', DESCRIPTION: 'A vehicle with four wheels, such as a car, SUV, or jeep.'},
  {VEHICLETYPEID: 2002, VEHICLETYPENAME: 'Commercial Vehicle', VEHICLETYPEICONPATH: 'https://autoadmin.menucardhub.com/Images/vehicleImage/Commercial_Vehicle_com_vehicle_25_11_2026_06_28_20.png', DESCRIPTION: 'A vehicle used for business purposes, such as transporting goods or passengers.'},
];

beforeEach(() => {
  useGetServiceVehicleTypesQuery.mockReturnValue({currentData: {success: true, data: serviceTypes}});
});

test('Home uses the original scrollable category layout', async () => {
  useGetHomeVehicleCategoriesQuery.mockReturnValue({data: {success: true, data: categories}});
  let tree;
  await act(async () => {tree = create(<HomeScreen navigation={{navigate: jest.fn()}} />);});
  expect(tree.root.findByType(ScrollView).props.onLayout).toBeUndefined();
  const list = tree.root.findByType(FlatList);
  expect(list.props.data).toHaveLength(6);
  expect(list.props.data.some(item => item.type === 'other')).toBe(true);
  expect(list.props.data.some(item => item.type === 'services')).toBe(true);
  const card = list.props.renderItem({item: list.props.data[0]});
  expect(list.props.data.map(item => item.title)).toEqual(['Two-Wheeler', 'Four-Wheeler', 'Commercial Vehicle', 'Two Wheeler Services', 'Four Wheeler Services', 'Commercial Vehicle Services']);
  expect(list.props.data.slice(0, 3)).toEqual(categories.map((item, index) => ({...item, id: `vehicle-category-${item.VEHICLETYPEID}`, title: item.VEHICLETYPENAME, subtitle: item.DESCRIPTION, image: item.ICONPATH, type: ['2wheeler', '4wheeler', 'other'][index]})));
  expect(list.props.data.slice(3)).toEqual(serviceTypes.map((item, index) => ({
    ...categoryData.filter(category => category.type === 'services')[index],
    id: `service-category-${item.VEHICLETYPEID}`,
    VEHICLETYPEID: item.VEHICLETYPEID,
    subtitle: item.DESCRIPTION,
    image: item.VEHICLETYPEICONPATH,
  })));
  expect(card.props.compact).toBeUndefined();
  expect(card.props.cardHeight).toBeUndefined();
  expect(tree.root.findByType('Banner').props.height).toBeUndefined();
  await act(async () => tree.root.findByType('SearchBar').props.onChangeText('motorcycles'));
  expect(tree.root.findByType(FlatList).props.data.map(item => item.VEHICLETYPEID)).toEqual([2000]);
  await act(async () => tree.unmount());
});

test('Home service categories have independent loading, retry and empty states', async () => {
  const refetch = jest.fn();
  useGetHomeVehicleCategoriesQuery.mockReturnValue({data: {success: true, data: categories}});
  useGetServiceVehicleTypesQuery.mockReturnValue({isLoading: true, refetch});
  let tree;
  await act(async () => {tree = create(<HomeScreen navigation={{navigate: jest.fn()}} />);});
  const cards = () => tree.root.findByType(FlatList).props.data;
  expect(cards()).toHaveLength(3);
  expect(tree.root.findAllByProps({accessibilityLabel: 'Loading service categories'}).length).toBeGreaterThan(0);
  useGetServiceVehicleTypesQuery.mockReturnValue({isError: true, refetch});
  await act(async () => tree.update(<HomeScreen navigation={{navigate: jest.fn()}} />));
  await act(async () => tree.root.findAllByType(TouchableOpacity).find(node => node.props.accessibilityLabel === 'Retry service categories').props.onPress());
  expect(refetch).toHaveBeenCalledTimes(1);
  expect(cards()).toHaveLength(3);
  useGetServiceVehicleTypesQuery.mockReturnValue({currentData: {success: true, data: []}});
  await act(async () => tree.update(<HomeScreen navigation={{navigate: jest.fn()}} />));
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'No service categories found.')).toBe(true);
  useGetServiceVehicleTypesQuery.mockReturnValue({currentData: {success: true, data: [{...serviceTypes[1], VEHICLETYPEID: 3001}]}});
  await act(async () => tree.update(<HomeScreen navigation={{navigate: jest.fn()}} />));
  expect(cards().slice(3)).toEqual([expect.objectContaining({title: 'Four Wheeler Services', VEHICLETYPEID: 3001, subtitle: serviceTypes[1].DESCRIPTION, image: serviceTypes[1].VEHICLETYPEICONPATH})]);
  useGetServiceVehicleTypesQuery.mockReturnValue({currentData: {success: true, data: [{...serviceTypes[1], VEHICLETYPEICONPATH: ''}]}});
  await act(async () => tree.update(<HomeScreen navigation={{navigate: jest.fn()}} />));
  expect(cards()[3].image).toEqual(categoryData.find(item => item.title === 'Four Wheeler Services').image);
  await act(async () => tree.unmount());
});

test('Home shows retry on category failure without replacing the service options or showing dummy vehicle data', async () => {
  const refetch = jest.fn();
  useGetHomeVehicleCategoriesQuery.mockReturnValue({isError: true, refetch});
  let tree;
  await act(async () => {tree = create(<HomeScreen navigation={{navigate: jest.fn()}} />);});
  expect(tree.root.findByType(FlatList).props.data.map(item => item.type)).toEqual(['services', 'services', 'services']);
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'Could not load vehicle categories.')).toBe(true);
  await act(async () => tree.root.findAllByType(TouchableOpacity).find(node => node.props.accessibilityLabel === 'Retry vehicle categories').props.onPress());
  expect(refetch).toHaveBeenCalledTimes(1);
  await act(async () => tree.unmount());
});
