import { useThemeStyles } from '../theme/colors';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSelector } from 'react-redux';
import Icon from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../context/ThemeContext';
import LocationFields from '../components/LocationFields';
import NetworkVehicleImage from '../components/NetworkVehicleImage';
import GoogleMapBox from '../components/GoogleMapBox';
import {getBusinessBannerUrl, isBusinessProfileId, selectOwnedBusiness} from '../data/businessServices';
import vendorLocations from '../data/vendorLocations';
import VendorSetup from './VendorSetup';
import {getBusinessProfileSaveResult, isBusinessApproved, isIncompleteBusinessProfileError} from '../redux/businessProfileResult';
import {
  useDeleteAddressMutation,
  useGetBusinessProfileQuery,
  useGetBusinessProfileByIdQuery,
  useGetProfileQuery,
  useGetServiceMasterQuery,
  useGetUserAddressByIdMutation,
  useGetUserAddressesQuery,
  useGetVehicleTypesQuery,
  useSaveBusinessProfileMutation,
  useUpdateAddressMutation,
} from '../redux/api';

/* ============================================================
 * DEBUG HELPERS
 * Logs and debug boxes run only in development.
 * Set DEBUG to false to turn them off.
 * ============================================================ */
const DEBUG = __DEV__;
const LOG_PREFIX = '[ACCOUNT]';

const safeStringify = value => {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
};

const debugLog = (tag, message, data) => {
  if (!DEBUG) {
    return;
  }
  console.log(
    `${LOG_PREFIX}[${tag}] ${message}`,
    data === undefined ? '' : data,
  );
};

const describeError = error => {
  if (!error) {
    return null;
  }
  return {
    name: error.name,
    message: error.message,
    status: error.status,
    code: error.code,
    fetchError: error.error,
    data: error.data,
  };
};

const describeResponse = response => {
  if (response === undefined) {
    return 'undefined';
  }
  if (response === null) {
    return 'null';
  }
  if (typeof response !== 'object') {
    return typeof response;
  }
  const first = Array.isArray(response.data) ? response.data[0] : undefined;
  return {
    keys: Object.keys(response),
    success: response.success,
    message: response.message,
    dataType: Array.isArray(response.data)
      ? `array(${response.data.length})`
      : response.data === null
      ? 'null'
      : typeof response.data,
    firstItemKeys:
      first && typeof first === 'object' ? Object.keys(first) : undefined,
  };
};

// Logs every change in an RTK Query hook's state.
const useLogQuery = (tag, query) => {
  const { status, isFetching, isError, error, currentData } = query;
  useEffect(() => {
    debugLog(tag, 'query state changed', {
      status,
      isFetching,
      isError,
      error: describeError(error),
      response: describeResponse(currentData),
    });
  }, [tag, status, isFetching, isError, error, currentData]);
};

// Wraps a retry action. It ignores the press event, so it is safe as onPress.
const makeRetry = (tag, action) => () => {
  debugLog(tag, 'Try Again pressed');
  return Promise.resolve()
    .then(() => action())
    .then(result => {
      debugLog(tag, 'Try Again finished', {
        error: describeError(result?.error),
        response: describeResponse(result?.data),
      });
      return result;
    })
    .catch(failure => {
      debugLog(tag, 'Try Again threw', describeError(failure));
    });
};

const debugStyles = StyleSheet.create({
  box: {
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 11,
    color: '#64748b',
    backgroundColor: '#f1f5f9',
    padding: 8,
    borderRadius: 8,
  },
});

const DebugInfo = ({ value }) => {
  if (!DEBUG || value === null || value === undefined) {
    return null;
  }
  return (
    <Text selectable style={debugStyles.box}>
      {typeof value === 'string' ? value : safeStringify(value)}
    </Text>
  );
};

/* ============================================================
 * CONTEXTS AND CONSTANTS
 * ============================================================ */
export const AccountLogoutContext = createContext(null);
const ProfileContext = createContext(null);
const Stack = createNativeStackNavigator();
const STORAGE_KEY = 'vehicle-account-profile';
const APPROVAL_POLL_MS = 15000;
const EMPTY_PROFILE = { name: '', mobile: '', email: '', city: '' };

/* ============================================================
 * RESPONSE CHECKS
 * Each returns a readable reason string, or null when the data is fine.
 * ============================================================ */
const getProfileProblem = response => {
  if (!response) {
    return null;
  }
  if (response.success !== true) {
    return `success=${String(response.success)}, message=${
      response.message ?? 'none'
    }`;
  }
  if (!Array.isArray(response.data)) {
    return `data is ${
      response.data === null ? 'null' : typeof response.data
    }, expected array`;
  }
  const customer = response.data[0];
  if (!customer || typeof customer !== 'object') {
    return 'data array is empty';
  }
  const badFields = ['FirstName', 'LastName', 'MobileNo', 'Email'].filter(
    key => customer[key] != null && typeof customer[key] !== 'string',
  );
  return badFields.length ? `non-text fields: ${badFields.join(', ')}` : null;
};

// success=false with an empty array means "no business yet", which is not an error.
const getBusinessProblem = response => {
  if (!response) {
    return null;
  }
  if (!Array.isArray(response.data)) {
    return `data is ${
      response.data === null ? 'null' : typeof response.data
    }, expected array (success=${String(response.success)}, message=${
      response.message ?? 'none'
    })`;
  }
  if (response.success !== true && response.data.length > 0) {
    return `success=${String(response.success)}, message=${
      response.message ?? 'none'
    }`;
  }
  if (response.data.some(row => !isBusinessProfileId(row?.BusinessProfileID))) {
    return 'Missing or invalid BusinessProfileID';
  }
  return null;
};

// Converts any value into text that is safe to render in a <Text>.
const displayValue = value => {
  if (value === null || value === undefined || value === '') {
    return 'Not added';
  }
  if (typeof value === 'object') {
    return JSON.stringify(value);
  }
  return String(value);
};

/* ============================================================
 * SHARED COMPONENTS
 * ============================================================ */
const Button = ({ title, onPress, disabled, style }) => {
  const { styles } = useThemeStyles(createStyles);
  return (
    <TouchableOpacity
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, style, disabled && styles.disabled]}
    >
      <Text style={styles.buttonText}>{title}</Text>
    </TouchableOpacity>
  );
};

const Avatar = ({ name }) => {
  const { styles } = useThemeStyles(createStyles);
  return (
    <View style={styles.avatar}>
      {name ? (
        <Text style={styles.initial}>
          {name.trim().charAt(0).toUpperCase()}
        </Text>
      ) : (
        <Icon name="person-outline" size={32} color="#ef4444" />
      )}
    </View>
  );
};

const Page = ({ title, titleStyle, navigation, children }) => {
  const { colors, styles } = useThemeStyles(createStyles);
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.container}>
      <View style={styles.header}>
        {navigation.canGoBack() && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={styles.back}
            onPress={() => navigation.goBack()}
          >
            <Icon name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
        )}
        <Text style={[styles.heading, titleStyle]}>{title}</Text>
      </View>
      {children}
    </SafeAreaView>
  );
};

/* ============================================================
 * ACCOUNT HOME
 * ============================================================ */
