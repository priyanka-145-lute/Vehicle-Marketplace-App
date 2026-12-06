/* eslint-env jest */
import React from 'react';
import {act, create} from 'react-test-renderer';
import {FlatList, Linking, Text, TouchableOpacity} from 'react-native';
import TwoWheelerDetailScreen from '../src/screens/TwoWheelerDetailScreen';
import {mapVehicleDetails} from '../src/data/latestVehicles';
import {useGetVehicleDetailsQuery} from '../src/redux/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
jest.mock('../src/redux/api', () => ({useGetVehicleDetailsQuery: jest.fn()}));
jest.mock('@react-native-async-storage/async-storage', () => ({getItem: jest.fn(), setItem: jest.fn()}));
jest.mock('react-native-vector-icons/Ionicons', () => 'Icon');
jest.mock('react-native-safe-area-context', () => ({SafeAreaView: require('react-native').View}));
jest.mock('../src/components/NetworkVehicleImage', () => 'VehicleImage');

const payload = {
  listingId: 11, listingTitle: 'Backend vehicle', vehicleTypeName: 'Four-Wheeler', price: 510000,
  manufacturingYear: 2015, registrationYear: 2017, kilometersDriven: 65000, engine: '750.00', seatingCapacity: '5',
  fuelTypeName: 'Petrol', transmissionName: 'Manual', categoryName: 'SUV', description: 'Backend description',
  images: [{imagePath: '/Images/primary.jpeg', isPrimary: true}, {imagePath: '/Images/second.jpeg', isPrimary: false}],
  dealer: {dealerName: 'Backend Dealer', mobileNo: '9000000001', profileImage: '/Images/vendor/photo.jpeg', isVerified: true, address: 'Workshop Road', cityName: 'Nagpur'},
  features: [], similarVehicles: [],
};
const render = item => <TwoWheelerDetailScreen navigation={{goBack: jest.fn(), push: jest.fn()}} route={{params: {item}}} />;

test('enquiry changes to Chat Again after returning to a vehicle with an existing chat', async () => {
  AsyncStorage.getItem.mockResolvedValue(null);
  useGetVehicleDetailsQuery.mockReturnValue({currentData: mapVehicleDetails(payload)});
  let onFocus;
  const navigation = {navigate: jest.fn(), addListener: jest.fn((event, callback) => {onFocus = callback; return jest.fn();})};
  let tree;
  await act(async () => {tree = create(<TwoWheelerDetailScreen navigation={navigation} route={{params: {listingId: 11}}} />);});
  const button = label => tree.root.findAllByType(TouchableOpacity).find(node => node.props.accessibilityLabel === label);
  expect(button('Enquire Now')).toBeDefined();
  AsyncStorage.getItem.mockResolvedValue(JSON.stringify([{vehicleDetails: {listingId: '11', vehicleType: '4wheeler'}}]));
  await act(async () => onFocus());
  expect(button('Chat Again')).toBeDefined();
  await act(async () => button('Chat Again').props.onPress());
  expect(navigation.navigate.mock.calls[0][1].params.enquiry.listingId).toBe('11');
  await act(async () => tree.update(<TwoWheelerDetailScreen navigation={navigation} route={{params: {listingId: 12}}} />));
  expect(button('Enquire Now')).toBeDefined();
  await act(async () => tree.unmount());
  AsyncStorage.getItem.mockResolvedValue(null);
});

