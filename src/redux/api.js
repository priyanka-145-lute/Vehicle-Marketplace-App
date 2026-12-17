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

export const BASE_URL = 'https://apipro.gadidekho.online/api/';

const REFRESH_URL = 'AuthCustomer/refreshtoken';
const LOGOUT_URL = 'AuthCustomer/logout';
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
  tagTypes: ['BusinessProfile', 'BusinessGallery'],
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
    getServiceVehicleTypes: builder.query({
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
      query: body => ({
        url: 'BusinessService/SaveBusinessProfile',
        method: 'POST',
        body,
      }),
      invalidatesTags: result =>
        result?.success === true && result.data?.[0]?.Status === 1
          ? ['BusinessProfile']
          : [],
    }),
    saveBusinessDetails: builder.mutation({
      query: body => ({
        url: 'Auth/SaveBusinessDetaiil',
        method: 'POST',
        body,
      }),
      invalidatesTags: result =>
        result?.success === true ? ['BusinessProfile'] : [],
    }),
    saveGallery: builder.mutation({
      query: body => ({ url: 'Auth/SaveGallery', method: 'POST', body }),
      invalidatesTags: result =>
        result?.status === true ? ['BusinessGallery'] : [],
    }),
    getMyGallery: builder.query({
      query: () => ({
        url: 'Auth/GetMyGallery',
        validateStatus: (response, body) =>
          response.ok && body?.status === true && Array.isArray(body.data),
      }),
      providesTags: ['BusinessGallery'],
    }),
    deleteGalleryImage: builder.mutation({
      query: galleryID => ({
        url: 'Auth/DeleteImage',
        method: 'POST',
        params: { galleryID },
        validateStatus: (response, body) =>
          response.ok && body?.status !== false && body?.success !== false,
      }),
      invalidatesTags: (_result, error) => (error ? [] : ['BusinessGallery']),
    }),
    getBusinessProfile: builder.query({
      query: () => ({
        // url: 'Auth/GetBusinessProfile',
        url: 'BusinessService/GetBusinessProfilebyid',
        validateStatus: (response, body) =>
          response.ok && body?.success === true && Array.isArray(body.data),
      }),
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
export const { useSaveBusinessDetailsMutation, useSaveGalleryMutation } = api;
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
export const { useGetVehiclesByTypeQuery } = api;
export const { useGetVehicleDetailsQuery } = api;
export const { useGetBrandsQuery } = api;
export const { useGetBrandsByVehicleTypeQuery } = api;
export const { useGetModelsByBrandQuery } = api;
export const { useGetAllVendorsQuery } = api;
export const { useGetVehicleTypesQuery } = api;
export const { useGetHomeVehicleCategoriesQuery } = api;
export const { useGetServiceVehicleTypesQuery } = api;
export const { useGetBusinessServicesByTypeInfiniteQuery } = api;
export const { useGetVehicleCategoriesQuery } = api;
export const { useGetUserAddressesQuery } = api;
export const { useGetProfileQuery } = api;
export const {
  useGetUserAddressByIdMutation,
  useUpdateAddressMutation,
  useDeleteAddressMutation,
} = api;
