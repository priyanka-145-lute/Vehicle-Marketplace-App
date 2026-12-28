import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import {
  canRefreshSession,
  clearSession,
  isRefreshRejected,
  renewSession,
  setSession,
} from './authSlice';
import {
  getVehicleType,
  mapLatestVehicles,
  mapVehicleDetails,
} from '../data/latestVehicles';
import {getBusinessProfileSaveResult, resultFlag} from './businessProfileResult';
import {isProfileReferenceId, readBusinessReference, rememberBusinessReference} from './businessProfileReference';

export const BASE_URL = 'https://apipro.gadidekho.online/api/';

const REFRESH_URL = 'AuthCustomer/refreshtoken';
const LOGOUT_URL = 'AuthCustomer/logout';
const isEmptySelfListing = body =>
  body?.success === false &&
  typeof body.message === 'string' &&
  body.message.trim().toLowerCase() === 'self vehicle listing data not found';
const isEmptyDashboardService = body =>
  body?.success === false &&
  typeof body.message === 'string' &&
  body.message.trim().toLowerCase() === 'service data not found' &&
  (body.data == null || (Array.isArray(body.data) && body.data.length === 0));
const isEmptyGallery = body => {
  if (resultFlag(body) !== false || (body.data != null && (!Array.isArray(body.data) || body.data.length !== 0))) {return false;}
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  return (!message && Array.isArray(body.data)) ||
    /^(?:no (?:gallery(?: images?| data)?|images?|data|records?)(?: (?:found|available))?|(?:gallery(?: images?)?(?: data)?|images?|data|records?) not found)(?: for (?:this |the |current )?(?:business(?: profile)?|user))?[.!]?$/i.test(message);
};
// GetMyBusiness answers "not found" (HTTP 200 or 404, no data rows) when the
// user has not registered as a vendor yet. That is not a failure.
const isNoBusiness = body =>
  resultFlag(body) === false &&
  (body.data == null || (Array.isArray(body.data) && body.data.length === 0)) &&
  typeof body.message === 'string' &&
  /not\s*found|no\s+(data|record|business)/i.test(body.message);
const myBusinessRequest = () => ({
  url: 'BusinessService/GetMyBusiness',
  method: 'GET',
  headers: {'Cache-Control': 'no-cache', Pragma: 'no-cache'},
  timeout: 15000,
  validateStatus: (response, body) =>
    ((response.ok || response.status === 404) && isNoBusiness(body)) ||
    (response.ok && Array.isArray(body?.data) &&
      (resultFlag(body) === true || (resultFlag(body) === false && body.data.length === 0))),
});
const normalizeBusinessLookup = response => isNoBusiness(response)
  ? {...response, success: false, data: []}
  : {...response, success: resultFlag(response)};
const businessProfileByIdRequest = businessProfileId => ({
  url: 'BusinessService/GetBusinessProfilebyid',
  method: 'POST',
  body: {BusinessProfileID: String(businessProfileId)},
  timeout: 15000,
  validateStatus: (response, body) =>
    response.ok && body?.success === true &&
    body.data?.businessDetails != null &&
    String(body.data.businessDetails.BusinessProfileID) === String(businessProfileId) &&
    (Array.isArray(body.data.vehicletype) || Array.isArray(body.data.services)),
});
const businessLookupError = message => ({error: {status: 'CUSTOM_ERROR', error: message}});
const isPublicRequest = args =>
  [
    'AuthCustomer/RegisterUser',
    'AuthCustomer/SendOtp',
    'AuthCustomer/verifyotp',
    REFRESH_URL,
  ].includes(typeof args === 'string' ? args : args.url);
const baseQuery = fetchBaseQuery({
  baseUrl: BASE_URL,
  prepareHeaders: (headers, { getState, arg }) => {
    const session = getState().auth?.session;
    const token =
      (typeof arg === 'string' ? arg : arg.url) === LOGOUT_URL
        ? session?.refreshToken
        : session?.accessToken;
    if (token && !isPublicRequest(arg)) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    return headers;
  },
});
let refreshing;

