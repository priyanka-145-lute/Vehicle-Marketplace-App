import React, {useEffect, useRef, useState} from 'react';
import {ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useSelector} from 'react-redux';
import Icon from 'react-native-vector-icons/Ionicons';
import NetworkVehicleImage from '../components/NetworkVehicleImage';
import LocationFields from '../components/LocationFields';
import GoogleMapBox from '../components/GoogleMapBox';
import {BASE_URL, useDeleteGalleryImageMutation, useGetBusinessProfileQuery, useGetMyGalleryQuery, useGetSubBusinessServicesQuery, useSaveBusinessDetailsMutation, useSaveBusinessServiceMutation, useSaveGalleryMutation} from '../redux/api';
import {getBusinessBannerUrl, mapSubBusinessServices, selectOwnedBusiness} from '../data/businessServices';
import {isBusinessApproved} from '../redux/businessProfileResult';
import {useThemeStyles} from '../theme/colors';

const EMPTY_SERVICE = {name: '', description: '', image: ''};
const EMPTY_BUSINESS = {name: '', address: '', city: '', district: '', pincode: '', mapLink: '', shortDescription: '', longDescription: '', image: ''};
const SECTIONS = {
  VendorBusinessDetails: {title: 'Business Details', icon: 'storefront-outline', empty: EMPTY_BUSINESS},
  VendorServices: {title: 'Services', icon: 'construct-outline', empty: []},
  VendorImages: {title: 'Images', icon: 'images-outline', empty: []},
};
const SETUP_OPTIONS = [
  {name: 'VendorBusinessProfile', title: 'Business Profile', icon: 'person-outline'},
  ...Object.entries(SECTIONS).filter(([name]) => name !== 'VendorBusinessDetails').map(([name, {title, icon}]) => ({name, title: `Add ${title}`, icon})),
];
const MAX_IMAGES = 10;
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const isRemoteImage = uri => /^https?:\/\//i.test(uri);
const galleryImageUrl = path => isRemoteImage(path) ? path : `${BASE_URL.replace(/\/api\/$/, '/')}${path.replace(/^\/+/, '')}`;
const galleryErrorLabel = error => {
  const status = error?.status;
  if (Number.isInteger(status) && status >= 100 && status <= 599) {
    return status >= 200 && status < 300 ? `HTTP ${status} - Unexpected API response` : `HTTP ${status}`;
  }
  if (status === 'FETCH_ERROR') {return 'Network error';}
  if (status === 'TIMEOUT_ERROR') {return 'Request timed out';}
  if (status === 'PARSING_ERROR') {return 'Invalid JSON response';}
  return 'Request failed';
};
const businessText = value => value == null ? '' : String(value);
const mapBusinessDetails = business => {
  return {
    name: businessText(business.BusinessName), address: businessText(business.BusinessAddress),
    city: businessText(business.City), district: businessText(business.District), pincode: businessText(business.Pincode),
    mapLink: businessText(business.MapLink), shortDescription: businessText(business.ShortDescription),
    longDescription: businessText(business.LongDescription),
    image: getBusinessBannerUrl(business.BannerImage),
  };
};

function imageUpload(uri) {
  const name = uri.split('/').pop();
  const extension = name.match(/\.(jpe?g|png|webp)$/i)?.[1].toLowerCase();
  const type = extension ? `image/${extension === 'jpg' ? 'jpeg' : extension}` : 'application/octet-stream';
  return {uri, name, type};
}

