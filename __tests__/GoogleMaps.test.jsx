/* eslint-env jest */
import React from 'react';
import {act, create} from 'react-test-renderer';
import {WebView} from 'react-native-webview';
import GoogleMapBox from '../src/components/GoogleMapBox';
import {getMapQuery} from '../src/data/googleMaps';

jest.mock('react-native-vector-icons/Ionicons', () => 'Icon');
jest.mock('@react-native-async-storage/async-storage', () => ({getItem: jest.fn(async () => null), setItem: jest.fn()}));

test.each([
  ['https://www.google.com/maps/place/Garage/@21.1,79.1,17z/data=!3m1!4b1!8m2!3d21.1466!4d79.0888', '21.1466,79.0888'],
  ['https://maps.google.com/?q=Royal+Garage,+Nagpur&ftid=0x1', 'Royal Garage, Nagpur'],
  ['https://www.google.co.in/maps/place/Royal+Garage/data=!4m2', 'Royal Garage'],
  ['https://www.google.com/maps/@21.1,79.1,17z', '21.1,79.1'],
  ['https://maps.app.goo.gl/abc', ''],
  ['https://example.com/?q=Nagpur', ''],
])('reads the location from %s', (link, expected) => expect(getMapQuery(link)).toBe(expected));

test('short links are resolved, and the address is used when that fails', async () => {
  const originalFetch = global.fetch;
  try {
    global.fetch = jest.fn(async () => ({url: 'https://www.google.com/maps?q=21.1466,79.0888'}));
    let tree;
    await act(async () => {tree = create(<GoogleMapBox mapLink="https://maps.app.goo.gl/one" address="Main Road" />);});
    expect(tree.root.findByType(WebView).props.source.html).toContain('q=21.1466%2C79.0888');
    global.fetch = jest.fn(async () => {throw new Error('offline');});
    await act(async () => tree.update(<GoogleMapBox mapLink="https://maps.app.goo.gl/two" address="Main Road" />));
    expect(tree.root.findByType(WebView).props.source.html).toContain('q=Main%20Road');
    await act(async () => tree.unmount());
  } finally {global.fetch = originalFetch;}
});
