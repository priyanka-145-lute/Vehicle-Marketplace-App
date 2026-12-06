/* eslint-env jest */
import React from 'react';
import {act, create} from 'react-test-renderer';
import {Modal, Text, TextInput, TouchableOpacity} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import MessageScreen from '../src/screens/MessageScreen';
import {useGetVehicleDetailsQuery} from '../src/redux/api';

jest.mock('../src/redux/api', () => ({useGetVehicleDetailsQuery: jest.fn(() => ({}))}));
jest.mock('@react-native-async-storage/async-storage', () => ({getItem: jest.fn().mockResolvedValue(null), setItem: jest.fn().mockResolvedValue(undefined)}));
jest.mock('react-native-safe-area-context', () => ({SafeAreaView: require('react-native').View}));
jest.mock('../src/components/NetworkVehicleImage', () => 'VehicleImage');
const findButton = (tree, label) => tree.root.findAllByType(TouchableOpacity).find(node => node.props.accessibilityLabel === label || node.findAllByType(Text).some(text => text.props.children === label));
const press = async (tree, label) => {await act(async () => findButton(tree, label).props.onPress());};
const fill = async (tree, label, value) => {await act(async () => tree.root.findAllByType(TextInput).find(node => node.props.accessibilityLabel === label).props.onChangeText(value));};

test('creates a conversation, saves unsent drafts, searches and restores them', async () => {
  let tree;
  await act(async () => {tree = create(<MessageScreen />);});
  await press(tree, 'New conversation');
  await press(tree, 'Create Draft Conversation');
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  await fill(tree, 'Contact name', 'Asha');
  await fill(tree, 'Vehicle', 'Honda City');
  await press(tree, 'Create Draft Conversation');
  expect(findButton(tree, 'Save Draft').props.disabled).toBe(true);
  await fill(tree, 'Message draft', 'Is this vehicle available?');
  await press(tree, 'Save Draft');
  const saved = AsyncStorage.setItem.mock.calls.at(-1)[1];
  expect(JSON.parse(saved)[0].drafts[0].text).toBe('Is this vehicle available?');
  await press(tree, 'Back to messages');
  await fill(tree, 'Search conversations', 'missing');
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'No conversations found')).toBe(true);
  await act(async () => tree.unmount());
  AsyncStorage.getItem.mockResolvedValue(saved);
  await act(async () => {tree = create(<MessageScreen />);});
  await press(tree, 'Asha');
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'Is this vehicle available?')).toBe(true);
  await act(async () => tree.unmount());
});

test.each([['2wheeler', 'TwoWheelerDetail'], ['4wheeler', 'FourWheelerDetail']])('%s enquiry opens its chat, preserves drafts and links back to the vehicle', async (vehicleType, detailScreen) => {
  let stored = null;
  AsyncStorage.getItem.mockImplementation(async () => stored);
  AsyncStorage.setItem.mockImplementation(async (key, value) => {stored = value;});
  const navigate = jest.fn();
  const enquiry = {listingId: '44', vehicleType, name: 'Test Seller', vehicle: 'Selected Vehicle', summary: 'Selected Vehicle\n₹ 5,10,000 • 2024 • Petrol', image: 'https://example.com/vehicle.jpg'};
  const render = enquiryId => <MessageScreen route={{params: {enquiryId, enquiry}}} navigation={{navigate}} />;
  let tree;
  await act(async () => {tree = create(render('first'));});
  expect(tree.root.findAllByType(Modal).some(node => node.props.visible)).toBe(true);
  expect(tree.root.findAllByType(Text).some(node => node.props.children === enquiry.summary && node.props.numberOfLines === 2)).toBe(true);
  expect(tree.root.findByType('VehicleImage').props.uri).toBe(enquiry.image);
  await fill(tree, 'Message draft', 'Can I view this vehicle?');
  await press(tree, 'Save Draft');
  await press(tree, 'Vehicle details');
  expect(navigate).toHaveBeenCalledWith(detailScreen, {listingId: '44', vehicleType});
  await act(async () => tree.update(render('second')));
  expect(JSON.parse(stored)).toHaveLength(1);
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'Can I view this vehicle?')).toBe(true);
  const conversationId = JSON.parse(stored)[0].id;
  await press(tree, 'Back to messages');
  await act(async () => tree.update(render('third')));
  expect(tree.root.findAllByType(Modal).some(node => node.props.visible)).toBe(true);
  expect(JSON.parse(stored)).toHaveLength(1);
  expect(JSON.parse(stored)[0].id).toBe(conversationId);
  expect(JSON.parse(stored)[0].drafts).toHaveLength(1);
  await act(async () => tree.unmount());
  await act(async () => {tree = create(<MessageScreen navigation={{navigate}} />);});
  await press(tree, 'Test Seller');
  expect(tree.root.findByType('VehicleImage').props.uri).toBe(enquiry.image);
  await press(tree, 'Vehicle details');
  expect(navigate).toHaveBeenLastCalledWith(detailScreen, {listingId: '44', vehicleType});
  await act(async () => tree.unmount());
});

test('an older chat loads its vehicle photo directly from the listing details', async () => {
  const stored = [{id: 'old-chat', name: 'Old Seller', vehicle: 'Old Vehicle', drafts: [], vehicleDetails: {listingId: '55', vehicleType: '4wheeler', summary: 'Old Vehicle\n₹ 4,50,000'}}];
  AsyncStorage.getItem.mockResolvedValue(JSON.stringify(stored));
  useGetVehicleDetailsQuery.mockImplementation((id, {skip}) => !skip && id === '55' ? {currentData: {image: 'https://example.com/old-vehicle.jpg'}} : {});
  let tree;
  await act(async () => {tree = create(<MessageScreen />);});
  await press(tree, 'Old Seller');
  expect(useGetVehicleDetailsQuery).toHaveBeenLastCalledWith('55', {skip: false});
  expect(tree.root.findByType('VehicleImage').props.uri).toBe('https://example.com/old-vehicle.jpg');
  await act(async () => tree.unmount());
});