async function selectImages(limit) {
  const {pick, keepLocalCopy} = require('@react-native-documents/picker');
  const isAndroid = Platform.OS === 'android';
  const type = isAndroid ? 'image/*' : ['public.jpeg', 'public.png', 'org.webmproject.webp'];
  const files = await pick({type, allowMultiSelection: limit > 1});
  if (files.length > limit || files.some(file =>
    !file.hasRequestedType || (isAndroid && !PHOTO_TYPES.includes(file.type)) || !file.size || file.size > 5 * 1024 * 1024
  )) {
    throw new Error(`Choose up to ${limit} JPG, PNG or WebP images, up to 5 MB each.`);
  }
  const prefix = `vendor-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  // shortcut: removing a saved image unlinks it from the form, until local file cleanup is available.
  const copies = await keepLocalCopy({
    destination: 'documentDirectory',
    files: files.map((file, index) => ({
      uri: file.uri,
      fileName: `${prefix}-${index}${file.name?.match(/\.(jpe?g|png|webp)$/i)?.[0] || ''}`,
    })),
  });
  return {images: copies.filter(copy => copy.status === 'success').map(copy => copy.localUri), requested: files.length};
}

export default function VendorSetup({route, navigation, accountId, Page, Button}) {
  const {colors, styles} = useThemeStyles(createStyles);
  const sessionUserId = useSelector(state => state.auth.session?.userId);
  const [saveBusinessDetails] = useSaveBusinessDetailsMutation();
  const [saveBusinessService] = useSaveBusinessServiceMutation();
  const [saveGallery] = useSaveGalleryMutation();
  const [deleteGalleryImage] = useDeleteGalleryImageMutation();
  const section = SECTIONS[route.name];
  const selectedId = route.params?.businessProfileId;
  const storageKey = section && accountId ? `vehicle-vendor-setup:${accountId}:${route.name}${selectedId != null ? `:${selectedId}` : ''}` : null;
  const [data, setData] = useState(undefined);
  const [loadFailed, setLoadFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [service, setService] = useState(null);
  const [changingLocation, setChangingLocation] = useState(false);
  const [detailsSaved, setDetailsSaved] = useState(false);
  const openedBusinessEdit = useRef(false);
  const working = useRef(false);
  const isImages = route.name === 'VendorImages';
  const isServices = route.name === 'VendorServices';
  const isBusinessDetails = route.name === 'VendorBusinessDetails';
  const businessProfile = useGetBusinessProfileQuery(undefined, {
    skip: (!isImages && !isServices && !isBusinessDetails && selectedId == null) || !accountId,
    refetchOnMountOrArgChange: true,
  });
  const profile = businessProfile.currentData;
  const chosenBusiness = selectOwnedBusiness(profile, selectedId, sessionUserId);
  const business = selectedId == null || isBusinessApproved(chosenBusiness?.ApprovalStatus) ? chosenBusiness : undefined;
  const savedBusiness = business ? mapBusinessDetails(business) : undefined;
  const lastVerifiedBusiness = isBusinessDetails && businessProfile.isError &&
    sessionUserId != null && business?.UserID != null && String(business.UserID) === String(sessionUserId);
  // Business Profile now opens this screen directly in edit mode. Only start
  // the edit once, after a successful lookup, so save/retry cannot reopen it.
  useEffect(() => {
    if (isBusinessDetails && !openedBusinessEdit.current && !businessProfile.isFetching && !businessProfile.isError && savedBusiness) {
      openedBusinessEdit.current = true;
      setData(savedBusiness);
      setChangingLocation(!savedBusiness.city || !savedBusiness.pincode);
    }
  }, [isBusinessDetails, businessProfile.isFetching, businessProfile.isError, savedBusiness]);
  const serviceProfileId = isServices && business && !businessProfile.isError ? String(business.BusinessProfileID) : undefined;
  const subServices = useGetSubBusinessServicesQuery(serviceProfileId, {skip: !serviceProfileId || !accountId, refetchOnMountOrArgChange: true});
  const serviceRows = mapSubBusinessServices(subServices.currentData, serviceProfileId);
  const servicesLoading = businessProfile.isFetching || (serviceProfileId && (subServices.isFetching || (!subServices.currentData && !subServices.isError)));
  const galleryProfileId = isImages && business && !businessProfile.isError ? String(business.BusinessProfileID) : undefined;
  const gallery = useGetMyGalleryQuery(galleryProfileId, {skip: !galleryProfileId || !accountId, refetchOnMountOrArgChange: true});
  const galleryLoading = isImages && (businessProfile.isFetching || (!profile && !businessProfile.isError) || Boolean(galleryProfileId && (gallery.isFetching || (!gallery.currentData && !gallery.isError))));
  const galleryReady = Boolean(galleryProfileId) && !galleryLoading && !gallery.isError;
  const uploadedImages = (galleryProfileId && Array.isArray(gallery.currentData?.data) ? gallery.currentData.data : [])
    .filter(item => typeof item?.imagePath === 'string' && item.imagePath.trim() && ((selectedId == null && item.businessProfileID == null) || String(item.businessProfileID) === galleryProfileId))
    .map(item => ({uri: galleryImageUrl(item.imagePath.trim()), id: item.galleryID}));
  const galleryImages = isImages && data ? [...uploadedImages, ...data.map(uri => ({uri}))] : [];

  useEffect(() => {
    if (!storageKey || !isImages) {return;}
    let active = true;
    AsyncStorage.getItem(storageKey).then(raw => {
      const value = raw === null ? section.empty : JSON.parse(raw);
      const valid = Array.isArray(value) && value.every(uri => typeof uri === 'string');
      if (!valid) {throw new Error('Invalid vendor setup');}
      if (active) {setData(value.filter(uri => !isRemoteImage(uri)));}
    }).catch(() => {if (active) {setLoadFailed(true);}});
    return () => {active = false;};
  }, [storageKey, section, isImages, retry]);

  const run = async (action, failureMessage) => {
    if (working.current) {return;}
    working.current = true;
    setBusy(true);
    setError('');
    try {await action();} catch (failure) {
      if (failure?.code !== 'OPERATION_CANCELED') {setError(failureMessage || failure?.data?.message || failure?.message || 'Please try again.');}
    } finally {
      working.current = false;
      setBusy(false);
    }
  };
  const save = (next, onSaved) => run(async () => {
    await AsyncStorage.setItem(storageKey, JSON.stringify(next));
    setData(next);
    onSaved();
  }, 'Could not save your changes. Please try again.');
  const addImages = (limit, update) => run(async () => {
    const {images, requested} = await selectImages(limit);
    if (images.length) {update(images);}
    if (images.length < requested) {setError('Some images could not be added. Select them again.');}
  });

  const field = (label, value, onChangeText, options) => <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <TextInput accessibilityLabel={label} style={[styles.input, options?.multiline && styles.multiline]} placeholderTextColor={colors.textMuted} value={value} onChangeText={onChangeText} editable={!busy} {...options} />
  </View>;
  const outline = (label, icon, onPress, disabled = busy, style) => (
    <TouchableOpacity accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.outline, style, disabled && styles.disabled]}>
      {icon && <Icon name={icon} size={20} color={colors.text} />}<Text style={styles.label}>{label}</Text>
    </TouchableOpacity>
  );
  const image = (uri, style) => <NetworkVehicleImage uri={uri} fallbackUri={uri} style={style} />;
  const updateBanner = uri => setData(current => ({...current, image: uri}));
  const updateBusinessLocation = locationDetails => setData(current => {
    const city = locationDetails.cityName || '';
    let district = current.district;
    if (city && city.toLowerCase() !== current.city.toLowerCase()) {
      district = city.toLowerCase() === savedBusiness?.city.toLowerCase() ? savedBusiness.district : '';
    }
    return {...current, locationDetails, city, pincode: locationDetails.pincode || '', district};
  });
  const imageField = (uri, label, update) => (
    <View style={styles.field}>
      {uri ? image(uri, styles.banner) : null}
      {outline(uri ? `Change ${label}` : `Add ${label}`, 'image-outline', () => addImages(1, ([next]) => update(next)), busy, !uri && styles.tallPicker)}
      {uri ? outline(`Remove ${label}`, 'trash-outline', () => update('')) : null}
    </View>
  );
  const saveService = () => {
    const name = service.name.trim();
    if (!name) {setError('Enter a service name.'); return;}
    if (service.image && isRemoteImage(service.image)) {setError('Please select an image from your device.'); return;}
    run(async () => {
      // Read the current authenticated profile before uploading, not a cached empty response.
      const profile = await businessProfile.refetch().unwrap();
      const business = selectOwnedBusiness(profile, selectedId, sessionUserId);
      if (!business || (selectedId != null && !isBusinessApproved(business.ApprovalStatus))) {throw new Error('A business profile is required to save services.');}
      const description = service.description.trim();
      const body = new FormData();
      body.append('BusinessProfileID', String(business.BusinessProfileID));
      body.append('ServicesName', name);
      body.append('Short_description', description);
      if (service.image) {body.append('ServiceImageFile', imageUpload(service.image));}
      const response = await saveBusinessService(body).unwrap();
      if (response?.status !== true) {throw new Error(response?.message || 'Could not save your service.');}
      // SaveBusinessService invalidates the backend query, which reloads the saved rows.
      setService(null);
    });
  };
  const saveImages = () => {
    if (!data.length) {save(data, navigation.goBack); return;}
    const profileId = galleryProfileId;
    if (!profileId) {setError('A business profile is required to upload gallery images.'); return;}

    run(async () => {
      const body = new FormData();
      for (const uri of data) {body.append('Images', imageUpload(uri));}
      body.append('BusinessProfileID', String(profileId));
      const response = await saveGallery(body).unwrap();
      if (response?.status !== true) {
        throw new Error(response?.message || 'Could not upload gallery images.');
      }
      setData([]);
      await AsyncStorage.setItem(storageKey, '[]');
      navigation.goBack();
    });
  };
  const removeGalleryImage = ({id, uri}) => {
    if (!isRemoteImage(uri)) {
      setData(current => current.filter(item => item !== uri));
      return;
    }
    Alert.alert('Delete image?', 'This will remove the image from your business gallery.', [
      {text: 'Cancel', style: 'cancel'},
      {text: 'Delete', style: 'destructive', onPress: () => run(async () => {
        await deleteGalleryImage(id).unwrap();
      })},
    ]);
  };
  const saveBusiness = () => {
    if (businessProfile.isError || businessProfile.isFetching || !savedBusiness) {
      setError('Could not verify your business profile. Please try again.');
      return;
    }
    const {image: banner} = data;
    const next = {
      ...data, name: data.name.trim(), address: data.address.trim(),
      city: data.city.trim(), district: data.district.trim(), pincode: data.pincode.trim(),
      mapLink: data.mapLink.trim(), shortDescription: data.shortDescription.trim(),
      longDescription: data.longDescription.trim(),
    };
    if (next.mapLink && !/^https?:\/\/[^\s/?#]+(?:[/?#][^\s]*)?$/i.test(next.mapLink)) {
      setError('Enter a valid map link starting with https:// or http://.');
      return;
    }
    if (next.pincode && !/^\d{6}$/.test(next.pincode)) {
      setError('Select a location with a valid pincode.');
      return;
    }

    run(async () => {
      const body = new FormData();
      const fields = {
        BusinessName: next.name, BusinessAddress: next.address, MapLink: next.mapLink,
        City: next.city, District: next.district, Pincode: next.pincode,
        ShortDescription: next.shortDescription, LongDescription: next.longDescription,
        BusinessProfileID: String(business.BusinessProfileID),
      };
      for (const [key, value] of Object.entries(fields)) {body.append(key, value);}
      if (banner && !isRemoteImage(banner)) {body.append('BannerFile', imageUpload(banner));}
      const response = await saveBusinessDetails(body).unwrap();
      const result = response?.data?.[0];
      if (response?.success !== true || (result?.Status != null && result.Status !== 1)) {
        throw new Error(result?.Message || (response?.success === false ? response.message : '') || 'Could not save business details.');
      }
      // Show the refreshed backend values rather than a locally saved draft.
      setDetailsSaved(true);
      setData(undefined);
      setChangingLocation(false);
      await businessProfile.refetch();
    });
  };

  return <Page title={section?.title || 'Business Setup'} navigation={navigation}>
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {!section ? <>
          {selectedId != null && (businessProfile.isFetching && !profile ? <ActivityIndicator accessibilityLabel="Loading business profile" color="#ef4444" /> : businessProfile.isError || !business ? <>
            <Text accessibilityRole="alert" style={styles.error}>Could not verify an approved business profile.</Text>
            <Button title="Try Again" onPress={businessProfile.refetch} />
          </> : null)}
          {(selectedId == null || (business && !businessProfile.isError)) &&
          <View style={styles.card}>
            {SETUP_OPTIONS.map(({name, title, icon}) => <TouchableOpacity key={name} accessibilityRole="button" accessibilityLabel={title} onPress={() => navigation.navigate(name, route.params)} style={styles.menuRow}>
              <View style={styles.menuIcon}><Icon name={icon} size={22} color={colors.text} /></View>
              <Text style={[styles.label, styles.flex]}>{title}</Text>
              <Icon name="chevron-forward" size={18} color={colors.textMuted} />
            </TouchableOpacity>)}
          </View>}

        </> : !storageKey ? <Text accessibilityRole="alert" style={styles.error}>Could not identify your account.</Text>
          : loadFailed ? <>
            <Text accessibilityRole="alert" style={styles.error}>Could not load {section.title.toLowerCase()}.</Text>
            <Button title="Try Again" onPress={() => {setLoadFailed(false); setRetry(value => value + 1);}} />
          </> : isBusinessDetails && data === undefined ? (
            businessProfile.isFetching || (!profile && !businessProfile.isError) ? <ActivityIndicator accessibilityLabel="Loading business details" color="#ef4444" /> : (businessProfile.isError && !lastVerifiedBusiness) || !savedBusiness ? <>
              <Text accessibilityRole="alert" style={styles.error}>{businessProfile.isError ? 'Could not load business details.' : 'No business profile found.'}</Text>
              <Button title="Try Again" onPress={businessProfile.refetch} />
            </> : <>
              {lastVerifiedBusiness && <>
                <Text accessibilityRole="alert" style={styles.error}>{detailsSaved ? 'Business details saved. Latest details could not be refreshed. Showing last loaded details.' : 'Latest details could not be refreshed. Showing last loaded details.'}</Text>
                <Button title="Try Again" onPress={businessProfile.refetch} />
              </>}
              <View style={[styles.card, styles.form]}>
                {savedBusiness.image ? image(savedBusiness.image, styles.banner) : <View accessibilityLabel="No banner image added" style={[styles.banner, styles.emptyBanner]}><Icon name="image-outline" size={36} color={colors.textMuted} /></View>}
                {[
                  ['Business name', 'name'], ['Address', 'address'], ['Map link', 'mapLink'],
                  ['City', 'city'], ['District', 'district'], ['Pincode', 'pincode'],
                  ['Short description', 'shortDescription'], ['Long description', 'longDescription'],
                ].map(([label, key]) => <View key={key} style={styles.field}>
                  <Text style={styles.label}>{key === 'mapLink' && savedBusiness.mapLink ? 'Location' : label}</Text>
                  {key === 'mapLink' && savedBusiness.mapLink
                    ? <GoogleMapBox mapLink={savedBusiness.mapLink} address={[savedBusiness.address, savedBusiness.city, savedBusiness.pincode].filter(Boolean).join(', ')} />
                    : <Text style={styles.note}>{savedBusiness[key] || 'Not added'}</Text>}
                </View>)}
              </View>
              <Button title="Edit" disabled={busy || businessProfile.isError} onPress={() => {setError(''); setDetailsSaved(false); setData(savedBusiness); setChangingLocation(!savedBusiness.city || !savedBusiness.pincode);}} />
            </>
          ) : data === undefined && !isServices ? <ActivityIndicator accessibilityLabel={`Loading ${section.title.toLowerCase()}`} color="#ef4444" />
          : isImages ? <>
            {galleryLoading ? <ActivityIndicator accessibilityLabel="Loading gallery" color="#ef4444" /> : businessProfile.isError || !galleryProfileId ? <>
              <Text accessibilityRole="alert" style={styles.error}>{businessProfile.isError ? 'Could not load your business profile.' : 'A business profile is required to load gallery images.'}</Text>
              <Button title="Try Again" onPress={businessProfile.refetch} />
            </> : gallery.isError ? <>
              <Text accessibilityRole="alert" style={styles.error}>Could not load your gallery images.</Text>
              <Text accessibilityLabel="Gallery API error status" style={styles.note}>{galleryErrorLabel(gallery.error)}</Text>
              <Button title="Retry Gallery" onPress={gallery.refetch} />
            </> : !galleryImages.length && <Text style={styles.note}>No images added yet.</Text>}
            <View style={styles.grid}>
              {galleryImages.map(({uri, id}, index) => <View key={id > 0 ? `gallery:${id}` : uri} style={styles.tile}>
                {image(uri, styles.tileImage)}
                {(id > 0 || !isRemoteImage(uri)) && <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Remove image ${index + 1}`} disabled={busy || (id > 0 && !galleryReady)} onPress={() => removeGalleryImage({id, uri})} style={styles.removeImage}>
                  <Icon name="close" size={17} color="#b91c1c" />
                </TouchableOpacity>}
              </View>)}
            </View>
            {outline('Add image', 'add-outline', () => addImages(MAX_IMAGES - galleryImages.length, images => setData(current => [...current, ...images])), busy || !galleryReady || galleryImages.length >= MAX_IMAGES)}
            <Button title="Save Images" disabled={busy || !galleryReady} onPress={saveImages} />
          </> : isServices ? <>
            {servicesLoading ? <ActivityIndicator accessibilityLabel="Loading business services" color="#ef4444" /> : businessProfile.isError || !serviceProfileId ? <>
              <Text accessibilityRole="alert" style={styles.error}>{businessProfile.isError ? 'Could not load your business profile.' : 'A business profile is required to save services.'}</Text>
              <Button title="Retry Business Profile" onPress={businessProfile.refetch} />
            </> : subServices.isError ? <>
              <Text accessibilityRole="alert" style={styles.error}>Could not load your services.</Text>
              <Button title="Retry Services" onPress={subServices.refetch} />
            </> : !serviceRows.length && !service ? <Text style={styles.note}>No services added yet.</Text> : null}
            {serviceRows.map((item, index) => <View key={index} style={[styles.card, styles.serviceRow]}>
              {item.image ? image(item.image, styles.serviceImage) : null}
              <View style={styles.flex}><Text style={styles.label}>{item.name}</Text><Text style={styles.note}>{item.description}</Text></View>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Edit ${item.name}`} disabled={busy} style={styles.iconButton} onPress={() => setError('Editing a published service requires a backend update API.')}><Icon name="create-outline" size={20} color={colors.text} /></TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Remove ${item.name}`} disabled={busy || Boolean(service)} style={styles.iconButton} onPress={() => setError('Removing a published service requires a backend delete API.')}><Icon name="trash-outline" size={20} color={colors.text} /></TouchableOpacity>
            </View>)}
            {service ? <View style={[styles.card, styles.form]}>
              {imageField(service.image, 'service image', uri => setService(current => ({...current, image: uri})))}
              {field('Service name', service.name, name => setService(current => ({...current, name})), {maxLength: 80})}
              {field('Short description', service.description, description => setService(current => ({...current, description})), {multiline: true, maxLength: 120})}
              <Button title="Save Service" disabled={busy || businessProfile.isFetching || businessProfile.isError} onPress={saveService} />
              {outline('Cancel', null, () => {setError(''); setService(null);})}
            </View> : outline('Add service', 'add-outline', () => {setError(''); setService({...EMPTY_SERVICE});}, busy || !serviceProfileId || Boolean(servicesLoading))}
          </> : <>
            <View style={[styles.card, styles.form]}>
              {data.image ? <View>
                {image(data.image, styles.banner)}
                <View style={styles.bannerActions}>
                  <TouchableOpacity accessibilityRole="button" accessibilityLabel="Change banner image" disabled={busy} onPress={() => addImages(1, ([uri]) => updateBanner(uri))} style={[styles.iconButton, styles.bannerAction]}>
                    <Icon name="create-outline" size={22} color="#222" />
                  </TouchableOpacity>
                  {!isRemoteImage(data.image) && <TouchableOpacity accessibilityRole="button" accessibilityLabel="Remove banner image" disabled={busy} onPress={() => updateBanner(savedBusiness?.image || '')} style={[styles.iconButton, styles.bannerAction]}>
                    <Icon name="trash-outline" size={22} color="#b91c1c" />
                  </TouchableOpacity>}
                </View>
              </View> : imageField('', 'banner image', updateBanner)}
              {field('Business name', data.name, name => setData(current => ({...current, name})), {maxLength: 80})}
              {field('Address', data.address, address => setData(current => ({...current, address})), {multiline: true, maxLength: 300})}
              {field('Map link', data.mapLink, mapLink => setData(current => ({...current, mapLink})), {placeholder: 'https://maps.google.com/...', keyboardType: 'url', autoCapitalize: 'none', autoCorrect: false, maxLength: 2048})}
              <View style={styles.field}><Text style={styles.label}>City</Text><Text style={styles.note}>{data.city || 'Not added'}</Text></View>
              {field('District', data.district, district => setData(current => ({...current, district})), {maxLength: 80})}
              <View style={styles.field}><Text style={styles.label}>Pincode</Text><Text style={styles.note}>{data.pincode || 'Not added'}</Text></View>
              {changingLocation ? <LocationFields value={data.locationDetails} disabled={busy} onChange={updateBusinessLocation} /> : outline('Change location', 'location-outline', () => setChangingLocation(true))}
              {field('Short description', data.shortDescription, shortDescription => setData(current => ({...current, shortDescription})), {multiline: true, maxLength: 120})}
              {field('Long description', data.longDescription, longDescription => setData(current => ({...current, longDescription})), {multiline: true, maxLength: 1000})}
            </View>
            <Button title="Save Business Details" disabled={busy || businessProfile.isFetching || businessProfile.isError || !savedBusiness} onPress={saveBusiness} />
            {outline('Cancel', null, () => {setData(undefined); setChangingLocation(false); setError('');})}
          </>}
        {busy && <ActivityIndicator accessibilityLabel="Working" color="#ef4444" />}
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  </Page>;
}