const AccountScreen = ({ navigation }) => {
  const { colors, styles } = useThemeStyles(createStyles);
  const sessionUserId = useSelector(state => state.auth.session?.userId);

  const { profile, loading } = useContext(ProfileContext);
  const logout = useContext(AccountLogoutContext);

  // Retry pending approvals and incomplete backend profiles automatically.
  const [watchApproval, setWatchApproval] = useState(false);
  const businessQuery = useGetBusinessProfileQuery(undefined, {
    refetchOnMountOrArgChange: true,
    pollingInterval: watchApproval ? APPROVAL_POLL_MS : 0,
  });
  useLogQuery('AccountBusiness', businessQuery);
  const {
    currentData: vendorProfile,
    isFetching: vendorFetching,
    isError: vendorError,
    error: vendorErrorDetail,
    refetch,
  } = businessQuery;

  const businessProblem = getBusinessProblem(vendorProfile);
  const vendorFailed = vendorError || Boolean(businessProblem);
  const profileIncomplete = vendorFailed && isIncompleteBusinessProfileError(vendorErrorDetail);
  const vendorLoading = vendorFetching || (!vendorProfile && !vendorFailed);
  const hasBusiness = Boolean(vendorProfile?.data?.length);
  const hasMultipleBusinesses = (vendorProfile?.data?.length ?? 0) > 1;
  const business = vendorProfile?.data?.[0];
  // Only an approved business moves on to Manage Business; any other
  // status (Pending, or none yet) stays locked as "Pending".
  const businessPending =
    !vendorFailed &&
    hasBusiness &&
    !hasMultipleBusinesses &&
    !isBusinessApproved(business?.ApprovalStatus);
  const businessApproved = !vendorFailed && hasBusiness && !hasMultipleBusinesses && !businessPending;
  const lastVerifiedBusiness = vendorFailed && !businessProblem &&
    vendorProfile?.success === true && hasBusiness && sessionUserId != null &&
    business?.UserID != null && String(business.UserID) === String(sessionUserId);

  useEffect(() => {
    setWatchApproval(businessPending || profileIncomplete);
  }, [businessPending, profileIncomplete]);

  // Check at once when the app comes back to the foreground, even if the
  // previous lookup returned no business.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active' && (navigation.isFocused?.() ?? true)) {
        refetch?.();
      }
    });
    return () => subscription?.remove();
  }, [navigation, refetch]);

  // Pending -> Approved: open the next step (business setup). If Account is
  // not on screen at that moment, open it when the user comes back to it.
  const wasPending = useRef(false);
  const openSetupOnFocus = useRef(false);
  useEffect(() => {
    if (businessPending) {
      wasPending.current = true;
      return;
    }
    if (wasPending.current && businessApproved) {
      wasPending.current = false;
      if (navigation.isFocused?.() ?? true) {
        navigation.navigate('VendorSetup');
      } else {
        openSetupOnFocus.current = true;
      }
    }
  }, [businessPending, businessApproved, navigation]);
  useEffect(
    () =>
      navigation.addListener?.('focus', () => {
        refetch?.();
        if (openSetupOnFocus.current) {
          openSetupOnFocus.current = false;
          navigation.navigate('VendorSetup');
        }
      }),
    [navigation, refetch],
  );

  const vendorTitle = businessPending || (lastVerifiedBusiness && !isBusinessApproved(business.ApprovalStatus))
    ? 'Pending'
    : vendorLoading
    ? 'Loading business profile…'
    : vendorFailed
    ? lastVerifiedBusiness ? 'Manage Business' : 'Try Again'
    : hasBusiness
    ? 'Manage Business'
    : 'Register as a Vendor';
  const retryBusiness = makeRetry('AccountBusiness', refetch);
  const checkingRegistration = useRef(false);
  const openRegistration = async () => {
    if (checkingRegistration.current) {return;}
    checkingRegistration.current = true;
    try {
      // A cached empty result may be stale; confirm before opening registration.
      const latest = await refetch().unwrap();
      if (!latest || getBusinessProblem(latest) || !(navigation.isFocused?.() ?? true)) {return;}
      if (latest.data.length === 0) {
        navigation.navigate('VendorRegistration');
      } else if (latest.data.length > 1) {
        navigation.navigate('MyBusinesses');
      } else if (isBusinessApproved(latest.data[0]?.ApprovalStatus)) {
        navigation.navigate('VendorSetup');
      }
    } catch {
      // The query's error state already displays the existing retry action.
    } finally {
      checkingRegistration.current = false;
    }
  };

  const options = [
    ['My Profile', 'View and edit your details', 'person-outline', 'Profile'],
    [
      'Contact Us',
      'Help and support',
      'chatbubble-ellipses-outline',
      'ContactUs',
    ],
    [
      'Privacy Policy',
      'Information about your data',
      'shield-checkmark-outline',
      'PrivacyPolicy',
    ],
    [
      'Terms & Conditions',
      'Terms for using the marketplace',
      'document-text-outline',
      'TermsConditions',
    ],
  ];

  return (
    <Page title="Account" navigation={navigation}>
      <ScrollView
        contentContainerStyle={[styles.content, styles.accountContent]}
      >
        <View style={[styles.profileCard, styles.accountProfile]}>
          <View style={styles.accountAvatarRing}>
            <Avatar name={profile.name} />
          </View>
          <Text style={[styles.name, styles.accountName]}>
            {loading ? 'Loading profile…' : profile.name || 'Your Profile'}
          </Text>
        </View>

        <Text style={[styles.sectionLabel, styles.accountSectionLabel]}>
          ACCOUNT & SUPPORT
        </Text>
        <View style={[styles.card, styles.accountMenu]}>
          {options.map(([title, subtitle, icon, route], index) => (
            <TouchableOpacity
              key={route}
              accessibilityRole="button"
              onPress={() => navigation.navigate(route)}
              style={[
                styles.menuRow,
                styles.accountMenuRow,
                index !== options.length - 1 && styles.divider,
              ]}
            >
              <View style={[styles.menuIcon, styles.accountMenuIcon]}>
                <Icon name={icon} size={22} color="#ef4444" />
              </View>
              <View style={styles.flex}>
                <Text style={styles.menuTitle}>{title}</Text>
                <Text style={styles.muted}>{subtitle}</Text>
              </View>
              <View style={styles.accountChevron}>
                <Icon
                  name="chevron-forward"
                  size={16}
                  color={colors.textMuted}
                />
              </View>
            </TouchableOpacity>
          ))}
        </View>

        <Button
          title={vendorTitle}
          disabled={vendorLoading || businessPending || lastVerifiedBusiness}
          style={styles.accountVendorButton}
          onPress={
            businessPending || lastVerifiedBusiness
              ? undefined
              : vendorFailed
              ? retryBusiness
              : hasBusiness
              ? () => navigation.navigate('MyBusinesses')
              : openRegistration
          }
        />
        {businessPending && (
          <Text style={styles.accountPendingMessage}>Waiting for admin approval</Text>
        )}
        {vendorFailed && (
          <>
            <Text accessibilityRole="alert" style={styles.error}>
              {profileIncomplete
                ? 'Business profile details are temporarily unavailable from the server. Checking again automatically.'
                : lastVerifiedBusiness
                ? 'Your business is registered. Latest profile could not be refreshed. Please try again.'
                : 'Could not load your business profile. Please try again.'}
            </Text>
            {lastVerifiedBusiness && <Button title="Try Again" disabled={vendorLoading} onPress={retryBusiness} />}
            {profileIncomplete && lastVerifiedBusiness && <Button title="View Business Profile" onPress={() => navigation.navigate('VendorBusinessProfile')} disabled={vendorLoading} />}
            {!profileIncomplete && <DebugInfo
              value={{
                reason: businessProblem ?? 'request failed',
                error: describeError(vendorErrorDetail),
              }}
            />}
          </>
        )}

        <TouchableOpacity
          accessibilityRole="button"
          style={[styles.logout, styles.accountLogout]}
          onPress={() =>
            Alert.alert(
              'Log out?',
              'You will return to the sign-in flow. Your saved data will remain on this device.',
              [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Log Out', style: 'destructive', onPress: logout },
              ],
            )
          }
        >
          <Icon name="log-out-outline" size={22} color="#ef4444" />
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>
      </ScrollView>
    </Page>
  );
};

/* ============================================================
 * MY PROFILE (read only)
 * ============================================================ */
export const ProfileScreen = ({ navigation }) => {
  const { colors, styles } = useThemeStyles(createStyles);

  const { profile, loading, loadError, loadErrorDetail, load } =
    useContext(ProfileContext);
  const { isDark, toggleTheme } = useTheme();

  return (
    <Page title="My Profile" navigation={navigation}>
      {loading ? (
        <ActivityIndicator style={styles.flex} color="#ef4444" />
      ) : loadError ? (
        <View style={styles.content}>
          <Text style={styles.body}>
            Could not load your profile. Please try again.
          </Text>
          <DebugInfo value={{ reason: loadErrorDetail }} />
          <Button title="Try Again" onPress={load} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.profileSummary}>
            <Avatar name={profile.name} />
            <Text style={styles.name}>
              {profile.name || 'Complete your profile'}
            </Text>
            <Text style={styles.muted}>Your personal information</Text>
          </View>
          <View style={styles.card}>
            {[
              ['Full name', 'name'],
              ['Mobile number', 'mobile'],
              ['Email address', 'email'],
              ['City', 'city'],
            ].map(([label, key]) => (
              <View key={key} style={styles.detail}>
                <Text style={styles.muted}>{label}</Text>
                <Text style={styles.value}>{profile[key] || 'Not added'}</Text>
              </View>
            ))}
          </View>
          <View style={styles.card}>
            <View style={styles.themeRow}>
              <View style={styles.menuIcon}>
                <Icon name="moon-outline" size={22} color="#ef4444" />
              </View>
              <View style={styles.flex}>
                <Text style={styles.menuTitle}>Dark Theme</Text>
                <Text style={styles.muted}>
                  Use dark colours across the app
                </Text>
              </View>
              <Switch
                accessibilityLabel="Dark theme"
                value={isDark}
                onValueChange={toggleTheme}
                trackColor={{ false: colors.border, true: '#fca5a5' }}
                thumbColor={isDark ? '#ef4444' : '#f8fafc'}
              />
            </View>
          </View>
          <Button
            title="Edit Profile"
            onPress={() => navigation.navigate('EditProfile')}
          />
          <Button
            title="My Addresses"
            onPress={() => navigation.navigate('MyAddresses')}
          />
          <Text style={styles.note}>
            Profile details are saved on this device. Editing your mobile number
            here does not change your sign-in number.
          </Text>
        </ScrollView>
      )}
    </Page>
  );
};

/* ============================================================
 * VENDOR REGISTRATION FORM DEFINITIONS
 * ============================================================ */