const baseQueryWithRefresh = async (args, queryApi, extraOptions) => {
  const session = queryApi.getState().auth?.session;
  const result = await baseQuery(args, queryApi, extraOptions);
  if (
    result.error?.status !== 401 ||
    isPublicRequest(args) ||
    (typeof args === 'string' ? args : args.url) === LOGOUT_URL ||
    !session
  ) {
    return result;
  }
  // A concurrent request may already have rotated this session's tokens.
  const current = queryApi.getState().auth?.session;
  if (current !== session) {
    return current?.userId === session.userId && current
      ? baseQuery(args, queryApi, extraOptions)
      : result;
  }
  try {
    if (!canRefreshSession(session)) {
      throw Object.assign(new Error('Session expired'), { status: 401 });
    }
    if (!refreshing || refreshing.session !== session) {
      const pending = renewSession(
        session,
        async body => {
          const response = await baseQuery(
            { url: REFRESH_URL, method: 'POST', body, timeout: 15000 },
            queryApi,
            extraOptions,
          );
          if (response.error) {
            throw response.error;
          }
          return response.data;
        },
        () => queryApi.getState().auth?.session === session,
      )
        .then(next => {
          if (next) {
            queryApi.dispatch(setSession(next));
          }
          return next;
        })
        .finally(() => {
          if (refreshing?.promise === pending) {
            refreshing = null;
          }
        });
      refreshing = { session, promise: pending };
    }
    const next = await refreshing.promise;
    if (!next) {
      return result;
    }
    const retried = await baseQuery(args, queryApi, extraOptions);
    if (
      retried.error?.status === 401 &&
      queryApi.getState().auth?.session === next
    ) {
      try {
        await clearSession();
      } catch {
        /* Do not retain rejected tokens in Redux. */
      }
      if (queryApi.getState().auth?.session === next) {
        queryApi.dispatch(setSession(null));
        queryApi.dispatch(api.util.resetApiState());
      }
    }
    return retried;
  } catch (error) {
    if (
      isRefreshRejected(error) &&
      queryApi.getState().auth?.session === session
    ) {
      try {
        await clearSession();
      } catch {
        /* Keep rejected credentials out of the active session. */
      }
      if (queryApi.getState().auth?.session === session) {
        queryApi.dispatch(setSession(null));
        queryApi.dispatch(api.util.resetApiState());
      }
    }
    return {
      error: {
        status: error.status || 'CUSTOM_ERROR',
        error: error.message || 'Could not refresh session. Please try again.',
      },
    };
  }
};

