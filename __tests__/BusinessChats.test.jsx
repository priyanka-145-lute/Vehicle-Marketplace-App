/* eslint-env jest */
import React from 'react';
import {act, create} from 'react-test-renderer';
import {Modal, Text, TextInput, TouchableOpacity} from 'react-native';
import {BusinessChatsScreen, BusinessChatActivityScreen, BusinessConversationScreen} from '../src/screens/BusinessChatsScreen';
import BottomTabs from '../src/navigation/BottomTabs';
import {useGetSelfVehicleListingsInfiniteQuery} from '../src/redux/api';

jest.mock('../src/redux/api', () => ({useGetSelfVehicleListingsInfiniteQuery: jest.fn()}));
jest.mock('react-native-safe-area-context', () => ({SafeAreaView: require('react-native').View}));
jest.mock('react-native-vector-icons/Ionicons', () => 'Icon');
jest.mock('react-native-vector-icons/Octicons', () => 'Icon');
jest.mock('../src/components/NetworkVehicleImage', () => 'VehicleImage');
jest.mock('../src/context/ThemeContext', () => ({useTheme: () => ({isDark: false})}));
jest.mock('../src/screens/HomeScreen', () => 'HomeScreen');
jest.mock('../src/screens/WishlistScreen', () => 'WishlistScreen');
jest.mock('../src/screens/MySalesScreen', () => 'MySalesScreen');
jest.mock('../src/screens/MessageScreen', () => 'MessageScreen');
jest.mock('../src/screens/AccountScreens', () => 'AccountNavigator');
jest.mock('@react-navigation/bottom-tabs', () => ({createBottomTabNavigator: () => ({Navigator: 'TabNavigator', Screen: 'TabScreen'})}));

const button = (tree, label) => tree.root.findAllByType(TouchableOpacity).find(node => node.props.accessibilityLabel === label);
const press = async (tree, label) => {await act(async () => button(tree, label).props.onPress());};
const hasText = (tree, text) => tree.root.findAllByType(Text).some(node => node.props.children === text);
const render = async element => {
  let tree;
  await act(async () => {tree = create(element);});
  return tree;
};
const navigation = {navigate: jest.fn(), goBack: jest.fn()};
beforeEach(() => jest.clearAllMocks());

test('Messages tab offers My Messages and Business Chat', async () => {
  const tree = await render(<BottomTabs />);
  const visible = () => tree.root.findByType(Modal).props.visible;
  const rootNavigate = jest.fn();
  const tabNavigation = {navigate: jest.fn(), getParent: () => ({navigate: rootNavigate})};
  const tapTab = async () => {
    const event = {preventDefault: jest.fn()};
    const tab = tree.root.findAllByType('TabScreen').find(node => node.props.name === 'Messages');
    await act(async () => tab.props.listeners({navigation: tabNavigation}).tabPress(event));
    expect(event.preventDefault).toHaveBeenCalled();
  };
  expect(visible()).toBe(false);
  await tapTab();
  expect(visible()).toBe(true);
  await press(tree, 'My Messages');
  expect(tabNavigation.navigate).toHaveBeenCalledWith('Messages');
  expect(visible()).toBe(false);
  await tapTab();
  await press(tree, 'Business Chat');
  expect(rootNavigate).toHaveBeenCalledWith('BusinessChats');
  expect(visible()).toBe(false);
  await act(async () => tree.unmount());
});

test('lists own vehicles once and opens their activity', async () => {
  const car = {id: 'listing-1', title: 'My Car', image: 'https://example.com/car.jpg'};
  useGetSelfVehicleListingsInfiniteQuery.mockReturnValue({currentData: {pages: [{vehicles: [car]}, {vehicles: [car]}]}});
  const tree = await render(<BusinessChatsScreen navigation={navigation} />);
  expect(tree.root.findAllByType('VehicleImage')).toHaveLength(1);
  expect(hasText(tree, 'Demo Two Wheeler')).toBe(false);
  await press(tree, 'Enquire: My Car');
  expect(navigation.navigate).toHaveBeenCalledWith('BusinessChatActivity', {name: 'My Car', kind: 'Enquire'});
  await act(async () => tree.unmount());
});

test('shows demo listings only after an empty result, and a retry on failure', async () => {
  useGetSelfVehicleListingsInfiniteQuery.mockReturnValue({currentData: {pages: [{vehicles: []}]}});
  let tree = await render(<BusinessChatsScreen navigation={navigation} />);
  expect(hasText(tree, 'Demo Two Wheeler')).toBe(true);
  await act(async () => tree.unmount());
  const refetch = jest.fn();
  useGetSelfVehicleListingsInfiniteQuery.mockReturnValue({isError: true, refetch});
  tree = await render(<BusinessChatsScreen navigation={navigation} />);
  expect(hasText(tree, 'Demo Two Wheeler')).toBe(false);
  await press(tree, 'Retry listings');
  expect(refetch).toHaveBeenCalled();
  await act(async () => tree.unmount());
});

test('enquiries open a chat, wishlist entries do not', async () => {
  let tree = await render(<BusinessChatActivityScreen navigation={navigation} route={{params: {name: 'My Car', kind: 'Enquire'}}} />);
  await press(tree, 'Chat with Sample Customer A');
  expect(navigation.navigate).toHaveBeenCalledWith('BusinessConversation', {name: 'Sample Customer A', message: 'Hi, is this vehicle still available?'});
  await act(async () => tree.unmount());
  tree = await render(<BusinessChatActivityScreen navigation={navigation} route={{params: {name: 'My Car', kind: 'Wishlist'}}} />);
  expect(hasText(tree, 'Sample Customer C')).toBe(true);
  expect(button(tree, 'Chat with Sample Customer C')).toBeUndefined();
  await act(async () => tree.unmount());
});

test('conversation adds trimmed messages and ignores blank ones', async () => {
  const tree = await render(<BusinessConversationScreen navigation={navigation} route={{params: {name: 'Asha', message: 'Hello'}}} />);
  const type = value => act(async () => tree.root.findByType(TextInput).props.onChangeText(value));
  const count = tree.root.findAllByType(Text).length;
  await type('   ');
  await press(tree, 'Send message');
  expect(tree.root.findAllByType(Text)).toHaveLength(count);
  await type('  Yes, available  ');
  await press(tree, 'Send message');
  expect(hasText(tree, 'Hello')).toBe(true);
  expect(hasText(tree, 'Yes, available')).toBe(true);
  expect(tree.root.findByType(TextInput).props.value).toBe('');
  await act(async () => tree.unmount());
});
