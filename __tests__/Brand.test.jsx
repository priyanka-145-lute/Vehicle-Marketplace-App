/* eslint-env jest */
import React from 'react';
import {act, create} from 'react-test-renderer';
import {Text, TouchableOpacity} from 'react-native';
import BrandDropdown from '../src/components/BrandDropdown';
import ModelDropdown from '../src/components/ModelDropdown';
import TwoWheelerFilterDrawer, {TWO_WHEELER_FILTER_DEFAULTS} from '../src/components/TwoWheelerFilterDrawer';
import FourWheelerFilterDrawer, {FOUR_WHEELER_FILTER_DEFAULTS} from '../src/components/FourWheelerFilterDrawer';
import {useGetBrandsByVehicleTypeQuery, useGetModelsByBrandQuery} from '../src/redux/api';

jest.mock('@react-native-async-storage/async-storage', () => ({getItem: jest.fn()}));
jest.mock('react-native-vector-icons/Ionicons', () => 'Icon');
jest.mock('../src/redux/api', () => ({
  useGetModelsByBrandQuery: jest.fn(() => ({currentData: {success: true, data: []}})), useGetBrandsByVehicleTypeQuery: jest.fn(),
  useGetVehicleTypesQuery: jest.fn(() => ({currentData: {success: true, data: [{VEHICLETYPEID: 2000, VEHICLETYPENAME: 'Car'}]}})),
  useGetVehicleCategoriesQuery: jest.fn(() => ({currentData: {success: true, data: []}})),
}));
const tata = {VehicleBrandId: 2003, VEHICLETYPEID: 2001, VEHICLETYPENAME: 'Four-Wheeler', BrandName: 'Tata', DisplayOrder: '1', LogoPath: 'tata.png'};
const mahindra = {...tata, VehicleBrandId: 2005, BrandName: 'Mahindra', DisplayOrder: '2'};
const tvs = {...tata, VehicleBrandId: 2004, VEHICLETYPEID: 2000, VEHICLETYPENAME: 'Two-Wheeler', BrandName: 'TVS', DisplayOrder: '4'};
beforeEach(() => {
  jest.clearAllMocks();
  useGetBrandsByVehicleTypeQuery.mockReturnValue({currentData: {success: true, data: [mahindra, tvs, tata]}});
  useGetModelsByBrandQuery.mockReturnValue({currentData: {success: true, data: []}});
});
test('model dropdown handles loading, failed responses, retry and empty data', async () => {
  const retry = jest.fn();
  useGetModelsByBrandQuery.mockReturnValue({isFetching: true, refetch: retry});
  let tree;
  await act(async () => {tree = create(<ModelDropdown brandId={2000} open onOpenChange={jest.fn()} onChange={jest.fn()} />);});
  expect(tree.root.findAllByProps({accessibilityLabel: 'Loading models'}).length).toBeGreaterThan(0);
  useGetModelsByBrandQuery.mockReturnValue({isError: true, refetch: retry});
  await act(async () => tree.update(<ModelDropdown brandId={2000} open onOpenChange={jest.fn()} onChange={jest.fn()} />));
  await press(tree, 'Retry models');
  expect(retry).toHaveBeenCalledTimes(1);
  useGetModelsByBrandQuery.mockReturnValue({currentData: {success: true, data: []}});
  await act(async () => tree.update(<ModelDropdown brandId={2000} open onOpenChange={jest.fn()} onChange={jest.fn()} />));
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'No models available.')).toBe(true);
  await act(async () => tree.unmount());
});
const button = (tree, label) => tree.root.findAllByType(TouchableOpacity).find(node => node.props.accessibilityLabel === label || node.findAllByType(Text).some(text => text.props.children === label));
const press = async (tree, label) => {await act(async () => button(tree, label).props.onPress());};