export const api = createApi({
  tagTypes: ['BusinessProfile', 'BusinessGallery', 'BusinessServices'],
  reducerPath: 'api',
  baseQuery: baseQueryWithRefresh,
  endpoints: builder => ({
    getVehicleDetails: builder.query({
      query: listingId => ({
        url: 'VehicleListing/VehicledetailListingId',
        method: 'POST',
        body: { ListingId: String(listingId) },
        timeout: 15000,
        validateStatus: (response, body) =>
          response.status >= 200 &&
          response.status < 300 &&
          body?.success === true &&
          body.data &&
          String(body.data.listingId) === String(listingId) &&
          Boolean(getVehicleType(body.data.vehicleTypeName)) &&
          body.data.price != null &&
          Number.isFinite(Number(body.data.price)),
      }),
      transformResponse: response => mapVehicleDetails(response.data),
    }),
    saveVehicleListing: builder.mutation({
      query: body => ({
        url: 'VehicleListing/SaveVehicleListing',
        method: 'POST',
        body,
        timeout: 120000,
        validateStatus: (response, body) =>
          response.ok && body?.success !== false && body?.status !== false,
      }),
    }),
    getVehiclesByType: builder.query({
      query: ({ page = 1, typeId }) => ({
        url: 'VehicleListing/VehicleBytypeid',
        method: 'POST',
        body: { PageNumber: String(page), vehicletypeid: String(typeId) },
        timeout: 15000,
        validateStatus: (response, body) =>
          response.status >= 200 &&
          response.status < 300 &&
          body?.success === true &&
          Array.isArray(body.data),
      }),
      transformResponse: response => ({
        vehicles: mapLatestVehicles(response.data),
        hasMore: response.data.length > 0,
      }),
    }),
    getLatestVehicles: builder.query({
      query: (page = 1) => ({
        url: 'VehicleListing/GetLatestVehicle',
        method: 'POST',
        body: { PageNumber: String(page) },
        timeout: 15000,
        validateStatus: (response, body) =>
          response.status >= 200 &&
          response.status < 300 &&
          body?.success === true &&
          Array.isArray(body.data),
      }),
      transformResponse: response => ({
        vehicles: mapLatestVehicles(response.data),
        hasMore: response.data.length > 0,
      }),
    }),
    getSelfVehicleListings: builder.infiniteQuery({
      infiniteQueryOptions: {
        initialPageParam: 1,
        getNextPageParam: (lastPage, allPages, lastPageParam) => {
          const previousIds = new Set(allPages.slice(0, -1).flatMap(page => page.vehicles.map(item => item.id)));
          return lastPage.vehicles.some(item => !previousIds.has(item.id)) ? lastPageParam + 1 : undefined;
        },
      },
      query: ({pageParam}) => ({
        url: 'VehicleListing/SelfVehiclelisting',
        method: 'POST',
        body: {PageNumber: String(pageParam)},
        timeout: 15000,
        validateStatus: (response, body) =>
          ((response.ok || response.status === 404) && isEmptySelfListing(body)) ||
          (response.ok && body?.success === true && Array.isArray(body.data) && mapLatestVehicles(body.data).length === body.data.length),
      }),
      transformResponse: response => ({
        vehicles: isEmptySelfListing(response) ? [] : mapLatestVehicles(response.data).map((item, index) => {
          const row = response.data[index];
          const status = String(row.ListingStatus ?? row.listingStatus ?? '').trim();
          return {
            ...item,
            category: {'2wheeler': '2 Wheeler', '4wheeler': '4 Wheeler', other: 'Commercial'}[item.vehicleType],
            status: /^active$/i.test(status) ? 'Active' : /^sold$/i.test(status) ? 'Sold' : status || 'Status not provided',
            registrationYear: row.RegistrationYear,
            online: true,
          };
        }),
      }),
    }),
    logout: builder.mutation({
      query: body => ({
        url: LOGOUT_URL,
        method: 'POST',
        body,
        timeout: 10000,
      }),
    }),
    getUserAddressById: builder.mutation({
      query: body => ({
        url: 'AuthCustomer/UserAddressById',
        method: 'POST',
        body,
      }),
    }),
    updateAddress: builder.mutation({
      query: body => ({
        url: 'AuthCustomer/UpdateAddress',
        method: 'POST',
        body,
      }),
    }),
    deleteAddress: builder.mutation({
      query: body => ({
        url: 'AuthCustomer/UserDeleteAddressById',
        method: 'POST',
        body,
      }),
    }),
    getProfile: builder.query({
      query: () => 'AuthCustomer/profile',
    }),
    getUserAddresses: builder.query({
      query: () => ({
        url: 'AuthCustomer/UserAddress',
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      }),
    }),
    getVehicleCategories: builder.query({
      query: typeId => ({
        url: 'Master/CategoryByVehicaltype',
        method: 'POST',
        params: { typeid: typeId },
      }),
    }),
    getVehicleTypes: builder.query({
      query: () => 'Master/VehicalType',
    }),
    getHomeVehicleCategories: builder.query({
      query: () => ({
        url: 'Master/VehicalCategory',
        method: 'GET',
        timeout: 15000,
        validateStatus: (response, body) =>
          response.ok && body?.success === true && Array.isArray(body.data),
      }),
    }),
    getDashboardServices: builder.query({
      query: () => ({
        url: 'BusinessService/GetdashboardService',
        method: 'GET',
        headers: {'Cache-Control': 'no-cache', Pragma: 'no-cache'},
        timeout: 15000,
        validateStatus: (response, body) =>
          (response.ok && body?.success === true && Array.isArray(body.data)) ||
          ((response.ok || response.status === 404) && isEmptyDashboardService(body)),
      }),
      transformResponse: body => isEmptyDashboardService(body) ? {...body, data: []} : body,
      providesTags: ['BusinessServices'],
    }),
    getServiceMaster: builder.query({
      query: () => ({
        url: 'BusinessService/GetService',
        method: 'GET',
        timeout: 15000,
        validateStatus: (response, body) =>
          response.ok && body?.success === true && Array.isArray(body.data),
      }),
    }),
    getBusinessServicesByType: builder.infiniteQuery({
      infiniteQueryOptions: {
        initialPageParam: 1,
        getNextPageParam: (lastPage, allPages, lastPageParam) => {
          const previousIds = new Set(allPages.slice(0, -1).flatMap(page => page.data.map(item => String(item?.BusinessProfileID))));
          return lastPage.data.some(item => item?.BusinessProfileID != null && !previousIds.has(String(item.BusinessProfileID)))
            ? lastPageParam + 1 : undefined;
        },
      },
      query: ({queryArg: typeId, pageParam}) => ({
        url: 'BusinessService/GetBusinessServiceById',
        method: 'POST',
        body: {PageNumber: String(pageParam), vehicletypeid: String(typeId)},
        timeout: 15000,
        validateStatus: (response, body) =>
          response.ok && body?.status === true && Array.isArray(body.data),
      }),
      providesTags: ['BusinessServices'],
    }),
    getBrands: builder.query({
      query: () => 'Master/Brand',
    }),
    getBrandsByVehicleType: builder.query({
      query: typeId => ({
        url: 'Master/GetBrandVehicalType',
        method: 'GET',
        params: { Vehicaltype: typeId },
        timeout: 15000,
        validateStatus: (response, body) =>
          response.ok && body?.success === true && Array.isArray(body.data),
      }),
    }),
    getModelsByBrand: builder.query({
      query: brandId => ({
        url: 'Master/GetModelBrandVehicalType',
        method: 'GET',
        params: { Brandid: brandId },
        timeout: 15000,
        validateStatus: (response, body) =>
          response.ok && body?.success === true && Array.isArray(body.data),
      }),
    }),
    getVehicleFeatures: builder.query({
      query: typeId => ({
        url: 'Master/VehicalFeature',
        method: 'GET',
        params: { Vehicaltype: typeId },
        timeout: 15000,
        validateStatus: (response, body) =>
          response.ok && body?.success === true && Array.isArray(body.data),
      }),
    }),
    getFuelTypes: builder.query({
      query: () => ({
        url: 'Master/LoadFuleData',
        method: 'GET',
        timeout: 15000,
        validateStatus: (response, body) =>
          response.ok && body?.success === true && Array.isArray(body.data),
      }),
    }),
    getTransmissionTypes: builder.query({
      query: () => ({
        url: 'Master/LoadTransmission',
        method: 'GET',
        timeout: 15000,
        validateStatus: (response, body) =>
          response.ok && body?.success === true && Array.isArray(body.data),
      }),
    }),
    getAllVendors: builder.query({
      query: () => ({
        url: 'Master/GetAllVendor',
        method: 'GET',
        timeout: 15000,
        validateStatus: (response, body) =>
          response.ok && body?.success === true && Array.isArray(body.data),
      }),
    }),
    getBanners: builder.query({
      query: () => 'Master/Banner',
    }),
    getCountries: builder.query({
      query: () => 'Master/Country',
    }),
    getStates: builder.query({
      query: countryId => ({
        url: 'Master/State',
        method: 'POST',
        params: { CountryID: countryId },
      }),
    }),
    getCities: builder.query({
      query: stateId => ({
        url: 'Master/City',
        method: 'POST',
        params: { stateid: stateId },
      }),
    }),
    getAreas: builder.query({
      query: cityId => ({
        url: 'Master/AreaName',
        method: 'POST',
        params: { cityid: cityId },
      }),
    }),
    getBusinessCities: builder.query({
      async queryFn(_arg, _api, _options, fetch) {
        const load = async (args, emptyMessage) => {
          const result = await fetch(args);
          if (
            emptyMessage &&
            result.error?.status === 404 &&
            result.error.data?.message === emptyMessage
          ) {
            return [];
          }
          if (result.error) {
            throw result.error;
          }
          if (
            result.data?.success !== true ||
            !Array.isArray(result.data.data)
          ) {
            throw {
              status: 'CUSTOM_ERROR',
              error: 'Could not load city options.',
            };
          }
          return result.data.data;
        };
        try {
          const countries = await load('Master/Country');
          const rows = [];
          for (const country of countries) {
            const states = await load({
              url: 'Master/State',
              method: 'POST',
              params: { CountryID: country.CountryID },
            });
            const batchSize = 6;
            for (let index = 0; index < states.length; index += batchSize) {
              const citiesByState = await Promise.all(
                states.slice(index, index + batchSize).map(async state => {
                  const cities = await load(
                    {
                      url: 'Master/City',
                      method: 'POST',
                      params: { stateid: state.StateID },
                    },
                    'City data not found',
                  );
                  return cities.map(city => ({
                    ...city,
                    CountryID: country.CountryID,
                    StateID: state.StateID,
                  }));
                }),
              );
              rows.push(...citiesByState.flat());
            }
          }
          return { data: { success: true, data: rows } };
        } catch (error) {
          return { error };
        }
      },
    }),
    refreshToken: builder.mutation({
      query: body => ({
        url: REFRESH_URL,
        method: 'POST',
        body,
        timeout: 15000,
      }),
    }),
    sendOtp: builder.mutation({
      query: body => ({ url: 'AuthCustomer/SendOtp', method: 'POST', body }),
    }),
    verifyOtp: builder.mutation({
      query: body => ({ url: 'AuthCustomer/verifyotp', method: 'POST', body }),
    }),
    registerUser: builder.mutation({
      query: body => ({
        url: 'AuthCustomer/RegisterUser',
        method: 'POST',
        body,
      }),
    }),
    saveBusinessProfile: builder.mutation({
      async queryFn(body, {getState}, _extra, fetchWithBQ) {
        const userId = getState().auth?.session?.userId;
        const result = await fetchWithBQ({url: 'BusinessService/SaveBusinessProfile', method: 'POST', body});
        if (!result.error && getBusinessProfileSaveResult(result.data).saved && String(getState().auth?.session?.userId) === String(userId)) {
          const row = Array.isArray(result.data.data) ? result.data.data[0] : result.data.data;
          await rememberBusinessReference(userId, row?.BusinessProfileID);
        }
        return result;
      },
      // Let GetMyBusiness determine the actual approval status after registration.
      invalidatesTags: result =>
        getBusinessProfileSaveResult(result).saved ? ['BusinessProfile'] : [],
    }),
    saveBusinessDetails: builder.mutation({
      query: body => ({
        url: 'BusinessService/SaveBusinessDetaiil',
        method: 'POST',
        body,
      }),
      invalidatesTags: result =>
        result?.success === true ? ['BusinessProfile'] : [],
    }),
    saveGallery: builder.mutation({
      query: body => ({ url: 'BusinessService/SaveGallery', method: 'POST', body }),
      invalidatesTags: result =>
        result?.status === true ? ['BusinessGallery'] : [],
    }),
    saveBusinessService: builder.mutation({
      query: body => ({
        url: 'BusinessService/SaveBusinessService',
        method: 'POST',
        body,
        timeout: 60000,
        validateStatus: (response, body) => response.ok && body?.status === true,
      }),
      invalidatesTags: result => result?.status === true ? ['BusinessServices', 'BusinessProfile'] : [],
    }),
    updateBusinessService: builder.mutation({
      query: body => ({
        url: 'BusinessService/UpdateBusinessService',
        method: 'POST',
        body,
        timeout: 60000,
        validateStatus: (response, body) => response.ok && body?.status === true,
      }),
      invalidatesTags: result => result?.status === true ? ['BusinessServices', 'BusinessProfile'] : [],
    }),
    getSubBusinessServices: builder.query({
      query: businessProfileId => ({
        url: 'BusinessService/GetmySubBusiness',
        method: 'POST',
        body: {BusinessProfileID: String(businessProfileId)},
        timeout: 15000,
        validateStatus: (response, body) =>
          response.ok && body?.success === true && Array.isArray(body.data),
      }),
      providesTags: ['BusinessServices'],
    }),
    getMyGallery: builder.query({
      query: businessProfileId => ({
        url: 'BusinessService/GetMyGallery',
        method: 'POST',
        body: {BusinessProfileID: String(businessProfileId)},
        headers: {'Cache-Control': 'no-cache', Pragma: 'no-cache'},
        timeout: 15000,
        validateStatus: (response, body) =>
          (response.ok && resultFlag(body) === true && (Array.isArray(body.data) || body.data === null)) ||
          (response.status === 204) ||
          ((response.ok || response.status === 404) && isEmptyGallery(body)),
      }),
      transformResponse: body => ({...body, data: Array.isArray(body?.data) ? body.data : []}),
      providesTags: ['BusinessGallery'],
    }),
    deleteGalleryImage: builder.mutation({
      query: galleryID => ({
        url: 'BusinessService/DeleteImage',
        method: 'POST',
        params: { galleryID },
        validateStatus: (response, body) =>
          response.ok && body?.status !== false && body?.success !== false,
      }),
      invalidatesTags: (_result, error) => (error ? [] : ['BusinessGallery']),
    }),
    getBusinessProfile: builder.query({
      async queryFn(_arg, {getState}, _extra, fetchWithBQ) {
        const userId = getState().auth?.session?.userId;
        const previous = api.endpoints.getBusinessProfile.select(undefined)(getState()).data;
        const ownedRow = row => userId != null &&
          row?.UserID != null && String(row.UserID) === String(userId) &&
          isProfileReferenceId(row.BusinessProfileID);
        let knownId = previous?.success === true ? previous.data?.find(ownedRow)?.BusinessProfileID : undefined;
        const sameUser = () => String(getState().auth?.session?.userId) === String(userId);
        const validateOwner = async data => {
          if (!sameUser() ||
              (userId != null && data.data.some(row => row?.UserID != null && String(row.UserID) !== String(userId)))) {
            return businessLookupError('Could not verify the business profile for the signed-in user.');
          }
          const owned = data.success === true && data.data.find(ownedRow);
          if (owned) {await rememberBusinessReference(userId, owned.BusinessProfileID);}
          if (!sameUser()) {return businessLookupError('The signed-in user changed during profile lookup.');}
          return {data};
        };
        const result = await fetchWithBQ(myBusinessRequest());
        if (result.error) {return result;}
        const data = normalizeBusinessLookup(result.data);
        if (data.data.length || !sameUser()) {return validateOwner(data);}

        // The in-memory query may have been evicted or the app restarted.
        // The stored ID is only a lookup reference; approval must be read from the API.
        if (!knownId) {
          try {knownId = await readBusinessReference(userId);} catch {
            return businessLookupError('Could not check your existing business registration. Please try again.');
          }
        }
        if (!knownId || !sameUser()) {return validateOwner(data);}

        // A previously verified business must not be treated as a new vendor
        // merely because GetMyBusiness briefly returns no rows after an edit.
        const repeated = await fetchWithBQ(myBusinessRequest());
        if (repeated.error) {return repeated;}
        const latest = normalizeBusinessLookup(repeated.data);
        if (latest.data.length || !sameUser()) {return validateOwner(latest);}

        const details = await fetchWithBQ(businessProfileByIdRequest(knownId));
        if (details.error) {return details;}
        const row = details.data.data.businessDetails;
        if (row.UserID == null || String(row.UserID) !== String(userId)) {
          return businessLookupError('Could not verify the existing business profile. Please try again.');
        }
        // Use the freshly returned approval status, never a cached approval.
        return validateOwner({success: true, message: details.data.message, data: [row]});
      },
      providesTags: ['BusinessProfile'],
    }),
    getBusinessProfileById: builder.query({
      query: businessProfileByIdRequest,
      providesTags: ['BusinessProfile'],
    }),
    getVehicles: builder.query({
      query: params => ({ url: 'vehicles', params }),
    }),
  }),
});

