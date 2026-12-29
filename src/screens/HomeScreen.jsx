import {useThemeStyles} from '../theme/colors';
import React, {useContext, useEffect, useMemo, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  SafeAreaView,
  ScrollView,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Icon from 'react-native-vector-icons/Ionicons';

import Header from '../components/Header';
import SearchBar from '../components/SearchBar';
import BannerSlider from '../components/BannerSlider';
import CategoryCard from '../components/CategoryCard';

import {getVehicleType, VEHICLE_TYPE_IDS} from '../data/latestVehicles';
import {useGetHomeVehicleCategoriesQuery, useGetDashboardServicesQuery} from '../redux/api';
import {AccountLogoutContext} from './AccountScreens';
import {useTheme} from '../context/ThemeContext';

const SAVED_SEARCHES_KEY = 'vehicle-saved-searches';
const SERVICE_REFRESH_MS = 15000;
const vehicleCategoryImages = {
  '2wheeler': require('../assets/images/categories/two-wheeler.jpg'),
  '4wheeler': require('../assets/images/categories/four-wheeler.jpg'),
  other: require('../assets/images/categories/commercial-vehicle.jpg'),
};
const serviceCategoryImages = {
  '2wheeler': require('../assets/images/categories/two-wheeler-services.jpg'),
  '4wheeler': require('../assets/images/categories/four-wheeler-services.jpg'),
  other: require('../assets/images/categories/commercial-vehicle-services.jpg'),
};

const serviceErrorLabel = error => {
  const status = error?.status;
  if (Number.isInteger(status) && status >= 100 && status <= 599) {
    return status >= 200 && status < 300 ? `HTTP ${status} - Unexpected API response` : `HTTP ${status}`;
  }
  switch (status) {
    case 'FETCH_ERROR': return 'Network error (FETCH_ERROR)';
    case 'TIMEOUT_ERROR': return 'Request timed out (TIMEOUT_ERROR)';
    case 'PARSING_ERROR': return Number.isInteger(error.originalStatus) && error.originalStatus >= 100 && error.originalStatus <= 599
      ? `HTTP ${error.originalStatus} - Invalid JSON response (PARSING_ERROR)` : 'Invalid JSON response (PARSING_ERROR)';
    case 'CUSTOM_ERROR': return 'Request error (CUSTOM_ERROR)';
    default: return 'Request failed (status unavailable)';
  }
};

const HomeScreen = ({navigation}) => {
  const {styles} = useThemeStyles(createStyles);

  const logout = useContext(AccountLogoutContext);
  const {isDark} = useTheme();
  const [search, setSearch] = useState('');
  const [homeFocused, setHomeFocused] = useState(() => navigation.isFocused?.() ?? true);
  const {data, isLoading, isError, refetch} = useGetHomeVehicleCategoriesQuery();
  const {currentData: serviceData, isLoading: servicesLoading, isError: servicesError, error: servicesErrorDetail, refetch: retryServices} = useGetDashboardServicesQuery(undefined, {
    refetchOnMountOrArgChange: true,
    pollingInterval: homeFocused ? SERVICE_REFRESH_MS : 0,
  });
  useEffect(() => {
    const unsubscribeFocus = navigation.addListener?.('focus', () => {
      setHomeFocused(true);
      retryServices?.();
    });
    const unsubscribeBlur = navigation.addListener?.('blur', () => setHomeFocused(false));
    return () => {unsubscribeFocus?.(); unsubscribeBlur?.();};
  }, [navigation, retryServices]);
  const vehicleCategories = useMemo(() => data?.success === true && Array.isArray(data.data)
    ? data.data.filter(item => item?.VEHICLETYPEID != null && getVehicleType(item.VEHICLETYPENAME)).map(item => ({
      ...item,
      id: `vehicle-category-${item.VEHICLETYPEID}`,
      title: item.VEHICLETYPENAME,
      subtitle: item.DESCRIPTION,
      image: vehicleCategoryImages[getVehicleType(item.VEHICLETYPENAME)],
      type: getVehicleType(item.VEHICLETYPENAME),
    })) : [], [data]);
  const serviceCategories = useMemo(() => {
    if (servicesError || serviceData?.success !== true || !Array.isArray(serviceData.data)) {return [];}
    return serviceData.data.filter(item => item && Number.isSafeInteger(Number(item.VEHICLETYPEID)) && Number(item.VEHICLETYPEID) > 0 && typeof item.VEHICLETYPESERVICES === 'string' && item.VEHICLETYPESERVICES.trim()).map(item => {
      const type = Object.keys(VEHICLE_TYPE_IDS).find(key => VEHICLE_TYPE_IDS[key] === Number(item.VEHICLETYPEID))
        ?? getVehicleType(item.VEHICLETYPESERVICES.trim().replace(/\s+services+$/i, ''));
      return {
        id: `service-category-${item.VEHICLETYPEID}`,
        VEHICLETYPEID: item.VEHICLETYPEID,
        title: item.VEHICLETYPESERVICES,
        subtitle: typeof item.DESCRIPTION === 'string' ? item.DESCRIPTION : '',
        type: 'services',
        image: serviceCategoryImages[type],
      };
    });
  }, [serviceData, servicesError]);
  const filteredCategories = useMemo(() => {
    const query = search.trim().toLowerCase();
    const categories = [...vehicleCategories, ...serviceCategories];
    if (!query) {return categories;}
    return categories.filter(item => `${item.title} ${item.subtitle}`.toLowerCase().includes(query));
  }, [search, vehicleCategories, serviceCategories]);
  const visibleServices = filteredCategories.filter(item => item.type === 'services');
  const visibleVehicles = filteredCategories.filter(item => item.type !== 'services');
  const searching = Boolean(search.trim());
  const saveSearch = async () => {
    const query = search.trim();
    if (!query) {return;}
    try {
      const saved = JSON.parse(await AsyncStorage.getItem(SAVED_SEARCHES_KEY) || '[]');
      const next = [query, ...saved.filter(item => item.toLowerCase() !== query.toLowerCase())].slice(0, 8);
      await AsyncStorage.setItem(SAVED_SEARCHES_KEY, JSON.stringify(next));
      Alert.alert('Search saved', `“${query}” was added to Saved Searches.`);
    } catch {
      Alert.alert('Could not save search', 'Please try again.');
    }
  };

  return (
    <SafeAreaView style={[styles.container, isDark && styles.containerDark]}>

      <Header
        onHeartPress={() => navigation.navigate('Wishlist')}
        onNotificationPress={() => navigation.navigate('Notifications')}
        onSavedSearchesPress={() => navigation.navigate('SavedSearches')}
        onSettingsPress={() => Linking.openSettings()}
        onHelpPress={() => navigation.navigate('HelpSupport')}
        onLogoutPress={() => Alert.alert('Log out?', 'You will return to the sign-in flow.', [{text: 'Cancel', style: 'cancel'}, {text: 'Log Out', style: 'destructive', onPress: logout}])}
      />

      <SearchBar value={search} onChangeText={setSearch} onSaveSearch={saveSearch} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContainer}>

        {/* Banner */}
        <View style={styles.bannerWrapper}>
          <BannerSlider />
        </View>

        {/* Buy / Sale */}
        {(!searching || visibleVehicles.length > 0) && <View style={[styles.section, isDark && styles.sectionDark]}>
          <View style={styles.sectionHeading}>
            <View style={styles.sectionIcon}><Icon name="car-sport" size={20} color="#ffffff" /></View>
            <View style={styles.sectionHeadingText}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>Buy / Sale</Text>
              <Text style={styles.sectionSubtitle}>Find your next vehicle</Text>
            </View>
          </View>

          {isLoading ? <ActivityIndicator accessibilityLabel="Loading vehicle categories" color="#ef4444" style={styles.categoryStatus} /> : isError ? (
            <View style={styles.categoryStatus}>
              <Text style={styles.statusText}>Could not load vehicle categories.</Text>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Retry vehicle categories" onPress={refetch} style={styles.retryButton}>
                <Text style={styles.statusText}>Try Again</Text>
              </TouchableOpacity>
            </View>
          ) : !vehicleCategories.length ? <Text style={styles.categoryStatusText}>No vehicle categories found.</Text> : null}

          <FlatList
            data={visibleVehicles}
            keyExtractor={item => item.id}
            scrollEnabled={false}
            renderItem={({item}) => (
              <CategoryCard item={item} />
            )}
          />
        </View>}

        {/* Services */}
        {(!searching || visibleServices.length > 0) && <View style={[styles.section, styles.servicesSection, isDark && styles.servicesSectionDark]}>
          <View style={styles.sectionHeading}>
            <View style={[styles.sectionIcon, styles.servicesIcon]}><Icon name="construct" size={20} color="#ffffff" /></View>
            <View style={styles.sectionHeadingText}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>Services</Text>
              <Text style={styles.sectionSubtitle}>Repair and care for your vehicle</Text>
            </View>
          </View>

          {servicesLoading ? <ActivityIndicator accessibilityLabel="Loading service categories" color="#ef4444" style={styles.categoryStatus} /> : servicesError ? (
            <View style={styles.categoryStatus}>
              <Text style={styles.statusText}>Could not load service categories.</Text>
              <Text style={styles.statusText} accessibilityLabel="Service API error status">{serviceErrorLabel(servicesErrorDetail)}</Text>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Retry service categories" onPress={retryServices} style={styles.retryButton}>
                <Text style={styles.statusText}>Try Again</Text>
              </TouchableOpacity>
            </View>
          ) : !serviceCategories.length ? <Text style={styles.categoryStatusText}>No service categories found.</Text> : null}

          {visibleServices.length > 0 && <View style={styles.serviceRow}>
            {visibleServices.map(item => <CategoryCard key={item.id} item={item} compact />)}
          </View>}
        </View>}

        {searching && !filteredCategories.length && <Text style={styles.emptyText}>No categories found for “{search}”</Text>}

      </ScrollView>

    </SafeAreaView>
  );
};