test.each(['Two-Wheeler', 'Four-Wheeler'])('%s opens Messages with a two-line vehicle summary', async vehicleTypeName => {
  const details = mapVehicleDetails({...payload, vehicleTypeName});
  useGetVehicleDetailsQuery.mockReturnValue({currentData: details});
  const navigate = jest.fn();
  let tree;
  await act(async () => {tree = create(<TwoWheelerDetailScreen navigation={{navigate, goBack: jest.fn()}} route={{params: {listingId: 11}}} />);});
  const buttons = tree.root.findAllByType(TouchableOpacity);
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'Want to know more?')).toBe(false);
  await act(async () => buttons.find(node => node.props.accessibilityLabel === 'Enquire Now').props.onPress());
  expect(navigate).toHaveBeenCalledWith('BottomTabs', {
    screen: 'Messages',
    params: {
      enquiryId: expect.any(String),
      enquiry: expect.objectContaining({listingId: '11', vehicleType: details.vehicleType, name: 'Backend Dealer', vehicle: 'Backend vehicle', image: details.image || details.gallery[0]}),
    },
  });
  const summary = navigate.mock.calls[0][1].params.enquiry.summary;
  expect(summary.split('\n')).toHaveLength(2);
  expect(summary).toContain('5,10,000');
  expect(summary).toContain('2017');
  await act(async () => tree.unmount());
});
test.each(['Two-Wheeler', 'Four-Wheeler', 'Commercial Vehicle'])('%s uses fetched details, gallery and dealer rather than card or demo information', async vehicleTypeName => {
  const details = mapVehicleDetails({...payload, vehicleTypeName});
  useGetVehicleDetailsQuery.mockReturnValue({currentData: details});
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue();
  let tree;
  await act(async () => {tree = create(render({listingId: 11, title: 'Old card title'}));});
  expect(useGetVehicleDetailsQuery).toHaveBeenLastCalledWith(11, {skip: false});
  expect(tree.root.findByType(FlatList).props.data).toEqual(details.gallery);
  const texts = tree.root.findAllByType(Text).map(node => node.props.children);
  expect(texts).toContain('Backend vehicle');
  expect(texts).toContain('Backend Dealer');
  expect(texts).toContain('Verified dealer');
  expect(texts).toContain('2017');
  expect(texts).not.toContain('Old card title');
  const button = label => tree.root.findAllByType(TouchableOpacity).find(node => node.findAllByType(Text).some(text => text.props.children === label));
  await act(async () => button('Call Seller').props.onPress());
  expect(open).toHaveBeenLastCalledWith('tel:9000000001');
  await act(async () => button('WhatsApp').props.onPress());
  expect(open).toHaveBeenLastCalledWith('https://wa.me/919000000001');
  expect(tree.root.findAllByType('VehicleImage').some(node => node.props.uri === details.dealerImage)).toBe(true);
  await act(async () => tree.unmount());
  open.mockRestore();
});

test('loading and retry keep old or stale listing details off screen', async () => {
  const retry = jest.fn();
  useGetVehicleDetailsQuery.mockReturnValue({isFetching: true});
  let tree;
  await act(async () => {tree = create(render({listingId: 11, title: 'Old card title'}));});
  expect(tree.root.findAllByProps({accessibilityLabel: 'Loading vehicle details'}).length).toBeGreaterThan(0);
  expect(tree.root.findAllByType(FlatList)).toHaveLength(0);
  useGetVehicleDetailsQuery.mockReturnValue({isError: true, refetch: retry});
  await act(async () => tree.update(render({listingId: 11})));
  const button = tree.root.findAllByType(TouchableOpacity).find(node => node.props.onPress === retry);
  await act(async () => button.props.onPress());
  expect(retry).toHaveBeenCalledTimes(1);
  useGetVehicleDetailsQuery.mockReturnValue({currentData: mapVehicleDetails(payload)});
  await act(async () => tree.update(render({listingId: 11})));
  useGetVehicleDetailsQuery.mockReturnValue({isFetching: true});
  await act(async () => tree.update(render({listingId: 12})));
  expect(tree.root.findAllByType(FlatList)).toHaveLength(0);
  await act(async () => tree.unmount());
});

test('old saved demo cards without ListingId never display demo details or a fallback seller', async () => {
  useGetVehicleDetailsQuery.mockReturnValue({});
  let tree;
  await act(async () => {tree = create(render({id: '1', title: 'Dummy car', sellerName: 'Sample seller', isDemo: true}));});
  expect(useGetVehicleDetailsQuery).toHaveBeenLastCalledWith(undefined, {skip: true});
  const texts = tree.root.findAllByType(Text).map(node => node.props.children);
  expect(texts).toContain('Vehicle details unavailable.');
  expect(texts).not.toContain('Dummy car');
  expect(texts).not.toContain('Sample seller');
  expect(tree.root.findAllByType(FlatList)).toHaveLength(0);
  await act(async () => tree.unmount());
});

test('empty API galleries, features, similar vehicles and dealer contacts stay empty', async () => {
  const details = mapVehicleDetails({...payload, images: [], features: [], similarVehicles: [], dealer: {}});
  useGetVehicleDetailsQuery.mockReturnValue({currentData: details});
  let tree;
  await act(async () => {tree = create(render({listingId: 11}));});
  expect(tree.root.findByType(FlatList).props.data).toEqual([]);
  expect(tree.root.findAllByType('VehicleImage')).toHaveLength(0);
  const contactButtons = tree.root.findAllByType(TouchableOpacity).filter(node => node.findAllByType(Text).some(text => ['Call Seller', 'WhatsApp'].includes(text.props.children)));
  expect(contactButtons).toHaveLength(2);
  contactButtons.forEach(button => expect(button.props.disabled).toBe(true));
  await act(async () => tree.unmount());
});