const VENDOR_FIELDS = [
  [
    'name',
    'Name',
    { placeholder: 'Full name', autoCapitalize: 'words', maxLength: 80 },
  ],
  [
    'email',
    'Email',
    {
      placeholder: 'you@example.com',
      keyboardType: 'email-address',
      autoCapitalize: 'none',
      autoCorrect: false,
      maxLength: 254,
    },
  ],
  [
    'mobile',
    'Mobile number',
    {
      placeholder: '10-digit number',
      keyboardType: 'phone-pad',
      maxLength: 10,
    },
  ],
  [
    'businessName',
    'Business name',
    {
      placeholder: 'Enter business name',
      autoCapitalize: 'words',
      maxLength: 80,
    },
  ],
  [
    'serviceType',
    'Service',
    {},
  ],
  [
    'address',
    'Address',
    { placeholder: 'Street and area', multiline: true, maxLength: 250 },
  ],
  [
    'district',
    'District',
    { placeholder: 'Enter district', autoCapitalize: 'words', maxLength: 80 },
  ],
  [
    'city',
    'City',
    { placeholder: 'Enter city', autoCapitalize: 'words', maxLength: 80 },
  ],
  [
    'pincode',
    'Pincode',
    {
      placeholder: '6-digit pincode',
      keyboardType: 'number-pad',
      maxLength: 6,
    },
  ],
];
const vendorDistricts = Object.keys(vendorLocations);

const useVendorAccountId = () => {
  const { vendorAccountId } = useContext(ProfileContext);
  const sessionUserId = useSelector(state => state.auth.session?.userId);
  return sessionUserId || vendorAccountId;
};

// Additional registration cannot use the existing upsert endpoint until the
// backend guarantees that a new BusinessProfileID will be created.
const additionalBusinessDraftKey = accountId => `vehicle-business-drafts:${accountId}`;
const readAdditionalBusinessDrafts = async accountId => {
  const raw = await AsyncStorage.getItem(additionalBusinessDraftKey(accountId));
  const drafts = raw == null ? [] : JSON.parse(raw);
  if (!Array.isArray(drafts) || drafts.some(draft => !draft?.id || !draft.details?.BusinessName)) {
    throw new Error('Could not read saved business drafts.');
  }
  return drafts;
};

const MyBusinessesScreen = ({navigation}) => {
  const {colors, styles} = useThemeStyles(createStyles);
  const accountId = useVendorAccountId();
  const query = useGetBusinessProfileQuery(undefined, {
    refetchOnMountOrArgChange: true,
    pollingInterval: APPROVAL_POLL_MS,
  });
  const {refetch} = query;
  const [local, setLocal] = useState({accountId: null, drafts: [], error: false});
  const [search, setSearch] = useState('');
  useEffect(() => {
    if (!accountId) {return;}
    let active = true;
    const load = async () => {
      try {
        const drafts = await readAdditionalBusinessDrafts(accountId);
        if (active) {setLocal({accountId, drafts, error: false});}
      } catch {
        if (active) {setLocal({accountId, drafts: [], error: true});}
      }
    };
    load();
    const unsubscribe = navigation.addListener?.('focus', () => {load(); refetch?.();});
    return () => {active = false; unsubscribe?.();};
  }, [accountId, navigation, refetch]);

  const failed = query.isError || Boolean(getBusinessProblem(query.currentData));
  const businesses = !failed && query.currentData?.success === true
    ? query.currentData.data.filter(row => row.UserID == null || String(row.UserID) === String(accountId)) : [];
  const drafts = local.accountId === accountId ? local.drafts : [];
  const matches = row => `${row.BusinessName ?? ''} ${row.City ?? ''} ${row.ServicesNAME ?? ''}`.toLowerCase().includes(search.trim().toLowerCase());
  const renderBusiness = (business, localDraft = false) => {
    const approved = !localDraft && isBusinessApproved(business.ApprovalStatus);
    const banner = getBusinessBannerUrl(business.BannerImage);
    return (
      <View key={`${localDraft ? 'draft' : 'business'}:${business.BusinessProfileID}`} style={styles.myBusinessCard}>
        <View style={styles.myBusinessPhotoFrame}>
          {banner ? <NetworkVehicleImage uri={banner} fallbackUri={banner} style={styles.myBusinessPhoto} /> :
            <View style={[styles.myBusinessPhoto, styles.myBusinessPlaceholder]}><Icon name="storefront-outline" size={32} color="#dc2626" /></View>}
        </View>
        <View style={styles.myBusinessCardBody}>
          <Text style={styles.myBusinessName} numberOfLines={2}>{business.BusinessName || 'Business Profile'}</Text>
          {!!business.ServicesNAME && <Text style={styles.myBusinessMeta} numberOfLines={1}>{business.ServicesNAME}</Text>}
          {!!business.City && <View style={styles.myBusinessLocation}><Icon name="location-outline" size={13} color={colors.textMuted} /><Text style={[styles.myBusinessMeta, styles.flex]} numberOfLines={1}>{business.City}</Text></View>}
          <View style={styles.myBusinessSpacer} />
          <TouchableOpacity accessibilityRole="button" disabled={!approved} onPress={approved ? () => navigation.navigate('VendorSetup', {businessProfileId: String(business.BusinessProfileID)}) : undefined} style={[styles.myBusinessAction, !approved && styles.myBusinessPendingAction]}>
            <Text style={[styles.myBusinessActionText, !approved && styles.myBusinessPendingText]}>{approved ? 'Manage Business' : 'Pending'}</Text>
            {approved && <Icon name="chevron-forward" size={13} color="#fff" />}
          </TouchableOpacity>
          {!approved && <Text style={styles.myBusinessPendingNote}>{localDraft ? 'Saved on this device. Not submitted to admin.' : 'Waiting for admin approval'}</Text>}
        </View>
      </View>
    );
  };
  return (
    <Page title="My Businesses" navigation={navigation}>
      <ScrollView contentContainerStyle={styles.myBusinessContent} keyboardShouldPersistTaps="handled">
        <View style={styles.myBusinessSearch}>
          <Icon name="search-outline" size={20} color={colors.textMuted} />
          <TextInput accessibilityLabel="Search businesses" placeholder="Search businesses..." placeholderTextColor={colors.textMuted} value={search} onChangeText={setSearch} style={styles.myBusinessSearchInput} />
        </View>
        {(query.isFetching && !query.currentData) && <ActivityIndicator color="#ef4444" />}
        {failed && <><Text accessibilityRole="alert" style={styles.error}>Could not load your businesses.</Text><Button title="Try Again" onPress={query.refetch} /></>}
        {local.accountId === accountId && local.error && <Text accessibilityRole="alert" style={styles.error}>Could not load saved business drafts.</Text>}
        <View style={styles.myBusinessGrid}>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Add New Business" style={[styles.myBusinessCard, styles.myBusinessAdd]} disabled={!accountId || failed} onPress={() => navigation.navigate('VendorRegistration', {additionalBusiness: true})}>
            <View style={styles.myBusinessAddIcon}><Icon name="add" size={38} color="#dc2626" /></View>
            <Text style={styles.myBusinessAddTitle}>Add New Business</Text>
            <Text style={styles.myBusinessAddHint}>Register another business</Text>
          </TouchableOpacity>
          {businesses.filter(matches).map(business => renderBusiness(business))}
          {drafts.filter(draft => matches(draft.details)).map(draft => renderBusiness({...draft.details, BusinessProfileID: draft.id}, true))}
        </View>
      </ScrollView>
    </Page>
  );
};

/* ============================================================
 * VENDOR SETUP WRAPPER
 * ============================================================ */
const VendorSetupScreen = props => {
  const accountId = useVendorAccountId();
  return (
    <VendorSetup
      key={`${props.route.name}:${accountId}:${props.route.params?.businessProfileId ?? 'single'}`}
      {...props}
      accountId={accountId}
      Page={Page}
      Button={Button}
    />
  );
};

/* ============================================================
 * BUSINESS PROFILE
 * ============================================================ */
const BUSINESS_PROFILE_FIELDS = [
  ['Business name', 'BusinessName'],
  ['Service name', 'ServicesNAME'],
  ['Owner name', 'OwnerName'],
  ['Mobile number', 'Mobile'],
  ['Email', 'Email'],
  ['Short description', 'ShortDescription'],
  ['Long description', 'LongDescription'],
  ['Address', 'BusinessAddress'],
  ['City', 'City'],
  ['District', 'District'],
  ['Pincode', 'Pincode'],
  ['Map link', 'MapLink'],
];