test('uses vehicle type and numeric DisplayOrder without modifying cached backend records', async () => {
  const change = jest.fn();
  let tree;
  await act(async () => {tree = create(<BrandDropdown vehicleTypeId={2001} open onOpenChange={jest.fn()} onChange={change} />);});
  expect(useGetBrandsByVehicleTypeQuery).toHaveBeenLastCalledWith(2001, {skip: false});
  const options = tree.root.findAllByType(TouchableOpacity).filter(node => node.props.accessibilityLabel?.startsWith('Brand: '));
  expect(options.map(node => node.props.accessibilityLabel)).toEqual(['Brand: Tata', 'Brand: Mahindra']);
  await press(tree, 'Brand: Tata');
  expect(change).toHaveBeenCalledWith(tata);
  expect(useGetBrandsByVehicleTypeQuery.mock.results[0].value.currentData.data).toEqual([mahindra, tvs, tata]);
  await act(async () => tree.unmount());
});
test('uses the selected VEHICLETYPEID rather than matching a name', async () => {
  useGetBrandsByVehicleTypeQuery.mockReturnValue({currentData: {success: true, data: [tata, {...tata, VehicleBrandId: 999, VEHICLETYPEID: 999}]}});
  let tree;
  await act(async () => {tree = create(<BrandDropdown vehicleTypeId={2001} open onOpenChange={jest.fn()} onChange={jest.fn()} />);});
  expect(tree.root.findAllByType(TouchableOpacity).filter(node => node.props.accessibilityLabel === 'Brand: Tata')).toHaveLength(1);
  await act(async () => tree.unmount());
});
test.each([
  [TwoWheelerFilterDrawer, TWO_WHEELER_FILTER_DEFAULTS, 'TVS', tvs],
  [FourWheelerFilterDrawer, FOUR_WHEELER_FILTER_DEFAULTS, 'Tata', tata],
])('filter applies API brand IDs and name, resets the model and clears to defaults', async (Drawer, defaults, name, brand) => {
  const apply = jest.fn();
  let tree;
  await act(async () => {tree = create(<Drawer visible filters={{...defaults, model: 'Previously selected model'}} onApply={apply} onClose={jest.fn()} />);});
  expect(useGetBrandsByVehicleTypeQuery).toHaveBeenLastCalledWith(brand.VEHICLETYPEID, {skip: false});
  await press(tree, 'Select Brand');
  expect(button(tree, name === 'TVS' ? 'Brand: Tata' : 'Brand: TVS')).toBeUndefined();
  await press(tree, `Brand: ${name}`);
  await press(tree, 'Apply Filters');
  expect(apply).toHaveBeenLastCalledWith(expect.objectContaining({brand: brand.BrandName, VehicleBrandId: brand.VehicleBrandId, VEHICLETYPEID: brand.VEHICLETYPEID, model: 'All Models'}));
  await press(tree, 'Clear All');
  await press(tree, 'Apply Filters');
  expect(apply).toHaveBeenLastCalledWith(defaults);
  await act(async () => tree.unmount());
});
test('brand dropdown fetches the route-provided vehicle type and ignores previous type data', async () => {
  const routeBrand = {...tata, VEHICLETYPEID: 5678, VehicleBrandId: 5679, BrandName: 'Route Brand'};
  useGetBrandsByVehicleTypeQuery.mockReturnValue({currentData: {success: true, data: [tata, routeBrand]}});
  let tree;
  await act(async () => {tree = create(<TwoWheelerFilterDrawer vehicleTypeId={5678} visible filters={TWO_WHEELER_FILTER_DEFAULTS} onApply={jest.fn()} onClose={jest.fn()} />);});
  await press(tree, 'Select Brand');
  expect(useGetBrandsByVehicleTypeQuery).toHaveBeenLastCalledWith(5678, {skip: false});
  expect(button(tree, 'Brand: Route Brand')).toBeDefined();
  expect(button(tree, 'Brand: Tata')).toBeUndefined();
  await act(async () => tree.unmount());
});

