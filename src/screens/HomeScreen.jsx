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

        {/* Main White Container */}
        <View style={[styles.mainContainer, isDark && styles.mainContainerDark]}>

          {/* Banner */}
          <View style={styles.bannerWrapper}>
            <BannerSlider />
          </View>

          {/* Title */}
          <Text style={[styles.sectionTitle, isDark && styles.textDark]}>
            Browse By Category
          </Text>

          {isLoading ? <ActivityIndicator accessibilityLabel="Loading vehicle categories" color="#ef4444" style={styles.categoryStatus} /> : isError ? (
            <View style={styles.categoryStatus}>
              <Text style={styles.statusText}>Could not load vehicle categories.</Text>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Retry vehicle categories" onPress={refetch} style={styles.retryButton}>
                <Text style={styles.statusText}>Try Again</Text>
              </TouchableOpacity>
            </View>
          ) : !vehicleCategories.length ? <Text style={styles.categoryStatusText}>No vehicle categories found.</Text> : null}

          {servicesLoading ? <ActivityIndicator accessibilityLabel="Loading service categories" color="#ef4444" style={styles.categoryStatus} /> : servicesError ? (
            <View style={styles.categoryStatus}>
              <Text style={styles.statusText}>Could not load service categories.</Text>
              <Text style={styles.statusText} accessibilityLabel="Service API error status">{serviceErrorLabel(servicesErrorDetail)}</Text>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Retry service categories" onPress={retryServices} style={styles.retryButton}>
                <Text style={styles.statusText}>Try Again</Text>
              </TouchableOpacity>
            </View>
          ) : !serviceCategories.length ? <Text style={styles.categoryStatusText}>No service categories found.</Text> : null}

          {/* Cards */}
          <FlatList
            data={filteredCategories}
            keyExtractor={item => item.id}
            scrollEnabled={false}
            contentContainerStyle={styles.listContainer}
            renderItem={({item}) => (
              <CategoryCard item={item} />
            )}
            ListEmptyComponent={<Text style={[styles.emptyText, isDark && styles.textDark]}>No categories found for “{search}”</Text>}
          />

        </View>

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
    paddingBottom: 120,
    paddingHorizontal: 10,
    paddingTop: 10,
  },

  /* MAIN WHITE BOX */
  mainContainer: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    paddingTop: 12,
    paddingBottom: 15,

    // shadowColor: '#000',
    // shadowOffset: {
    //   width: 0,
    //   height: 2,
    // },

    // shadowOpacity: 0.08,
    // shadowRadius: 4,
    // elevation: 4,
  },

  /* BANNER PERFECTLY INSIDE */
  bannerWrapper: {
    marginHorizontal: 10,
    borderRadius: 18,
    overflow: 'hidden',
  },

  sectionTitle: {
    marginTop: 8,
    marginBottom: 14,
    marginHorizontal: 14,
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },

  listContainer: {
    paddingHorizontal: 10,
  },
  mainContainerDark: {backgroundColor: '#1f2937'},
  textDark: {color: '#f8fafc'},
  emptyText: {paddingVertical: 28, textAlign: 'center', color: colors.textMuted, fontSize: 14},
  categoryStatus: {alignItems: 'center', padding: 8},
  statusText: {color: colors.textMuted, fontSize: 14},
  retryButton: {minHeight: 44, paddingHorizontal: 20, justifyContent: 'center'},
  categoryStatusText: {padding: 8, textAlign: 'center', color: colors.textMuted, fontSize: 14},
});