const VendorBusinessProfileScreen = ({ navigation, route }) => {
  const { styles } = useThemeStyles(createStyles);
  const sessionUserId = useSelector(state => state.auth.session?.userId);

  const myBusinessQuery = useGetBusinessProfileQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });
  const lookupProblem = getBusinessProblem(myBusinessQuery.currentData);
  const lookupFailed = myBusinessQuery.isError || Boolean(lookupProblem);
  const profileIncomplete = lookupFailed && isIncompleteBusinessProfileError(myBusinessQuery.error);
  const selectedId = route?.params?.businessProfileId;
  const lastBusiness = selectOwnedBusiness(myBusinessQuery.currentData, selectedId, sessionUserId);
  const businessProfileId = lookupFailed ? undefined : lastBusiness?.BusinessProfileID;
  const businessQuery = useGetBusinessProfileByIdQuery(businessProfileId, {
    skip: !businessProfileId,
    refetchOnMountOrArgChange: true,
  });
  useLogQuery('MyBusiness', myBusinessQuery);
  useLogQuery('BusinessDetails', businessQuery);
  const { currentData, isFetching, isError, error, refetch } = businessQuery;

  // GetBusinessProfilebyid can omit banner and other fields; retain fields
  // supplied by GetMyBusiness for the same verified business.
  const lastVerifiedBusiness = lookupFailed && !lookupProblem &&
    myBusinessQuery.currentData?.success === true && sessionUserId != null &&
    lastBusiness?.UserID != null && String(lastBusiness.UserID) === String(sessionUserId);
  const myBusiness = businessProfileId || lastVerifiedBusiness ? lastBusiness : undefined;
  const detailsById = businessProfileId && !isError ? currentData?.data?.businessDetails : undefined;
  const failed = lookupFailed && !lastVerifiedBusiness;
  const matchingDetails = detailsById?.BusinessProfileID != null &&
    String(detailsById.BusinessProfileID) === String(businessProfileId) &&
    (detailsById.UserID == null || sessionUserId == null || String(detailsById.UserID) === String(sessionUserId));
  const business = matchingDetails ? {...myBusiness, ...detailsById} : myBusiness;
  const banner = getBusinessBannerUrl(business?.BannerImage);
  const services = [...new Set((currentData?.data?.services ?? [])
    .filter(item => item?.isActive === true && Number(item.servicesId) > 0 && typeof item.serviceName === 'string' && item.serviceName.trim())
    .map(item => item.serviceName.trim()))];

  return (
    <Page title="Business Profile" navigation={navigation}>
      <ScrollView contentContainerStyle={styles.content}>
        {myBusinessQuery.isFetching || (businessProfileId && isFetching) ? (
          <ActivityIndicator
            accessibilityLabel="Loading business profile"
            color="#ef4444"
          />
        ) : failed ? (
          <>
            <Text accessibilityRole="alert" style={styles.error}>
              {profileIncomplete ? 'Business profile details are temporarily unavailable from the server.' : 'Could not load your business profile.'}
            </Text>
            {!profileIncomplete && <DebugInfo
              value={{
                reason: lookupProblem ?? 'request failed',
                error: describeError(lookupFailed ? myBusinessQuery.error : error),
              }}
            />}
            <Button
              title="Try Again"
              onPress={makeRetry('BusinessDetails', lookupFailed ? myBusinessQuery.refetch : refetch)}
            />
          </>
        ) : business ? (
          <>
            {lastVerifiedBusiness && <>
              <Text accessibilityRole="alert" style={styles.error}>Showing last loaded business profile. Latest profile could not be refreshed.</Text>
              <Button title="Try Again" onPress={makeRetry('BusinessDetails', myBusinessQuery.refetch)} />
            </>}
            <View style={styles.card}>
              {banner ? <NetworkVehicleImage uri={banner} fallbackUri={banner} style={styles.businessBanner} /> : (
                <View accessibilityLabel="No banner image added" style={[styles.businessBanner, styles.myBusinessPlaceholder]}>
                  <Icon name="image-outline" size={36} color="#9ca3af" />
                </View>
              )}
              {BUSINESS_PROFILE_FIELDS.map(([label, key]) => (
                <View key={key} style={styles.detail}>
                  <Text style={styles.muted}>{key === 'MapLink' && business.MapLink ? 'Location' : label}</Text>
                  {key === 'MapLink' && business.MapLink ? (
                    <GoogleMapBox
                      mapLink={String(business.MapLink)}
                      address={[business.BusinessAddress, business.City, business.Pincode].filter(Boolean).join(', ')}
                    />
                  ) : <Text style={styles.value}>{displayValue(business[key])}</Text>}
                </View>
              ))}
              {services.length > 0 && (
                <View style={styles.detail}>
                  <Text style={styles.muted}>Available services</Text>
                  <Text style={styles.value}>{services.join(', ')}</Text>
                </View>
              )}
            </View>
            <Button title="Edit" disabled={lookupFailed || (selectedId != null && !isBusinessApproved(business.ApprovalStatus))} onPress={() => navigation.navigate('VendorBusinessDetails', route?.params)} />
          </>
        ) : (
          <Text style={styles.note}>No business profile found.</Text>
        )}
      </ScrollView>
    </Page>
  );
};

/* ============================================================
 * VENDOR REGISTRATION
 * ============================================================ */
