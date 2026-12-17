/* eslint-env jest */
import React from 'react';
import {act, create} from 'react-test-renderer';
import {FlatList, Image, Text, TouchableOpacity} from 'react-native';
import CategoryCard from '../src/components/CategoryCard';
import {categoryData} from '../src/data/dummyData';
import PartsScreen from '../src/screens/PartsScreen';
import ServicesScreen from '../src/screens/ServicesScreen';
import ServiceDetailsScreen from '../src/screens/ServiceDetailsScreen';
import {serviceImages} from '../src/data/partsServiceImages';
import {useGetBusinessServicesByTypeInfiniteQuery} from '../src/redux/api';
jest.mock('../src/redux/api', () => ({useGetBusinessServicesByTypeInfiniteQuery: jest.fn()}));
jest.mock('@react-native-async-storage/async-storage', () => ({getItem: jest.fn(), setItem: jest.fn()}));
jest.mock('react-native-safe-area-context', () => ({useSafeAreaInsets: () => ({top: 24, bottom: 20})}));
jest.mock('react-native-vector-icons/Ionicons', () => 'Icon');
jest.mock('../src/components/SearchBar', () => 'SearchBar');
const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({useNavigation: () => ({navigate: mockNavigate})}));

const business = {BusinessProfileID: 3, BusinessName: 'Car Wash', OwnerName: 'Ashish', ServicesNAME: 'WASHING CENTER', Email: 'demo@example.com', Mobile: '1236547890', BusinessAddress: 'Bajrang Nagar', City: 'Nagpur', District: 'Nagpur', Pincode: '440027', IsActive: true, ApprovalStatus: 'Approved'};
const response = {pages: [{status: true, data: [business, {...business, BusinessProfileID: 4, BusinessName: 'Repair Center', ServicesNAME: 'REPAIR'}, {...business, BusinessProfileID: 5, IsActive: false}, {...business, BusinessProfileID: 6, ApprovalStatus: 'Pending'}]}]};

beforeEach(() => {
  useGetBusinessServicesByTypeInfiniteQuery.mockReturnValue({currentData: response, hasNextPage: false});
});

test.each([['2wheeler', 3000], ['4wheeler', 3001], ['other', 3002]])('vehicle category %s forwards the exact backend ID', async (type, VEHICLETYPEID) => {
  const item = {type, VEHICLETYPEID, title: type, subtitle: 'Backend category', image: 'https://example.com/category.png'};
  let tree;
  await act(async () => {tree = create(<CategoryCard item={item} />);});
  expect(tree.root.findByType(Image).props.source).toEqual({uri: item.image});
  await act(async () => tree.root.findByType(TouchableOpacity).props.onPress());
  expect(mockNavigate).toHaveBeenLastCalledWith('VehicleScreen', {vehicleType: type, VEHICLETYPEID});
  await act(async () => tree.unmount());
});

test.each(categoryData.filter(item => item.type === 'services').map((category, index) => ({...category, VEHICLETYPEID: 3000 + index})))('$title opens services and keeps View Details linked to the selected shop', async category => {
  jest.useFakeTimers();
  mockNavigate.mockClear();
  let tree;
  await act(async () => {tree = create(<CategoryCard item={category} />);});
  await act(async () => tree.root.findByType(TouchableOpacity).props.onPress());
  expect(mockNavigate).toHaveBeenCalledWith('Services', {serviceTitle: category.title, VEHICLETYPEID: category.VEHICLETYPEID});
  const route = {params: mockNavigate.mock.calls[0][1]};
  await act(async () => tree.update(<ServicesScreen navigation={{navigate: mockNavigate}} route={route} />));
  expect(useGetBusinessServicesByTypeInfiniteQuery).toHaveBeenLastCalledWith(category.VEHICLETYPEID, {skip: false});
  expect(tree.root.findAllByType(Text).some(node => node.props.children === category.title)).toBe(true);
  const list = tree.root.findAllByType(FlatList).find(node => node.props.numColumns === 2);
  expect(list.props.data).toHaveLength(2);
  const item = list.props.data[0];
  expect(item).toMatchObject({id: '3', businessProfileId: 3, name: 'Car Wash', ownerName: 'Ashish', phone: '1236547890', address: 'Bajrang Nagar, Nagpur, 440027', services: ['WASHING CENTER']});
  let card;
  await act(async () => {card = create(list.props.renderItem({item}));});
  await act(async () => card.root.findByType(TouchableOpacity).props.onPress());
  expect(mockNavigate).toHaveBeenLastCalledWith('ServiceDetails', {item});
  await act(async () => tree.update(<ServiceDetailsScreen navigation={{}} route={{params: {item}}} />));
  expect(tree.root.findAllByType(Image)).toHaveLength(0);
  const text = () => tree.root.findAllByType(Text).map(node => node.props.children);
  expect(text()).toContain('WASHING CENTER');
  expect(text()).not.toContain('4.7 (98 reviews)');
  expect(text()).not.toContain('Oil Change');
  const tab = tree.root.findAllByType(TouchableOpacity).find(node => node.findAllByType(Text).some(value => value.props.children === 'Contact'));
  await act(async () => tab.props.onPress());
  expect(text()).toContain('1236547890');
  expect(text()).toContain('demo@example.com');
  expect(text()).not.toContain('Website');
  await act(async () => {tree.unmount(); card.unmount();});
  jest.useRealTimers();
});