export default HomeScreen;

const createStyles = colors => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  containerDark: {backgroundColor: colors.background},

  scrollContainer: {
    paddingBottom: 20,
    paddingHorizontal: 10,
    paddingTop: 10,
  },

  bannerWrapper: {borderRadius: 18, overflow: 'hidden'},

  /* SECTION COMPARTMENTS */
  section: {
    marginTop: 14,
    padding: 12,
    paddingBottom: 2, // The last vehicle card already adds 10.
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#fecdd3',
    backgroundColor: '#fff1f2',
  },
  sectionDark: {borderColor: '#5f2a39', backgroundColor: '#2d1c26'},
  servicesSection: {paddingBottom: 12, borderColor: '#bfdbfe', backgroundColor: '#eff6ff'},
  servicesSectionDark: {borderColor: '#274472', backgroundColor: '#172338'},
  sectionHeading: {flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12},
  sectionIcon: {width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ef4444'},
  servicesIcon: {backgroundColor: '#2563eb'},
  sectionHeadingText: {flex: 1},
  sectionTitle: {fontSize: 18, fontWeight: '800', color: colors.text},
  sectionSubtitle: {marginTop: 2, fontSize: 12, color: colors.textMuted},
  serviceRow: {flexDirection: 'row', gap: 8},
  emptyText: {paddingVertical: 28, textAlign: 'center', color: colors.textMuted, fontSize: 14},
  categoryStatus: {alignItems: 'center', padding: 8},
  statusText: {color: colors.textMuted, fontSize: 14},
  retryButton: {minHeight: 44, paddingHorizontal: 20, justifyContent: 'center'},
  categoryStatusText: {padding: 8, textAlign: 'center', color: colors.textMuted, fontSize: 14},
});