const VendorRegistrationScreen = ({ navigation, route }) => {
  const { colors, styles } = useThemeStyles(createStyles);
  const accountId = useVendorAccountId();
  const additionalBusiness = route?.params?.additionalBusiness === true;
  const [saveBusinessProfile] = useSaveBusinessProfileMutation();
  const serviceMasterQuery = useGetServiceMasterQuery(undefined, {refetchOnMountOrArgChange: true});
  const {currentData: serviceMasterData, isFetching: servicesLoading, isError: servicesError, refetch: retryServices} = serviceMasterQuery;
  const services = !servicesError && serviceMasterData?.success === true && Array.isArray(serviceMasterData.data)
    ? serviceMasterData.data.filter(item => item?.ISACTIVE === 'Y' &&
        ['number', 'string'].includes(typeof item.ServicesId) && /^\d+$/.test(String(item.ServicesId)) &&
        Number.isSafeInteger(Number(item.ServicesId)) && Number(item.ServicesId) > 0 &&
        typeof item.ServicesNAME === 'string' && item.ServicesNAME.trim())
      .sort((a, b) => Number(a.DISPLAYORDER) - Number(b.DISPLAYORDER))
    : [];

  const vehicleTypesQuery = useGetVehicleTypesQuery();
  useLogQuery('VehicleTypes', vehicleTypesQuery);
  const {
    currentData: vehicleTypesData,
    isFetching: vehicleTypesLoading,
    isError: vehicleTypesError,
    refetch: retryVehicleTypes,
  } = vehicleTypesQuery;

  const vehicleTypesFailed =
    vehicleTypesError ||
    (vehicleTypesData &&
      (vehicleTypesData.success !== true ||
        !Array.isArray(vehicleTypesData.data)));
  const vehicleTypes =
    !vehicleTypesFailed && Array.isArray(vehicleTypesData?.data)
      ? vehicleTypesData.data.filter(
          item =>
            item &&
            ['number', 'string'].includes(typeof item.VEHICLETYPEID) &&
            /^\d+$/.test(String(item.VEHICLETYPEID)) &&
            Number.isSafeInteger(Number(item.VEHICLETYPEID)) &&
            Number(item.VEHICLETYPEID) > 0 &&
            typeof item.VEHICLETYPENAME === 'string',
        )
      : [];

  // The form always opens blank; the user fills in every field.
  const [form, setForm] = useState(() => ({
    name: '',
    email: '',
    mobile: '',
    city: '',
    address: '',
    district: '',
    businessName: '',
    serviceType: '',
    pincode: '',
    vehicleTypeIds: [],
  }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [locationMenu, setLocationMenu] = useState(null);
  const [manualLocation, setManualLocation] = useState(null);
  const [vehicleTypesOpen, setVehicleTypesOpen] = useState(false);
  const [servicesOpen, setServicesOpen] = useState(false);
  const selectedService = services.find(item => String(item.ServicesId) === form.serviceType);
  const busy = useRef(false);

  const save = async () => {
    if (busy.current) {
      return;
    }
    const details = Object.fromEntries(
      VENDOR_FIELDS.map(([key]) => [key, form[key].trim()]),
    );
    if (Object.entries(details).some(([key, value]) => key !== 'serviceType' && !value)) {
      setError('Please fill in all registration details.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email)) {
      setError('Enter a valid email address.');
      return;
    }
    if (!/^\d{10}$/.test(details.mobile)) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }
    if (servicesLoading || servicesError || !selectedService) {
      setError('Please select a valid service.');
      return;
    }
    if (!/^\d{6}$/.test(details.pincode)) {
      setError('Enter a valid 6-digit pincode.');
      return;
    }
    if (!form.vehicleTypeIds.length) {
      setError('Please select at least one vehicle type.');
      return;
    }
    if (
      vehicleTypesLoading ||
      vehicleTypesFailed ||
      form.vehicleTypeIds.some(
        id => !vehicleTypes.some(item => Number(item.VEHICLETYPEID) === id),
      )
    ) {
      setError('Please select valid vehicle types.');
      return;
    }

    busy.current = true;
    setSaving(true);
    setError('');
    try {
      const payload = {
        BusinessName: details.businessName,
        BusinessAddress: details.address,
        Mobile: details.mobile,
        Email: details.email,
        OwnerName: details.name,
        Servicesid: String(selectedService.ServicesId),
        VehicleTypeIds: form.vehicleTypeIds,
        City: details.city,
        District: details.district,
        Pincode: details.pincode,
      };
      if (additionalBusiness) {
        if (!accountId) {throw new Error('Could not identify your account.');}
        const drafts = await readAdditionalBusinessDrafts(accountId);
        const draft = {id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, details: {...payload, ServicesNAME: selectedService.ServicesNAME}};
        await AsyncStorage.setItem(additionalBusinessDraftKey(accountId), JSON.stringify([...drafts, draft]));
        navigation.goBack();
        return;
      }
      const response = await saveBusinessProfile(payload).unwrap();
      const result = getBusinessProfileSaveResult(response);
      if (!result.saved) {
        debugLog('VendorRegistration', 'save rejected by server', {
          response: describeResponse(response),
          result,
        });
        setError(
          result.message ||
            'Could not save your vendor registration. Please try again.',
        );
        return;
      }
      // Saved on the backend. Account refetches the business (the save
      // invalidates it) and shows "Pending" until it is approved.
      navigation.goBack();
    } catch (failure) {
      debugLog('VendorRegistration', 'save threw', describeError(failure));
      setError(
        failure?.data?.message ||
          'Could not save your vendor registration. Please try again.',
      );
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  const updateField = (key, value) => {
    setForm(current => ({
      ...current,
      [key]: value,
      ...(key === 'district' && current.district !== value ? { city: '' } : {}),
    }));
  };

  const cityOptions = vendorDistricts.includes(form.district)
    ? vendorLocations[form.district]
    : [];
  const locationOptions =
    locationMenu === 'district' ? vendorDistricts : cityOptions;
  const locationLabel = locationMenu === 'district' ? 'District' : 'City';

  const renderFields = (title, icon, fields) => (
    <View style={styles.vendorCard}>
      <View style={styles.vendorSectionHeader}>
        <View style={styles.vendorSectionIcon}>
          <Icon name={icon} size={20} color={colors.text} />
        </View>
        <Text accessibilityRole="header" style={styles.vendorSectionTitle}>
          {title}
        </Text>
      </View>
      <View style={styles.vendorFields}>
        {fields.map(([key, label, options]) => (
          <View key={key} style={styles.vendorField}>
            <Text style={styles.label}>{label}</Text>
            {key === 'serviceType' && (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Select Service"
                accessibilityState={{expanded: servicesOpen}}
                disabled={saving}
                style={[styles.input, styles.vendorInput, styles.vendorSelect]}
                onPress={() => {Keyboard.dismiss(); setServicesOpen(true);}}
              >
                <Text style={[styles.vendorSelection, {color: selectedService ? colors.text : colors.textMuted}]}>
                  {selectedService?.ServicesNAME || 'Select service'}
                </Text>
                <Icon name="chevron-down" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            )}
            {(key === 'district' || key === 'city') && (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={`Select ${label}`}
                accessibilityState={{ expanded: locationMenu === key }}
                disabled={saving || (key === 'city' && !form.district.trim())}
                style={[
                  styles.input,
                  styles.vendorInput,
                  styles.vendorSelect,
                  key === 'city' && !form.district.trim() && styles.disabled,
                ]}
                onPress={() => {
                  Keyboard.dismiss();
                  setLocationMenu(key);
                }}
              >
                <Text
                  style={[
                    styles.vendorSelection,
                    { color: form[key] ? colors.text : colors.textMuted },
                  ]}
                >
                  {form[key] || `Select ${label.toLowerCase()}`}
                </Text>
                <Icon name="chevron-down" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            )}
            {key !== 'serviceType' && ((key !== 'district' && key !== 'city') ||
              manualLocation === key) && (
              <TextInput
                accessibilityLabel={label}
                editable={!saving}
                style={[
                  styles.input,
                  styles.vendorInput,
                  options.multiline && styles.vendorAddress,
                ]}
                value={form[key]}
                placeholderTextColor={colors.textMuted}
                onChangeText={value => updateField(key, value)}
                {...options}
              />
            )}
          </View>
        ))}
      </View>
    </View>
  );

  return (
    <Page
      title={additionalBusiness ? 'Add New Business' : 'Vendor Registration'}
      titleStyle={styles.vendorTitle}
      navigation={navigation}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[styles.content, styles.vendorForm]}
          keyboardShouldPersistTaps="handled"
        >
            <>
              {renderFields(
                'Contact details',
                'person-outline',
                VENDOR_FIELDS.slice(0, 3),
              )}
              {renderFields(
                'Business address',
                'location-outline',
                VENDOR_FIELDS.slice(3),
              )}
              <View style={styles.vendorCard}>
                <Text style={styles.label}>Vehicle Types</Text>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Select Vehicle Types"
                  accessibilityState={{ expanded: vehicleTypesOpen }}
                  disabled={saving}
                  style={[
                    styles.input,
                    styles.vendorInput,
                    styles.vendorSelect,
                  ]}
                  onPress={() => {
                    Keyboard.dismiss();
                    setVehicleTypesOpen(true);
                  }}
                >
                  <Text
                    style={[
                      styles.vendorSelection,
                      {
                        color: form.vehicleTypeIds.length
                          ? colors.text
                          : colors.textMuted,
                      },
                    ]}
                  >
                    {form.vehicleTypeIds.length
                      ? form.vehicleTypeIds
                          .map(
                            id =>
                              vehicleTypes.find(
                                item => Number(item.VEHICLETYPEID) === id,
                              )?.VEHICLETYPENAME || String(id),
                          )
                          .join(', ')
                      : 'Select vehicle types'}
                  </Text>
                  <Icon
                    name="chevron-down"
                    size={16}
                    color={colors.textMuted}
                  />
                </TouchableOpacity>
              </View>
              <View style={styles.vendorActions}>
                {additionalBusiness && <Text style={styles.muted}>This registration is saved on this device until backend support for multiple businesses is available.</Text>}
                {error ? (
                  <Text accessibilityRole="alert" style={styles.error}>
                    {error}
                  </Text>
                ) : null}
                <Button
                  title={saving ? 'Saving…' : 'Save Registration'}
                  disabled={saving}
                  style={styles.vendorSave}
                  onPress={save}
                />
              </View>
            </>
        </ScrollView>
      </KeyboardAvoidingView>

      {servicesOpen && (
        <Modal transparent animationType="fade" onRequestClose={() => setServicesOpen(false)}>
          <View style={styles.vendorModalBackdrop}>
            <View style={[styles.vendorCard, styles.vendorModal]}>
              <View style={styles.vendorSectionHeader}>
                <Text accessibilityRole="header" style={styles.vendorSectionTitle}>Select service</Text>
                <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close services" onPress={() => setServicesOpen(false)} style={styles.back}>
                  <Icon name="close" size={22} color={colors.text} />
                </TouchableOpacity>
              </View>
              {servicesLoading ? (
                <ActivityIndicator accessibilityLabel="Loading services" color="#ef4444" />
              ) : servicesError ? (
                <>
                  <Text accessibilityRole="alert" style={styles.error}>Could not load services.</Text>
                  <Button title="Retry services" onPress={makeRetry('ServiceMaster', retryServices)} />
                </>
              ) : (
                <ScrollView keyboardShouldPersistTaps="handled">
                  {services.map(item => (
                    <TouchableOpacity
                      key={String(item.ServicesId)}
                      accessibilityRole="button"
                      accessibilityLabel={`Service: ${item.ServicesNAME}`}
                      accessibilityState={{selected: form.serviceType === String(item.ServicesId)}}
                      style={[styles.vendorOption, styles.vendorSelect]}
                      onPress={() => {updateField('serviceType', String(item.ServicesId)); setError(''); setServicesOpen(false);}}
                    >
                      <Text style={styles.label}>{item.ServicesNAME}</Text>
                      {form.serviceType === String(item.ServicesId) && <Icon name="checkmark" size={20} color="#ef4444" />}
                    </TouchableOpacity>
                  ))}
                  {!services.length && <Text style={styles.note}>No services available.</Text>}
                </ScrollView>
              )}
            </View>
          </View>
        </Modal>
      )}

      {vehicleTypesOpen && (
        <Modal
          transparent
          animationType="fade"
          onRequestClose={() => setVehicleTypesOpen(false)}
        >
          <View style={styles.vendorModalBackdrop}>
            <View style={[styles.vendorCard, styles.vendorModal]}>
              <View style={styles.vendorSectionHeader}>
                <Text
                  accessibilityRole="header"
                  style={styles.vendorSectionTitle}
                >
                  Select vehicle types
                </Text>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Close vehicle types"
                  onPress={() => setVehicleTypesOpen(false)}
                  style={styles.back}
                >
                  <Icon name="close" size={22} color={colors.text} />
                </TouchableOpacity>
              </View>
              {vehicleTypesLoading ? (
                <ActivityIndicator
                  accessibilityLabel="Loading vehicle types"
                  color="#ef4444"
                />
              ) : vehicleTypesFailed ? (
                <>
                  <Text accessibilityRole="alert" style={styles.error}>
                    Could not load vehicle types.
                  </Text>
                  <DebugInfo
                    value={{
                      error: describeError(vehicleTypesQuery.error),
                      response: describeResponse(vehicleTypesData),
                    }}
                  />
                  <Button
                    title="Retry vehicle types"
                    onPress={makeRetry('VehicleTypes', retryVehicleTypes)}
                  />
                </>
              ) : (
                <ScrollView keyboardShouldPersistTaps="handled">
                  {vehicleTypes.map(item => {
                    const id = Number(item.VEHICLETYPEID);
                    const selected = form.vehicleTypeIds.includes(id);
                    return (
                      <TouchableOpacity
                        key={id}
                        accessibilityRole="checkbox"
                        accessibilityLabel={`Vehicle Type: ${item.VEHICLETYPENAME}`}
                        accessibilityState={{ checked: selected }}
                        style={[styles.vendorOption, styles.vendorSelect]}
                        onPress={() =>
                          setForm(current => ({
                            ...current,
                            vehicleTypeIds: current.vehicleTypeIds.includes(id)
                              ? current.vehicleTypeIds.filter(
                                  value => value !== id,
                                )
                              : [...current.vehicleTypeIds, id],
                          }))
                        }
                      >
                        <Text style={styles.label}>{item.VEHICLETYPENAME}</Text>
                        <Icon
                          name={selected ? 'checkbox' : 'square-outline'}
                          size={22}
                          color={selected ? '#ef4444' : colors.textMuted}
                        />
                      </TouchableOpacity>
                    );
                  })}
                  {!vehicleTypes.length && (
                    <Text style={styles.note}>No vehicle types available.</Text>
                  )}
                </ScrollView>
              )}
              <Button title="Done" onPress={() => setVehicleTypesOpen(false)} />
            </View>
          </View>
        </Modal>
      )}

      {locationMenu && (
        <Modal
          transparent
          animationType="fade"
          onRequestClose={() => setLocationMenu(null)}
        >
          <View style={styles.vendorModalBackdrop}>
            <View style={[styles.vendorCard, styles.vendorModal]}>
              <View style={styles.vendorSectionHeader}>
                <Text
                  accessibilityRole="header"
                  style={styles.vendorSectionTitle}
                >
                  Select {locationLabel.toLowerCase()}
                </Text>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Close location choices"
                  onPress={() => setLocationMenu(null)}
                  style={styles.back}
                >
                  <Icon name="close" size={22} color={colors.text} />
                </TouchableOpacity>
              </View>
              <ScrollView keyboardShouldPersistTaps="handled">
                {locationOptions.map(option => (
                  <TouchableOpacity
                    key={option}
                    accessibilityRole="button"
                    accessibilityLabel={`${locationLabel}: ${option}`}
                    accessibilityState={{
                      selected: form[locationMenu] === option,
                    }}
                    style={styles.vendorOption}
                    onPress={() => {
                      updateField(locationMenu, option);
                      setManualLocation(null);
                      setLocationMenu(null);
                    }}
                  >
                    <Text style={styles.label}>{option}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <TouchableOpacity
                accessibilityRole="button"
                style={styles.vendorOption}
                onPress={() => {
                  setManualLocation(locationMenu);
                  setLocationMenu(null);
                }}
              >
                <Text style={styles.label}>
                  Enter {locationLabel.toLowerCase()} manually
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}
    </Page>
  );
};

/* ============================================================
 * MY ADDRESSES
 * ============================================================ */
export const UserAddressesScreen = ({ navigation }) => {
  const { colors, styles } = useThemeStyles(createStyles);

  const addressQuery = useGetUserAddressesQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });
  useLogQuery('Addresses', addressQuery);
  const { currentData, isFetching, isError, error, refetch } = addressQuery;

  const [getAddress] = useGetUserAddressByIdMutation();
  const [updateAddress] = useUpdateAddressMutation();
  const [deleteAddress] = useDeleteAddressMutation();
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error2, setError2] = useState('');
  const pending = useRef(false);

  const fields = [
    'AddressType',
    'AddressLine1',
    'AddressLine2',
    'Landmark',
    'Pincode',
    'Latitude',
    'Longitude',
  ];

  const run = async action => {
    if (pending.current) {
      return;
    }
    pending.current = true;
    setBusy(true);
    setError2('');
    try {
      await action();
    } catch (failure) {
      debugLog('Addresses', 'action failed', describeError(failure));
      setError2(
        failure?.data?.message ||
          failure?.message ||
          'Could not complete the request. Please try again.',
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  const edit = address =>
    run(async () => {
      const response = await getAddress({
        AddressID: String(address.AddressID),
      }).unwrap();
      const detail = Array.isArray(response.data)
        ? response.data[0]
        : response.data;
      if (
        response.success !== true ||
        !detail ||
        String(detail.AddressID) !== String(address.AddressID)
      ) {
        throw new Error('Could not load this address. Please try again.');
      }
      setForm({
        AddressID: String(detail.AddressID),
        ...Object.fromEntries(
          fields.map(key => [key, String(detail[key] ?? '')]),
        ),
      });
    });

  const save = () => {
    const body = Object.fromEntries(
      Object.entries(form).map(([key, value]) => [key, value.trim()]),
    );
    if (
      !body.AddressType ||
      !body.AddressLine1 ||
      !/^[0-9]{6}$/.test(body.Pincode)
    ) {
      setError2(
        'Enter address type, address line 1 and a valid 6-digit pincode.',
      );
      return;
    }
    if (
      body.Latitude === '' ||
      body.Longitude === '' ||
      !Number.isFinite(Number(body.Latitude)) ||
      Math.abs(Number(body.Latitude)) > 90 ||
      !Number.isFinite(Number(body.Longitude)) ||
      Math.abs(Number(body.Longitude)) > 180
    ) {
      setError2('Enter valid latitude and longitude.');
      return;
    }
    run(async () => {
      const response = await updateAddress(body).unwrap();
      if (response.success !== true) {
        throw new Error(response.message || 'Could not update address.');
      }
      setForm(null);
      refetch();
    });
  };

  const remove = address =>
    Alert.alert('Delete address?', 'This saved address will be removed.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          run(async () => {
            const response = await deleteAddress({
              AddressID: String(address.AddressID),
            }).unwrap();
            if (response.success !== true) {
              throw new Error(response.message || 'Could not delete address.');
            }
            refetch();
          }),
      },
    ]);

  const invalid =
    currentData &&
    (currentData.success !== true || !Array.isArray(currentData.data));
  const addresses = Array.isArray(currentData?.data) ? currentData.data : [];

  if (form) {
    return (
      <Page title="Edit Address" navigation={navigation}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            {fields.map(key => (
              <View key={key} style={styles.field}>
                <Text style={styles.label}>{key}</Text>
                <TextInput
                  accessibilityLabel={key}
                  style={styles.input}
                  placeholderTextColor={colors.textMuted}
                  value={form[key]}
                  editable={!busy}
                  onChangeText={value =>
                    setForm(current => ({ ...current, [key]: value }))
                  }
                  keyboardType={key === 'Pincode' ? 'number-pad' : 'default'}
                />
              </View>
            ))}
            {error2 ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {error2}
              </Text>
            ) : null}
            <Button
              title={busy ? 'Saving…' : 'Save Address'}
              disabled={busy}
              onPress={save}
            />
            <Button
              title="Cancel"
              disabled={busy}
              onPress={() => {
                setForm(null);
                setError2('');
              }}
            />
          </ScrollView>
        </KeyboardAvoidingView>
      </Page>
    );
  }

  return (
    <Page title="My Addresses" navigation={navigation}>
      <ScrollView contentContainerStyle={styles.content}>
        {error2 ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {error2}
          </Text>
        ) : null}
        {busy ? (
          <ActivityIndicator
            accessibilityLabel="Updating address"
            color="#ef4444"
          />
        ) : null}
        {isFetching ? (
          <ActivityIndicator
            accessibilityLabel="Loading addresses"
            color="#ef4444"
          />
        ) : isError || invalid ? (
          <View>
            <Text accessibilityRole="alert" style={styles.error}>
              Could not load your addresses. Please try again.
            </Text>
            <DebugInfo
              value={{
                reason: invalid ? 'bad response shape' : 'request failed',
                response: describeResponse(currentData),
                error: describeError(error),
              }}
            />
            <Button
              title="Try Again"
              onPress={makeRetry('Addresses', refetch)}
            />
          </View>
        ) : addresses.length ? (
          addresses.map(address => (
            <View key={address.AddressID} style={[styles.card, styles.detail]}>
              <Text style={styles.menuTitle}>
                {address.AddressType || 'Address'}
              </Text>
              {address.IsDefault === true && (
                <Text style={styles.muted}>Default address</Text>
              )}
              {[
                address.AddressLine1,
                address.AddressLine2,
                address.Landmark,
                address.AreaName,
                address.CityName,
                address.Pincode,
              ]
                .filter(value => value != null && value !== '')
                .map((value, index) => (
                  <Text key={index} style={styles.value}>
                    {String(value)}
                  </Text>
                ))}
              <Button
                title="Edit"
                disabled={busy || address.AddressID == null}
                onPress={() => edit(address)}
              />
              <Button
                title="Delete"
                disabled={busy || address.AddressID == null}
                onPress={() => remove(address)}
              />
            </View>
          ))
        ) : (
          <Text style={styles.body}>No saved addresses found.</Text>
        )}
      </ScrollView>
    </Page>
  );
};

/* ============================================================
 * EDIT PROFILE
 * ============================================================ */
export const EditProfileScreen = ({ navigation }) => {
  const { colors, styles } = useThemeStyles(createStyles);

  const { profile, saveProfile } = useContext(ProfileContext);
  const [form, setForm] = useState({ ...profile });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const busy = useRef(false);

  const save = async () => {
    if (busy.current) {
      return;
    }
    const next = {
      ...form,
      ...Object.fromEntries(
        Object.keys(EMPTY_PROFILE).map(key => [
          key,
          String(form[key] ?? '').trim(),
        ]),
      ),
    };
    if (!next.name) {
      setError('Please enter your full name.');
      return;
    }
    if (next.mobile && !/^[0-9]{10}$/.test(next.mobile)) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }
    if (next.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next.email)) {
      setError('Enter a valid email address.');
      return;
    }
    if (next.locationDetails?.countryId && !next.locationDetails.cityId) {
      setError('Please select a state and city.');
      return;
    }

    busy.current = true;
    setSaving(true);
    setError('');
    try {
      await saveProfile(next);
      navigation.goBack();
    } catch (failure) {
      debugLog('EditProfile', 'save failed', describeError(failure));
      setError('Could not save your profile. Please try again.');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  return (
    <Page title="Edit Profile" navigation={navigation}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.profileSummary}>
            <Avatar name={form.name} />
            <Text style={styles.muted}>
              Keep your contact details up to date
            </Text>
          </View>

          {[
            [
              'name',
              'Full name *',
              'Your full name',
              { maxLength: 80, autoCapitalize: 'words' },
            ],
            [
              'mobile',
              'Mobile number',
              '10-digit mobile number',
              { keyboardType: 'phone-pad', maxLength: 10 },
            ],
            [
              'email',
              'Email address',
              'you@example.com',
              {
                keyboardType: 'email-address',
                autoCapitalize: 'none',
                autoCorrect: false,
                maxLength: 254,
              },
            ],
          ].map(([key, label, placeholder, options]) => (
            <View key={key} style={styles.field}>
              <Text style={styles.label}>{label}</Text>
              <TextInput
                accessibilityLabel={label}
                editable={!saving}
                style={styles.input}
                value={form[key]}
                placeholder={placeholder}
                placeholderTextColor={colors.textMuted}
                onChangeText={value =>
                  setForm(current => ({
                    ...current,
                    [key]:
                      key === 'mobile' ? value.replace(/[^0-9]/g, '') : value,
                  }))
                }
                {...options}
              />
            </View>
          ))}

          {!form.locationDetails?.countryId && form.city ? (
            <Text style={styles.muted}>Saved city: {form.city}</Text>
          ) : null}

          <LocationFields
            value={form.locationDetails}
            disabled={saving}
            onChange={locationDetails => {
              setForm(current => ({
                ...current,
                locationDetails,
                city: locationDetails.cityName || '',
              }));
              setError('');
            }}
          />

          {error ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
          ) : null}
          <Button
            title={saving ? 'Saving…' : 'Save Changes'}
            disabled={saving}
            onPress={save}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </Page>
  );
};

