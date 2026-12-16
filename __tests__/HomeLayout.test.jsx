/* eslint-env jest */
import React from 'react';
import {act, create} from 'react-test-renderer';
import {FlatList, ScrollView, Text, TouchableOpacity} from 'react-native';
import HomeScreen from '../src/screens/HomeScreen';
import {useGetHomeVehicleCategoriesQuery} from '../src/redux/api';
jest.mock('../src/redux/api', () => ({useGetHomeVehicleCategoriesQuery: jest.fn()}));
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
  expect(card.props.compact).toBeUndefined();
  expect(card.props.cardHeight).toBeUndefined();
  expect(tree.root.findByType('Banner').props.height).toBeUndefined();
  await act(async () => tree.root.findByType('SearchBar').props.onChangeText('motorcycles'));
  expect(tree.root.findByType(FlatList).props.data.map(item => item.VEHICLETYPEID)).toEqual([2000]);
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