test.each([[TwoWheelerFilterDrawer, TWO_WHEELER_FILTER_DEFAULTS, tvs], [FourWheelerFilterDrawer, FOUR_WHEELER_FILTER_DEFAULTS, tata]])('models load only for the selected brand, apply model IDs and reset when brand clears', async (Drawer, defaults, brand) => {
  const model = {VEHICLEMODELID: 3001, MODELCODE: 'VM3001', MODELNAME: 'Test Model', VehicleBrandId: brand.VehicleBrandId};
  useGetModelsByBrandQuery.mockReturnValue({currentData: {success: true, data: [model, {...model, VEHICLEMODELID: 3002, MODELNAME: 'Other Brand Model', VehicleBrandId: 9999}]}});
  const apply = jest.fn();
  let tree;
  await act(async () => {tree = create(<Drawer visible filters={defaults} onApply={apply} onClose={jest.fn()} />);});
  expect(button(tree, 'Select Model').props.disabled).toBe(true);
  await press(tree, 'Select Brand');
  await press(tree, `Brand: ${brand.BrandName}`);
  expect(useGetModelsByBrandQuery).toHaveBeenLastCalledWith(brand.VehicleBrandId, {skip: false});
  await press(tree, 'Select Model');
  expect(button(tree, 'Model: Other Brand Model')).toBeUndefined();
  await press(tree, 'Model: Test Model');
  await press(tree, 'Apply Filters');
  expect(apply).toHaveBeenLastCalledWith(expect.objectContaining({model: 'Test Model', VEHICLEMODELID: 3001, MODELCODE: 'VM3001', MODELNAME: 'Test Model'}));
  await press(tree, 'Select Brand');
  await press(tree, 'Clear brand');
  expect(button(tree, 'Select Model').props.disabled).toBe(true);
  await press(tree, 'Apply Filters');
  expect(apply).toHaveBeenLastCalledWith(expect.objectContaining({model: 'All Models', VEHICLEMODELID: null, MODELCODE: '', MODELNAME: ''}));
  await act(async () => tree.unmount());
});
test('skips queries while hidden and offers retry for API errors', async () => {
  const refetch = jest.fn();
  useGetBrandsByVehicleTypeQuery.mockReturnValue({isError: true, refetch});
  let tree;
  await act(async () => {tree = create(<BrandDropdown vehicleTypeId={2000} enabled={false} onChange={jest.fn()} onOpenChange={jest.fn()} />);});
  expect(useGetBrandsByVehicleTypeQuery).toHaveBeenLastCalledWith(2000, {skip: true});
  await act(async () => tree.update(<BrandDropdown vehicleTypeId={2000} enabled onChange={jest.fn()} onOpenChange={jest.fn()} />));
  await press(tree, 'Retry brands');
  expect(refetch).toHaveBeenCalledTimes(1);
  await act(async () => tree.unmount());
});
test('handles empty, business failure, saving and clearing selection', async () => {
  useGetBrandsByVehicleTypeQuery.mockReturnValue({currentData: {success: true, data: []}});
  const change = jest.fn();
  let tree;
  await act(async () => {tree = create(<BrandDropdown vehicleTypeId={2002} value={tata} open onChange={change} onOpenChange={jest.fn()} />);});
  expect(tree.root.findAllByType(Text).some(node => node.props.children === 'No brands available.')).toBe(true);
  await press(tree, 'Clear brand');
  expect(change).toHaveBeenCalledWith(null);
  useGetBrandsByVehicleTypeQuery.mockReturnValue({currentData: {success: false}, refetch: jest.fn()});
  await act(async () => tree.update(<BrandDropdown vehicleTypeId={2001} disabled onChange={change} onOpenChange={jest.fn()} />));
  expect(button(tree, 'Select Brand').props.disabled).toBe(true);
  expect(button(tree, 'Retry brands').props.disabled).toBe(true);
  await act(async () => tree.unmount());
});