/* ============================================================
 * CONTACT US / PRIVACY / TERMS
 * ============================================================ */
const info = {
  ContactUs: {
    title: 'Contact Us',
    icon: 'chatbubble-ellipses-outline',
    heading: 'How can we help?',
    text: 'Call us or connect with us on WhatsApp for help with your vehicle enquiries.',
  },
  PrivacyPolicy: {
    title: 'Privacy Policy',
    icon: 'shield-checkmark-outline',
    heading: 'Privacy information',
    text: 'The official privacy policy has not been published yet. Please check back for information about how the service handles your data.',
  },
  TermsConditions: {
    title: 'Terms & Conditions',
    icon: 'document-text-outline',
    heading: 'Terms of use',
    text: 'The official terms and conditions have not been published yet. Please check back for the terms that apply to using this marketplace.',
  },
};

const InformationScreen = ({ navigation, route }) => {
  const { styles } = useThemeStyles(createStyles);

  const content = info[route.name];
  const openContact = async whatsapp => {
    try {
      await Linking.openURL(
        whatsapp ? 'https://wa.me/918149709394' : 'tel:+918149709394',
      );
    } catch {
      Alert.alert(
        whatsapp ? 'Could not open WhatsApp' : 'Could not open the dialer',
        'Please contact us on +91 8149709394.',
      );
    }
  };

  return (
    <Page title={content.title} navigation={navigation}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.infoCard}>
          <View style={styles.avatar}>
            <Icon name={content.icon} size={32} color="#ef4444" />
          </View>
          <Text style={styles.name}>{content.heading}</Text>
          <Text style={styles.body}>{content.text}</Text>
          {route.name === 'ContactUs' && (
            <View style={styles.contactActions}>
              <Text selectable style={styles.name}>
                +91 8149709394
              </Text>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Call 8149709394"
                style={[styles.button, styles.contactButton]}
                onPress={() => openContact(false)}
              >
                <Icon name="call-outline" size={22} color="#fff" />
                <Text style={styles.buttonText}>Call Us</Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="WhatsApp 8149709394"
                style={[
                  styles.button,
                  styles.contactButton,
                  styles.whatsappButton,
                ]}
                onPress={() => openContact(true)}
              >
                <Icon name="logo-whatsapp" size={23} color="#fff" />
                <Text style={styles.buttonText}>WhatsApp</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>
    </Page>
  );
};

/* ============================================================
 * NAVIGATOR (loads profile, provides context, defines routes)
 * ============================================================ */
const AccountNavigator = () => {
  const profileQuery = useGetProfileQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });
  useLogQuery('Profile', profileQuery);
  const { currentData, isLoading, isError, error, refetch } = profileQuery;

  const [profile, setProfile] = useState(EMPTY_PROFILE);
  const [loading, setLoading] = useState(true);

  const loadLocalProfile = useCallback(async () => {
    setLoading(true);
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      const data =
        parsed && typeof parsed === 'object' && !Array.isArray(parsed)
          ? parsed
          : {};
      const next = Object.fromEntries(
        Object.keys(EMPTY_PROFILE).map(key => [
          key,
          typeof data[key] === 'string' ? data[key] : '',
        ]),
      );
      if (
        data.locationDetails &&
        typeof data.locationDetails === 'object' &&
        !Array.isArray(data.locationDetails)
      ) {
        next.locationDetails = data.locationDetails;
      }
      setProfile(next);
    } catch (failure) {
      debugLog('Profile', 'local profile unreadable, using empty profile', {
        message: failure?.message,
      });
      setProfile(EMPTY_PROFILE);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLocalProfile();
  }, [loadLocalProfile]);

  const customer = currentData?.data?.[0];
  const profileProblem = getProfileProblem(currentData);

  useEffect(() => {
    if (!loading && customer && !profileProblem) {
      setProfile(current => ({
        ...current,
        name: [customer.FirstName, customer.LastName]
          .filter(Boolean)
          .join(' ')
          .trim(),
        mobile: customer.MobileNo || '',
        email: customer.Email || '',
      }));
    }
  }, [customer, profileProblem, loading]);

  const retry = makeRetry('Profile', async () => {
    await loadLocalProfile();
    return refetch();
  });

  const saveProfile = async next => {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setProfile(next);
  };

  return (
    <ProfileContext.Provider
      value={{
        profile,
        vendorAccountId: customer?.UserID || customer?.MobileNo,
        loading: loading || isLoading,
        loadError: Boolean(isError || profileProblem),
        loadErrorDetail: isError ? describeError(error) : profileProblem,
        load: retry,
        saveProfile,
      }}
    >
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="AccountHome" component={AccountScreen} />
        <Stack.Screen name="MyBusinesses" component={MyBusinessesScreen} />
        <Stack.Screen name="Profile" component={ProfileScreen} />
        <Stack.Screen name="EditProfile" component={EditProfileScreen} />
        <Stack.Screen
          name="VendorRegistration"
          component={VendorRegistrationScreen}
        />
        <Stack.Screen name="VendorSetup" component={VendorSetupScreen} />
        <Stack.Screen
          name="VendorBusinessProfile"
          component={VendorBusinessProfileScreen}
        />
        <Stack.Screen name="VendorServices" component={VendorSetupScreen} />
        <Stack.Screen name="VendorImages" component={VendorSetupScreen} />
        <Stack.Screen
          name="VendorBusinessDetails"
          component={VendorSetupScreen}
        />
        <Stack.Screen name="MyAddresses" component={UserAddressesScreen} />
        <Stack.Screen name="ContactUs" component={InformationScreen} />
        <Stack.Screen name="PrivacyPolicy" component={InformationScreen} />
        <Stack.Screen name="TermsConditions" component={InformationScreen} />
      </Stack.Navigator>
    </ProfileContext.Provider>
  );
};