const createStyles = colors => StyleSheet.create({
  flex: {flex: 1},
  content: {padding: 16, paddingBottom: 28, gap: 14, width: '100%', maxWidth: 640, alignSelf: 'center'},
  card: {borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, overflow: 'hidden'},
  menuRow: {minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border},
  menuIcon: {width: 40, height: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentSurface, borderRadius: 12},
  form: {padding: 14, gap: 12},
  field: {gap: 6},
  label: {fontSize: 15, fontWeight: '700', color: colors.text},
  note: {fontSize: 13, color: colors.textMuted},
  error: {fontSize: 13, color: colors.text, backgroundColor: colors.accentSurface, padding: 10, borderRadius: 10},
  input: {minHeight: 46, borderColor: colors.border, borderWidth: 1, borderRadius: 10, backgroundColor: colors.surfaceMuted, color: colors.text, paddingHorizontal: 12, paddingVertical: 8},
  multiline: {minHeight: 76, textAlignVertical: 'top'},
  outline: {minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 10, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.textMuted, backgroundColor: colors.accentSurface},
  disabled: {opacity: 0.5},
  grid: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
  tile: {width: '48%', aspectRatio: 1.5, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.surfaceMuted},
  tileImage: {width: '100%', height: '100%', resizeMode: 'cover'},
  removeImage: {position: 'absolute', top: 4, right: 4, width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center'},
  banner: {width: '100%', height: 190, borderRadius: 12, resizeMode: 'cover'},
  emptyBanner: {backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center'},
  bannerActions: {position: 'absolute', top: 8, right: 8, flexDirection: 'row', gap: 8},
  bannerAction: {borderRadius: 22, backgroundColor: '#fff'},
  tallPicker: {minHeight: 132},
  serviceRow: {flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10},
  serviceImage: {width: 54, height: 54, borderRadius: 8},
  iconButton: {width: 44, height: 44, justifyContent: 'center', alignItems: 'center'},
});