test('business services handle loading, retry, empty and load more without dummy businesses', async () => {
  const refetch = jest.fn();
  const fetchNextPage = jest.fn();
  const route = {params: {serviceTitle: 'Two Wheeler Services', VEHICLETYPEID: 2000}};
  const screen = () => <ServicesScreen navigation={{}} route={route} />;
  useGetBusinessServicesByTypeInfiniteQuery.mockReturnValue({isFetching: true, refetch});
  let tree;
  await act(async () => {tree = create(screen());});
  const list = () => tree.root.findAllByType(FlatList).find(node => node.props.numColumns === 2);
  expect(list().props.data).toHaveLength(0);
  expect(tree.root.findAllByProps({accessibilityLabel: 'Loading businesses'}).length).toBeGreaterThan(0);
  useGetBusinessServicesByTypeInfiniteQuery.mockReturnValue({isError: true, refetch});
  await act(async () => tree.update(screen()));
  await act(async () => tree.root.findAllByType(TouchableOpacity).find(node => node.props.accessibilityLabel === 'Retry businesses').props.onPress());
  expect(refetch).toHaveBeenCalledTimes(1);
  useGetBusinessServicesByTypeInfiniteQuery.mockReturnValue({currentData: {pages: [{status: true, data: []}]}});
  await act(async () => tree.update(screen()));
  expect(list().props.data).toHaveLength(0);
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'No services found')).toBe(true);
  useGetBusinessServicesByTypeInfiniteQuery.mockReturnValue({currentData: response, hasNextPage: true, fetchNextPage});
  await act(async () => tree.update(screen()));
  await act(async () => tree.root.findAllByType(TouchableOpacity).find(node => node.findAllByType(Text).some(value => value.props.children === 'Load more')).props.onPress());
  expect(fetchNextPage).toHaveBeenCalledTimes(1);
  useGetBusinessServicesByTypeInfiniteQuery.mockReturnValue({currentData: {pages: [...response.pages, {status: true, data: [business, {...business, BusinessProfileID: 7, BusinessName: 'New shop'}]}]}, hasNextPage: false});
  await act(async () => tree.update(screen()));
  expect(list().props.data.map(item => item.id)).toEqual(['3', '4', '7']);
  await act(async () => tree.unmount());
});

test.each([serviceImages.s2, 'https://example.com/workshop.jpg'])('service details keep the selected workshop image throughout its gallery', async image => {
  let tree;
  await act(async () => {tree = create(<ServiceDetailsScreen navigation={{}} route={{params: {item: {name: 'Sample Garage', image}}}} />);});
  const source = typeof image === 'string' ? {uri: image} : image;
  expect(tree.root.findAllByType(Image).map(node => node.props.source)).toEqual([source, source]);
  const contactTab = tree.root.findAllByType(TouchableOpacity).find(node => node.findAllByType(Text).some(text => text.props.children === 'Contact'));
  await act(async () => contactTab.props.onPress());
  expect(tree.root.findAllByType(Image).map(node => node.props.source)).toEqual([source]);
  const imagesTab = tree.root.findAllByType(TouchableOpacity).find(node => node.findAllByType(Text).some(text => text.props.children === 'Images'));
  await act(async () => imagesTab.props.onPress());
  expect(tree.root.findAllByType(Image).map(node => node.props.source)).toEqual([source, source]);
  expect(tree.root.findByProps({accessibilityLabel: 'Sample Garage photo 1'})).toBeTruthy();
  await act(async () => tree.unmount());
});

test.each(['2wheeler-parts', '4wheeler-parts', 'services'])('%s retains the two-column list and supports search and clearing', async type => {
  jest.useFakeTimers();
  let tree;
  await act(async () => {tree = create(type === 'services' ? <ServicesScreen navigation={{}} route={{params: {VEHICLETYPEID: 2000}}} /> : <PartsScreen navigation={{}} route={{params: {partType: type}}} />);});
  const list = () => tree.root.findAllByType(FlatList).find(node => node.props.numColumns === 2);
  const count = list().props.data.length;
  expect(count).toBeGreaterThan(0);
  const images = list().props.data.map(item => JSON.stringify(item.image));
  if (type !== 'services') {expect(new Set(images).size).toBe(count);}
  list().props.data.forEach(item => {
    const card = list().props.renderItem({item});
    const image = React.Children.toArray(card.props.children).find(child => child.type === Image);
    if (type === 'services') {expect(image).toBeUndefined();} else {expect(image.props.source).toEqual(item.image);}
  });
  const banner = tree.root.findAllByType(FlatList).find(node => node.props.horizontal);
  if (type !== 'services') {expect(new Set(banner.props.data.map(item => JSON.stringify(item.image))).size).toBe(banner.props.data.length);}
  const bannerItem = banner.props.data[0];
  const bannerImage = React.Children.toArray(banner.props.renderItem({item: bannerItem}).props.children).find(child => child.type === Image);
  if (type === 'services') {expect(bannerImage).toBeUndefined();} else {expect(bannerImage.props.source).toEqual(bannerItem.image);}
  await act(async () => tree.root.findByType('SearchBar').props.onChangeText('no-match-vehicle-xyz'));
  expect(list().props.data).toHaveLength(0);
  expect(list().props.ListEmptyComponent).toBeTruthy();
  await act(async () => tree.root.findByType('SearchBar').props.onChangeText(''));
  expect(list().props.data).toHaveLength(count);
  await act(async () => tree.unmount());
  jest.useRealTimers();
});
