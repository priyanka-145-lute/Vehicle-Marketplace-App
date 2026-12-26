import {useThemeStyles} from '../theme/colors';
import React, {useEffect, useRef, useState} from 'react';
import {ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Modal, Platform, ScrollView, Switch, Text, TextInput, TouchableOpacity, View, StyleSheet} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Icon from 'react-native-vector-icons/Ionicons';
import NetworkVehicleImage from '../components/NetworkVehicleImage';
import LocationFields from '../components/LocationFields';
import BrandDropdown from '../components/BrandDropdown';
import {useGetAllVendorsQuery, useGetFuelTypesQuery, useGetTransmissionTypesQuery, useGetVehicleFeaturesQuery, useGetSelfVehicleListingsInfiniteQuery, useSaveVehicleListingMutation} from '../redux/api';
import useBrandModels from '../hooks/useBrandModels';
import {getVehicleType, VEHICLE_TYPE_IDS} from '../data/latestVehicles';
import {buildVehicleListingFormData, OWNERSHIP_TYPE_IDS} from '../data/vehicleListingPayload';

const STORAGE_KEY = 'vehicle-my-sales';
const EMPTY = {
  vendorName: '', VCODE: null, VFULL_NAME: '', VMOBILE: '', VMAIL: '', insurance: '', greenTax: '',
  category: '4 Wheeler', model: '', VEHICLEMODELID: null, MODELCODE: '', MODELNAME: '', variant: '', year: '', registrationYear: '', registrationNumber: '',
  fuel: '', FuelTypeId: null, transmission: '', TransmissionTypeId: null, ownership: '', kilometres: '', engineCapacity: '', seatingCapacity: '',
  selectedFeatures: [],
  image: '', photos: [], title: '', price: '', negotiable: false, description: '',
  ownerName: '', ownerMobile: '', location: '', addressLine1: '', addressLine2: '', pincode: '',
};
const YEAR = /^\d{4}$/;
const isGreenTaxEligible = year => YEAR.test(year) && Number(year) >= 1900 && new Date().getFullYear() - Number(year) >= 15;
const PHOTO_URL = /^https?:\/\/\S+$/i;
const MAX_PHOTOS = 10;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const PHOTO_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const MySalesScreen = () => {
  const {colors, styles} = useThemeStyles(createStyles);

  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const [filter, setFilter] = useState('All');
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [visible, setVisible] = useState(false);
  const [brandOpen, setBrandOpen] = useState(false);
  const [dropdown, setDropdown] = useState(null);
  const [manualModel, setManualModel] = useState(false);
  const [error, setError] = useState('');
  const [pickingPhotos, setPickingPhotos] = useState(false);
  const {currentData: onlineData, isFetching: onlineLoading, isError: onlineError, isFetchingNextPage: loadingMore, isFetchNextPageError: loadMoreError, hasNextPage, fetchNextPage, refetch: retryOnline} = useGetSelfVehicleListingsInfiniteQuery(undefined, {refetchOnMountOrArgChange: true});
  const onlineListings = [...new Map((onlineData?.pages || []).flatMap(page => page.vehicles).map(item => [item.id, item])).values()];
  const [saveVehicleListing] = useSaveVehicleListingMutation();
  const allListings = [...onlineListings, ...listings];
  const vehicleTypeId = VEHICLE_TYPE_IDS[getVehicleType(form.category === 'Commercial' ? 'Commercial Vehicle' : form.category)];
  const {currentData: featureData, isFetching: featuresLoading, isError: featuresFailed, refetch: retryFeatures} = useGetVehicleFeaturesQuery(vehicleTypeId, {skip: !visible || !vehicleTypeId, refetchOnMountOrArgChange: true});
  const features = Array.isArray(featureData?.data) ? featureData.data.filter(feature => feature && Number.isInteger(Number(feature.FEATUREID)) && Number(feature.FEATUREID) > 0 && typeof feature.FEATURENAME === 'string' && feature.FEATURENAME.trim() && String(feature.VehicleTypeId) === String(vehicleTypeId)) : [];
  const {currentData: vendorData, isFetching: vendorsLoading, isError: vendorsFailed, refetch: retryVendors} = useGetAllVendorsQuery(undefined, {skip: !visible, refetchOnMountOrArgChange: true});
  const vendors = Array.isArray(vendorData?.data) ? vendorData.data.filter(vendor => vendor && ['number', 'string'].includes(typeof vendor.VCODE) && String(vendor.VCODE).trim() && typeof vendor.VFULL_NAME === 'string' && vendor.VFULL_NAME.trim()) : [];
  const {currentData: fuelData, isFetching: fuelsLoading, isError: fuelsFailed, refetch: retryFuels} = useGetFuelTypesQuery(undefined, {skip: !visible, refetchOnMountOrArgChange: true});
  const fuelTypes = Array.isArray(fuelData?.data) ? [...new Map(fuelData.data.filter(fuel => fuel && ['number', 'string'].includes(typeof fuel.FUELTYPEID) && /^\d+$/.test(String(fuel.FUELTYPEID)) && Number.isSafeInteger(Number(fuel.FUELTYPEID)) && Number(fuel.FUELTYPEID) > 0 && typeof fuel.FUELNAME === 'string' && fuel.FUELNAME.trim()).map(fuel => [String(fuel.FUELTYPEID), fuel])).values()] : [];
  const {currentData: transmissionData, isFetching: transmissionsLoading, isError: transmissionsFailed, refetch: retryTransmissions} = useGetTransmissionTypesQuery(undefined, {skip: !visible, refetchOnMountOrArgChange: true});
  const transmissionTypes = Array.isArray(transmissionData?.data) ? [...new Map(transmissionData.data.filter(transmission => transmission && ['number', 'string'].includes(typeof transmission.TRANSMISSIONTYPEID) && /^\d+$/.test(String(transmission.TRANSMISSIONTYPEID)) && Number.isSafeInteger(Number(transmission.TRANSMISSIONTYPEID)) && Number(transmission.TRANSMISSIONTYPEID) > 0 && typeof transmission.TRANSMISSIONNAME === 'string' && transmission.TRANSMISSIONNAME.trim()).map(transmission => [String(transmission.TRANSMISSIONTYPEID), transmission])).values()] : [];

  const load = async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const value = await AsyncStorage.getItem(STORAGE_KEY);
      const data = value ? JSON.parse(value) : [];
      if (!Array.isArray(data) || data.some(item => !item || typeof item.id !== 'string' || typeof item.title !== 'string' || !Number.isFinite(item.price) || !['Active', 'Sold'].includes(item.status))) {throw new Error('Invalid listings');}
      setListings(data);
    } catch {setLoadError(true);} finally {setLoading(false);}
  };
  useEffect(() => {load();}, []);

  const persist = async next => {
    if (busy.current) {return false;}
    busy.current = true;
    setSaving(true);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setListings(next);
      return true;
    } catch {
      Alert.alert('Could not save', 'Your changes were not saved. Please try again.');
      return false;
    } finally {busy.current = false; setSaving(false);}
  };
  const openForm = item => {

    setBrandOpen(false);
    setDropdown(null);
    setManualModel(false);
    setEditingId(item?.id || null);
    const next = item ? {...EMPTY, pincode: item.locationDetails?.pincode || '', ...item, category: item.category === 'Other' ? 'Commercial' : item.category, price: String(item.price)} : {...EMPTY};
    setForm({...next, selectedFeatures: Array.isArray(next.selectedFeatures) ? next.selectedFeatures : [], greenTax: isGreenTaxEligible(next.registrationYear) ? next.greenTax : ''});
    setError('');
    setVisible(true);
  };
  const addPhotos = async () => {
    setPickingPhotos(true);
    setError('');
    try {
      const {pick, keepLocalCopy} = require('@react-native-documents/picker');
      // Android gallery apps match a single image MIME filter when opening the picker.
      const isAndroid = Platform.OS === 'android';
      const type = isAndroid ? 'image/*' : ['public.jpeg', 'public.png', 'org.webmproject.webp'];
      const files = await pick({type, allowMultiSelection: true});
      if (files.length + form.photos.length > MAX_PHOTOS || files.some(file =>
        !file.hasRequestedType || (isAndroid && !PHOTO_MIME_TYPES.includes(file.type)) || !file.size || file.size > MAX_PHOTO_BYTES
      )) {
        Alert.alert('Check your photos', 'Choose up to 10 JPG, PNG or WebP photos, up to 5 MB each.');
        return;
      }
      const prefix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      // shortcut: copied photos stay in app storage after removal, until the listing store can delete files.
      const copies = await keepLocalCopy({
        destination: 'documentDirectory',
        files: files.map((file, index) => {
          const extension = file.name?.match(/\.(jpe?g|png|webp)$/i)?.[0] || '';
          return {uri: file.uri, fileName: `listing-${prefix}-${index}${extension}`};
        }),
      });
      const photos = copies.filter(copy => copy.status === 'success').map(copy => copy.localUri);
      setForm(current => ({...current, photos: [...current.photos, ...photos]}));
      if (photos.length !== files.length) {
        Alert.alert('Could not add every photo', 'Try selecting the missing photos again.');
      }
    } catch (pickerError) {
      if (pickerError?.code !== 'OPERATION_CANCELED') {
        Alert.alert('Could not add photos', 'Please try again.');
      }
    } finally {
      setPickingPhotos(false);
    }
  };
  const submitListing = async listing => {
    if (listing.ownership && !OWNERSHIP_TYPE_IDS[listing.ownership]) {setError(`"${listing.ownership}" cannot be submitted online yet.`); return;}
    let body;
    try {
      body = buildVehicleListingFormData({...listing, OwnershipTypeId: OWNERSHIP_TYPE_IDS[listing.ownership]}, {vehicleTypeId, newImages: listing.photos, primaryImageIndex: listing.photos.length ? 0 : ''});
    } catch (invalid) {setError(invalid.message); return;}
    busy.current = true;
    setSaving(true);
    setError('');
    try {
      await saveVehicleListing(body).unwrap();
      setVisible(false);
      setFilter('All');
      retryOnline();
    } catch (failure) {
      const message = failure?.data?.message;
      setError(typeof message === 'string' && message ? message
        : ['TIMEOUT_ERROR', 'FETCH_ERROR'].includes(failure?.status) ? 'Could not confirm the listing was saved. Check your connection and My Sales before trying again.'
          : 'Could not submit the listing. Please try again.');
    } finally {busy.current = false; setSaving(false);}
  };
  const save = async () => {
    if (pickingPhotos || busy.current) {return;}
    const price = Number(form.price.replace(/,/g, ''));
    if (form.locationDetails?.countryId && !form.locationDetails.cityId) {setError('Please select a state and city.'); return;}
    if (!form.title.trim() || !form.location.trim() || !form.fuel.trim()) {setError('Enter a listing title, fuel type and location.'); return;}
    if (!Number.isFinite(price) || price <= 0) {setError('Enter a valid price greater than zero.'); return;}
    if (form.registrationYear && (!YEAR.test(form.registrationYear) || Number(form.registrationYear) < 1900 || Number(form.registrationYear) > new Date().getFullYear() + 1)) {setError('Select a valid registration year.'); return;}
    if ([form.kilometres, form.engineCapacity, form.seatingCapacity].some(value => value && !/^\d+$/.test(value))) {setError('Enter whole numbers for kilometres, engine capacity and seats.'); return;}
    if (form.ownerMobile && (!/^\+?[\d ()-]+$/.test(form.ownerMobile) || !/^\d{7,15}$/.test(form.ownerMobile.replace(/\D/g, '')))) {setError('Enter a valid owner mobile number.'); return;}
    if (form.image.trim() && !PHOTO_URL.test(form.image.trim())) {setError('Enter a valid photo URL starting with https:// or http://.'); return;}
    const previous = listings.find(item => item.id === editingId);
    const item = {...form, greenTax: isGreenTaxEligible(form.registrationYear) ? form.greenTax : '', title: form.title.trim(), fuel: form.fuel.trim(), location: form.location.trim(), image: form.image.trim(), description: form.description.trim(), price, id: editingId || `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`, status: previous?.status || 'Active'};
    if (!editingId) {await submitListing(item); return;}
    if (await persist(listings.map(saved => saved.id === editingId ? item : saved))) {setVisible(false); setFilter('All');}
  };
  const remove = item => Alert.alert('Delete listing?', `Remove ${item.title} from My Sales?`, [{text: 'Cancel', style: 'cancel'}, {text: 'Delete', style: 'destructive', onPress: () => persist(listings.filter(saved => saved.id !== item.id))}]);
  const markSold = item => Alert.alert('Mark as sold?', `${item.title} will move to Sold.`, [{text: 'Cancel', style: 'cancel'}, {text: 'Mark as Sold', onPress: () => persist(listings.map(saved => saved.id === item.id ? {...saved, status: 'Sold'} : saved))}]);
  const button = (label, onPress, style = styles.primary, disabled = saving) => <TouchableOpacity accessibilityRole="button" disabled={disabled} onPress={onPress} style={[style, disabled && styles.disabled]}><Text style={style === styles.primary || style === styles.formSave ? styles.primaryText : styles.actionText}>{label}</Text></TouchableOpacity>;
  const field = (key, label, options = {}, paired = false) => <View style={[styles.field, paired && styles.pairedField]} key={key}><Text style={styles.label}>{label}</Text><TextInput accessibilityLabel={label} style={[styles.input, options.multiline && styles.multiline]} value={form[key]} onChangeText={value => setForm(current => ({...current, [key]: value}))} editable={!saving} placeholderTextColor={colors.textMuted} {...options} /></View>;
  const {ready: modelsReady, models, isFetching: modelsLoading, failed: modelsFailed, refetch: retryModels} = useBrandModels(form.VehicleBrandId, visible);
  const registrationYears = Array.from({length: new Date().getFullYear() - 1900 + 2}, (_, index) => String(new Date().getFullYear() + 1 - index));
  const selectVendor = vendor => {
    setForm(current => ({...current, vendorName: vendor?.VFULL_NAME || '', VCODE: vendor?.VCODE ?? null, VFULL_NAME: vendor?.VFULL_NAME || '', VMOBILE: vendor?.VMOBILE || '', VMAIL: vendor?.VMAIL || ''}));
    setDropdown(null);
  };
  const renderVendorOptions = () => <>
    <TouchableOpacity accessibilityRole="button" accessibilityLabel="Vendor: Clear" accessibilityState={{selected: !form.vendorName}} style={styles.modelOption} onPress={() => selectVendor(null)}><Text style={styles.modelOptionText}>Select vendor</Text></TouchableOpacity>
    {vendorsLoading ? <ActivityIndicator accessibilityLabel="Loading vendors" color="#ef4444" /> : vendorsFailed ? <>
      <Text accessibilityRole="alert" style={styles.error}>Could not load vendors.</Text>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Retry vendors" style={styles.modelOption} onPress={retryVendors}><Text style={styles.modelOptionText}>Try Again</Text></TouchableOpacity>
    </> : vendors.length ? vendors.map(vendor => <TouchableOpacity key={String(vendor.VCODE)} accessibilityRole="button" accessibilityLabel={`Vendor: ${vendor.VFULL_NAME}`} accessibilityState={{selected: form.VCODE != null && String(form.VCODE) === String(vendor.VCODE)}} style={styles.modelOption} onPress={() => selectVendor(vendor)}><Text style={styles.modelOptionText}>{vendor.VFULL_NAME}</Text></TouchableOpacity>) : <View style={styles.modelOption}><Text style={styles.note}>No vendors available.</Text></View>}
  </>;
  const chooseFuel = fuel => {
    setForm(current => ({...current, fuel: fuel?.FUELNAME || '', FuelTypeId: fuel?.FUELTYPEID ?? null}));
    setDropdown(null);
  };
  const renderFuelOptions = () => <>
    <TouchableOpacity accessibilityRole="button" accessibilityLabel="Fuel type *: Clear" accessibilityState={{selected: !form.fuel}} style={styles.modelOption} onPress={() => chooseFuel(null)}><Text style={styles.modelOptionText}>Select fuel type</Text></TouchableOpacity>
    {fuelsLoading ? <ActivityIndicator accessibilityLabel="Loading fuel types" color="#ef4444" /> : fuelsFailed ? <>
      <Text accessibilityRole="alert" style={styles.error}>Could not load fuel types.</Text>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Retry fuel types" style={styles.modelOption} onPress={retryFuels}><Text style={styles.modelOptionText}>Try Again</Text></TouchableOpacity>
    </> : fuelTypes.length ? fuelTypes.map(fuel => <TouchableOpacity key={String(fuel.FUELTYPEID)} accessibilityRole="button" accessibilityLabel={`Fuel type *: ${fuel.FUELNAME}`} accessibilityState={{selected: form.FuelTypeId != null ? String(form.FuelTypeId) === String(fuel.FUELTYPEID) : form.fuel === fuel.FUELNAME}} style={styles.modelOption} onPress={() => chooseFuel(fuel)}><Text style={styles.modelOptionText}>{fuel.FUELNAME}</Text></TouchableOpacity>) : <View style={styles.modelOption}><Text style={styles.note}>No fuel types available.</Text></View>}
  </>;
  const chooseTransmission = transmission => {
    setForm(current => ({...current, transmission: transmission?.TRANSMISSIONNAME || '', TransmissionTypeId: transmission?.TRANSMISSIONTYPEID ?? null}));
    setDropdown(null);
  };
  const renderTransmissionOptions = () => <>
    <TouchableOpacity accessibilityRole="button" accessibilityLabel="Transmission: Clear" accessibilityState={{selected: !form.transmission}} style={styles.modelOption} onPress={() => chooseTransmission(null)}><Text style={styles.modelOptionText}>Select transmission</Text></TouchableOpacity>
    {transmissionsLoading ? <ActivityIndicator accessibilityLabel="Loading transmission types" color="#ef4444" /> : transmissionsFailed ? <>
      <Text accessibilityRole="alert" style={styles.error}>Could not load transmission types.</Text>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Retry transmission types" style={styles.modelOption} onPress={retryTransmissions}><Text style={styles.modelOptionText}>Try Again</Text></TouchableOpacity>
    </> : transmissionTypes.length ? transmissionTypes.map(transmission => <TouchableOpacity key={String(transmission.TRANSMISSIONTYPEID)} accessibilityRole="button" accessibilityLabel={`Transmission: ${transmission.TRANSMISSIONNAME}`} accessibilityState={{selected: form.TransmissionTypeId != null ? String(form.TransmissionTypeId) === String(transmission.TRANSMISSIONTYPEID) : form.transmission === transmission.TRANSMISSIONNAME}} style={styles.modelOption} onPress={() => chooseTransmission(transmission)}><Text style={styles.modelOptionText}>{transmission.TRANSMISSIONNAME}</Text></TouchableOpacity>) : <View style={styles.modelOption}><Text style={styles.note}>No transmission types available.</Text></View>}
  </>;
  const chooseModel = model => {
    setForm(current => ({...current, model: model?.MODELNAME || '', VEHICLEMODELID: model?.VEHICLEMODELID ?? null, MODELCODE: model?.MODELCODE || '', MODELNAME: model?.MODELNAME || ''}));
    setManualModel(false);
    setDropdown(null);
  };
  const renderModelOptions = () => <>
    <TouchableOpacity accessibilityRole="button" accessibilityLabel="Model: Clear" accessibilityState={{selected: !form.model}} style={styles.modelOption} onPress={() => chooseModel(null)}><Text style={styles.modelOptionText}>Select model</Text></TouchableOpacity>
    {!modelsReady ? <View style={styles.modelOption}><Text style={styles.note}>Select a brand to load models.</Text></View> : modelsLoading ? <ActivityIndicator accessibilityLabel="Loading models" color="#ef4444" /> : modelsFailed ? <>
      <Text accessibilityRole="alert" style={styles.error}>Could not load models.</Text>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Retry models" style={styles.modelOption} onPress={retryModels}><Text style={styles.modelOptionText}>Try Again</Text></TouchableOpacity>
    </> : models.length ? models.map(model => <TouchableOpacity key={String(model.VEHICLEMODELID)} accessibilityRole="button" accessibilityLabel={`Model: ${model.MODELNAME}`} accessibilityState={{selected: form.VEHICLEMODELID != null && String(form.VEHICLEMODELID) === String(model.VEHICLEMODELID)}} style={styles.modelOption} onPress={() => chooseModel(model)}><Text style={styles.modelOptionText}>{model.MODELNAME}</Text></TouchableOpacity>) : <View style={styles.modelOption}><Text style={styles.note}>No models available.</Text></View>}
    <TouchableOpacity accessibilityRole="button" accessibilityLabel="Enter another model" style={styles.modelOption} onPress={() => {setForm(current => ({...current, VEHICLEMODELID: null, MODELCODE: '', MODELNAME: current.model})); setManualModel(true); setDropdown(null);}}><Text style={styles.modelOptionText}>Enter another model</Text></TouchableOpacity>
  </>;
  const toggleFeature = feature => {
    setForm(current => ({...current, selectedFeatures: current.selectedFeatures.some(item => String(item.FEATUREID) === String(feature.FEATUREID))
      ? current.selectedFeatures.filter(item => String(item.FEATUREID) !== String(feature.FEATUREID))
      : [...current.selectedFeatures, {FEATUREID: feature.FEATUREID, FEATURENAME: feature.FEATURENAME}]}));
  };
  const renderFeatureOptions = () => <>
    {form.selectedFeatures.length > 0 && <TouchableOpacity accessibilityRole="button" accessibilityLabel="Clear selected features" style={styles.modelOption} onPress={() => setForm(current => ({...current, selectedFeatures: []}))}><Text style={styles.modelOptionText}>Clear selection</Text></TouchableOpacity>}
    {featuresLoading ? <ActivityIndicator accessibilityLabel="Loading features" color="#ef4444" /> : featuresFailed ? <>
      <Text accessibilityRole="alert" style={styles.error}>Could not load vehicle features.</Text>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Retry features" style={styles.modelOption} onPress={retryFeatures}><Text style={styles.modelOptionText}>Try Again</Text></TouchableOpacity>
    </> : features.length ? [...new Map(features.map(feature => [String(feature.FEATUREID), feature])).values()].map(feature => {
      const checked = form.selectedFeatures.some(item => String(item.FEATUREID) === String(feature.FEATUREID));
      return <TouchableOpacity key={String(feature.FEATUREID)} accessibilityRole="checkbox" accessibilityLabel={`Feature: ${feature.FEATURENAME}`} accessibilityState={{checked}} style={[styles.modelOption, styles.selectInput]} onPress={() => toggleFeature(feature)}><Text style={[styles.modelOptionText, styles.selectValue]}>{feature.FEATURENAME}</Text><Icon name={checked ? 'checkbox' : 'square-outline'} size={22} color={checked ? styles.accent.color : colors.textMuted} /></TouchableOpacity>;
    }) : <View style={styles.modelOption}><Text style={styles.note}>No vehicle features available.</Text></View>}
  </>;
  const selectField = (key, label, options, disabled = false) => <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Select ${label}`} accessibilityState={{expanded: dropdown === key, disabled: saving || disabled}} disabled={saving || disabled} style={[styles.input, styles.selectInput, disabled && styles.disabled]} onPress={() => {setDropdown(dropdown === key ? null : key); setBrandOpen(false); }}><Text numberOfLines={1} style={[styles.label, styles.selectValue]}>{(key === 'selectedFeatures' ? form.selectedFeatures.map(feature => feature.FEATURENAME).join(', ') : form[key]) || (key === 'registrationYear' ? 'Select year' : `Select ${label.toLowerCase()}`)}</Text><Icon name="chevron-down" size={16} color={colors.textMuted} /></TouchableOpacity>
    {!disabled && !['model', 'registrationYear', 'ownership'].includes(key) && renderOptions(key, label, options)}
  </View>;
  const renderOptions = (key, label, options) => dropdown === key && <Modal transparent visible animationType="fade" onRequestClose={() => setDropdown(null)}>
    <View style={styles.selectOverlay}>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Dismiss options" style={StyleSheet.absoluteFill} onPress={() => setDropdown(null)} />
      <View accessibilityViewIsModal style={styles.selectPanel}>
        <View style={styles.selectHeader}><Text style={styles.sectionTitle}>{label}</Text><TouchableOpacity accessibilityRole="button" accessibilityLabel="Close options" onPress={() => setDropdown(null)} style={styles.selectClose}><Icon name="close" size={22} color={colors.text} /></TouchableOpacity></View>
        <ScrollView nestedScrollEnabled style={styles.dropdownOptions} keyboardShouldPersistTaps="handled">
      {key === 'vendorName' ? renderVendorOptions() : key === 'model' ? renderModelOptions() : key === 'selectedFeatures' ? renderFeatureOptions() : key === 'fuel' ? renderFuelOptions() : key === 'transmission' ? renderTransmissionOptions() : (key === 'category' ? options : ['', ...options]).map(value => <TouchableOpacity key={value} accessibilityRole="button" accessibilityLabel={`${label}: ${value || 'Clear'}`} accessibilityState={{selected: form[key] === value}} style={styles.modelOption} onPress={() => {setForm(current => key === 'category' && current.category !== value ? {...current, category: value, selectedFeatures: [], model: '', VEHICLEMODELID: null, MODELCODE: '', MODELNAME: '', variant: '', BrandName: '', VehicleBrandId: null, VEHICLETYPEID: null, VEHICLETYPENAME: '', VEHICLETYPECODE: '', VehicleCategoryId: null, CATEGORYNAME: '', CATEGORYCODE: '', ParentCategoryID: null, CategoryLevel: null} : {...current, [key]: value, ...(key === 'registrationYear' && !isGreenTaxEligible(value) ? {greenTax: ''} : {})}); setDropdown(null); if (key === 'category') {setManualModel(false);}}}><Text style={styles.modelOptionText}>{value || `Select ${label.toLowerCase()}`}</Text></TouchableOpacity>)}
        </ScrollView>
        {key === 'selectedFeatures' && button('Done', () => setDropdown(null))}
      </View>
    </View>
  </Modal>;

  const section = (title, icon, children) => (
    <View style={styles.formSection}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionIcon}><Icon name={icon} size={20} color={styles.accent.color} /></View>
        <Text accessibilityRole="header" style={styles.sectionTitle}>{title}</Text>
      </View>
      {children}
    </View>
  );
  const renderListing = ({item}) => {
    const photo = item.photos?.[0] || item.image;
    return <View style={styles.card}>
      <View style={styles.row}>
        {photo ? <NetworkVehicleImage uri={photo} fallbackUri={photo} style={styles.image} /> : <View style={[styles.image, styles.placeholder]}><Icon name="car-sport-outline" size={36} color={colors.textMuted} /></View>}
        <View style={styles.info}><View style={styles.statusRow}><Text style={styles.category}>{item.category}</Text><Text style={[styles.badge, item.status === 'Sold' && styles.soldBadge]}>{item.status}</Text></View><Text style={styles.vehicleTitle} numberOfLines={2}>{item.title}</Text><Text style={styles.details}>{item.registrationYear || item.year} • {item.fuel}</Text><Text style={styles.price}>₹ {item.price.toLocaleString('en-IN')}</Text></View>
      </View>
      <View style={styles.locationRow}><Icon name="location-outline" size={15} color={colors.textMuted} /><Text numberOfLines={1} style={styles.location}>{item.location}</Text></View>
      {item.online ? <Text style={styles.note}>Online listing</Text> : <View style={styles.actions}>{button('Edit', () => openForm(item), styles.action)}{item.status === 'Active' && button('Mark as Sold', () => markSold(item), styles.action)}{button('Delete', () => remove(item), styles.action)}</View>}
    </View>;
  };
  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <View style={styles.header}><Text style={styles.heading}>My Sales</Text><Text style={styles.subtitle}>Manage your vehicle listings</Text></View>
      <View style={styles.toolbar}>
        <View style={styles.row}>{['All', 'Active', 'Sold'].map(value => <TouchableOpacity key={value} accessibilityRole="button" accessibilityState={{selected: filter === value}} style={[styles.chip, filter === value && styles.selected]} onPress={() => setFilter(value)}><Text style={[styles.chipText, filter === value && styles.selectedText]}>{value} ({allListings.filter(item => value === 'All' || item.status === value).length})</Text></TouchableOpacity>)}</View>
        {button('+ Sell Vehicle', () => openForm(), styles.primary, loading || loadError || saving)}
        <Text style={styles.note}>New listings are submitted online. Online listings are read-only.</Text>
        {onlineError && !loadMoreError && <><Text accessibilityRole="alert" style={styles.error}>Could not load online listings.</Text>{button('Retry online listings', retryOnline)}</>}
      </View>
      {loading || (onlineLoading && !onlineData && !listings.length) ? <ActivityIndicator style={styles.flex} size="large" color="#ef4444" /> : loadError ? <View style={styles.empty}><Text style={styles.emptyTitle}>Could not load your listings</Text>{button('Try Again', load)}</View> : <FlatList data={allListings.filter(item => filter === 'All' || item.status === filter)} keyExtractor={item => item.id} renderItem={renderListing} refreshing={Boolean(onlineLoading && !loadingMore)} onRefresh={retryOnline} contentContainerStyle={styles.list} showsVerticalScrollIndicator={false} ListEmptyComponent={<View style={styles.empty}><View style={styles.emptyIcon}><Icon name="car-sport-outline" size={48} color="#ef4444" /></View><Text style={styles.emptyTitle}>{filter === 'All' ? 'No vehicles listed yet' : `No ${filter.toLowerCase()} listings`}</Text><Text style={styles.emptyText}>{filter === 'Sold' ? 'Vehicles you mark as sold will appear here.' : 'Add your vehicle details to create a listing.'}</Text>{filter !== 'Sold' && button('+ Sell Vehicle', () => openForm())}</View>} ListFooterComponent={loadingMore ? <ActivityIndicator accessibilityLabel="Loading more listings" color="#ef4444" /> : loadMoreError ? button('Retry loading more listings', fetchNextPage) : hasNextPage ? button('Load more', fetchNextPage, styles.primary, onlineLoading || saving) : null} />}
      <Modal visible={visible} animationType="slide" onRequestClose={() => {if (!saving && !pickingPhotos) {setVisible(false);}}}>
        <SafeAreaView style={styles.container}>
          <View style={styles.formHeader}>
            <Text accessibilityRole="header" style={styles.formTitle}>{editingId ? 'Edit Listing' : 'Sell Vehicle'}</Text>
            {button('Close', () => setVisible(false), styles.closeButton, saving || pickingPhotos)}
          </View>
          <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
              {section('Vehicle Identity', 'car-outline', <>
                {selectField('vendorName', 'Vendor')}
                {selectField('category', 'Vehicle Type', ['2 Wheeler', '4 Wheeler', 'Commercial'])}
                <Text style={styles.label}>Brand</Text>{visible && <BrandDropdown vehicleTypeId={VEHICLE_TYPE_IDS[getVehicleType(form.category === 'Commercial' ? 'Commercial Vehicle' : form.category)]} value={form} disabled={saving} open={brandOpen} onOpenChange={open => {setBrandOpen(open); setDropdown(null); }} onChange={brand => {setForm(current => ({...current, BrandName: brand?.BrandName || '', VehicleBrandId: brand?.VehicleBrandId ?? null, VEHICLETYPEID: brand?.VEHICLETYPEID ?? null, VEHICLETYPENAME: brand?.VEHICLETYPENAME || '', VEHICLETYPECODE: '', VehicleCategoryId: null, CATEGORYNAME: '', CATEGORYCODE: '', ParentCategoryID: null, CategoryLevel: null, model: '', VEHICLEMODELID: null, MODELCODE: '', MODELNAME: '', variant: ''})); setManualModel(false);}} />}
                <View style={[styles.fieldPair, styles.modelPair]}>
                  <View style={styles.pairedField}>{selectField('model', 'Model')}{manualModel && field('model', 'Model', {placeholder: 'Enter model', maxLength: 80, onChangeText: value => setForm(current => ({...current, model: value, MODELNAME: value, VEHICLEMODELID: null, MODELCODE: ''}))})}</View>
                  {field('variant', 'Variant', {placeholder: 'e.g. VXi', maxLength: 80}, true)}
                </View>
                {renderOptions('model', 'Model')}
                <View style={styles.fieldPair}>
                  <View style={styles.pairedField}>{selectField('registrationYear', 'Registration year', registrationYears)}</View>
                  <View style={styles.pairedField}>{selectField('ownership', 'Owner', ['First owner', 'Second owner', 'Third owner', 'Fourth owner or more'])}</View>
                </View>
                {renderOptions('registrationYear', 'Registration year', registrationYears)}
                {renderOptions('ownership', 'Owner', ['First owner', 'Second owner', 'Third owner', 'Fourth owner or more'])}
                <View style={styles.fieldPair}>
                  <View style={styles.pairedField}>{selectField('insurance', 'Insurance', ['Yes', 'No'])}</View>
                  <View style={styles.pairedField}>{selectField('greenTax', 'Green Tax', ['Yes', 'No'], !isGreenTaxEligible(form.registrationYear))}</View>
                </View>
                {!isGreenTaxEligible(form.registrationYear) && <Text style={styles.note}>Green Tax can be changed when the vehicle is 15 years old, based on registration year.</Text>}
                {field('registrationNumber', 'Registration number', {placeholder: 'e.g. MH31AB1234', autoCapitalize: 'characters', maxLength: 20})}
              </>)}

              {section('Specifications', 'speedometer-outline', <>
                {selectField('fuel', 'Fuel type *', [])}
                {selectField('transmission', 'Transmission', [])}
                {field('kilometres', 'Kilometres driven', {placeholder: 'e.g. 35000', keyboardType: 'number-pad', maxLength: 9})}
                <View style={styles.fieldPair}>
                  {field('engineCapacity', 'Engine capacity (CC)', {placeholder: 'e.g. 1197', keyboardType: 'number-pad', maxLength: 6}, true)}
                  {field('seatingCapacity', 'Seating capacity', {placeholder: 'e.g. 5', keyboardType: 'number-pad', maxLength: 3}, true)}
                </View>
                {selectField('selectedFeatures', 'Vehicle Features', [], !vehicleTypeId)}
              </>)}

              {section('Photos', 'images-outline', <>
                <TouchableOpacity
                  accessibilityRole="button"
                  disabled={pickingPhotos || saving || form.photos.length >= MAX_PHOTOS}
                  onPress={addPhotos}
                  style={[styles.photoPicker, (pickingPhotos || saving || form.photos.length >= MAX_PHOTOS) && styles.disabled]}>
                  <Icon name="cloud-upload-outline" size={26} color={styles.accent.color} />
                  <Text style={styles.photoPickerTitle}>{pickingPhotos ? 'Adding photos…' : 'Choose vehicle photos'}</Text>
                  <Text style={styles.photoHint}>JPG, PNG or WebP · 5 MB each · {form.photos.length}/{MAX_PHOTOS} photos</Text>
                </TouchableOpacity>
                {form.photos.length > 0 && <ScrollView horizontal contentContainerStyle={styles.photoStrip} keyboardShouldPersistTaps="handled">
                  {form.photos.map((uri, index) => <View key={uri} style={styles.photoTile}>
                    <NetworkVehicleImage uri={uri} fallbackUri={uri} style={styles.thumbnail} />
                    {button(`Remove photo ${index + 1}`, () => setForm(current => ({...current, photos: current.photos.filter(photo => photo !== uri)})), styles.photoRemove, saving || pickingPhotos)}
                  </View>)}
                </ScrollView>}
                {listings.find(item => item.id === editingId)?.image ? field('image', 'Existing photo URL', {keyboardType: 'url', autoCapitalize: 'none', autoCorrect: false}) : null}
                {PHOTO_URL.test(form.image.trim()) && <NetworkVehicleImage uri={form.image.trim()} fallbackUri={form.image.trim()} style={styles.thumbnail} />}
              </>)}

              {section('Price & Description', 'pricetag-outline', <>
                {field('title', 'Listing title *', {placeholder: 'e.g. 2024 Maruti Suzuki Swift', maxLength: 80})}
                {field('price', 'Expected price (₹) *', {placeholder: 'e.g. 650000', keyboardType: 'numeric', maxLength: 12})}
                <View style={styles.switchRow}>
                  <Text style={styles.label}>Price is negotiable</Text>
                  <Switch accessibilityLabel="Price is negotiable" value={form.negotiable} disabled={saving} trackColor={{true: '#b91c1c'}} onValueChange={negotiable => setForm(current => ({...current, negotiable}))} />
                </View>
                {field('description', 'Description (optional)', {placeholder: 'Condition, service history and other details', multiline: true, maxLength: 1000})}
              </>)}

              {section('Owner & Location', 'location-outline', <>
                {field('ownerName', 'Owner name', {autoCapitalize: 'words', maxLength: 80})}
                {field('ownerMobile', 'Owner mobile number', {keyboardType: 'phone-pad', maxLength: 20})}
                {!form.locationDetails?.countryId && form.location ? <Text style={styles.note}>Saved location: {form.location}</Text> : null}
                {visible && <LocationFields value={form.locationDetails} disabled={saving} onChange={locationDetails => {setForm(current => ({...current, locationDetails, location: [locationDetails.areaName, locationDetails.cityName, locationDetails.stateName].filter(Boolean).join(', '), pincode: locationDetails.pincode || ''})); setError('');}} />}
                {field('addressLine1', 'Address line 1', {maxLength: 150})}
                {field('addressLine2', 'Address line 2', {maxLength: 150})}
                {field('pincode', 'Pincode', {maxLength: 12})}
              </>)}
            </ScrollView>
            <View style={styles.formFooter}>
              {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
              <Text style={styles.footerNote}>{editingId ? 'This saves the listing on your device only.' : 'This submits the listing online for approval.'}</Text>
              {button(saving ? 'Saving…' : editingId ? 'Save Changes' : 'Save Listing', save, styles.formSave, saving || pickingPhotos)}
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
};

export default MySalesScreen;

const createStyles = colors => StyleSheet.create({
  selectOverlay: {flex: 1, justifyContent: 'center', padding: 24, backgroundColor: 'rgba(0,0,0,0.35)'},
  selectPanel: {maxHeight: '70%', width: '100%', maxWidth: 480, alignSelf: 'center', borderRadius: 16, backgroundColor: colors.surface, overflow: 'hidden'},
  selectHeader: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border},
  selectClose: {width: 48, height: 48, alignItems: 'center', justifyContent: 'center'},
  dropdownOptions: {maxHeight: 300},
  modelPair: {alignItems: 'flex-start'},
  modelOptions: {borderWidth: 1, borderColor: colors.border, borderRadius: 12, backgroundColor: colors.surfaceMuted},
  modelOption: {minHeight: 46, paddingHorizontal: 14, paddingVertical: 12, justifyContent: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border},
  modelOptionText: {fontSize: 14, color: colors.text},
  selectInput: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  accent: {color: colors.background === '#111827' ? '#fda4af' : '#b91c1c'},
  formSection: {gap: 13, padding: 16, borderWidth: 1, borderColor: colors.border, borderRadius: 18, backgroundColor: colors.surface},
  sectionHeader: {flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: 3},
  sectionIcon: {width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: colors.accentSurface},
  sectionTitle: {flex: 1, fontSize: 18, fontWeight: '800', color: colors.text},
  fieldPair: {flexDirection: 'row', flexWrap: 'wrap', gap: 12},
  selectValue: {flex: 1, marginRight: 6},
  pairedField: {flexGrow: 1, flexBasis: 122, justifyContent: 'space-between'},
  switchRow: {minHeight: 50, paddingHorizontal: 12, borderRadius: 12, backgroundColor: colors.surfaceMuted, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8},
  photoPicker: {alignItems: 'center', gap: 7, padding: 18, borderWidth: 1, borderStyle: 'dashed', borderColor: '#e11d48', borderRadius: 14, backgroundColor: colors.accentSurface},
  photoPickerTitle: {fontSize: 15, fontWeight: '700', color: colors.text, textAlign: 'center'},
  photoHint: {fontSize: 12, color: colors.textMuted, textAlign: 'center'},
  photoStrip: {gap: 10},
  photoTile: {width: 116, borderWidth: 1, borderColor: colors.border, borderRadius: 12, overflow: 'hidden'},
  thumbnail: {width: '100%', maxWidth: 116, height: 84, backgroundColor: colors.surfaceMuted, resizeMode: 'cover'},
  photoRemove: {minHeight: 44, paddingHorizontal: 6, justifyContent: 'center', alignItems: 'center'},
  flex: {flex: 1}, container: {flex: 1, backgroundColor: colors.background},
  header: {padding: 20, backgroundColor: colors.surface}, heading: {fontSize: 23, fontWeight: '800', color: colors.text}, subtitle: {fontSize: 13, color: colors.textMuted, marginTop: 5},
  toolbar: {padding: 16, gap: 14}, row: {flexDirection: 'row', gap: 10}, chip: {flex: 1, minHeight: 44, paddingVertical: 12, borderRadius: 10, alignItems: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border}, selected: {backgroundColor: colors.accentSurface, borderColor: '#ef4444'}, chipText: {fontSize: 12, fontWeight: '600', color: colors.textMuted}, selectedText: {color: '#ef4444'},
  primary: {minHeight: 46, paddingHorizontal: 20, borderRadius: 12, backgroundColor: '#ef4444', alignItems: 'center', justifyContent: 'center'}, primaryText: {fontSize: 14, fontWeight: '700', color: '#fff'}, disabled: {opacity: 0.5}, note: {fontSize: 12, color: colors.textMuted, lineHeight: 18},
  list: {paddingHorizontal: 16, paddingBottom: 24, flexGrow: 1}, card: {backgroundColor: colors.surface, padding: 12, borderRadius: 16, marginBottom: 14, elevation: 2}, image: {width: 100, height: 110, borderRadius: 12, backgroundColor: colors.surfaceMuted, resizeMode: 'cover'}, placeholder: {alignItems: 'center', justifyContent: 'center'}, info: {flex: 1}, statusRow: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, justifyContent: 'space-between'}, category: {fontSize: 10, color: colors.textMuted}, badge: {fontSize: 10, fontWeight: '700', color: '#15803d', backgroundColor: '#dcfce7', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6}, soldBadge: {color: colors.textMuted, backgroundColor: colors.surfaceMuted}, vehicleTitle: {fontSize: 15, fontWeight: '700', color: colors.text, marginTop: 7}, details: {fontSize: 12, color: colors.textMuted, marginTop: 5}, price: {fontSize: 17, fontWeight: '800', color: '#ef4444', marginTop: 7}, locationRow: {flexDirection: 'row', alignItems: 'center', gap: 4, marginVertical: 12}, location: {fontSize: 12, color: colors.textMuted, flex: 1},
  actions: {flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1, borderTopColor: colors.border, justifyContent: 'space-between'}, action: {minHeight: 44, justifyContent: 'center', paddingHorizontal: 8}, actionText: {fontSize: 12, fontWeight: '600', color: '#ef4444'},
  empty: {flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 36, gap: 16}, emptyIcon: {width: 96, height: 96, borderRadius: 48, backgroundColor: colors.accentSurface, alignItems: 'center', justifyContent: 'center'}, emptyTitle: {fontSize: 20, fontWeight: '700', color: colors.text, textAlign: 'center'}, emptyText: {fontSize: 14, color: colors.textMuted, lineHeight: 22, textAlign: 'center'},
  formHeader: {paddingHorizontal: 20, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border},
  formTitle: {flex: 1, fontSize: 23, fontWeight: '800', color: colors.text},
  closeButton: {minHeight: 44, minWidth: 64, paddingHorizontal: 12, justifyContent: 'center', alignItems: 'center', borderRadius: 10, backgroundColor: colors.accentSurface},
  form: {width: '100%', maxWidth: 640, alignSelf: 'center', padding: 14, gap: 14},
  field: {gap: 7},
  label: {fontSize: 13, fontWeight: '600', color: colors.text},
  input: {minHeight: 50, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 12, backgroundColor: colors.surfaceMuted, color: colors.text, fontSize: 14},
  multiline: {minHeight: 110, textAlignVertical: 'top'},
  formFooter: {paddingHorizontal: 16, paddingVertical: 10, gap: 6, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border},
  footerNote: {fontSize: 12, color: colors.textMuted, textAlign: 'center'},
  formSave: {width: '100%', maxWidth: 612, alignSelf: 'center', minHeight: 50, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 12, backgroundColor: '#b91c1c', alignItems: 'center', justifyContent: 'center'},
  error: {fontSize: 13, color: colors.background === '#111827' ? '#fda4af' : '#b91c1c', textAlign: 'center'},
});