export default AccountNavigator;

/* ============================================================
 * STYLES
 * ============================================================ */
const createStyles = colors =>
  StyleSheet.create({
    accountContent: {
      width: '100%',
      maxWidth: 620,
      alignSelf: 'center',
      gap: 14,
      paddingHorizontal: 20,
      paddingBottom: 28,
    },
    accountProfile: { paddingTop: 8, paddingBottom: 14, gap: 14 },
    accountAvatarRing: {
      padding: 6,
      borderWidth: 1.5,
      borderColor: colors.border,
      borderRadius: 46,
    },
    accountSectionLabel: { marginTop: 0, marginLeft: 4, letterSpacing: 1.4 },
    accountMenu: {
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
    },
    accountMenuRow: {
      minHeight: 76,
      paddingHorizontal: 14,
      paddingVertical: 14,
      gap: 12,
    },
    accountMenuIcon: { width: 44, height: 44, borderRadius: 14 },
    accountChevron: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: colors.surfaceMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    accountVendorButton: {
      minHeight: 54,
      borderRadius: 16,
      backgroundColor: '#b91c1c',
      marginTop: 4,
    },
    accountPendingMessage: {
      color: '#15803d',
      fontSize: 13,
      fontWeight: '600',
      textAlign: 'center',
    },
    accountLogout: {
      minHeight: 50,
      borderRadius: 16,
      backgroundColor: 'transparent',
      borderWidth: 1,
      borderColor: colors.border,
    },
    vendorForm: {
      alignSelf: 'center',
      width: '100%',
      maxWidth: 620,
      paddingHorizontal: 14,
      paddingVertical: 10,
      gap: 10,
    },
    vendorCard: {
      padding: 14,
      gap: 10,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    vendorSectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingBottom: 8,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    vendorSectionIcon: {
      width: 30,
      height: 30,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.accentSurface,
    },
    vendorSectionTitle: {
      flex: 1,
      fontSize: 16,
      fontWeight: '800',
      color: colors.text,
    },
    vendorFields: { gap: 8 },
    vendorField: { gap: 4 },
    vendorInput: {
      minHeight: 44,
      paddingVertical: 7,
      paddingHorizontal: 10,
      backgroundColor: colors.surfaceMuted,
    },
    vendorSelect: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    vendorSelection: { flex: 1, fontSize: 15 },
    vendorModalBackdrop: {
      flex: 1,
      justifyContent: 'center',
      padding: 20,
      backgroundColor: '#0008',
    },
    vendorModal: {
      width: '100%',
      maxWidth: 460,
      maxHeight: '75%',
      alignSelf: 'center',
    },
    vendorOption: {
      minHeight: 44,
      justifyContent: 'center',
      paddingHorizontal: 10,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    vendorActions: { gap: 5 },
    vendorSave: { backgroundColor: '#b91c1c' },
    vendorNote: { textAlign: 'center' },
    vendorTitle: { flexShrink: 1 },
    vendorAddress: { minHeight: 54, textAlignVertical: 'top' },
    contactActions: { gap: 14 },
    contactButton: { flexDirection: 'row', gap: 10 },
    whatsappButton: { backgroundColor: '#15803d' },
    flex: { flex: 1 },
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      minHeight: 72,
      paddingHorizontal: 20,
      paddingVertical: 16,
      backgroundColor: colors.surface,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    back: {
      width: 44,
      height: 44,
      justifyContent: 'center',
      alignItems: 'center',
    },
    heading: { fontSize: 23, fontWeight: '800', color: colors.text },
    content: { padding: 18, paddingBottom: 30, gap: 18 },
    accountName: { textAlign: 'center' },
    profileCard: {
      flexDirection: 'column',
      alignItems: 'center',
      gap: 12,
      padding: 16,
    },
    avatar: {
      width: 68,
      height: 68,
      borderRadius: 34,
      backgroundColor: colors.accentSurface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    initial: { fontSize: 28, fontWeight: '800', color: '#ef4444' },
    name: { fontSize: 19, fontWeight: '700', color: colors.text },
    muted: {
      fontSize: 12,
      color: colors.textMuted,
      marginTop: 5,
      lineHeight: 18,
    },
    sectionLabel: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.textMuted,
      letterSpacing: 1,
      marginTop: 6,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      overflow: 'hidden',
    },
    businessBanner: {width: '100%', height: 190, resizeMode: 'cover'},
    myBusinessContent: {padding: 16, paddingBottom: 28, gap: 16, width: '100%', maxWidth: 620, alignSelf: 'center'},
    myBusinessSearch: {flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, minHeight: 48},
    myBusinessSearchInput: {flex: 1, color: colors.text, paddingVertical: 10, fontSize: 14},
    myBusinessGrid: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12},
    myBusinessCard: {width: '48%', minHeight: 235, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', elevation: 2, shadowColor: '#000', shadowOpacity: 0.07, shadowRadius: 5, shadowOffset: {width: 0, height: 2}},
    myBusinessPhotoFrame: {margin: 8, marginBottom: 0, borderRadius: 11, overflow: 'hidden'},
    myBusinessPhoto: {width: '100%', height: 105, resizeMode: 'cover'},
    myBusinessPlaceholder: {backgroundColor: colors.accentSurface, alignItems: 'center', justifyContent: 'center'},
    myBusinessCardBody: {flex: 1, padding: 10, gap: 5},
    myBusinessName: {fontSize: 14, fontWeight: '700', color: colors.text, lineHeight: 19},
    myBusinessMeta: {fontSize: 11, color: colors.textMuted, lineHeight: 15},
    myBusinessLocation: {flexDirection: 'row', alignItems: 'center', gap: 3},
    myBusinessSpacer: {flex: 1},
    myBusinessAction: {minHeight: 38, borderRadius: 9, backgroundColor: '#dc2626', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, paddingHorizontal: 4, marginTop: 4},
    myBusinessActionText: {fontSize: 11, fontWeight: '700', color: '#fff', textAlign: 'center'},
    myBusinessPendingAction: {backgroundColor: colors.surfaceMuted},
    myBusinessPendingText: {color: colors.textMuted},
    myBusinessPendingNote: {fontSize: 10, lineHeight: 14, color: colors.textMuted, textAlign: 'center'},
    myBusinessAdd: {backgroundColor: colors.accentSurface, borderColor: '#dc2626', borderStyle: 'dashed', justifyContent: 'center', alignItems: 'center', padding: 12, gap: 9, elevation: 0, shadowOpacity: 0},
    myBusinessAddIcon: {width: 66, height: 66, borderRadius: 33, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', marginBottom: 4},
    myBusinessAddTitle: {fontSize: 15, fontWeight: '700', color: colors.text, textAlign: 'center'},
    myBusinessAddHint: {fontSize: 12, lineHeight: 17, color: colors.textMuted, textAlign: 'center'},
    menuRow: {
      padding: 16,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    divider: { borderBottomWidth: 1, borderBottomColor: colors.border },
    menuIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.accentSurface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    menuTitle: { fontSize: 15, fontWeight: '600', color: colors.text },
    logout: {
      minHeight: 52,
      backgroundColor: colors.surface,
      borderRadius: 12,
      flexDirection: 'row',
      gap: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    logoutText: { fontSize: 15, color: '#ef4444', fontWeight: '700' },
    themeRow: {
      minHeight: 76,
      paddingHorizontal: 16,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    profileSummary: { alignItems: 'center', gap: 10, paddingVertical: 12 },
    detail: {
      paddingHorizontal: 18,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    value: { fontSize: 15, color: colors.text, marginTop: 6 },
    button: {
      minHeight: 50,
      backgroundColor: '#ef4444',
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    buttonText: { fontSize: 15, color: '#fff', fontWeight: '700' },
    disabled: { opacity: 0.5 },
    note: { fontSize: 12, lineHeight: 19, color: colors.textMuted },
    field: { gap: 8 },
    label: { fontSize: 13, fontWeight: '600', color: colors.text },
    input: {
      minHeight: 50,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
      backgroundColor: colors.surface,
      color: colors.text,
      fontSize: 15,
    },
    error: { color: '#dc2626', fontSize: 13 },
    infoCard: {
      padding: 24,
      borderRadius: 16,
      backgroundColor: colors.surface,
      gap: 18,
    },
    body: { fontSize: 15, lineHeight: 25, color: colors.textMuted },
  });