export const {
  useGetVehiclesQuery,
  useRegisterUserMutation,
  useSendOtpMutation,
  useVerifyOtpMutation,
  useRefreshTokenMutation,
} = api;
export const { useSaveBusinessProfileMutation, useGetBusinessProfileQuery } =
  api;
export const { useGetBusinessProfileByIdQuery } = api;
export const { useSaveBusinessDetailsMutation, useSaveGalleryMutation } = api;
export const { useSaveBusinessServiceMutation, useUpdateBusinessServiceMutation } = api;
export const { useGetSubBusinessServicesQuery } = api;
export const { useGetMyGalleryQuery, useDeleteGalleryImageMutation } = api;
export const {
  useGetCountriesQuery,
  useGetStatesQuery,
  useGetCitiesQuery,
  useGetAreasQuery,
  useGetBusinessCitiesQuery,
} = api;
export const { useGetBannersQuery } = api;
export const { useGetLatestVehiclesQuery } = api;
export const { useGetSelfVehicleListingsInfiniteQuery } = api;
export const { useGetVehiclesByTypeQuery } = api;
export const { useGetVehicleDetailsQuery } = api;
export const { useSaveVehicleListingMutation } = api;
export const { useGetBrandsQuery } = api;
export const { useGetBrandsByVehicleTypeQuery } = api;
export const { useGetModelsByBrandQuery } = api;
export const { useGetVehicleFeaturesQuery } = api;
export const { useGetFuelTypesQuery } = api;
export const { useGetTransmissionTypesQuery } = api;
export const { useGetAllVendorsQuery } = api;
export const { useGetVehicleTypesQuery } = api;
export const { useGetHomeVehicleCategoriesQuery } = api;
export const { useGetDashboardServicesQuery } = api;
export const { useGetServiceMasterQuery } = api;
export const { useGetBusinessServicesByTypeInfiniteQuery } = api;
export const { useGetVehicleCategoriesQuery } = api;
export const { useGetUserAddressesQuery } = api;
export const { useGetProfileQuery } = api;
export const {
  useGetUserAddressByIdMutation,
  useUpdateAddressMutation,
  useDeleteAddressMutation,
} = api;
